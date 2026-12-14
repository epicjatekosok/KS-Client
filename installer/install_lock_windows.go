//go:build windows

// KS Client licensing terms are in LICENSE and LICENSE.MIT.
package main

import (
	"errors"
	"fmt"
	"os"
	"syscall"
	"unsafe"
)

var errInstallInProgress = errors.New("another KS Client installer is already working in this folder")
var lockFileEx = syscall.NewLazyDLL("kernel32.dll").NewProc("LockFileEx")

// Paths to the same folder share this byte-range lock. Closing the handle
// releases it even on failure. Keep the empty file between installations
// so concurrent processes always lock the same file.
func lockInstallation(root *os.Root) (*os.File, error) {
	const (
		failImmediately = 0x1
		exclusive       = 0x2
		lockViolation   = syscall.Errno(33)
	)
	file, err := root.OpenFile(".ks-setup.lock", os.O_CREATE|os.O_RDWR, 0600)
	if err != nil {
		return nil, fmt.Errorf("could not open installation lock: %w", err)
	}
	var offset syscall.Overlapped
	result, _, callErr := lockFileEx.Call(file.Fd(), failImmediately|exclusive, 0, 1, 0, uintptr(unsafe.Pointer(&offset)))
	if result == 0 {
		_ = file.Close()
		if callErr == lockViolation {
			return nil, errInstallInProgress
		}
		return nil, fmt.Errorf("could not lock installation folder: %w", callErr)
	}
	return file, nil
}
