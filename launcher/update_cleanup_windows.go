//go:build windows

package main

import (
	"os"
	"path/filepath"
	"regexp"
	"syscall"
	"time"
)

// Older launchers left a fresh worker and/or a full Setup in the per-user
// updater cache. Never recurse, traverse redirects or clear the profile.
var legacyWorker = regexp.MustCompile("^worker-[0-9a-f]{24}[.]exe$")
var partialUpdate = regexp.MustCompile("^download-[0-9]+[.]part$")

func cacheEntry(path string, directory bool) os.FileInfo {
	info, err := os.Lstat(path)
	if err != nil || info.IsDir() != directory || (!directory && !info.Mode().IsRegular()) {
		return nil
	}
	attrs, ok := info.Sys().(*syscall.Win32FileAttributeData)
	if !ok || attrs.FileAttributes&syscall.FILE_ATTRIBUTE_REPARSE_POINT != 0 {
		return nil
	}
	return info
}

func pruneUpdateCache(root, tag string, now time.Time) (count int, bytes int64) {
	installed, ok := parseVersion(tag)
	if !ok || !filepath.IsAbs(root) || cacheEntry(root, true) == nil {
		return
	}
	updates := filepath.Join(root, "Updates")
	if cacheEntry(updates, true) == nil {
		return
	}
	remove := func(path string, staleOnly bool) {
		info := cacheEntry(path, false)
		if info == nil || staleOnly && now.Sub(info.ModTime()) < 48*time.Hour {
			return
		}
		// A locked file can simply be retried on the next launch.
		if os.Remove(path) == nil {
			count++
			bytes += info.Size()
		}
	}
	workers, _ := os.ReadDir(updates)
	for _, f := range workers {
		if legacyWorker.MatchString(f.Name()) {
			remove(filepath.Join(updates, f.Name()), true)
		}
	}
	cache := filepath.Join(updates, "cache")
	if cacheEntry(cache, true) == nil {
		return
	}
	versions, _ := os.ReadDir(cache)
	for _, v := range versions {
		cached, valid := parseVersion(v.Name())
		dir := filepath.Join(cache, v.Name())
		if !valid || cacheEntry(dir, true) == nil {
			continue
		}
		files, err := os.ReadDir(dir)
		if err != nil {
			continue
		}
		obsolete := compareVersion(cached, installed) <= 0
		for _, f := range files {
			path := filepath.Join(dir, f.Name())
			if partialUpdate.MatchString(f.Name()) {
				remove(path, true)
			} else if obsolete && updateAssetNameMatches(f.Name(), cached) {
				remove(path, false)
			}
		}
		if obsolete && cacheEntry(dir, true) != nil {
			_ = os.Remove(dir)
		} // empty only
	}
	return
}

func cleanupInstalledUpdates() {
	tag := "v" + version
	if releaseTrack != "stable" {
		tag += "-" + releaseTrack
	}
	pruneUpdateCache(dataDir(), tag, time.Now())
}
