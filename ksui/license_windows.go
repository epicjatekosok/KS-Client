//go:build windows

// Project licensing terms and historical permissions are in LICENSE and LICENSE.MIT.
package ksui

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"unicode/utf8"
	"unsafe"
)

const LicenseMetadata = "runtime/Electron/resources/app/licensing.json"

type LicenseTerms struct {
	Version string
	Status  string
	Text    string
}

var licenseVersion = regexp.MustCompile(`^[0-9]{1,6}(\.[0-9]{1,6}){1,2}$`)

// ParseLicense is shared by the installer and the extracted Portable launcher.
func ParseLicense(read func(string) (io.ReadCloser, error)) (LicenseTerms, error) {
	readFile := func(name string, limit int64) ([]byte, error) {
		f, err := read(name)
		if err != nil {
			return nil, fmt.Errorf("read %s: %w", name, err)
		}
		defer f.Close()
		data, err := io.ReadAll(io.LimitReader(f, limit+1))
		if err == nil && (int64(len(data)) > limit || !utf8.Valid(data) || strings.ContainsRune(string(data), 0)) {
			err = fmt.Errorf("invalid %s", name)
		}
		return data, err
	}
	var terms LicenseTerms
	metadata, err := readFile(LicenseMetadata, 4096)
	if err != nil {
		return terms, err
	}
	if err = json.Unmarshal(metadata, &terms); err != nil {
		return terms, err
	}
	if !licenseVersion.MatchString(terms.Version) || (terms.Status != "draft" && terms.Status != "approved") {
		return terms, errors.New("invalid license version or status")
	}
	document, err := readFile("LICENSE", 65536)
	if err != nil {
		return terms, err
	}
	terms.Text = strings.TrimPrefix(string(document), "\ufeff")
	if !strings.HasPrefix(terms.Text, "# KS CLIENT") || !strings.Contains(terms.Text, "**License Version: "+terms.Version+"**") {
		return terms, errors.New("license text and metadata do not agree")
	}
	return terms, nil
}

func (l LicenseTerms) acceptancePath(profile string) string {
	return filepath.Join(profile, "LicenseAcceptance", l.Status+"-"+l.Version)
}

func (l LicenseTerms) marker() string {
	return "KS Client license " + l.Version + " (" + l.Status + ")\n"
}

func (l LicenseTerms) Accepted(profile string) bool {
	marker, err := os.ReadFile(l.acceptancePath(profile))
	return err == nil && string(marker) == l.marker()
}

// EnsureAccepted runs only at installation and normal launcher startup.
func (l LicenseTerms) EnsureAccepted(profile string) (bool, error) {
	if !filepath.IsAbs(profile) {
		return false, errors.New("LOCALAPPDATA is unavailable")
	}
	if l.Accepted(profile) {
		return true, nil
	}
	heading := "Review the KS Client license"
	if l.Status == "draft" {
		heading = "Draft license for local testing"
	}
	w := New("KS Client License", heading, "Read the complete agreement before choosing Accept or Decline.")
	w.Role = "LICENSE"
	w.Version = "License " + l.Version
	w.licenseText = l.Text
	w.ShowLog = false
	w.ShowProgress = false
	if err := w.Run(); err != nil || w.chosen != "accept" {
		return false, err
	}
	target := l.acceptancePath(profile)
	if err := os.MkdirAll(filepath.Dir(target), 0700); err != nil {
		return false, err
	}
	// A temporary file and atomic rename leave no valid marker on partial writes.
	file, err := os.CreateTemp(filepath.Dir(target), ".acceptance-*")
	if err != nil {
		return false, err
	}
	defer os.Remove(file.Name())
	_, err = io.WriteString(file, l.marker())
	closeErr := file.Close()
	if err != nil {
		return false, err
	}
	if closeErr != nil {
		return false, closeErr
	}
	if err = os.Rename(file.Name(), target); err != nil && !l.Accepted(profile) {
		return false, err
	}
	return true, nil
}

func (w *Window) createLicenseControls(parent, instance uintptr) error {
	const child = 0x40000000 | wsVisible | 0x10000 // WS_CHILD | WS_TABSTOP
	body := strings.ReplaceAll(strings.ReplaceAll(w.licenseText, "\r\n", "\n"), "\n", "\r\n")
	// WS_VSCROLL, ES_MULTILINE, ES_AUTOVSCROLL and ES_READONLY.
	w.licenseEdit, _, _ = create.Call(0x200, utf("EDIT"), utf(body), child|0x200000|0x844, 0, 0, 0, 0, parent, 100, instance, 0)
	w.acceptButton, _, _ = create.Call(0, utf("BUTTON"), utf("Accept"), child, 0, 0, 0, 0, parent, 101, instance, 0)
	w.declineButton, _, _ = create.Call(0, utf("BUTTON"), utf("Decline"), child, 0, 0, 0, 0, parent, 102, instance, 0)
	if w.licenseEdit == 0 || w.acceptButton == 0 || w.declineButton == 0 {
		return errors.New("could not display the complete license")
	}
	font, _, _ := getStockObject.Call(17) // DEFAULT_GUI_FONT
	for _, control := range []uintptr{w.licenseEdit, w.acceptButton, w.declineButton} {
		sendMessage.Call(control, 0x30, font, 1) // WM_SETFONT
	}
	w.layoutLicenseControls(parent)
	setFocus.Call(w.licenseEdit)
	return nil
}

func (w *Window) layoutLicenseControls(parent uintptr) {
	if w.licenseEdit == 0 {
		return
	}
	dpi, _, _ := getDpiForWindow.Call(parent)
	unit := func(n int32) int32 { return scale(dpi, n) }
	var bounds rect
	getClientRect.Call(parent, uintptr(unsafe.Pointer(&bounds)))
	left, top := unit(36), unit(215)
	bottom := max(top+unit(25), bounds.Bottom-unit(70))
	width := max(unit(180), bounds.Right-2*left)
	moveWindow.Call(w.licenseEdit, uintptr(left), uintptr(top), uintptr(width), uintptr(bottom-top), 1)
	for i, button := range []uintptr{w.acceptButton, w.declineButton} {
		x := left + int32(i)*unit(140)
		moveWindow.Call(button, uintptr(x), uintptr(bottom+unit(12)), uintptr(unit(122)), uintptr(unit(36)), 1)
	}
}
