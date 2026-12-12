//go:build windows
package main

import (
 "context"
 "errors"
 "net/http/httptest"
 "time"
 "crypto/sha256"
 "fmt"
 "net/http"
 "os"
 "path/filepath"
 "strings"
 "syscall"
 "testing"
)

func TestMain(m *testing.M) {
 if marker:=os.Getenv("KS_TEST_STARTUP_HANDOFF_PATH");marker!=""{
  if err:=os.WriteFile(marker,[]byte(strings.Join(os.Args[1:],"\n")),0600);err!=nil{os.Exit(2)}
  for deadline:=time.Now().Add(10*time.Second);time.Now().Before(deadline);time.Sleep(20*time.Millisecond){
   if _,err:=os.Stat(marker+".done");err==nil{os.Exit(0)}
  }
  os.Exit(3)
 }
 os.Exit(m.Run())
}
func makeAsset(tag string)updateAsset{
 v,ok:=parseVersion(tag)
 if !ok{panic("invalid test release: "+tag)}
 name:="KS-Client-"+strings.TrimPrefix(tag,"v")+"-Setup.exe"
 if v.track=="stable"{name="KS-Client-"+strings.TrimPrefix(tag,"v")+"-Setup.exe"}
 if v.track!="stable"{
  base:=strings.TrimSuffix(strings.TrimPrefix(tag,"v"),"-"+v.track)
  name="KS-Client-"+v.track+"-"+base+"-Setup.exe"
 }
 return updateAsset{Name:name,Size:422370816,Digest:"sha256:"+strings.Repeat("a",64),
   URL:"https://github.com/"+updateRepo+"/releases/download/"+tag+"/"+name,State:"uploaded"}
}
func TestVersionComparison(t *testing.T){
 alpha,_:=parseVersion("v1.1.23-alpha")
 beta,_:=parseVersion("v1.0.0-beta")
 betaNext,_:=parseVersion("v1.0.1-beta")
 stable,_:=parseVersion("v1.0.0")
 if compareVersion(alpha,beta)>=0 {t.Fatal("alpha 1.1.23 must upgrade to beta 1.0.0")}
 if compareVersion(beta,betaNext)>=0 || compareVersion(betaNext,stable)>=0 {t.Fatal("beta and stable precedence broken")}
 for _,tag:=range []string{"v1.1.23-alpha-evil","v1.1.19-rc1","1.0.0-beta","v1.0.0-","v0.0.0-preview"}{
  if _,ok:=parseVersion(tag);ok{t.Fatalf("accepted invalid version: %s",tag)}
 }
}
func TestPublicAssetPinning(t *testing.T){
 a:=makeAsset("v1.0.1-beta")
 if !validUpdateAsset(a,"v1.0.1-beta"){t.Fatal("valid public beta asset rejected")}
 a.URL="https://example.net/bad.exe"
 if validUpdateAsset(a,"v1.0.1-beta"){t.Fatal("external asset host accepted")}
 a=makeAsset("v1.0.1-beta");a.Digest="sha256:unverified"
 if validUpdateAsset(a,"v1.0.1-beta"){t.Fatal("missing digest accepted")}
 a=makeAsset("v1.0.1-beta");a.Size=updateMaxBytes+1
 if validUpdateAsset(a,"v1.0.1-beta"){t.Fatal("oversized executable accepted")}
}
func TestUpdateChannels(t *testing.T){
 current,ok:=parseVersion("v"+version+"-"+releaseTrack)
 if !ok{t.Fatal("invalid current launcher version")}
 nextBeta:=fmt.Sprintf("v%d.%d.%d-beta",current.major,current.minor,current.patch+1)
 releases:=[]updateRelease{
  {Tag:"v1.1.24-alpha",Prerelease:true,Assets:[]updateAsset{makeAsset("v1.1.24-alpha")}},
  {Tag:nextBeta,Prerelease:true,Assets:[]updateAsset{makeAsset(nextBeta)}},
  {Tag:"v1.0.0",Prerelease:false,Assets:[]updateAsset{makeAsset("v1.0.0")}},
 }
 for _,channel:=range []string{"alpha","beta","stable"}{
  choice,ok:=chooseUpdate(releases,channel)
  if !ok||choice.release.Tag!="v1.0.0"{t.Fatalf("%s channel must prefer verified stable: %+v",channel,choice)}
 }
 choice,ok:=chooseUpdate(releases[:2],"alpha")
 if !ok||choice.release.Tag!=nextBeta{t.Fatal("alpha channel should include promoted beta")}
 choice,ok=chooseUpdate(releases[:2],"beta")
 if !ok||choice.release.Tag!=nextBeta{t.Fatal("beta channel should prefer beta, excluding old alpha")}
 if _,ok=chooseUpdate(releases[:2],"stable");ok{t.Fatal("stable channel accepted beta/alpha")}
 if _,ok=chooseUpdate(releases[:1],"beta");ok{t.Fatal("beta channel accepted legacy alpha bridge")}
}
func TestNoCurrentVersionOffered(t *testing.T){
 currentTag:="v"+version+"-"+releaseTrack
 current:=makeAsset(currentTag)
 if _,ok:=chooseUpdate([]updateRelease{{Tag:currentTag,Prerelease:true,Assets:[]updateAsset{current}}},"beta");ok{
  t.Fatal("updater must not offer the already installed beta")
 }
}
func TestNoUnverifiedDownloads(t *testing.T){
 tag:="v"+version
 a:=makeAsset(tag);a.State="not_uploaded"
 if _,ok:=chooseUpdate([]updateRelease{{Tag:tag,Assets:[]updateAsset{a}}},"beta");ok {t.Fatal("unverified asset offered")}
}

func TestUpdateRedirectsUseReleaseHosts(t *testing.T) {
	check := updateHTTP().CheckRedirect
	for _, url := range []string{"https://release-assets.githubusercontent.com/download", "https://objects.githubusercontent.com/download"} {
		req, err := http.NewRequest(http.MethodGet, url, nil)
		if err != nil || check(req, nil) != nil {
			t.Fatalf("GitHub release redirect rejected: %s (%v)", url, err)
		}
	}
	for _, url := range []string{"https://raw.githubusercontent.com/user/repo/file", "http://github.com/download", "https://github.com:444/download"} {
		req, err := http.NewRequest(http.MethodGet, url, nil)
		if err != nil || check(req, nil) == nil {
			t.Fatalf("unexpected release redirect accepted: %s (%v)", url, err)
		}
	}
}

func TestStartVerifiedUpdateChecksAndOpensExecutable(t *testing.T) {
	self, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	content, err := os.ReadFile(self)
	if err != nil {
		t.Fatal(err)
	}
	dir := t.TempDir()
	setup := filepath.Join(dir, "Setup.exe")
	if err := os.WriteFile(setup, content, 0600); err != nil {
		t.Fatal(err)
	}
	asset := updateAsset{Size: int64(len(content)), Digest: "sha256:" + strings.Repeat("0", 64)}
	if _, err := startVerifiedUpdate(setup, dir, asset, false); err == nil {
		t.Fatal("an installer with the wrong digest started")
	}
	// This test executable exits when it receives the setup argument.
	asset.Digest = fmt.Sprintf("sha256:%x", sha256.Sum256(content))
	cmd, err := startVerifiedUpdate(setup, dir, asset, false)
	if err != nil {
		t.Fatalf("verified installer could not start: %v", err)
	}
	_ = cmd.Wait()
}

func TestUpdateOriginSurvivesCacheRename(t *testing.T) {
  dir:=t.TempDir()
  staged:=filepath.Join(dir,"download.part")
  cached:=filepath.Join(dir,"Setup.exe")
  if err:=os.WriteFile(staged,[]byte("fixture"),0600);err!=nil { t.Fatal(err) }
  source:=makeAsset("v1.0.70-beta").URL
  if err:=markUpdateOrigin(staged,source);err!=nil { t.Fatal(err) }
  if err:=os.Rename(staged,cached);err!=nil { t.Fatal(err) }
  data,err:=os.ReadFile(cached+":Zone.Identifier")
  if err!=nil || !strings.Contains(string(data),"ZoneId=3\r\nHostUrl="+source) {
    t.Fatalf("download origin was lost: %q, %v",data,err)
  }
}

func TestMatchCancelsPrefetch(t *testing.T) {
 t.Setenv("LOCALAPPDATA",t.TempDir())
 ctx,cancel:=context.WithTimeout(context.Background(),5*time.Second)
 defer cancel()
 server:=httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter,r *http.Request){
  w.WriteHeader(http.StatusOK)
  _,_=w.Write([]byte("MZ"))
  w.(http.Flusher).Flush()
  <-r.Context().Done()
 }))
 defer server.Close()
 choice:=updateChoice{release:updateRelease{Tag:"v-test"},asset:updateAsset{Name:"installer.exe",URL:server.URL,Size:1000}}
 _,err:=downloadUpdate(ctx,choice,func(int64,int64){cancel()})
 if !errors.Is(err,context.Canceled){t.Fatalf("expected cancelled transfer, got %v",err)}
 entries,err:=os.ReadDir(filepath.Dir(updateCachePath(choice)))
 if err!=nil || len(entries)!=0{t.Fatalf("partial cache after match started: %v %v",entries,err)}
}

func TestStartupUpdateLockExcludesAnotherLaunch(t *testing.T) {
 t.Setenv("LOCALAPPDATA",t.TempDir())
 target:=t.TempDir()
 handle,err:=lockStartupUpdate(target)
 if err!=nil{t.Fatal(err)}
 defer func(){if handle!=0{syscall.CloseHandle(handle)}}()
 if got,err:=lockStartupUpdate(target);!errors.Is(err,syscall.Errno(32)){
  if err==nil{syscall.CloseHandle(got)}
  t.Fatalf("another startup acquired the same installation lock: %v",err)
 }
 syscall.CloseHandle(handle)
 handle,err=lockStartupUpdate(target)
 if err!=nil{t.Fatal("installation lock did not release:",err)}
}

func TestVerifiedStartupSetupInheritsTheUpdateLock(t *testing.T) {
 t.Setenv("LOCALAPPDATA",t.TempDir())
 target:=t.TempDir()
 lock,err:=lockStartupUpdate(target)
 if err!=nil{t.Fatal(err)}
 defer func(){if lock!=0{syscall.CloseHandle(lock)}}()
 self,err:=os.Executable()
 if err!=nil{t.Fatal(err)}
 binary,err:=os.ReadFile(self)
 if err!=nil{t.Fatal(err)}
 setup:=filepath.Join(target,"TestSetup.exe")
 if err=os.WriteFile(setup,binary,0600);err!=nil{t.Fatal(err)}
 marker:=filepath.Join(target,"setup-args.txt")
 t.Setenv("KS_TEST_STARTUP_HANDOFF_PATH",marker)
 asset:=updateAsset{Size:int64(len(binary)),Digest:fmt.Sprintf("sha256:%x",sha256.Sum256(binary))}
 cmd,err:=startVerifiedSetup(setup,target,asset,true,os.Getpid(),lock)
 if err!=nil{t.Fatal(err)}
 defer func(){_ = cmd.Process.Kill();_ = cmd.Wait()}()
 syscall.CloseHandle(lock)
 lock=0
 var args []byte
 for deadline:=time.Now().Add(5*time.Second);time.Now().Before(deadline);time.Sleep(20*time.Millisecond){
  if args,err=os.ReadFile(marker);err==nil&&len(args)>0{break}
 }
 if !strings.Contains(string(args),fmt.Sprintf("--ks-update-wait-pid=%d",os.Getpid())){t.Fatalf("setup did not receive the verified handoff: %q",args)}
 if other,err:=lockStartupUpdate(target);!errors.Is(err,syscall.Errno(32)){
  if err==nil{syscall.CloseHandle(other)}
  t.Fatalf("another startup could enter while setup held the inherited lock: %v",err)
 }
 if err=os.WriteFile(marker+".done",nil,0600);err!=nil{t.Fatal(err)}
 if err=cmd.Wait();err!=nil{t.Fatal(err)}
}
