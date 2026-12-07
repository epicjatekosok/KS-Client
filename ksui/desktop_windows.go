//go:build windows

package ksui

import (
	"fmt"
	"runtime"
	"syscall"
	"unsafe"
)

var (
	desktopFolderID = syscall.GUID{Data1: 0xb4bfcc3a, Data2: 0xdb2c, Data3: 0x424c, Data4: [8]byte{0xb0, 0x29, 0x7f, 0xe9, 0x9a, 0x87, 0xc6, 0x41}}
	knownFolderPath = syscall.NewLazyDLL("shell32.dll").NewProc("SHGetKnownFolderPath")
	folderCOM       = syscall.NewLazyDLL("ole32.dll")
	folderCOMInit   = folderCOM.NewProc("CoInitializeEx")
	folderCOMDone   = folderCOM.NewProc("CoUninitialize")
	folderCOMFree   = folderCOM.NewProc("CoTaskMemFree")
)

// DesktopDirectory returns the current user's desktop, including redirection.
func DesktopDirectory() (string, error) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	result, _, _ := folderCOMInit.Call(0, 2) // COINIT_APARTMENTTHREADED
	if int32(result) >= 0 {
		defer folderCOMDone.Call()
	} else if uint32(result) != 0x80010106 { // An existing COM apartment is usable.
		return "", fmt.Errorf("initializing COM for Desktop (HRESULT 0x%08x)", uint32(result))
	}

	var path *uint16
	// KF_FLAG_DONT_VERIFY allows resolving the directory before it is created.
	result, _, _ = knownFolderPath.Call(uintptr(unsafe.Pointer(&desktopFolderID)), 0x4000, 0, uintptr(unsafe.Pointer(&path)))
	if path != nil {
		defer folderCOMFree.Call(uintptr(unsafe.Pointer(path)))
	}
	if int32(result) < 0 || path == nil {
		return "", fmt.Errorf("resolving the Windows Desktop (HRESULT 0x%08x)", uint32(result))
	}
	length := 0
	for *(*uint16)(unsafe.Add(unsafe.Pointer(path), length*2)) != 0 {
		length++
	}
	if length == 0 {
		return "", fmt.Errorf("Windows returned an empty Desktop path")
	}
	return syscall.UTF16ToString(unsafe.Slice(path, length)), nil
}
