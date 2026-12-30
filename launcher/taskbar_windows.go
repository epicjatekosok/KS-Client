//go:build windows

// KS Client licensing terms are in LICENSE and LICENSE.MIT.
package main

import (
	"ksclient/ksui"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"syscall"
	"time"
	"unsafe"
)

// WinRT ABI from Windows.UI.Shell.h and Windows.Foundation.h. Keep the
// apartment and all asynchronous results on the foreground window's thread.
type taskbarObject struct{ vt *[12]uintptr }

func (o *taskbarObject) result(slot int, out unsafe.Pointer) bool {
	hr, _, _ := syscall.SyscallN(o.vt[slot], uintptr(unsafe.Pointer(o)), uintptr(out))
	return int32(hr) >= 0
}
func (o *taskbarObject) release() {
	if o != nil {
		syscall.SyscallN(o.vt[2], uintptr(unsafe.Pointer(o)))
	}
}
func (o *taskbarObject) flag(slot int) bool {
	var b byte
	return o.result(slot, unsafe.Pointer(&b)) && b != 0
}
func pinManager(com *syscall.LazyDLL) *taskbarObject {
	const name = "Windows.UI.Shell.TaskbarManager"
	text, _ := syscall.UTF16PtrFromString(name)
	var str uintptr
	hr, _, _ := com.NewProc("WindowsCreateString").Call(uintptr(unsafe.Pointer(text)), uintptr(len(name)), uintptr(unsafe.Pointer(&str)))
	if int32(hr) < 0 {
		return nil
	}
	defer com.NewProc("WindowsDeleteString").Call(str)
	factory := com.NewProc("RoGetActivationFactory")
	// Desktop support marker first. A failed activation or a restricted
	// feature always uses the manual path. No private pinning interfaces.
	var statics *taskbarObject
	for _, iid := range []syscall.GUID{
		{Data1: 0xcdfefd63, Data2: 0xe879, Data3: 0x4134, Data4: [8]byte{0xb9, 0xa7, 0x82, 0x83, 0xf0, 0x5f, 0x94, 0x80}},
		{Data1: 0xdb32ab74, Data2: 0xde52, Data3: 0x4fe6, Data4: [8]byte{0xb7, 0xb6, 0x95, 0xff, 0x9f, 0x83, 0x95, 0xdf}},
	} {
		hr, _, _ = factory.Call(str, uintptr(unsafe.Pointer(&iid)), uintptr(unsafe.Pointer(&statics)))
		if int32(hr) < 0 || statics == nil {
			return nil
		}
		defer statics.release()
	}
	var manager *taskbarObject
	if !statics.result(6, unsafe.Pointer(&manager)) {
		return nil
	}
	return manager
}

// Query IAsyncInfo.Status on each tick instead of blocking the window pump.
// A completed false result from the actual pin request is a user decision.
func pinResult(op *taskbarObject) (done, ok, value bool) {
	iid := syscall.GUID{Data1: 0x00000036, Data2: 0, Data3: 0, Data4: [8]byte{0xc0, 0, 0, 0, 0, 0, 0, 0x46}}
	var info *taskbarObject
	hr, _, _ := syscall.SyscallN(op.vt[0], uintptr(unsafe.Pointer(op)), uintptr(unsafe.Pointer(&iid)), uintptr(unsafe.Pointer(&info)))
	if int32(hr) < 0 || info == nil {
		return true, false, false
	}
	defer info.release()
	var status int32
	if !info.result(7, unsafe.Pointer(&status)) {
		return true, false, false
	}
	if status == 0 {
		return false, false, false
	}
	var result byte
	ok = status == 1 && op.result(8, unsafe.Pointer(&result))
	return true, ok, result != 0
}

func pinTaskbar(hu, hasStart bool) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	lang := func(en, h string) string {
		if hu {
			return h
		}
		return en
	}
	title := lang("Pin KS Client to the taskbar", "KS Client rögzítése a tálcán")
	root := os.Getenv("SystemRoot")
	if !filepath.IsAbs(root) {
		return
	}
	system := filepath.Join(root, "System32")
	manual := func() {
		file, err := os.Executable()
		if err != nil {
			return
		}
		tip := lang("Right-click KS-Client.exe in File Explorer and choose Pin to taskbar. On Windows 11 choose Show more options first if needed.", "Kattints jobb gombbal a KS-Client.exe fájlra a Fájlkezelőben, majd válaszd a Rögzítés a tálcán lehetőséget. Windows 11 alatt ez a További lehetőségek alatt is lehet.")
		if ksui.Ask("KS Client", title, tip, ksui.Button{Label: lang("Show file", "Fájl mutatása"), ID: "show"}, ksui.Button{Label: lang("Cancel", "Mégse"), ID: "cancel"}) == "show" {
			cmd := exec.Command(filepath.Join(root, "explorer.exe"), "/select,", file)
			if cmd.Start() != nil {
				ksui.Alert("KS Client", file)
			}
		}
	}
	if !hasStart {
		manual()
		return
	}
	// Do not request a restricted feature on systems requiring an entitlement.
	key, _ := syscall.UTF16PtrFromString("SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\AppModel\\LimitedAccessFeatures\\com.microsoft.windows.taskbar.pin")
	var handle syscall.Handle
	if err := syscall.RegOpenKeyEx(syscall.HKEY_LOCAL_MACHINE, key, 0, syscall.KEY_READ, &handle); err == nil {
		syscall.RegCloseKey(handle)
		manual()
		return
	} else if err != syscall.ERROR_FILE_NOT_FOUND && err != syscall.ERROR_PATH_NOT_FOUND {
		manual()
		return
	}
	id, _ := syscall.UTF16PtrFromString("KSClient.Desktop")
	hr, _, _ := syscall.NewLazyDLL(filepath.Join(system, "shell32.dll")).NewProc("SetCurrentProcessExplicitAppUserModelID").Call(uintptr(unsafe.Pointer(id)))
	if int32(hr) < 0 {
		manual()
		return
	}
	com := syscall.NewLazyDLL(filepath.Join(system, "combase.dll"))
	hr, _, _ = com.NewProc("RoInitialize").Call(0)
	if int32(hr) < 0 {
		manual()
		return
	}
	defer com.NewProc("RoUninitialize").Call()
	manager := pinManager(com)
	if manager == nil {
		manual()
		return
	}
	defer manager.release()
	if !manager.flag(6) {
		manual()
		return
	}
	w := ksui.New("KS Client", title, lang("Confirm the request in Windows.", "Erősítsd meg a kérést a Windowsban."))
	w.ShowProgress = false
	w.ShowLog = false
	w.Body = lang("Windows controls taskbar pinning. You can close this window to cancel.", "A tálcára rögzítést a Windows kezeli. Megszakításhoz zárd be ezt az ablakot.")
	w.SetButtons(ksui.Button{Label: lang("Cancel", "Mégse"), ID: "cancel", Enabled: true})
	w.OnButton = func(string) { w.Close() }
	foreground := syscall.NewLazyDLL(filepath.Join(system, "user32.dll")).NewProc("GetForegroundWindow")
	var op *taskbarObject
	requested, fallback := false, false
	started := time.Now()
	stop := func(failed bool) { fallback = failed; w.OnTick = nil; w.Close() }
	w.OnTick = func() {
		if time.Since(started) > time.Minute {
			stop(false)
			return
		}
		if op == nil {
			front, _, _ := foreground.Call()
			if front != w.Hwnd {
				return
			}
			if !manager.result(8, unsafe.Pointer(&op)) || op == nil {
				stop(true)
			}
			return
		}
		done, ok, pinned := pinResult(op)
		if !done {
			return
		}
		if !ok || requested || pinned {
			stop(!ok && !requested)
			return
		}
		op.release()
		op = nil
		if !manager.flag(7) {
			stop(true)
			return
		}
		requested = true
		if !manager.result(10, unsafe.Pointer(&op)) || op == nil {
			stop(true)
		}
	}
	err := w.Run()
	op.release()
	if err != nil || fallback {
		manual()
	}
}
