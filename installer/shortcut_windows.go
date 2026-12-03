//go:build windows

package main

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"syscall"
	"unsafe"
)

var (
	ole            = syscall.NewLazyDLL("ole32.dll")
	initializeCOM  = ole.NewProc("CoInitializeEx")
	uninitialize   = ole.NewProc("CoUninitialize")
	createInstance = ole.NewProc("CoCreateInstance")
	shellLinkClass = syscall.GUID{Data1: 0x00021401, Data4: [8]byte{0xc0, 0, 0, 0, 0, 0, 0, 0x46}}
	shellLinkIID   = syscall.GUID{Data1: 0x000214f9, Data4: [8]byte{0xc0, 0, 0, 0, 0, 0, 0, 0x46}}
	persistFileIID = syscall.GUID{Data1: 0x0000010b, Data4: [8]byte{0xc0, 0, 0, 0, 0, 0, 0, 0x46}}
)

// Layouts use the published Windows SDK order for the COM interfaces.
type shellLink struct {
	vtable *struct {
		queryInterface, addRef, release                  uintptr
		getPath, getIDList, setIDList                    uintptr
		getDescription, setDescription                   uintptr
		getWorkingDirectory, setWorkingDirectory         uintptr
		getArguments, setArguments, getHotkey, setHotkey uintptr
		getShowCmd, setShowCmd, getIcon, setIcon         uintptr
		setRelativePath, resolve, setPath                uintptr
	}
}

type persistFile struct {
	vtable *struct {
		queryInterface, addRef, release, getClassID uintptr
		isDirty, load, save, saveCompleted, getFile uintptr
	}
}

func comError(operation string, result uintptr) error {
	if int32(result) < 0 {
		return fmt.Errorf("%s failed (HRESULT 0x%08x)", operation, uint32(result))
	}
	return nil
}

func shortcut(target, link string) error {
	targetPath, err := syscall.UTF16PtrFromString(target)
	if err != nil {
		return err
	}
	workingDir, err := syscall.UTF16PtrFromString(filepath.Dir(target))
	if err != nil {
		return err
	}
	linkPath, err := syscall.UTF16PtrFromString(link)
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(link), 0755); err != nil {
		return err
	}

	// Apartment lifetime is bound to the calling OS thread.
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	const apartmentThreaded = 2
	result, _, _ := initializeCOM.Call(0, apartmentThreaded)
	if err := comError("CoInitializeEx", result); err != nil {
		return err
	}
	defer uninitialize.Call()

	const inProcessServer = 1
	var shell *shellLink
	result, _, _ = createInstance.Call(uintptr(unsafe.Pointer(&shellLinkClass)), 0, inProcessServer,
		uintptr(unsafe.Pointer(&shellLinkIID)), uintptr(unsafe.Pointer(&shell)))
	if err := comError("CoCreateInstance(IShellLinkW)", result); err != nil {
		return err
	}
	defer syscall.SyscallN(shell.vtable.release, uintptr(unsafe.Pointer(shell)))

	result, _, _ = syscall.SyscallN(shell.vtable.setPath, uintptr(unsafe.Pointer(shell)), uintptr(unsafe.Pointer(targetPath)))
	if err := comError("IShellLinkW.SetPath", result); err != nil {
		return err
	}
	result, _, _ = syscall.SyscallN(shell.vtable.setWorkingDirectory, uintptr(unsafe.Pointer(shell)), uintptr(unsafe.Pointer(workingDir)))
	if err := comError("IShellLinkW.SetWorkingDirectory", result); err != nil {
		return err
	}
	result, _, _ = syscall.SyscallN(shell.vtable.setIcon, uintptr(unsafe.Pointer(shell)), uintptr(unsafe.Pointer(targetPath)), 0)
	if err := comError("IShellLinkW.SetIconLocation", result); err != nil {
		return err
	}

	var persist *persistFile
	result, _, _ = syscall.SyscallN(shell.vtable.queryInterface, uintptr(unsafe.Pointer(shell)),
		uintptr(unsafe.Pointer(&persistFileIID)), uintptr(unsafe.Pointer(&persist)))
	if err := comError("QueryInterface(IPersistFile)", result); err != nil {
		return err
	}
	defer syscall.SyscallN(persist.vtable.release, uintptr(unsafe.Pointer(persist)))
	result, _, _ = syscall.SyscallN(persist.vtable.save, uintptr(unsafe.Pointer(persist)), uintptr(unsafe.Pointer(linkPath)), 1)
	return comError("IPersistFile.Save", result)
}
