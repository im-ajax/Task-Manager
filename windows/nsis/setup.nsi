Unicode true
!include LogicLib.nsh
!include x64.nsh
!include WinVer.nsh
!include MUI2.nsh
!addplugindir "p"
!define APP "Task manager"
!define ID "com.taskmanager.desktop"
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\${ID}"
Name "${APP}"
OutFile "../Task-manager-setup-1.2.1.exe"
InstallDir "$LOCALAPPDATA\Programs\Task manager"
RequestExecutionLevel user
SetCompressor /SOLID /FINAL lzma
SetCompressorDictSize 64
VIProductVersion 1.2.1.0
VIAddVersionKey ProductName "${APP}"
VIAddVersionKey FileDescription "${APP} setup"
VIAddVersionKey FileVersion 1.2.1
VIAddVersionKey LegalCopyright ""
!define MUI_ICON icon.ico
!define MUI_UNICON icon.ico
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP}.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open Task manager now"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE English
Function .onInit
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "Task manager needs 64-bit Windows 10 or 11."
    Abort
  ${EndIf}
FunctionEnd
Section
  nsExec::Exec 'taskkill /F /IM "${APP}.exe"'
  Pop $0
  Sleep 800
  SetOutPath "$INSTDIR"
  File /r "../dist/win-unpacked/*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortCut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\${APP}.exe"
  WinShell::SetLnkAUMI "$SMPROGRAMS\${APP}.lnk" "${ID}"
  CreateShortCut "$DESKTOP\${APP}.lnk" "$INSTDIR\${APP}.exe"
  WinShell::SetLnkAUMI "$DESKTOP\${APP}.lnk" "${ID}"
  WriteRegStr HKCU "${UN}" DisplayName "${APP}"
  WriteRegStr HKCU "${UN}" DisplayVersion "1.2.1"
  WriteRegStr HKCU "${UN}" DisplayIcon "$INSTDIR\${APP}.exe"
  WriteRegStr HKCU "${UN}" UninstallString '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UN}" NoModify 1
  WriteRegDWORD HKCU "${UN}" NoRepair 1
SectionEnd
Section Uninstall
  ${IfNot} ${FileExists} "$INSTDIR\${APP}.exe"
    Abort
  ${EndIf}
  nsExec::Exec 'taskkill /F /IM "${APP}.exe"'
  Pop $0
  Sleep 800
  Delete "$SMPROGRAMS\${APP}.lnk"
  Delete "$DESKTOP\${APP}.lnk"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "${APP}"
  DeleteRegKey HKCU "${UN}"
  RMDir /r "$INSTDIR"
SectionEnd
