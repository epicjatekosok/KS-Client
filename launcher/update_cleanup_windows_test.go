//go:build windows

package main

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestPruneUpdateCache(t *testing.T) {
	root := t.TempDir()
	now := time.Now()
	old := "cache/v1.0.82-beta/"
	future := "cache/v1.0.86-beta/"
	files := []struct {
		name          string
		stale, remove bool
	}{
		{"worker-1234567890abcdefabcdef01.exe", true, true},
		{"worker-1234567890abcdefabcdef02.exe", false, false},
		{"worker-any.exe", true, false},
		{"update.startup.lock", true, false},
		{"cache/v1.1.24-alpha/KS-Client-alpha-1.1.24-Setup.exe", true, true},
		{old + "KS-Client-1.0.82-Setup.exe", false, true},
		{old + "KS-Client-beta-1.0.82-Setup.exe", true, true},
		{old + "KS-Client-beta-1.0.76-Setup.exe", true, false},
		{old + "download-foo.part", true, false},
		{old + "nested/KS-Client-1.0.82-Setup.exe", true, false},
		{"cache/junk/KS-Client-1.0.82-Setup.exe", true, false},
		{"cache/v1.0.85-beta/KS-Client-beta-1.0.85-Setup.exe", false, true},
		{future + "KS-Client-beta-1.0.86-Setup.exe", true, false},
		{future + "download-101.part", true, true},
		{future + "download-102.part", false, false},
		{"cache/v1.0.75/KS-Client-1.0.75-Setup.exe", true, false},
	}
	updates := filepath.Join(root, "Updates")
	want := 0
	for _, f := range files {
		path := filepath.Join(updates, f.name)
		if e := os.MkdirAll(filepath.Dir(path), 0700); e != nil {
			t.Fatal(e)
		}
		if e := os.WriteFile(path, []byte("ab"), 0600); e != nil {
			t.Fatal(e)
		}
		if f.stale {
			stamp := now.Add(-72 * time.Hour)
			if e := os.Chtimes(path, stamp, stamp); e != nil {
				t.Fatal(e)
			}
		}
		if f.remove {
			want++
		}
	}
	if n, _ := pruneUpdateCache(root, "invalid", now); n != 0 {
		t.Fatal("invalid tag")
	}
	n, b := pruneUpdateCache(root, "v1.0.85-beta", now)
	if n != want || b != int64(2*want) {
		t.Fatalf("removed %d files, %d bytes, want %d files", n, b, want)
	}
	for _, f := range files {
		_, e := os.Stat(filepath.Join(updates, f.name))
		if (f.remove && !os.IsNotExist(e)) || (!f.remove && e != nil) {
			t.Errorf("%s remove=%v stat=%v", f.name, f.remove, e)
		}
	}
	if n, _ := pruneUpdateCache(root, "v1.0.85-beta", now); n != 0 {
		t.Fatal("not idempotent")
	}
}

func TestPruneSkipsRedirect(t *testing.T) {
	root := t.TempDir()
	target := t.TempDir()
	f := filepath.Join(target, "KS-Client-beta-1.0.84-Setup.exe")
	if err := os.WriteFile(f, []byte("keep"), 0600); err != nil {
		t.Fatal(err)
	}
	cache := filepath.Join(root, "Updates", "cache")
	if err := os.MkdirAll(cache, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(target, filepath.Join(cache, "v1.0.84-beta")); err != nil {
		t.Skip(err)
	}
	if n, _ := pruneUpdateCache(root, "v1.0.85-beta", time.Now()); n != 0 {
		t.Fatal("followed redirect")
	}
	if _, err := os.Stat(f); err != nil {
		t.Fatal(err)
	}
}
