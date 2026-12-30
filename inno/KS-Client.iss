; KS Client • Inno Setup 7.1.1 x64. UTF-8 BOM.
; Az egyetlen változó kiadási verzió. A prepare.py is innen olvassa.
#define AppVersion "1.1.16"
#define AppExe "KS-Client.exe"
#define Source "payload"
; A prepare.py a tényleges kibontott méretből számol, +32 MiB tartalékkal.
#define SizeFile FileOpen(Source + "\install-size.txt")
#define RequiredSpace Int(FileRead(SizeFile))
#expr FileClose(SizeFile)
; A tesztkiadás elkülönített regisztrációval és parancsikonokkal fut.
; A normál, paraméter nélküli fordítás mindig az éles azonosítót használja.
#ifdef QA
  #define Product "KS Client QA 1116"
  #define Guid "45488D1F-AAB0-47C4-9870-E0A72ABD0C3C"
  #define Legacy "KSTestLegacy82"
  #define Older "KSTestOlder82"
  #define DataName "KSClientTestData82"
#else
  #define Product "KS Client"
  #define Guid "01CD22B7-7A87-402A-84E4-568D1BAA0DDB"
  #define Legacy "KSClientTwoEngine"
  #define Older "KSClient"
  #define DataName "KSClient"
#endif
#if !FileExists(Source + "\runtime\Electron\KSClientGame.exe") || !FileExists(Source + "\runtime\Electron\resources\app\main.cjs")
  #error "Missing Electron runtime. Run prepare.py first."
#endif
#if GetVersionNumbersString(Source + "\" + AppExe) != AppVersion + ".0"
  #error "Payload version mismatch. Regenerate payload before compiling."
#endif

[Setup]
; A dupla nyitó kapcsos zárójel literális { jelet ad az AppId-hoz.
AppId={{{#Guid}}
AppName={#Product}
AppVersion={#AppVersion}
AppVerName={#Product} {#AppVersion}
AppPublisher=KS Client
AppPublisherURL=https://kirka-stats.lovable.app
AppUpdatesURL=https://github.com/epicjatekosok/KS-Client-Updates/releases
VersionInfoCompany=KS Client
VersionInfoDescription={#Product} Setup
VersionInfoProductName={#Product}
VersionInfoProductVersion={#AppVersion}.0
VersionInfoVersion={#AppVersion}.0
VersionInfoOriginalFileName=KS-Client-{#AppVersion}-Setup.exe
VersionInfoCopyright=Copyright (c) Remzső Dániel
; Az x64 fordító önmagában még nem garantál x64 PE-t.
SetupArchitecture=x64
ArchitecturesAllowed=x64os
MinVersion=10.0.17763
PrivilegesRequired=admin
PrivilegesRequiredOverridesAllowed=dialog
UsePreviousPrivileges=yes
UsePreviousAppDir=yes
UsePreviousTasks=yes
DefaultDirName={code:DefaultPath}
DisableDirPage=no
DisableProgramGroupPage=yes
AllowUNCPath=yes
AllowRootDirectory=no
DirExistsWarning=no
UninstallDisplayName={#Product}
UninstallDisplayIcon={app}\{#AppExe}
Uninstallable=yes
SetupMutex=KS-Setup-{#Guid}
; A Restart Manager kéri a bezárást. Újraindítás kizárólag a végső pipával,
; mert az Electron több folyamata közül csak az indítót kell elindítani.
CloseApplications=yes
CloseApplicationsFilter=*.exe,*.dll,*.pak,*.bin,*.dat,*.cjs,*.js
RestartApplications=no
RedirectionGuard=yes
SetupLogging=yes
UninstallLogging=yes
DisableWelcomePage=no
WizardStyle=modern dark
SetupIconFile=assets\ks.ico
WizardImageFile=assets\panel.png
WizardSmallImageFile=assets\small.png
LicenseFile={#Source}\LICENSE
ShowLanguageDialog=no
LanguageDetectionMethod=uilanguage
UsePreviousLanguage=no
Compression=lzma2/ultra
SolidCompression=yes
DiskSpanning=no
#ifdef QA
OutputDir=qa
OutputBaseFilename=KS-Test
#else
OutputDir=output
OutputBaseFilename=KS-Client-{#AppVersion}-Setup
#endif
; Aláíráskor állítsd be a KSsign nevű eszközt a fordítóban (lásd README).
; SignTool=KSsign
; SignedUninstaller=yes

[Languages]
Name: "en"; MessagesFile: "compiler:Default.isl"
Name: "hu"; MessagesFile: "compiler:Languages\Hungarian.isl"

Name: "de"; MessagesFile: "compiler:Languages\German.isl"

[Messages]
hu.WizardSelectDir=Telepítési hely
hu.PrivilegesRequiredOverrideCurrentUser=Csak &nekem
hu.PrivilegesRequiredOverrideAllUsersRecommended=&Minden felhasználónak (rendszergazda)
hu.WinVersionTooLowError=A KS Clienthez 64 bites Windows 10 (1809 vagy újabb) vagy Windows 11 szükséges. Minimum: %1 %2.
en.WinVersionTooLowError=KS Client requires 64-bit Windows 10 (1809 or newer) or Windows 11. Minimum: %1 %2.
de.WinVersionTooLowError=KS Client benötigt Windows 10 ab Version 1809 oder Windows 11 (64 Bit). Mindestens %1 %2 erforderlich.
hu.ErrorCreatingDir=A(z) "%1" mappa nem hozható létre. Ellenőrizd a jogosultságot és a hálózati elérhetőséget.
en.ErrorCreatingDir=Cannot create "%1". Check write permission and network availability.
de.ErrorCreatingDir=Der Ordner „%1“ konnte nicht erstellt werden. Überprüfe die Schreibrechte und die Netzwerkverbindung.
hu.ErrorCreatingTemp=A cél nem írható. Ellenőrizd a jogosultságot, a tárhelyet és a Windows Biztonság védelmi előzményeit.
en.ErrorCreatingTemp=Cannot write to the destination. Check permissions, free space and Windows Security protection history.
de.ErrorCreatingTemp=Das Ziel ist nicht beschreibbar. Überprüfe Schreibrechte, Speicherplatz und den Schutzverlauf in Windows-Sicherheit.
hu.ErrorReplacingExistingFile=Zárd be a KS Clientet. Ellenőrizd az írási jogot és a vírusvédelem naplóját, majd próbáld újra.
en.ErrorReplacingExistingFile=Close KS Client. Check write permissions and antivirus history, then retry.
de.ErrorReplacingExistingFile=Schließe KS Client. Überprüfe die Schreibrechte und den Schutzverlauf. Versuche es danach erneut.
hu.ErrorRenamingTemp=Nem sikerült véglegesíteni a fájlt. Zárd be a klienst, ellenőrizd a jogosultságokat és a védelmi előzményeket.
en.ErrorRenamingTemp=Could not finalize the file. Close the client and check permissions and security history.
de.ErrorRenamingTemp=Die Datei konnte nicht umbenannt werden. Schließe KS Client und überprüfe die Berechtigungen und den Schutzverlauf.
hu.ErrorCopying=A másolás sikertelen. Ellenőrizd a tárhelyet, a kapcsolatot és a Windows Biztonság védelmi előzményeit.
en.ErrorCopying=Copy failed. Check free space, connectivity and Windows Security protection history.
de.ErrorCopying=Kopieren fehlgeschlagen. Überprüfe Speicherplatz, Verbindung und Schutzverlauf.
hu.ErrorExecutingProgram=Nem indítható a fájl. Ellenőrizd az elérési utat és a védelmi előzményeket.%n%1
en.ErrorExecutingProgram=Could not start the file. Check its location and Windows Security protection history.%n%1
de.ErrorExecutingProgram=Datei konnte nicht gestartet werden. Überprüfe den Pfad und den Schutzverlauf.%n%1

[CustomMessages]
hu.Desktop=Asztali parancsikon
en.Desktop=Desktop shortcut
de.Desktop=Desktopverknüpfung
hu.Pin=Rögzítés a tálcán (Windows-megerősítéssel)
en.Pin=Pin to the taskbar (confirm in Windows)
de.Pin=An die Taskleiste anheften (in Windows bestätigen)
hu.Menu=Start menü parancsikon
en.Menu=Start menu shortcut
de.Menu=Verknüpfung im Startmenü
hu.Startup=Indítás a Windowsba való bejelentkezéskor
en.Startup=Launch at Windows sign-in
de.Startup=Bei der Windows-Anmeldung starten
hu.Launch=KS Client indítása
en.Launch=Launch KS Client
de.Launch=KS Client starten
hu.Update=Frissítés
en.Update=Update
de.Update=Aktualisierung
hu.Repair=Javítás/újratelepítés?
en.Repair=Repair or reinstall?
de.Repair=Reparieren oder neu installieren?
hu.Down=Régebbi verzió telepítése. A mentett beállítások esetleg nem kompatibilisek. Folytatod?
en.Down=Downgrade to an older version? Saved settings may be incompatible.
de.Down=Ältere Version installieren? Die gespeicherten Einstellungen sind möglicherweise nicht kompatibel.
hu.Scope=A KS Client már másik telepítési módban szerepel. Válaszd az eredeti módot, vagy előbb távolítsd el a régi példányt az adatok megtartásával.
en.Scope=KS Client is registered in another install mode. Choose the original mode or uninstall the previous copy first and keep your data.
de.Scope=KS Client ist bereits in einem anderen Modus installiert. Wähle den ursprünglichen Modus oder deinstalliere zuerst die alte Version und behalte die Daten.
hu.Invalid=Ismeretlen vagy egymásnak ellentmondó KS telepítési adatok. Ellenőrizd a Telepített alkalmazások listáját és a telepítési naplót.
en.Invalid=Unknown or conflicting KS registrations. Check Installed apps and the Setup log.
de.Invalid=Unklare oder widersprüchliche Installationsdaten. Überprüfe die installierten Apps und das Installationsprotokoll.
hu.Write=A cél nem írható. Ellenőrizd a mappát, a kapcsolatot és az írási jogot. Átirányításnál válaszd a valódi célmappát. Szükség esetén ellenőrizd a Windows Biztonság védelmi előzményeit.
en.Write=Cannot write here. Check the directory, connectivity and permissions. For redirected folders select the actual target. Check Windows Security protection history if needed.
de.Write=Hier kann nicht geschrieben werden. Prüfe Ordner, Netzwerk und Schreibrechte. Wähle bei Umleitungen den tatsächlichen Zielordner und prüfe bei Bedarf den Schutzverlauf.
hu.Space=A szabad hely kevés vagy nem ellenőrizhető. Legalább %1 MiB szabad hely szükséges a célon.
en.Space=Insufficient or unknown free space. At least %1 MiB must be available on the target.
de.Space=Der freie Speicherplatz reicht nicht aus oder ist unbekannt. Am Ziel werden mindestens %1 MiB benötigt.
hu.Move=A kiválasztott mappa eltér a korábbi telepítés helyétől. A korábbi fájlok a régi helyen maradnak. Folytatod?
en.Move=You chose a different install directory. Files in the previous directory will remain there. Continue?
de.Move=Du hast einen anderen Ordner gewählt. Alte Dateien bleiben am bisherigen Ort. Fortfahren?
hu.Close=A KS Client fájljai használatban vannak. Mentsd a munkád. Bezárhatja a Windows a fájlokat használó alkalmazásokat?
en.Close=KS Client files are in use. Save your work. May Windows close the applications using these files?
de.Close=Dateien von KS Client sind in Verwendung. Speichere deine Arbeit. Darf Windows die betroffenen Anwendungen schließen?
hu.Busy=Zárd be a KS Clientet és a fájljait használó programokat, majd indítsd újra az eltávolítást.
en.Busy=Close KS Client and any programs using its files, then run Uninstall again.
de.Busy=Schließe KS Client und alle Programme, die seine Dateien verwenden. Starte die Deinstallation erneut.
hu.Delete=Végleg törlöd az alábbi fiók helyi KS Client adatait is? Ez a többi helyi és hordozható példány közös beállításait, profiljait és bejelentkezéseit is érinti.%n%n%1
en.Delete=Permanently delete local KS Client data for the account below? Other installed and portable copies share these preferences, profiles and sessions.%n%n%1
de.Delete=Auch die lokalen Daten von KS Client für das folgende Konto endgültig löschen? Die Einstellungen, Profile und Anmeldungen werden von installierten und portablen Kopien gemeinsam verwendet.%n%n%1
hu.Kept=Egyes személyes fájlok megmaradtak. A zárolt vagy átirányított adatokat ellenőrizd kézzel.
en.Kept=Some personal files remain. Review locked or redirected data manually.
de.Kept=Einige persönliche Dateien bleiben erhalten. Überprüfe gesperrte oder umgeleitete Dateien manuell.
hu.Legacy=A régi eltávolító bejegyzése megmaradt. A részleteket a napló tartalmazza.
en.Legacy=The legacy uninstall entry remains. See the log for details.
de.Legacy=Der bisherige Deinstallationseintrag bleibt erhalten. Details findest du im Protokoll.

[Tasks]
Name: desktopicon; Description: "{cm:Desktop}"
Name: taskbar; Description: "{cm:Pin}"; Flags: unchecked checkedonce
Name: startmenu; Description: "{cm:Menu}"
Name: startup; Description: "{cm:Startup}"; Flags: unchecked

[Files]
; Az összes fájl egyetlen, kötelező Electron-alkalmazás része. Nem másolunk
; rendszermappába. A restartreplace csak emelt joggal és helyi lemezen működik.
#define FilesSpec 'Source: "' + Source + '\*"; DestDir: "{app}"; Excludes: "\install-size.txt,\Uninstall-KS-Client.exe,\runtime\Electron\ks-smoke-pass.json"; Flags: ignoreversion recursesubdirs createallsubdirs'
{#FilesSpec} restartreplace; Check: CanDelay
{#FilesSpec}; Check: not CanDelay

[Icons]
Name: "{autodesktop}\{#Product}"; Filename: "{app}\{#AppExe}"; WorkingDir: "{app}"; Tasks: desktopicon; AppUserModelID: "KSClient.Desktop"
Name: "{autoprograms}\{#Product}"; Filename: "{app}\{#AppExe}"; WorkingDir: "{app}"; Tasks: startmenu; AppUserModelID: "KSClient.Desktop"
Name: "{autostartup}\{#Product}"; Filename: "{app}\{#AppExe}"; WorkingDir: "{app}"; Tasks: startup

[InstallDelete]
; Csak a saját korábbi, pontos nevű parancsikonokat vonjuk vissza.
Type: files; Name: "{autodesktop}\{#Product}.lnk"; Tasks: not desktopicon; Check: HasPrior
Type: files; Name: "{autoprograms}\{#Product}.lnk"; Tasks: not startmenu; Check: HasPrior
Type: files; Name: "{autostartup}\{#Product}.lnk"; Tasks: not startup; Check: HasPrior

[Run]
; A Windows saját jóváhagyását a felhasználó fiókjában kérjük.
; Csendes telepítéskor nincs rögzítés vagy interaktív ablak.
Filename: "{app}\{#AppExe}"; Parameters: "--ks-pin-taskbar {language} start"; WorkingDir: "{app}"; Tasks: taskbar and startmenu; Flags: skipifsilent runasoriginaluser
Filename: "{app}\{#AppExe}"; Parameters: "--ks-pin-taskbar {language} manual"; WorkingDir: "{app}"; Tasks: taskbar and not startmenu; Flags: skipifsilent runasoriginaluser
Filename: "{app}\{#AppExe}"; Parameters: "--ks-skip-startup-update"; WorkingDir: "{app}"; Description: "{cm:Launch}"; Flags: nowait postinstall skipifsilent runasoriginaluser

; A stabil kliens automatikus frissítése után egyszer nyissuk meg a játékot.
; A kézzel indított /SILENT parancs, illetve a teszttelepítés nem indítja el.
#ifndef QA
Filename: "{app}\{#AppExe}"; Parameters: "--ks-skip-startup-update"; WorkingDir: "{app}"; Flags: nowait runasoriginaluser; Check: IsClientUpdate
#endif

[Code]
const
  UninstRoot = 'Software\Microsoft\Windows\CurrentVersion\Uninstall\';
  InnoKey = UninstRoot + '{{#Guid}}_is1';
  LegacyKey = UninstRoot + '{#Legacy}';
  OlderKey = UninstRoot + '{#Older}';
  ExeName = '{#AppExe}';
  TargetVersion = '{#AppVersion}';
  CR = #13#10;

var
  PriorDir, PriorVersion, ActionText, ApprovedDir: String;
  MigrateLegacy, MigrateOlder: Boolean;

function HasPrior: Boolean;
begin
  Result := PriorDir <> '';
end;

function IsClientUpdate: Boolean;
begin
  Result := WizardSilent and (ExpandConstant('{param:KSUPDATE|0}') = '1');
end;

function DefaultPath(Param: String): String;
begin
  if HasPrior then Result := PriorDir
  else Result := ExpandConstant('{autopf}\{#Product}');
end;

function DriveKind(Root: String): Cardinal;
  external 'GetDriveTypeW@kernel32.dll stdcall';

function CanDelay: Boolean;
begin
  Result := IsAdminInstallMode and
    (DriveKind(AddBackslash(ExtractFileDrive(ExpandConstant('{app}')))) = 3);
end;

function Refuse(Key: String): Boolean;
begin
  Log(CustomMessage(Key));
  if not WizardSilent then MsgBox(CustomMessage(Key), mbError, MB_OK);
  Result := False;
end;

// Ne használjunk felhasználó által írt HKCU útvonalat emelt jogosultsággal.
// A régi Go Setup per-user kulcsait csak az adott felhasználó módjában olvassuk.
function ReadInstall(Root: Integer; Key: String; Legacy: Boolean): Boolean;
var
  Dir, Ver, Name, Owner: String;
begin
  Result := True;
  if not RegKeyExists(Root, Key) then Exit;
  RegQueryStringValue(Root, Key, 'DisplayName', Name);
  if Legacy and (CompareText(Name, '{#Product}') <> 0) then Exit;
  if Legacy and (not RegQueryStringValue(Root, Key, 'Publisher', Owner) or
    (CompareText(Owner, 'KS Client') <> 0)) then Exit;
  if not RegQueryStringValue(Root, Key, 'InstallLocation', Dir) or
     not RegQueryStringValue(Root, Key, 'DisplayVersion', Ver) or
     (Length(ExtractFileDrive(Dir)) < 2) or (Ver = '') then begin
    Result := False;
    Exit;
  end;
  Dir := RemoveBackslashUnlessRoot(Dir);
  if HasPrior and (CompareText(Dir, PriorDir) <> 0) then begin
    Result := False;
    Exit;
  end;
  if not HasPrior then begin
    PriorDir := Dir;
    PriorVersion := Ver;
  end;
  if Legacy then begin
    if Key = LegacyKey then MigrateLegacy := True else MigrateOlder := True;
  end;
end;

// A Go telepítő '1.0.80', az Inno '1.0.82' alakban ment.
// A két részből álló verziókat (pl. 1.0) is számként hasonlítjuk össze.
function ParseNumber(S: String; var V: Int64): Boolean;
var
  I: Integer;
begin
  S := Trim(S);
  if Pos('Beta ', S) = 1 then Delete(S, 1, 5);
  if Pos('v', S) = 1 then Delete(S, 1, 1);
  I := Pos('-beta', S);
  if I > 0 then S := Copy(S, 1, I-1);
  Result := StrToVersion(S, V);
end;

function InitializeSetup: Boolean;
var
  OldV, NewV: Int64;
  Title: String;
begin
  Result := False;
  if IsAdminInstallMode then begin
    if RegKeyExists(HKCU, InnoKey) or RegKeyExists(HKCU, LegacyKey) or
       RegKeyExists(HKCU, OlderKey) then begin Result := Refuse('Scope'); Exit; end;
    if not ReadInstall(HKLM, InnoKey, False) then begin Result := Refuse('Invalid'); Exit; end;
  end else begin
    if RegKeyExists(HKLM, InnoKey) then begin Result := Refuse('Scope'); Exit; end;
    if not ReadInstall(HKCU, InnoKey, False) or
       not ReadInstall(HKCU, LegacyKey, True) or
       not ReadInstall(HKCU, OlderKey, True) then begin Result := Refuse('Invalid'); Exit; end;
  end;
  // Az indító csak egy ténylegesen létező és egyező célú telepítést
  // frissíthet. Hordozható másolat nem írhat felül másik telepítést.
  if IsClientUpdate and (not HasPrior or
    (CompareText(PriorDir, ExpandConstant('{param:KSTARGET|}')) <> 0) or
    not FileExists(AddBackslash(PriorDir) + ExeName)) then begin
    Result := Refuse('Invalid');
    Exit;
  end;
  if HasPrior then begin
    if not ParseNumber(PriorVersion, OldV) or not ParseNumber(TargetVersion, NewV) then begin
      Result := Refuse('Invalid');
      Exit;
    end;
    if IsClientUpdate and (OldV >= NewV) then begin Result := Refuse('Invalid'); Exit; end;
    if OldV = NewV then Title := CustomMessage('Repair')
    else if OldV > NewV then Title := CustomMessage('Down')
    else Title := CustomMessage('Update');
    if OldV < NewV then Title := Title + ':';
    ActionText := Title + ' ' + PriorVersion + ' → ' + TargetVersion;
    Log(ActionText + '  ' + PriorDir);
    // Csendes módban a javítást maga a parancs kéri. Visszalépéshez
    // külön, egyértelmű jóváhagyás szükséges az automatizálásban is.
    if WizardSilent then begin
      if (OldV > NewV) and (ExpandConstant('{param:ALLOWDOWNGRADE|0}') <> '1') then Exit;
    end else if OldV >= NewV then
      if MsgBox(ActionText, mbConfirmation, MB_YESNO or MB_DEFBUTTON2) <> IDYES then Exit;
  end;
  Result := True;
end;

var
  DesktopDefaultApplied: Boolean;

procedure CurPageChanged(CurPageID: Integer);
var
  I: Integer;
  Specified: Boolean;
begin
  // Inno restores previous tasks after InitializeWizard. Apply our default
  // on the first visit only so going Back never overwrites a user's edit.
  if (CurPageID <> wpSelectTasks) or DesktopDefaultApplied then Exit;
  DesktopDefaultApplied := True;
  // Respect explicit unattended selections and later edits on the Tasks page.
  Specified := False;
  for I := 1 to ParamCount do
    if (Pos('/TASKS=', Uppercase(ParamStr(I))) = 1) or
       (Pos('/MERGETASKS=', Uppercase(ParamStr(I))) = 1) or
       (Pos('/LOADINF=', Uppercase(ParamStr(I))) = 1) then Specified := True;
  if not Specified then WizardSelectTasks('desktopicon');
end;

procedure InitializeWizard;
begin
  if HasPrior then begin
    WizardForm.WelcomeLabel2.Caption := ActionText + CR + CR + WizardForm.WelcomeLabel2.Caption;
    WizardForm.SelectDirLabel.Caption := ActionText;
  end;
end;

function UpdateReadyMemo(Space, NewLine, UserInfo, DirInfo, TypeInfo,
  ComponentsInfo, GroupInfo, TasksInfo: String): String;
begin
  Result := DirInfo + NewLine + NewLine + TasksInfo;
  if HasPrior then Result := ActionText + NewLine + NewLine + Result;
end;

// A legközelebbi meglévő szülőn is ellenőrzünk. A Win32 GetTempFileName
// 0-val kizárólag új, üres fájlt hoz létre, nincs felülírás vagy fájlcsere.
function NewProbe(Dir, Prefix: String; Unique: Cardinal; OutName: String): Cardinal;
  external 'GetTempFileNameW@kernel32.dll stdcall';
// A Windows RedirectionGuard az alacsonyabb jogosultságú folyamatban
// létrehozott junctionön a nem emelt telepítőt is megállíthatja.
// A célútvonalat csak NEM emelt telepítésben, csak olvasással oldjuk fel.
// A fájlműveleteket továbbra is az Inno végzi, a védelem végig aktív.
function Attr(Path: String): Cardinal;
  external 'GetFileAttributesW@kernel32.dll stdcall';
function OpenLink(Path: String; Access, Share: Cardinal; Sec: NativeInt;
  Disposition, Flags: Cardinal; Template: NativeInt): NativeInt;
  external 'CreateFileW@kernel32.dll stdcall';
function ReadLink(H: NativeInt; Code: Cardinal; Input: NativeInt; InputLen: Cardinal;
  Data: String; Size: Cardinal; var Used: Cardinal; Overlapped: NativeInt): Boolean;
  external 'DeviceIoControl@kernel32.dll stdcall';
function CloseLink(H: NativeInt): Boolean;
  external 'CloseHandle@kernel32.dll stdcall';

function ResolveOne(Path: String; var Target: String): Boolean;
var
  H: NativeInt;
  Data: String;
  Used: Cardinal;
  Start, Count, Header: Integer;
  Relative: Boolean;
begin
  Result := False;
  H := OpenLink(Path, 0, 7, 0, 3, $02200000, 0); // BACKUP_SEMANTICS | OPEN_REPARSE_POINT
  if H = -1 then Exit;
  try
    SetLength(Data, 8192);
    if not ReadLink(H, $900A8, 0, 0, Data, 16384, Used, 0) then Exit;
    // REPARSE_DATA_BUFFER: UTF-16 kódegységek, az eltolás bájtban van.
    if (Used < 16) or (Ord(Data[2]) <> $A000) then Exit;
    Relative := False;
    if Ord(Data[1]) = 3 then Header := 16 // MOUNT_POINT
    else if (Ord(Data[1]) = 12) and (Used >= 20) then begin
      Header := 20; // SYMLINK
      Relative := (Ord(Data[9]) and 1) <> 0;
    end else Exit;
    Start := Header + Ord(Data[5]);
    Count := Ord(Data[6]);
    if (Count = 0) or (Start mod 2 <> 0) or (Count mod 2 <> 0) or (Start + Count > Integer(Used)) then Exit;
    Target := Copy(Data, Start div 2 + 1, Count div 2);
    if Pos(#0, Target) <> 0 then Exit;
    if Relative then Target := ExpandFileName(AddBackslash(ExtractFileDir(Path)) + Target)
    else if CompareText(Copy(Target,1,8), '\??\UNC\') = 0 then Target := '\\' + Copy(Target,9,32768)
    else if Copy(Target,1,4) = '\??\' then Delete(Target,1,4);
    // Csak normál meghajtó vagy UNC. Eszköznév és NT objektumtiltás.
    Result := (((Length(Target) >= 3) and (Copy(Target,2,2) = ':\') and
      (Pos(Uppercase(Target[1]), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') > 0)) or
      ((Copy(Target,1,2) = '\\') and (Target[3] <> '?') and (Target[3] <> '.'))) and
      (Length(ExtractFileDrive(Target)) >= 2);
  finally
    CloseLink(H);
  end;
end;

function ResolvePath(var Dir: String): Boolean;
var
  Part, Actual: String;
  I, Depth: Integer;
  Flags: Cardinal;
  Changed: Boolean;
begin
  Result := False;
  // Emelt módban kizárólag a Windows által engedett átirányításokat követjük.
  if IsAdminInstallMode or IsAdmin then begin Result := True; Exit; end;
  for Depth := 1 to 24 do begin
    Changed := False;
    for I := Length(ExtractFileDrive(Dir))+2 to Length(Dir)+1 do
      if (I > Length(Dir)) or (Dir[I] = '\') then begin
        Part := Copy(Dir,1,I-1);
        Flags := Attr(Part);
        if (Flags <> $FFFFFFFF) and ((Flags and $400) <> 0) then begin
          if ResolveOne(Part, Actual) then begin
            Dir := RemoveBackslashUnlessRoot(Actual) + Copy(Dir,I,32768);
            Log('Resolved install path: ' + Dir);
            Changed := True;
            Break;
          end;
        end;
      end;
    if not Changed then begin Result := True; Exit; end;
  end;
end;

function CheckPath: String;
var
  Dir, Parent, Probe: String;
  Free, Total: Int64;
  RequiredMiB: Integer;
begin
  Dir := RemoveBackslashUnlessRoot(WizardDirValue);
  Result := CustomMessage('Invalid');
  if IsClientUpdate and (CompareText(Dir, PriorDir) <> 0) then Exit;
  Result := CustomMessage('Write') + CR + Dir;
  if not ResolvePath(Dir) then Exit;
  if CompareText(Dir, RemoveBackslashUnlessRoot(WizardDirValue)) <> 0 then
    WizardForm.DirEdit.Text := Dir;
  // A telepítés nem fedheti le a közös adatkönyvtárat.
  if Pos(Lowercase(AddBackslash(ExpandConstant('{localappdata}\{#DataName}'))),
         Lowercase(AddBackslash(Dir))) = 1 then Exit;
  if (Dir = '') or (CompareText(AddBackslash(Dir), AddBackslash(ExtractFileDrive(Dir))) = 0) then Exit;
  while not DirExists(Dir) do begin
    if FileExists(Dir) then Exit;
    Parent := ExtractFileDir(Dir);
    if (Parent = '') or (Parent = Dir) then Exit;
    Dir := Parent;
  end;
  // A teljes csomag helyigénye és tartalék a naplónak, eltávolítónak.
  RequiredMiB := {#RequiredSpace};
  if not GetSpaceOnDisk64(Dir, Free, Total) or (Free < Int64(RequiredMiB)*1048576) then begin
    Result := FmtMessage(CustomMessage('Space'), [IntToStr(RequiredMiB)]) + CR + Dir;
    Exit;
  end;
  SetLength(Probe, 32768);
  if NewProbe(Dir, 'KSC', 0, Probe) = 0 then Exit;
  SetLength(Probe, Pos(#0, Probe)-1);
  if not DeleteFile(Probe) then Exit;
  Result := '';
end;

function NextButtonClick(CurPageID: Integer): Boolean;
var
  Problem: String;
begin
  Result := True;
  if CurPageID <> wpSelectDir then Exit;
  Problem := CheckPath;
  if Problem <> '' then begin
    Log(Problem);
    if not WizardSilent then MsgBox(Problem, mbError, MB_OK);
    Result := False;
    Exit;
  end;
  if HasPrior and (CompareText(RemoveBackslashUnlessRoot(WizardDirValue), PriorDir) <> 0)
     and (ApprovedDir <> WizardDirValue) then begin
    if not WizardSilent then
      Result := MsgBox(CustomMessage('Move'), mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES;
    if Result then ApprovedDir := WizardDirValue;
  end;
end;

// Az Electron renderelő- és GPU-gyermekfolyamatai önállóan nem mindig
// reagálnak a Restart Managerre. Előbb a pontosan azonosított főablaknak
// kérünk normál bezárást. Idegen Chromium-ablakot nem érintünk.
function NextWindow(Parent, After: HWND; ClassName: String; Name: NativeInt): HWND;
  external 'FindWindowExW@user32.dll stdcall';
function WindowPID(Window: HWND; var Pid: Cardinal): Cardinal;
  external 'GetWindowThreadProcessId@user32.dll stdcall';
function OpenQuery(Access: Cardinal; Inherit: Boolean; Pid: Cardinal): NativeInt;
  external 'OpenProcess@kernel32.dll stdcall';
function ImagePath(Process: NativeInt; Flags: Cardinal; Buffer: String; var Count: Cardinal): Boolean;
  external 'QueryFullProcessImageNameW@kernel32.dll stdcall';
function WaitProcess(Process: NativeInt; Milliseconds: Cardinal): Cardinal;
  external 'WaitForSingleObject@kernel32.dll stdcall';

function CloseMainWindow(Quiet: Boolean): Boolean;
var
  W: HWND;
  Pid, Size: Cardinal;
  H: NativeInt;
  Path, Expected: String;
  I, IWait: Integer;
begin
  Result := True;
  Expected := ExpandConstant('{app}\runtime\Electron\KSClientGame.exe');
  if not FileExists(Expected) then Exit;
  for I := 1 to ParamCount do
    if CompareText(ParamStr(I), '/NOCLOSEAPPLICATIONS') = 0 then Exit;
  W := 0;
  for I := 1 to 2048 do begin
    W := NextWindow(0, W, 'Chrome_WidgetWin_1', 0);
    if W = 0 then Exit;
    Pid := 0;
    WindowPID(W, Pid);
    if Pid <> 0 then begin
      H := OpenQuery($101000, False, Pid); // SYNCHRONIZE | QUERY_LIMITED_INFORMATION
      if H <> 0 then try
        Size := 32768;
        SetLength(Path, Size);
        if ImagePath(H, 0, Path, Size) then begin
          SetLength(Path, Size);
          if CompareText(Path, Expected) = 0 then begin
            Log('Electron main window: ' + Path);
            if not Quiet then
              if MsgBox(CustomMessage('Close'), mbConfirmation, MB_YESNO or MB_DEFBUTTON2) <> IDYES then begin
                Result := False;
                Exit;
              end;
            PostMessage(W, $0010, 0, 0); // WM_CLOSE, nincs TerminateProcess
            for IWait := 1 to 80 do
              if WaitProcess(H, 100) = 0 then Break;
            // A megmaradt zárolásokat a Restart Manager kezeli.
            Exit;
          end;
        end;
      finally
        CloseLink(H);
      end;
    end;
  end;
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  // Csendes módban és a tényleges másolás előtt ismét ellenőrzünk.
  Result := CheckPath;
  if (Result = '') and not CloseMainWindow(WizardSilent) then Result := CustomMessage('Busy');
end;

procedure RetireRegistration(OldKey: String);
var
  Dir: String;
begin
  // Csak a sikeres Inno regisztráció után vonjuk vissza a régi bejegyzést.
  // Nem indítjuk el a Go eltávolítót. Nem törlünk régi mappafát.
  if not RegQueryStringValue(HKCU, OldKey, 'InstallLocation', Dir) or
    (CompareText(RemoveBackslashUnlessRoot(Dir), PriorDir) <> 0) then Exit;
  if not RegDeleteKeyIncludingSubkeys(HKCU, OldKey) then begin
    Log(CustomMessage('Legacy') + ' ' + OldKey);
    if not WizardSilent then MsgBox(CustomMessage('Legacy'), mbError, MB_OK);
    Exit;
  end;
end;

// Only the exact obsolete Electron 45.3.2 payload left by the former
// Go installer, after successful in-place registration. No recursive deletes.
function LegacyRuntimeDigest(Name: String): String;
var
  I, Delimiter: Integer;
  Base, Suffix: String;
begin
  Result := '';
  Base := Lowercase(Name);
  if Base <> 'electron.exe' then begin
    Delimiter := Pos('.ksold-', Base);
    if Delimiter = 0 then Exit;
    Suffix := Copy(Base, Delimiter + 7, 100);
    Base := Copy(Base, 1, Delimiter - 1);
    // UnixNano-index, as written by the old installer's backup step.
    if (Length(Suffix) < 21) or (Length(Suffix) > 26) then Exit;
    if Suffix[20] <> '-' then Exit;
    for I := 1 to Length(Suffix) do
      if (I <> 20) and (Pos(Suffix[I], '0123456789') = 0) then Exit;
  end;
  if (Base = 'electron.exe') or (Base = 'ksclientgame.exe') then
    Result := '7ae7a76540172dba12a731974dac752be374ca1c35b3d0833ce7db60a07c8a3d'
  else if Base = 'd3dcompiler_47.dll' then
    Result := 'f5c95e919b4ffa1ac71049cd45b9f986d2965e6888395ca2806337985334fa56'
  else if Base = 'dxcompiler.dll' then
    Result := '4ac7ec780c60170be2e20f20f01a9e50d98151eaf6b52691f30cd25b229796ce'
  else if Base = 'ffmpeg.dll' then
    Result := '8d53e5f607e362b5420a165424a5b07d70ff8ab3e5af23be0e790158d8c79235'
  else if Base = 'vk_swiftshader.dll' then
    Result := '389c5ecd95ef64106f73e4c90db64dda87e19bbc4d45fdc5f2a4de38c7599b06';
end;

procedure CleanLegacyRuntime;
var
  Dir, FilePath, Expected: String;
  Rec: TFindRec;
begin
  Dir := RemoveBackslashUnlessRoot(ExpandConstant('{app}'));
  if not HasPrior or (CompareText(Dir, PriorDir) <> 0) then Exit;
  if ((Attr(Dir) and $400) <> 0) or ((Attr(Dir + '\runtime') and $400) <> 0) then Exit;
  Dir := Dir + '\runtime\Electron';
  if ((Attr(Dir) and $400) <> 0) or not FileExists(Dir + '\KSClientGame.exe') then Exit;
  if not FindFirst(Dir + '\*', Rec) then Exit;
  try
    repeat
      if (Rec.Attributes and $410) = 0 then begin
        Expected := LegacyRuntimeDigest(Rec.Name);
        if Expected <> '' then begin
          FilePath := Dir + '\' + Rec.Name;
          try
            if Lowercase(GetSHA256OfFile(FilePath)) = Expected then begin
              if DeleteFile(FilePath) then Log('Removed obsolete KS runtime file: ' + Rec.Name)
              else Log('Retained locked legacy file: ' + Rec.Name);
            end;
          except
            Log('Retained unverifiable file: ' + Rec.Name);
          end;
        end;
      end;
    until not FindNext(Rec);
  finally
    FindClose(Rec);
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  Dir, LegacyExe, Smoke: String;
begin
  if CurStep <> ssDone then Exit;
  if RegKeyExists(HKA, InnoKey) then CleanLegacyRuntime;
  if IsAdminInstallMode or not (MigrateLegacy or MigrateOlder) then Exit;
  if not RegKeyExists(HKCU, InnoKey) then Exit;
  if MigrateLegacy then RetireRegistration(LegacyKey);
  if MigrateOlder then RetireRegistration(OlderKey);
  Dir := PriorDir;
  if not ResolvePath(Dir) or (CompareText(Dir, ExpandConstant('{app}')) <> 0) then Exit;
  if MigrateLegacy then begin
    LegacyExe := AddBackslash(Dir) + 'Uninstall-KS-Client.exe';
    if FileExists(LegacyExe) and not DeleteFile(LegacyExe) then Log('Retained: ' + LegacyExe);
    Smoke := AddBackslash(Dir) + 'runtime\Electron\ks-smoke-pass.json';
    try
    if FileExists(Smoke) and (Lowercase(GetSHA256OfFile(Smoke)) =
      '415bd1501aec03fff0359a6f05b7214294e7e0985bfbd32444692f29479e5400') then
      if not DeleteFile(Smoke) then Log('Retained: ' + Smoke);
    except
      Log('Retained: ' + Smoke);
    end;
  end;
end;

// Az Inno CloseApplications csak a telepítésre vonatkozik. Eltávolításkor
// ugyanez a Windows Restart Manager kapja a két pontos EXE útvonalát.
// Nem állítunk le folyamatot név alapján és nincs kényszerített kilövés.
function RMStart(var Session: Cardinal; Flags: Cardinal; Key: String): Cardinal;
  external 'RmStartSession@{sys}\rstrtmgr.dll stdcall uninstallonly';
function RMEnd(Session: Cardinal): Cardinal;
  external 'RmEndSession@{sys}\rstrtmgr.dll stdcall uninstallonly';
function RMRegister(Session, Count: Cardinal; var Ptr: NativeInt;
  Apps: Cardinal; AppList: NativeInt; Services: Cardinal; Names: NativeInt): Cardinal;
  external 'RmRegisterResources@{sys}\rstrtmgr.dll stdcall uninstallonly';
function RMList(Session: Cardinal; var Needed, Returned: Cardinal; Items: NativeInt;
  var Reason: Cardinal): Cardinal;
  external 'RmGetList@{sys}\rstrtmgr.dll stdcall uninstallonly';
function RMShutdown(Session, Flags: Cardinal; Callback: NativeInt): Cardinal;
  external 'RmShutdown@{sys}\rstrtmgr.dll stdcall uninstallonly';
function AllocBuf(Flags: Cardinal; Size: NativeInt): NativeInt;
  external 'LocalAlloc@kernel32.dll stdcall uninstallonly';
function FreeBuf(Ptr: NativeInt): NativeInt;
  external 'LocalFree@kernel32.dll stdcall uninstallonly';
function CopyWide(Ptr: NativeInt; S: String; Capacity: Integer): NativeInt;
  external 'lstrcpynW@kernel32.dll stdcall uninstallonly';

function TrackFile(Session: Cardinal; FilePath: String): Boolean;
var
  Ptr: NativeInt;
begin
  Result := True;
  if not FileExists(FilePath) then Exit;
  Result := False;
  Ptr := AllocBuf(0, (Length(FilePath)+1)*2);
  if Ptr = 0 then Exit;
  try
    if CopyWide(Ptr, FilePath, Length(FilePath)+1) <> 0 then
      Result := RMRegister(Session, 1, Ptr, 0, 0, 0, 0) = 0;
  finally
    FreeBuf(Ptr);
  end;
end;

// Az ERROR_MORE_DATA önmagában még csak a szükséges tömbméretet jelzi.
// A második lekérdezéssel olvassuk is ki az eredményt, mielőtt újra mérünk.
function QueryLocks(Session: Cardinal; var Count, Reason: Cardinal): Cardinal;
var
  Need: Cardinal;
  Buffer: NativeInt;
begin
  Count := 0;
  Reason := 0;
  Result := RMList(Session, Need, Count, 0, Reason);
  if Result <> 234 then Exit;
  if (Need = 0) or (Need > 4096) then begin Result := 8; Exit; end;
  // RM_PROCESS_INFO elfér 1024 bájtban x64-en. A rekordokat maga a Windows tölti.
  Buffer := AllocBuf(0, Need * 1024);
  if Buffer = 0 then begin Result := 8; Exit; end;
  try
    Count := Need;
    Result := RMList(Session, Need, Count, Buffer, Reason);
  finally
    FreeBuf(Buffer);
  end;
end;

function ReleaseClient: Boolean;
var
  Key: String;
  Session, Count, Reason, Status: Cardinal;
  Attempt: Integer;
begin
  Result := False;
  // Az indító, a fájlellenőrzés és az Electron bezárása után maradhat
  // rövid zárolás. Új munkamenettel kérjük le az aktuális állapotot.
  for Attempt := 0 to 8 do begin
    if Attempt > 0 then Sleep(250);
    SetLength(Key, 33);
    if RMStart(Session, 0, Key) <> 0 then Exit;
    try
      if not TrackFile(Session, ExpandConstant('{app}\{#AppExe}')) or
         not TrackFile(Session, ExpandConstant('{app}\runtime\Electron\KSClientGame.exe')) then Exit;
      Status := QueryLocks(Session, Count, Reason);
      Log(Format('Restart Manager: %d / %d, reason %d', [Status, Count, Reason]));
      if (Status = 0) and (Count = 0) then begin Result := True; Exit; end;
      if (Status <> 0) and (Status <> 234) then Exit;
      if Attempt = 8 then begin
        if (Status <> 0) or (Reason <> 0) then Exit;
        if not UninstallSilent then
          if MsgBox(CustomMessage('Close'), mbConfirmation, MB_YESNO or MB_DEFBUTTON2) <> IDYES then Exit;
        Status := RMShutdown(Session, 0, 0);
        Log('Restart Manager shutdown: ' + IntToStr(Status));
        if Status = 0 then begin
          Status := QueryLocks(Session, Count, Reason);
          Result := (Status = 0) and (Count = 0);
        end;
      end;
    finally
      RMEnd(Session);
    end;
  end;
end;

function InitializeUninstall: Boolean;
begin
  Result := CloseMainWindow(UninstallSilent) and ReleaseClient;
  if not Result then begin
    Log(CustomMessage('Busy'));
    if not UninstallSilent then MsgBox(CustomMessage('Busy'), mbError, MB_OK);
  end;
end;

// A felhasználó profiljából csak a KSClient nevű dedikált adattár törölhető.
// Linket sem a gyökérben, sem alatta nem követünk. Silent = mindig megtart.
function PurgeProfile(Dir: String; Depth: Integer): Boolean;
var
  Rec: TFindRec;
  Item: String;
begin
  Result := False;
  if (Depth > 96) or ((Attr(Dir) and $400) <> 0) then Exit;
  if FindFirst(AddBackslash(Dir) + '*', Rec) then begin
    try
      repeat
        if (Rec.Name <> '.') and (Rec.Name <> '..') then begin
          Item := AddBackslash(Dir) + Rec.Name;
          if (Rec.Attributes and $400) <> 0 then Exit;
          if (Rec.Attributes and $10) <> 0 then begin
            if not PurgeProfile(Item, Depth+1) then Exit;
          end else if not DeleteFile(Item) then Exit;
        end;
      until not FindNext(Rec);
    finally
      FindClose(Rec);
    end;
  end;
  Result := RemoveDir(Dir);
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  Data: String;
begin
  if (CurUninstallStep <> usPostUninstall) or UninstallSilent then Exit;
  Data := ExpandConstant('{localappdata}\{#DataName}');
  if not DirExists(Data) then Exit;
  // Az emelt eltávolító is csak a saját fiókjának mappáját ajánlja fel.
  if MsgBox(FmtMessage(CustomMessage('Delete'),[Data]), mbConfirmation,
            MB_YESNO or MB_DEFBUTTON2) = IDYES then
    if not PurgeProfile(Data,0) then MsgBox(CustomMessage('Kept'), mbInformation, MB_OK);
end;
