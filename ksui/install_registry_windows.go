//go:build windows

package ksui

import (
	"fmt"
	"strings"
	"syscall"
	"unsafe"
)

const uninstallRegistry = `Software\Microsoft\Windows\CurrentVersion\Uninstall\`

var (
	installRegistryDLL = syscall.NewLazyDLL("advapi32.dll")
	regCreateInstall   = installRegistryDLL.NewProc("RegCreateKeyExW")
	regSetInstall      = installRegistryDLL.NewProc("RegSetValueExW")
	regDeleteInstall   = installRegistryDLL.NewProc("RegDeleteKeyW")
)

func ReadInstallValue(name, value string) (string, error) {
	subkey, err := syscall.UTF16PtrFromString(uninstallRegistry + name)
	if err != nil {
		return "", err
	}
	field, err := syscall.UTF16PtrFromString(value)
	if err != nil {
		return "", err
	}
	var key syscall.Handle
	if err := syscall.RegOpenKeyEx(syscall.HKEY_CURRENT_USER, subkey, 0, syscall.KEY_QUERY_VALUE, &key); err != nil {
		return "", err
	}
	defer syscall.RegCloseKey(key)
	var size, kind uint32
	if err := syscall.RegQueryValueEx(key, field, nil, &kind, nil, &size); err != nil {
		return "", err
	}
	if kind != syscall.REG_SZ || size < 2 || size > 65536 || size%2 != 0 {
		return "", fmt.Errorf("invalid uninstall registry string")
	}
	buf := make([]uint16, size/2)
	if err := syscall.RegQueryValueEx(key, field, nil, &kind, (*byte)(unsafe.Pointer(&buf[0])), &size); err != nil {
		return "", err
	}
	if kind != syscall.REG_SZ || size < 2 || size%2 != 0 {
		return "", fmt.Errorf("uninstall registry value changed")
	}
	path := strings.TrimSpace(syscall.UTF16ToString(buf[:size/2]))
	if path == "" {
		return "", fmt.Errorf("empty uninstall registry value")
	}
	return path, nil
}

func WriteInstallRegistration(name string, fields [][2]string) error {
	subkey, err := syscall.UTF16PtrFromString(uninstallRegistry + name)
	if err != nil {
		return err
	}
	var key syscall.Handle
	result, _, _ := regCreateInstall.Call(syscall.HKEY_CURRENT_USER, uintptr(unsafe.Pointer(subkey)),
		0, 0, 0, syscall.KEY_SET_VALUE, 0, uintptr(unsafe.Pointer(&key)), 0)
	if result != 0 {
		return syscall.Errno(result)
	}
	defer syscall.RegCloseKey(key)
	for _, field := range fields {
		value, err := syscall.UTF16FromString(field[1])
		if err != nil {
			return err
		}
		if err := setInstallValue(key, field[0], syscall.REG_SZ, unsafe.Pointer(&value[0]), uintptr(len(value)*2)); err != nil {
			return err
		}
	}
	enabled := uint32(1)
	for _, flag := range []string{"NoModify", "NoRepair"} {
		if err := setInstallValue(key, flag, syscall.REG_DWORD, unsafe.Pointer(&enabled), unsafe.Sizeof(enabled)); err != nil {
			return err
		}
	}
	return nil
}

func setInstallValue(key syscall.Handle, name string, kind uintptr, data unsafe.Pointer, size uintptr) error {
	field, err := syscall.UTF16PtrFromString(name)
	if err != nil {
		return err
	}
	result, _, _ := regSetInstall.Call(uintptr(key), uintptr(unsafe.Pointer(field)), 0, kind, uintptr(data), size)
	if result != 0 {
		return fmt.Errorf("uninstall registry value %s: %w", name, syscall.Errno(result))
	}
	return nil
}

func DeleteInstallRegistration(name string) error {
	subkey, err := syscall.UTF16PtrFromString(uninstallRegistry + name)
	if err != nil {
		return err
	}
	result, _, _ := regDeleteInstall.Call(syscall.HKEY_CURRENT_USER, uintptr(unsafe.Pointer(subkey)))
	if result != 0 && result != uintptr(syscall.ERROR_FILE_NOT_FOUND) && result != uintptr(syscall.ERROR_PATH_NOT_FOUND) {
		return syscall.Errno(result)
	}
	return nil
}
