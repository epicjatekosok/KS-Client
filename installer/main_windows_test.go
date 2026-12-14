//go:build windows

package main

import (
 "archive/zip"
 "bytes"
 "encoding/json"
 "errors"
 "ksclient/ksui"
 "syscall"
 "strings"
 "os"
 "os/exec"
 "path/filepath"
 "testing"
)

func TestOfflinePayloadIncludesOnlyElectron(t *testing.T) {
  if len(archive) < 1024 { t.Fatal("empty installer embed") }
  r, err := zip.NewReader(bytes.NewReader(archive),int64(len(archive)))
  if err != nil { t.Fatal(err) }
  expected:=map[string]bool{
    "KS-Client.exe":false,
    "Uninstall-KS-Client.exe":false,
    "runtime/Electron/KSClientGame.exe":false,
    "runtime/Electron/resources/app/main.cjs":false,
  }
  for _, f:=range r.File {if strings.HasPrefix(f.Name,"runtime/CEF/"){t.Fatal("legacy runtime packaged")};if _,ok:=expected[f.Name];ok{expected[f.Name]=true}}
  for name,ok:=range expected {if !ok {t.Errorf("offline payload missing %s",name)}}
}

func TestInstallRejectsExternalJunction(t *testing.T) {
	local := t.TempDir()
	t.Setenv("LOCALAPPDATA", local)
	folder := filepath.Join(local, "Programs", "KS Client")
	if err := os.MkdirAll(folder, 0755); err != nil {
		t.Fatal(err)
	}
	external := t.TempDir()
	junction := filepath.Join(folder, "runtime")
	cmd := exec.Command("cmd.exe", "/c", "mklink", "/J", junction, external)
	if output, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("create junction: %v: %s", err, output)
	}
	t.Cleanup(func() { _ = os.Remove(junction) })

	staging := t.TempDir()
	stagedRuntime := filepath.Join(staging, "runtime")
	if err := os.MkdirAll(stagedRuntime, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(stagedRuntime, "payload"), []byte("fixture"), 0600); err != nil {
		t.Fatal(err)
	}
	root, err := openInstallRoot(folder)
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	if err := installFiles(staging, root); err == nil {
		t.Fatal("installer accepted a directory junction outside the installation")
	}
	if entries, err := os.ReadDir(external); err != nil || len(entries) != 0 {
		t.Fatalf("installer touched the external directory: %v, %v", entries, err)
	}
}

func TestExtractAndCopyOfflinePayload(t *testing.T) {
  // Uses the actual extractPayload/installFiles routines without touching the
  // Windows registry, user's existing installation or persistent browser data.
  local:=os.Getenv("LOCALAPPDATA")
  if local=="" {t.Skip("LOCALAPPDATA missing")}
  base:=filepath.Join(local,"Programs")
  if err:=os.MkdirAll(base,0700);err!=nil {t.Fatal(err)}
  dir,err:=os.MkdirTemp(base,"KS Client CI Smoke-")
  if err!=nil {t.Fatal(err)}
  defer os.RemoveAll(dir)
  root,err:=openInstallRoot(dir)
  if err!=nil {t.Fatal(err)}
  defer root.Close()
  stage:=t.TempDir()
  if err=extractPayload(stage);err!=nil {t.Fatal("cannot extract offline payload:",err)}
  if err=installFiles(stage,root);err!=nil {t.Fatal("cannot install offline payload:",err)}
  for _,rel:=range []string{"KS-Client.exe","runtime/Electron/KSClientGame.exe"} {
    info,err:=os.Stat(filepath.Join(dir,filepath.FromSlash(rel)))
    if err!=nil || info.Size()==0 {t.Errorf("installed runtime missing: %s: %v",rel,err)}
  }
  legacy:=filepath.Join(dir,"runtime","CEF")
  if err=os.MkdirAll(legacy,0755);err!=nil{t.Fatal(err)}
  if err=os.WriteFile(filepath.Join(legacy,"KS.Cef.Client.exe"),[]byte("legacy"),0600);err!=nil{t.Fatal(err)}
  // Exercise the in-place replacement path without needing the GUI.
  if err=installFiles(stage,root);err!=nil {t.Fatal("in-place upgrade failed:",err)}
  if _,err=os.Stat(legacy);!os.IsNotExist(err){t.Fatal("former runtime still installed")}
}


// Test the version DISPLAYED in Setup against the actual embedded ZIP.
// Include a synthetic later release to prove the UI has no hard-coded version.
func TestBundledVersionMatchesElectron(t *testing.T){
  got,err:=bundledVersion()
  if err!=nil{t.Fatal(err)}
  // Derive the expected version from the source package used to build the
  // verified offline archive, not a hard-coded previous release version.
  source,err:=os.ReadFile(filepath.Join("..","electron-app","package.json"))
  if err!=nil{t.Fatal(err)}
  var pkg struct{Version string `json:"version"`}
  if err:=json.Unmarshal(source,&pkg);err!=nil{t.Fatal(err)}
  if !strings.HasSuffix(pkg.Version,"-beta"){t.Fatalf("invalid source package version %q",pkg.Version)}
  expected:=strings.TrimSuffix(pkg.Version,"-beta")
  if got!=expected{t.Fatalf("built ZIP version = %q, source package version = %q",got,expected)}
}
func TestBundledVersionIsNotHardCoded(t *testing.T){
  makeBundle:=func(electron,cef string)[]byte{
    var buf bytes.Buffer
    writer:=zip.NewWriter(&buf)
    for _,pair:=range [][2]string{
      {"runtime/Electron/resources/app/package.json",`{"version":"`+electron+`"}`},
      {"runtime/Electron/ks-smoke-pass.json",`{"version":"`+cef+`"}`},
    } {
      file,err:=writer.Create(pair[0]);if err!=nil{t.Fatal(err)}
      if _,err=file.Write([]byte(pair[1]));err!=nil{t.Fatal(err)}
    }
    if err:=writer.Close();err!=nil{t.Fatal(err)}
    return buf.Bytes()
  }
  next:=makeBundle("9.8.7-beta","9.8.7")
  got,err:=bundledVersionFromArchive(next)
  if err!=nil||got!="9.8.7"{t.Fatalf("version not derived from package metadata: got %q, err %v",got,err)}
  if _,err:=bundledVersionFromArchive(makeBundle("9.8.7-beta","9.8.6"));err==nil{
    t.Fatal("mismatched Electron package and smoke versions must be rejected")
  }
  if _,err:=bundledVersionFromArchive(makeBundle("invalid-version","9.8.7"));err==nil{
    t.Fatal("malformed release version must be rejected")
  }
}

func TestDesktopDirectory(t *testing.T) {
  desktop,err:=ksui.DesktopDirectory()
  if err!=nil { t.Fatal(err) }
  output,err:=exec.Command("powershell.exe","-NoProfile","-NonInteractive","-Command",
    "[Environment]::GetFolderPath('DesktopDirectory', 'DoNotVerify')").Output()
  if err!=nil { t.Fatal(err) }
  want:=strings.TrimSpace(string(output))
  if want=="" || !strings.EqualFold(filepath.Clean(desktop),filepath.Clean(want)) {
    t.Fatalf("Desktop mismatch: got %q, Windows shell reports %q",desktop,want)
  }
}

func TestWindowsShortcut(t *testing.T) {
  target,err:=os.Executable()
  if err!=nil { t.Fatal(err) }
  link:=filepath.Join(t.TempDir(),"Start Menu", "KS Client – teszt.lnk")
  if err:=shortcut(target,link);err!=nil { t.Fatal(err) }
  contents,err:=os.ReadFile(link)
  if err!=nil { t.Fatal(err) }
  header:=[]byte{0x4c,0,0,0,0x01,0x14,0x02,0,0,0,0,0,0xc0,0,0,0,0,0,0,0x46}
  if !bytes.HasPrefix(contents,header) { t.Fatal("file is not a Windows Shell Link") }
  var utf16Name bytes.Buffer
  for _,unit:=range syscall.StringToUTF16(filepath.Base(target)) {
    if unit!=0 { utf16Name.WriteByte(byte(unit)); utf16Name.WriteByte(byte(unit>>8)) }
  }
  if !bytes.Contains(contents,utf16Name.Bytes()) { t.Fatal("shortcut target is missing") }
}

func TestInstalledAppsNativeRegistry(t *testing.T) {
  key:="KSClientCI-"+filepath.Base(t.TempDir())
  t.Cleanup(func(){ _=ksui.DeleteInstallRegistration(key) })
  dir:=t.TempDir()
  if err:=ksui.WriteInstallRegistration(key,[][2]string{{"InstallLocation",dir},{"DisplayName","KS Client Test"}});err!=nil {
    t.Fatal(err)
  }
  if path,err:=ksui.ReadInstallValue(key,"InstallLocation");err!=nil||path!=dir {
    t.Fatalf("registry round trip got %q with error %v",path,err)
  }
  if err:=ksui.DeleteInstallRegistration(key);err!=nil { t.Fatal(err) }
  if _,err:=ksui.ReadInstallValue(key,"InstallLocation");err==nil {
    t.Fatal("registry entry was not removed")
  }
}

func TestSetupLockExcludesAnotherWriter(t *testing.T) {
	folder := t.TempDir()
	first, err := os.OpenRoot(folder)
	if err != nil { t.Fatal(err) }
	defer first.Close()
	second, err := os.OpenRoot(folder)
	if err != nil { t.Fatal(err) }
	defer second.Close()

	lock, err := lockInstallation(first)
	if err != nil { t.Fatal(err) }
	defer lock.Close()
	unexpected, err := lockInstallation(second)
	if unexpected != nil { unexpected.Close() }
	if !errors.Is(err, errInstallInProgress) {
		t.Fatalf("concurrent setup must fail with busy, got %v", err)
	}
	if err = lock.Close(); err != nil { t.Fatal(err) }
	next, err := lockInstallation(second)
	if err != nil { t.Fatal(err) }
	next.Close()
}
