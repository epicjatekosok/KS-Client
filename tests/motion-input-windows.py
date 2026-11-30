"""Emit relative test motion while the dedicated CI window owns the foreground."""
import ctypes
import os
import sys
import threading
import time
from ctypes import wintypes

if os.environ.get("GITHUB_ACTIONS") != "true":
    raise SystemExit("This input fixture runs only on the Windows CI worker.")
window = int(sys.argv[1])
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
end = time.perf_counter() + 20
count = 0
while not stopped.is_set() and time.perf_counter() < end and user.GetForegroundWindow() == window:
    if user.SendInput(1, ctypes.byref(motion), ctypes.sizeof(motion)) != 1:
        break
    count += 1
    time.sleep(.004)
print(count)
