//go:build windows

// KS Client licensing terms are in LICENSE and LICENSE.MIT.
package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"syscall"
	"unsafe"
)

type adapterLUID struct {
	Low  uint32
	High int32
}

// DXGI_ADAPTER_DESC1. Video memory fields are SIZE_T, including on 64-bit Windows.
type adapterDescription struct {
	Name                                [128]uint16
	Vendor, Device, Subsystem, Revision uint32
	Video, System, Shared               uintptr
	LUID                                adapterLUID
	Flags                               uint32
}

type graphicsAdapter struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	LUID string `json:"luid"`
	Kind string `json:"kind"`
}

type graphicsInterface struct{ methods *[13]uintptr }

func (obj *graphicsInterface) release() {
	syscall.SyscallN(obj.methods[2], uintptr(unsafe.Pointer(obj)))
}

func openGraphicsFactory(library, entry string, iid syscall.GUID) *graphicsInterface {
	system := os.Getenv("SystemRoot")
	if !filepath.IsAbs(system) {
		return nil
	}
	dll := syscall.NewLazyDLL(filepath.Join(system, "System32", library))
	proc := dll.NewProc(entry)
	if proc.Find() != nil {
		return nil
	}
	var obj *graphicsInterface
	hr, _, _ := proc.Call(uintptr(unsafe.Pointer(&iid)), uintptr(unsafe.Pointer(&obj)))
	if int32(hr) < 0 {
		return nil
	}
	return obj
}

// Older versions of Windows lack DXCore. Keep the hardware name in that case.
func (core *graphicsInterface) kind(id adapterLUID) string {
	if core == nil {
		return ""
	}
	iid := syscall.GUID{Data1: 0xf0db4c7f, Data2: 0xfe5a, Data3: 0x42a2, Data4: [8]byte{0xbd, 0x62, 0xf2, 0xa6, 0xcf, 0x6f, 0xc8, 0x3e}}
	var adapter *graphicsInterface
	// IDXCoreAdapterFactory::GetAdapterByLuid
	hr, _, _ := syscall.SyscallN(core.methods[4], uintptr(unsafe.Pointer(core)), uintptr(unsafe.Pointer(&id)), uintptr(unsafe.Pointer(&iid)), uintptr(unsafe.Pointer(&adapter)))
	if int32(hr) < 0 || adapter == nil {
		return ""
	}
	defer adapter.release()
	// IDXCoreAdapter::GetProperty(DXCoreAdapterProperty::IsIntegrated)
	var integrated byte
	hr, _, _ = syscall.SyscallN(adapter.methods[6], uintptr(unsafe.Pointer(adapter)), 12, 1, uintptr(unsafe.Pointer(&integrated)))
	if int32(hr) < 0 {
		return ""
	}
	if integrated != 0 {
		return "integrated"
	}
	return "dedicated"
}

func graphicsAdapters() []graphicsAdapter {
	result := []graphicsAdapter{}
	dxgi := openGraphicsFactory("dxgi.dll", "CreateDXGIFactory1", syscall.GUID{Data1: 0x770aae78, Data2: 0xf26f, Data3: 0x4dba, Data4: [8]byte{0xa8, 0x29, 0x25, 0x3c, 0x83, 0xd1, 0xb3, 0x87}})
	if dxgi == nil {
		return result
	}
	defer dxgi.release()
	core := openGraphicsFactory("dxcore.dll", "DXCoreCreateAdapterFactory", syscall.GUID{Data1: 0x78ee5945, Data2: 0xc36e, Data3: 0x4b13, Data4: [8]byte{0xa6, 0x69, 0x00, 0x5d, 0xd1, 0x1c, 0x0f, 0x06}})
	if core != nil {
		defer core.release()
	}
	seen := map[string]int{}
	for index := uintptr(0); index < 32; index++ {
		var adapter *graphicsInterface
		// IDXGIFactory1::EnumAdapters1, then IDXGIAdapter1::GetDesc1.
		hr, _, _ := syscall.SyscallN(dxgi.methods[12], uintptr(unsafe.Pointer(dxgi)), index, uintptr(unsafe.Pointer(&adapter)))
		if int32(hr) < 0 || adapter == nil {
			break
		}
		var desc adapterDescription
		hr, _, _ = syscall.SyscallN(adapter.methods[10], uintptr(unsafe.Pointer(adapter)), uintptr(unsafe.Pointer(&desc)))
		adapter.release()
		if int32(hr) < 0 || desc.Flags&3 != 0 {
			continue
		} // Remote or software device.
		// LUIDs change on reboot. Store a hardware key and resolve it again on launch.
		key := fmt.Sprintf("%04x-%04x-%08x-%02x", desc.Vendor, desc.Device, desc.Subsystem, desc.Revision)
		seen[key]++
		result = append(result, graphicsAdapter{
			ID: fmt.Sprintf("%s-%d", key, seen[key]), Name: syscall.UTF16ToString(desc.Name[:]),
			LUID: fmt.Sprintf("%d,%d", desc.LUID.High, desc.LUID.Low), Kind: core.kind(desc.LUID),
		})
	}
	return result
}

func printGraphicsAdapters() {
	_ = json.NewEncoder(os.Stdout).Encode(graphicsAdapters())
}
