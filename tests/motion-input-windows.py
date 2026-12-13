"""Emit relative test motion while the dedicated CI window owns the foreground."""
import ctypes
import json
import os
import sys
import threading
import time
from ctypes import wintypes

if os.environ.get("GITHUB_ACTIONS") != "true":
    raise SystemExit("This input fixture runs only on the Windows CI worker.")
window = int(sys.argv[1])
rate = int(sys.argv[2])
if rate not in (125, 250, 500, 1000, 1250, 2000, 4000):
    raise SystemExit("Unsupported test input rate")
user = ctypes.WinDLL("user32", use_last_error=True)
user.GetForegroundWindow.restype = wintypes.HWND
user.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
owner = wintypes.DWORD()
user.GetWindowThreadProcessId(window, ctypes.byref(owner))
if owner.value != os.getppid():
    raise SystemExit("Expected the parent Electron process to own the test window.")

class MouseInput(ctypes.Structure):
    _fields_ = [("dx", wintypes.LONG), ("dy", wintypes.LONG),
                ("data", wintypes.DWORD), ("flags", wintypes.DWORD),
                ("time", wintypes.DWORD), ("extra", ctypes.c_size_t)]

class Input(ctypes.Structure):
    _fields_ = [("type", wintypes.DWORD), ("mouse", MouseInput)]

user.SendInput.argtypes = [wintypes.UINT, ctypes.POINTER(Input), ctypes.c_int]
motion = Input(0, MouseInput(4, 0, 0, 1, 0, 0))
stopped = threading.Event()

def stop_on_close():
    sys.stdin.buffer.read(1)
    stopped.set()

threading.Thread(target=stop_on_close, daemon=True).start()
period = 1.0 / rate
start = time.perf_counter()
deadline = start
sent_at = []
while not stopped.is_set() and time.perf_counter() - start < 20:
    remaining = deadline - time.perf_counter()
    if remaining > 0.0002 and rate < 4000:
        time.sleep(remaining - 0.0002)
    while time.perf_counter() < deadline:
        pass
    if user.GetForegroundWindow() != window:
        break
    if user.SendInput(1, ctypes.byref(motion), ctypes.sizeof(motion)) != 1:
        break
    now = time.perf_counter()
    sent_at.append(now)
    deadline += period
    if now - deadline >= period:
        deadline = now  # bound catch-up to one sample after a scheduler stall
gaps = sorted(1000 * (b-a) for a,b in zip(sent_at,sent_at[1:]))
print(json.dumps({"sent":len(sent_at), "targetHz":rate,
                  "sentHz":(len(sent_at)-1)/(sent_at[-1]-sent_at[0]) if gaps else 0,
                  "p95SendGapMs":gaps[int(.95*(len(gaps)-1))] if gaps else None}))
