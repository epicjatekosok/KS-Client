Unicode true
!include "WinVer.nsh"
!include "x64.nsh"
!include "LogicLib.nsh"
!include "MUI2.nsh"

Name "KS Client for Windows 7 x64 (Legacy Beta)"
OutFile "${SETUP_FILE}"
InstallDir "$LOCALAPPDATA\Programs\KS Client Windows 7"
RequestExecutionLevel user
SetCompressor /SOLID lzma
ShowInstDetails show
VIProductVersion "${RELEASE_VERSION}.0"
VIAddVersionKey "ProductName" "KS Client for Windows 7 x64"
VIAddVersionKey "FileDescription" "KS Client legacy offline installer"
VIAddVersionKey "FileVersion" "${RELEASE_VERSION}"
VIAddVersionKey "LegalCopyright" "KS Client contributors"
!define MUI_ICON "${ICON_FILE}"
!define MUI_UNICON "${ICON_FILE}"
!define MUI_WELCOMEPAGE_TEXT "This separate edition includes Electron 22 for Windows 7 SP1 x64. That browser engine no longer receives security fixes. Install it only if you need to run KS Client on a legacy system. Setup works offline. Future versions must be installed manually from GitHub Releases."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_LICENSE "${PAYLOAD_DIRECTORY}\LICENSE"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

!define REG_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\KSClientWindows7"

Function .onInit
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin7}
    SetErrorLevel 1
    MessageBox MB_ICONSTOP "This installer requires a 64-bit edition of Windows 7 SP1 or later." /SD IDOK
    Abort
  ${EndIf}
  ${If} ${IsWin7}
  ${AndIfNot} ${AtLeastServicePack} 1
    SetErrorLevel 1
    MessageBox MB_ICONSTOP "Install Windows 7 Service Pack 1 before running Setup." /SD IDOK
    Abort
  ${EndIf}
  ; Use a fixed per-user folder and keep the regular installation separate.
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\KS Client Windows 7"
FunctionEnd

Section "KS Client"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  File /r "${PAYLOAD_DIRECTORY}\*"
  WriteUninstaller "$INSTDIR\Uninstall-KS-Client-Win7.exe"
  CreateShortcut "$DESKTOP\KS Client Windows 7.lnk" "$INSTDIR\KSClientGame.exe"
  CreateShortcut "$SMPROGRAMS\KS Client Windows 7.lnk" "$INSTDIR\KSClientGame.exe"
  WriteRegStr HKCU "${REG_KEY}" "DisplayName" "KS Client for Windows 7 x64 (Legacy Beta)"
  WriteRegStr HKCU "${REG_KEY}" "DisplayVersion" "${RELEASE_VERSION}"
  WriteRegStr HKCU "${REG_KEY}" "Publisher" "KS Client"
  WriteRegStr HKCU "${REG_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${REG_KEY}" "DisplayIcon" "$INSTDIR\KSClientGame.exe,0"
  WriteRegStr HKCU "${REG_KEY}" "UninstallString" '$\"$INSTDIR\Uninstall-KS-Client-Win7.exe$\"'
  WriteRegDWORD HKCU "${REG_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${REG_KEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  ${If} $INSTDIR != "$LOCALAPPDATA\Programs\KS Client Windows 7"
    SetErrorLevel 1
    Abort
  ${EndIf}
  ; Delete only files from the verified payload. Keep user data and unknown files.
  !include "${UNINSTALL_MANIFEST}"
  Delete "$INSTDIR\Uninstall-KS-Client-Win7.exe"
  RMDir "$INSTDIR"
  Delete "$DESKTOP\KS Client Windows 7.lnk"
  Delete "$SMPROGRAMS\KS Client Windows 7.lnk"
  DeleteRegKey HKCU "${REG_KEY}"
SectionEnd
