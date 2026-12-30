//go:build windows

// KS Client update manager. The trusted launcher owns the update network calls;
// the native host owns permission and timing for automatic installations.
package main

import (
 "bufio"
 "context"
 "crypto/sha256"
 "encoding/hex"
 "encoding/json"
 "errors"
 "fmt"
 "io"
 "net/http"
 "os"
 "os/exec"
 "path/filepath"
 "regexp"
 "strconv"
 "strings"
 "syscall"
 "time"
 "unsafe"
 "ksclient/ksui"
)

const updateRepo = "epicjatekosok/KS-Client-Updates"
const updateMaxBytes int64 = 950 * 1024 * 1024
var updateTag = regexp.MustCompile("^v([0-9]+)[.]([0-9]+)[.]([0-9]+)(-alpha|-beta)?$")
var digestPattern = regexp.MustCompile("^sha256:[0-9a-f]{64}$")

type updateAsset struct {
 Name string `json:"name"`
 Size int64 `json:"size"`
 Digest string `json:"digest"`
 URL string `json:"browser_download_url"`
 State string `json:"state"`
}
type updateRelease struct {
 Tag string `json:"tag_name"`
 Name string `json:"name"`
 Body string `json:"body"`
 Draft bool `json:"draft"`
 Prerelease bool `json:"prerelease"`
 Assets []updateAsset `json:"assets"`
}
type updateChoice struct {
 release updateRelease
 asset updateAsset
 cached bool
}
type versionParts struct {major,minor,patch int; track string}
func parseVersion(s string)(versionParts,bool){
 m:=updateTag.FindStringSubmatch(s)
 if m==nil{return versionParts{},false}
 a,e:=strconv.Atoi(m[1]);if e!=nil{return versionParts{},false}
 b,e:=strconv.Atoi(m[2]);if e!=nil{return versionParts{},false}
 c,e:=strconv.Atoi(m[3]);if e!=nil{return versionParts{},false}
 track:=strings.TrimPrefix(m[4],"-")
 if track==""{track="stable"}
 return versionParts{a,b,c,track},true
}
func trackPriority(track string)int{
 switch track{
 case "alpha":return 0
 case "beta":return 1
 case "stable":return 2
 }
 return -1
}
// Alpha 1.1.23 -> Beta 1.0.0 is a product-track promotion,
// intentionally NOT numerical semver ordering. Within one track the
// version numbers use conventional major/minor/patch ordering.
func compareVersion(a,b versionParts)int{
 if x,y:=trackPriority(a.track),trackPriority(b.track);x!=y {
  if x>y{return 1};return -1
 }
 for i,v:=range []int{a.major,a.minor,a.patch}{
  w:=[]int{b.major,b.minor,b.patch}[i]
  if v>w{return 1};if v<w{return -1}
 }
 return 0
}
// Existing installations may still pass the old release channel.
// A stable launcher follows stable releases even before the first UI save.
func updateChannel(channel string)string {
 if releaseTrack=="stable"{return "stable"}
 switch channel{
 case "alpha","beta","stable":return channel
 default:return releaseTrack
 }
}
func updateAssetNameMatches(name string,parsed versionParts)bool{
 full:=fmt.Sprintf("%d.%d.%d",parsed.major,parsed.minor,parsed.patch)
 // Older updaters require the channel prefix. 1.0.82 also shipped without it.
 return name=="KS-Client-"+full+"-Setup.exe" || (parsed.track!="stable" && name=="KS-Client-"+parsed.track+"-"+full+"-Setup.exe")
}
func validUpdateAsset(asset updateAsset, tag string)bool{
 parsed,ok:=parseVersion(tag)
 if !ok{return false}
 if !updateAssetNameMatches(asset.Name,parsed)||asset.State!="uploaded"||asset.Size<1000000||asset.Size>updateMaxBytes{return false}
 if !digestPattern.MatchString(strings.ToLower(asset.Digest)){return false}
 expectedURL:="https://github.com/"+updateRepo+"/releases/download/"+tag+"/"+asset.Name
 return asset.URL==expectedURL
}
func chooseUpdate(releases []updateRelease,channel string)(updateChoice,bool){
 return chooseForVersion(releases,updateChannel(channel),version,releaseTrack)
}
func chooseForVersion(releases []updateRelease,channel,version,releaseTrack string)(updateChoice,bool){
 tag:="v"+version
 if releaseTrack!="stable"{tag+="-"+releaseTrack}
 current,valid:=parseVersion(tag)
 if !valid{return updateChoice{},false}
 var best updateChoice
 var bestVer versionParts
 found:=false
 for _,release:=range releases{
  v,ok:=parseVersion(release.Tag)
  if !ok||release.Draft||release.Prerelease!=(v.track!="stable"){continue}
  if channel=="stable"&&v.track!="stable"{continue}
  if channel=="beta"&&v.track=="alpha"{continue}
  if compareVersion(v,current)<=0{continue}
  for _,asset:=range release.Assets{
   if !validUpdateAsset(asset,release.Tag){continue}
   if !found||compareVersion(v,bestVer)>0 {
    best=updateChoice{release:release,asset:asset};bestVer=v;found=true
   }
  }
 }
 return best,found
}
// Keep a bounded HTTP timeout, but do not let the UI's subprocess deadline
// kill a still-working GitHub lookup. A normal update check makes at most
// two short requests and never downloads release binaries.
func updateHTTP() *http.Client {
	return &http.Client{
		Timeout: 18 * time.Second,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if len(via) > 8 || req.URL.Scheme != "https" || req.URL.User != nil ||
				(req.URL.Port() != "" && req.URL.Port() != "443") {
				return errors.New("insecure release redirect")
			}
			switch strings.ToLower(req.URL.Hostname()) {
			case "github.com", "api.github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com":
				return nil
			default:
				return errors.New("update redirect outside trusted GitHub release hosts")
			}
		},
	}
}
func releaseFeed(ctx context.Context,client *http.Client)([]updateRelease,error){
 // This lists enough recent releases for all supported channels without
 // fetching the large historical feed. GitHub API responses are untrusted:
 // chooseUpdate/validUpdateAsset still enforce exact names, digests and URLs.
 endpoint:="https://api.github.com/repos/"+updateRepo+"/releases?per_page=20"
 request,e:=http.NewRequestWithContext(ctx,"GET",endpoint,nil);if e!=nil{return nil,e}
 request.Header.Set("Accept","application/vnd.github+json")
 request.Header.Set("User-Agent","KS-Client-Updater/"+releaseTrack+"-"+version)
 request.Header.Set("X-GitHub-Api-Version","2022-11-28")
 response,e:=client.Do(request);if e!=nil{return nil,e}
 defer response.Body.Close()
 if response.StatusCode!=200{
  if response.StatusCode==404{return nil,errors.New("The public KS-Client-Updates release feed was not found; open the Releases page to check manually.")}
  if response.StatusCode==403||response.StatusCode==429{return nil,errors.New("GitHub limited update checks; use Open GitHub Releases or try again later.")}
  return nil,fmt.Errorf("GitHub update lookup HTTP %d; use Open GitHub Releases if needed",response.StatusCode)
 }
 var releases []updateRelease
 if e=json.NewDecoder(io.LimitReader(response.Body,3*1024*1024)).Decode(&releases);e!=nil{return nil,e}
 return releases,nil
}
func getUpdates(ctx context.Context)(updateChoice,bool,error){
 client:=updateHTTP()
 releases,err:=releaseFeed(ctx,client)
 if err!=nil{
  // Retry only transient network errors, not 403/404 or a malformed feed.
  // The entire retry is limited to less than the Electron caller's timeout.
  var networkError interface{Timeout()bool}
  if errors.As(err,&networkError)||errors.Is(err,io.EOF) {
   time.Sleep(350*time.Millisecond)
   releases,err=releaseFeed(ctx,client)
  }
 }
 if err!=nil{
  var networkError interface{Timeout()bool}
  if errors.As(err,&networkError) {
   return updateChoice{},false,errors.New("GitHub did not respond in time. Check your internet connection or use Open GitHub Releases. You can retry without restarting KS Client.")
  }
  return updateChoice{},false,err
 }
 choice,found:=chooseUpdate(releases,updateChannel(updateMode))
 return choice,found,nil
}
// updateMode is set from the launcher argument, never directly from web content.
var updateMode=releaseTrack
func updateCachePath(choice updateChoice)string{
 dir:=filepath.Join(dataDir(),"Updates","cache",choice.release.Tag)
 return filepath.Join(dir,choice.asset.Name)
}
func verifyCachedFile(file *os.File, asset updateAsset) error {
	info, err := file.Stat()
	if err != nil {
		return err
	}
	if !info.Mode().IsRegular() || info.Size() != asset.Size {
		return errors.New("cached installer size or file type changed")
	}
	hash := sha256.New()
	if _, err = io.Copy(hash, file); err != nil {
		return err
	}
	if "sha256:"+hex.EncodeToString(hash.Sum(nil)) != strings.ToLower(asset.Digest) {
		return errors.New("cached installer SHA256 integrity verification failed")
	}
	return nil
}
func validCached(choice updateChoice) bool {
	file, err := os.Open(updateCachePath(choice))
	if err != nil {
		return false
	}
	defer file.Close()
	return verifyCachedFile(file, choice.asset) == nil
}

// Hold a read-only Windows handle without write or delete sharing until
// CreateProcess has opened the same file. A digest check on a closed handle
// leaves a window where the cache entry can be replaced before execution.
func startVerifiedUpdate(setup, target string, asset updateAsset, automatic bool) (*exec.Cmd, error) {
	return startVerifiedSetup(setup,target,asset,automatic,0,0)
}

func startVerifiedSetup(setup, target string, asset updateAsset, automatic bool, waitPID int, startupLock syscall.Handle) (*exec.Cmd, error) {
	filePath, err := syscall.UTF16PtrFromString(setup)
	if err != nil {
		return nil, err
	}
	handle, err := syscall.CreateFile(filePath, syscall.GENERIC_READ, syscall.FILE_SHARE_READ,
		nil, syscall.OPEN_EXISTING, syscall.FILE_FLAG_OPEN_REPARSE_POINT, 0)
	if err != nil {
		return nil, err
	}
	file := os.NewFile(uintptr(handle), setup)
	defer file.Close()
	if err = verifyCachedFile(file, asset); err != nil {
		return nil, err
	}
	// Only automatic upgrades use the Inno progress UI. The registry,
	// never a command-line /DIR override, determines the destination.
	var args []string
	if automatic {
		args = append(args, "/SILENT", "/SP-", "/NORESTART", "/KSUPDATE=1", "/KSTARGET="+target)
	}
	if waitPID>0 {args=append(args,"--ks-update-wait-pid="+strconv.Itoa(waitPID))}
	cmd := exec.Command(setup, args...)
	cmd.Dir = filepath.Dir(setup)
	if startupLock!=0{cmd.SysProcAttr=&syscall.SysProcAttr{AdditionalInheritedHandles:[]syscall.Handle{startupLock}}}
	if err = cmd.Start(); err != nil {
		return nil, err
	}
	return cmd, nil
}
func downloadUpdate(ctx context.Context,choice updateChoice,progress func(int64,int64)) (string,error){
 dest:=updateCachePath(choice)
 if validCached(choice){
  if err:=markUpdateOrigin(dest,choice.asset.URL);err!=nil{return "",err}
  if progress!=nil{progress(choice.asset.Size,choice.asset.Size)}
  return dest,nil
 }
 if e:=os.MkdirAll(filepath.Dir(dest),0700);e!=nil{return "",e}
 client:=updateHTTP();client.Timeout=30*time.Minute
 request,e:=http.NewRequestWithContext(ctx,"GET",choice.asset.URL,nil);if e!=nil{return "",e}
 request.Header.Set("User-Agent","KS-Client-Updater/"+releaseTrack+"-"+version)
 response,e:=client.Do(request);if e!=nil{return "",e};defer response.Body.Close()
 if response.StatusCode!=200{return "",fmt.Errorf("update download HTTP %d",response.StatusCode)}
 if response.ContentLength>=0 && response.ContentLength!=choice.asset.Size{
  return "",errors.New("update Content-Length differs from the release asset size")
 }
 // Prefetch and a manual install can overlap. Each owns its staging file.
 out,e:=os.CreateTemp(filepath.Dir(dest),"download-*.part");if e!=nil{return "",e}
 temp:=out.Name()
 defer func(){out.Close();os.Remove(temp)}()
 h:=sha256.New()
 total:=int64(0)
 buf:=make([]byte,256*1024)
 for {
  n,err:=response.Body.Read(buf)
  if n>0{
   total+=int64(n)
   if total>choice.asset.Size{return "",errors.New("update exceeds release asset size")}
   if _,e=out.Write(buf[:n]);e!=nil{return "",e}
   h.Write(buf[:n])
   if progress!=nil{progress(total,choice.asset.Size)}
  }
  if err==io.EOF{break}
  if err!=nil{return "",err}
 }
 if total!=choice.asset.Size{return "",fmt.Errorf("downloaded size mismatch: got %d expected %d",total,choice.asset.Size)}
 if "sha256:"+hex.EncodeToString(h.Sum(nil))!=strings.ToLower(choice.asset.Digest){return "",errors.New("update SHA256 integrity verification failed")}
 if e=out.Sync();e!=nil{return "",e}
 if e=out.Close();e!=nil{return "",e}
 magic,e:=os.Open(temp);if e!=nil{return "",e}
 first:=make([]byte,2);_,e=io.ReadFull(magic,first);magic.Close()
 if e!=nil||string(first)!="MZ"{return "",errors.New("downloaded installer is not a Windows executable")}
 if e=markUpdateOrigin(temp,choice.asset.URL);e!=nil{return "",e}
 if e=os.Rename(temp,dest);e!=nil{
  if !validCached(choice){return "",e}
  if e=markUpdateOrigin(dest,choice.asset.URL);e!=nil{return "",e}
 }
 return dest,nil
}

// Preserve the Internet origin that a browser download would carry on NTFS.
func markUpdateOrigin(file,source string)error{
 zone:="[ZoneTransfer]\r\nZoneId=3\r\nHostUrl="+source+"\r\n"
 if err:=os.WriteFile(file+":Zone.Identifier",[]byte(zone),0600);err!=nil{
  return fmt.Errorf("could not save the update download's Windows Internet-zone metadata: %w",err)
 }
 return nil
}
func statusJSON(value map[string]interface{}){
 value["current"]=version
 value["channel"]=updateMode
 value["source"]=updateRepo
 encoder:=json.NewEncoder(os.Stdout)
 _=encoder.Encode(value)
}
// EOF cancels uncommitted background work. Automatic installation requires
// an explicit command on the owning client's pipe, sent after verified download.
func managedPrefetchCLI(automatic bool){
 parentPID:=os.Getppid()
 if automatic && !automaticUpdateEnabled(updateMode){statusJSON(map[string]interface{}{"state":"unavailable"});return}
 ctx,cancel:=context.WithCancel(context.Background())
 defer cancel()
 decision:=make(chan bool,1)
 go func(){
  scanner:=bufio.NewScanner(io.LimitReader(os.Stdin,32))
  install:=automatic && scanner.Scan() && scanner.Text()=="install"
  if(!automatic){_,_=io.Copy(io.Discard,os.Stdin)}
  if !install{cancel()}
  decision<-install
 }()
 choice,found,err:=getUpdates(ctx)
 if err!=nil || !found {statusJSON(map[string]interface{}{"state":"unavailable"});return}
 setup,err:=downloadUpdate(ctx,choice,nil)
 if err!=nil {statusJSON(map[string]interface{}{"state":"unavailable"});return}
 if !automatic {statusJSON(map[string]interface{}{"state":"cached"});return}
 own,target,err:=updaterLocation()
 if err!=nil {statusJSON(map[string]interface{}{"state":"unavailable"});return}
 statusJSON(map[string]interface{}{"state":"ready-to-install","version":strings.TrimPrefix(choice.release.Tag,"v"),"cached":true})
 if !<-decision {return}
 if err=waitForExitedPID(parentPID);err!=nil{
  appendLog("Automatic update deferred: "+err.Error());return
 }
 if !automaticUpdateEnabled(updateMode){
  restartAfterUpdateError(own,target);return
 }
 cmd,err:=startVerifiedUpdate(setup,target,choice.asset,true)
 if err!=nil {
  appendLog("Could not start automatic setup: "+err.Error())
  restartAfterUpdateError(own,target);return
 }
 _=cmd.Process.Release()
}
func automaticUpdateEnabled(channel string) bool{
 raw,err:=os.ReadFile(filepath.Join(dataDir(),"updater-preferences.json"))
 if errors.Is(err,os.ErrNotExist){return true}
 if err!=nil{return false}
 var preferences struct {
  Automatic *bool
  AutoDownload *bool
  AutoInstall *bool
  Channel string
 }
 if err=json.Unmarshal(raw,&preferences);err!=nil{return false}
 enabled:=func(value *bool)bool{return value==nil||*value}
 return enabled(preferences.Automatic)&&enabled(preferences.AutoDownload)&&enabled(preferences.AutoInstall)&&
  (preferences.Channel==""||updateChannel(preferences.Channel)==updateChannel(channel))
}

// The open handle is inherited by verified Setup. This keeps other launches
// out while the browser has exited and Setup is replacing the runtime.
func lockStartupUpdate(target string)(syscall.Handle,error){
 dir:=filepath.Join(dataDir(),"Updates")
 if err:=os.MkdirAll(dir,0700);err!=nil{return 0,err}
 digest:=sha256.Sum256([]byte(strings.ToLower(filepath.Clean(target))))
 path,err:=syscall.UTF16PtrFromString(filepath.Join(dir,fmt.Sprintf("%x.startup.lock",digest)))
 if err!=nil{return 0,err}
 attributes:=syscall.SecurityAttributes{InheritHandle:1}
 attributes.Length=uint32(unsafe.Sizeof(attributes))
 return syscall.CreateFile(path,syscall.GENERIC_READ|syscall.GENERIC_WRITE,0,&attributes,syscall.OPEN_ALWAYS,syscall.FILE_ATTRIBUTE_NORMAL,0)
}

func startupUpdateCLI(){
 cleanupInstalledUpdates()
 if !automaticUpdateEnabled(updateMode){statusJSON(map[string]interface{}{"state":"disabled"});return}
 _,target,err:=updaterLocation()
 if err!=nil{statusJSON(map[string]interface{}{"state":"unavailable","message":err.Error()});return}
 lock,err:=lockStartupUpdate(target)
 if err!=nil{
  if errors.Is(err,syscall.Errno(32)){statusJSON(map[string]interface{}{"state":"busy"});return} // ERROR_SHARING_VIOLATION
  statusJSON(map[string]interface{}{"state":"error","message":err.Error()});return
 }
 defer syscall.CloseHandle(lock)
 choice,found,err:=getUpdates(context.Background())
 if err!=nil{statusJSON(map[string]interface{}{"state":"unavailable","message":err.Error()});return}
 if !found{statusJSON(map[string]interface{}{"state":"current","message":"No newer verified release on the selected channel."});return}
 label:=strings.TrimPrefix(choice.release.Tag,"v")
 statusJSON(map[string]interface{}{"state":"downloading","version":label,"message":"Downloading the verified installer…"})
 setup,err:=downloadUpdate(context.Background(),choice,nil)
 if err==nil{
  cmd,e:=startVerifiedSetup(setup,target,choice.asset,true,os.Getppid(),lock)
  if e==nil{
   _=cmd.Process.Release()
   statusJSON(map[string]interface{}{"state":"started","version":label,"message":"Verified installer started."});return
  }
  err=e
 }
 appendLog("Startup update failed: "+err.Error())
 statusJSON(map[string]interface{}{"state":"error","version":label,"message":err.Error()})
}
func restartAfterUpdateError(own,target string){
 cmd:=exec.Command(own,"--ks-skip-startup-update")
 cmd.Dir=target
 if err:=cmd.Start();err!=nil{appendLog("Could not reopen the previous client: "+err.Error());return}
 _=cmd.Process.Release()
}
func checkUpdateCLI(){
 choice,found,e:=getUpdates(context.Background())
 if e!=nil {statusJSON(map[string]interface{}{"state":"unavailable","message":e.Error()});return}
 if !found{statusJSON(map[string]interface{}{"state":"current","message":"No newer verified release on the selected channel."});return}
 statusJSON(map[string]interface{}{
  "state":"available","version":strings.TrimPrefix(choice.release.Tag,"v"),
  "notes":choice.release.Body,"bytes":choice.asset.Size,"cached":validCached(choice),
  "message":"A newer KS Client release is available.",
 })
}
func updaterLocation()(string,string,error){
 own,err:=os.Executable()
 if err!=nil{return "","",err}
 target:=filepath.Dir(own)
 if dataDir()==""{return "","",errors.New("LOCALAPPDATA is missing")}
 runtime:=filepath.Join(target,"runtime","Electron","KSClientGame.exe")
 if info,e:=os.Stat(runtime);e!=nil||!info.Mode().IsRegular(){
  return "","",errors.New("Update requires full KS Client folder")
 }
 return own,target,nil
}
func startUpdateWorker(mode string,channel string)error{
 own,target,err:=updaterLocation()
 if err!=nil{return err}
 arguments:=[]string{"--ks-update-worker","--mode="+mode,"--channel="+channel,"--wait-pid="+strconv.Itoa(os.Getppid())}
 cmd:=exec.Command(own,arguments...)
 cmd.Dir=target
 if err:=cmd.Start();err!=nil{return err}
 return cmd.Process.Release()
}
func waitForExitedPID(pid int)error{
 if pid<=0{return nil}
 handle,e:=syscall.OpenProcess(0x00100000,false,uint32(pid))
 if e!=nil{return nil} // already exited
 defer syscall.CloseHandle(handle)
 status,e:=syscall.WaitForSingleObject(handle,120000)
 if e!=nil{return e}
 if status!=syscall.WAIT_OBJECT_0{return errors.New("Close KS Client before installing the update.")}
 return nil
}
func updateWorkerCLI(mode,target string,waitPID int){
 target=filepath.Clean(target)
 if !filepath.IsAbs(target)||filepath.VolumeName(target)==target||target=="."{
  return
 }
 if _,e:=os.Stat(filepath.Join(target,"KS-Client.exe"));e!=nil{return}
 choice,found,e:=getUpdates(context.Background())
 if e!=nil{showUpdateError(e);return}
 if !found{showUpdateError(errors.New("No newer release available."));return}
 if mode=="prefetch"{
  _,e=downloadUpdate(context.Background(),choice,nil)
  if e!=nil{appendLog("Update prefetch: "+e.Error())}
  return
 }
 w:=ksui.New("KS Client - Update "+choice.release.Tag,"Downloading KS Client update","Verified GitHub release · saved settings kept")
 w.Version=version
 w.SetButtons(ksui.Button{Label:"Close",ID:"close",Enabled:false})
 w.OnButton=func(id string){if id=="close"{w.Close()}}
 go func(){
  w.Update("DOWNLOADING","Getting verified standalone installer…",.01)
  lastUpdate:=time.Now().Add(-time.Second)
  setup,err:=downloadUpdate(context.Background(),choice,func(n,total int64){
   if time.Since(lastUpdate)<250*time.Millisecond&&n<total{return}
   lastUpdate=time.Now()
   w.Update("DOWNLOADING",fmt.Sprintf("%.0f / %.0f MB",float64(n)/1048576,float64(total)/1048576),float64(n)/float64(total)*.85)
  })
  if err==nil{
   w.Update("PREPARING","Waiting for KS Client to close before installing…",.88)
   err=waitForExitedPID(waitPID)
  }
  if err==nil{
   w.Update("VERIFYING","Checking the cached installer before opening it…",.95)
   var cmd *exec.Cmd
   cmd,err=startVerifiedUpdate(setup,target,choice.asset,false)
   if err==nil {_ = cmd.Process.Release();w.Close();return}
  }
  w.AddLog("Update failed: "+err.Error())
  appendLog("Update failed: "+err.Error())
  w.Update("UPDATE FAILED",err.Error(),0)
  w.SetButtons(ksui.Button{Label:"Close",ID:"close",Enabled:true})
 }()
 _=w.Run()
}
func showUpdateError(e error){
 appendLog("Update service error: "+e.Error())
 w:=ksui.New("KS Client - Update error","Could not update KS Client","The current installation has not been changed.")
 w.Version=version
 w.AddLog(e.Error())
 w.Update("NO CHANGE",e.Error(),0)
 w.SetButtons(ksui.Button{Label:"Close",ID:"close",Enabled:true})
 w.OnButton=func(id string){if id=="close"{w.Close()}}
 _=w.Run()
}
// handleUpdateCLI intercepts update commands before the normal engine launcher.
// There is no token embedded in the client and no URL accepted from game JS.
func handleUpdateCLI(args []string)bool{
 mode:="";channel:=releaseTrack;waitPID:=0;worker:=false
 for _,arg:=range args{
  switch{
  case arg=="--ks-update-check":mode="check"
  case arg=="--ks-update-startup":mode="startup"
  case arg=="--ks-update-self-test":mode="self-test"
  case arg=="--ks-update-install":mode="install"
  case arg=="--ks-update-prefetch-managed":mode="managed-prefetch"
  case arg=="--ks-update-auto-managed":mode="managed-auto"
  case arg=="--ks-update-prefetch":mode="prefetch"
  case arg=="--ks-update-worker":worker=true
  case strings.HasPrefix(arg,"--mode="):if worker{mode=strings.TrimPrefix(arg,"--mode=")}
  case strings.HasPrefix(arg,"--channel="):channel=strings.TrimPrefix(arg,"--channel=")
  case strings.HasPrefix(arg,"--wait-pid="):waitPID,_=strconv.Atoi(strings.TrimPrefix(arg,"--wait-pid="))
  }
 }
 if mode==""&&!worker{return false}
 updateMode=updateChannel(channel)
 if worker {
  if mode=="install"||mode=="prefetch"{
   _,target,err:=updaterLocation()
   if err!=nil{appendLog("Update worker: "+err.Error());return true}
   updateWorkerCLI(mode,target,waitPID)
  }
  return true
 }
 if mode=="managed-auto"||mode=="managed-prefetch"{managedPrefetchCLI(mode=="managed-auto");return true}
 if mode=="check"{checkUpdateCLI();return true}
 if mode=="startup"{startupUpdateCLI();return true}
 if mode=="self-test"{statusJSON(map[string]interface{}{"state":"ready","message":"Launcher update CLI ready; no network used."});return true}
 if mode!="install"&&mode!="prefetch"{return true}
 if e:=startUpdateWorker(mode,updateMode);e!=nil{
  statusJSON(map[string]interface{}{"state":"error","message":e.Error()})
 }else{statusJSON(map[string]interface{}{"state":"started","message":"Updater started."})}
 return true
}
