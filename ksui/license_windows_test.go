//go:build windows

package ksui

import (
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestLicenseVersionAndAcceptanceScope(t *testing.T) {
	files := map[string]string{
		LicenseMetadata: `{"version":"1.0","status":"draft"}`,
		"LICENSE":       "# KS CLIENT\n**License Version: 1.0**\nComplete agreement",
	}
	read := func(name string) (io.ReadCloser, error) {
		value, found := files[name]
		if !found {
			return nil, os.ErrNotExist
		}
		return io.NopCloser(strings.NewReader(value)), nil
	}
	terms, err := ParseLicense(read)
	if err != nil {
		t.Fatal(err)
	}
	profile := t.TempDir()
	if terms.Accepted(profile) {
		t.Fatal("fresh profile is accepted")
	}
	target := terms.acceptancePath(profile)
	if err := os.MkdirAll(filepath.Dir(target), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(target, []byte(terms.marker()), 0600); err != nil {
		t.Fatal(err)
	}
	accepted, err := terms.EnsureAccepted(profile)
	if err != nil || !accepted {
		t.Fatalf("same license should be accepted without a dialog: %v", err)
	}
	if same := (LicenseTerms{Version: "1.1", Status: "draft"}).Accepted(profile); same {
		t.Fatal("a materially different license inherited acceptance")
	}
	if same := (LicenseTerms{Version: "1.0", Status: "approved"}).Accepted(profile); same {
		t.Fatal("a draft granted acceptance of the approved terms")
	}
	files[LicenseMetadata] = `{"version":"1.1","status":"draft"}`
	if _, err := ParseLicense(read); err == nil {
		t.Fatal("mismatched version was accepted")
	}
	delete(files, "LICENSE")
	if _, err := ParseLicense(read); err == nil {
		t.Fatal("missing license was accepted")
	}
}
