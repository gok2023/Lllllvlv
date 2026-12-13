; Included by electron-builder before its standard assisted NSIS installer.
; The first upgrade must be checked BEFORE the previous uninstaller is run.
Var existingVersion

!macro stopUnsafeInstall TEXT
  MessageBox MB_OK|MB_ICONSTOP "${TEXT}$\r$\n$\r$\n$INSTDIR" /SD IDOK
  SetErrorLevel 2
  Quit
!macroend

!macro inspectInstallation MODE
  InitPluginsDir
  File /oname=$PLUGINSDIR\windows-install.ps1 "${PROJECT_DIR}\scripts\windows-install.ps1"
  nsExec::ExecToStack '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$PLUGINSDIR\windows-install.ps1" -Directory "$INSTDIR\." -Target "${VERSION}" -Mode "${MODE}"'
  Pop $0
  Pop $1
  ${If} $0 != 0
  ${OrIf} $1 == ""
    !insertmacro stopUnsafeInstall "无法核对 Lllllvlv 安装信息。已停止操作，原文件未删除。"
  ${ElseIf} $1 == "profile"
    !insertmacro stopUnsafeInstall "用户数据位于安装目录中。请先在「设置 → 诊断」将数据迁至安装目录之外，重启确认后再继续。"
  ${ElseIf} $1 == "occupied"
    !insertmacro stopUnsafeInstall "目录内包含其他文件或项目。请先将个人文件与程序分开存放，切勿直接卸载旧版。"
  ${ElseIf} $1 == "location"
    !insertmacro stopUnsafeInstall "安装范围或路径与原有安装不一致。请使用原账户和安装目录。"
  ${ElseIf} $1 == "registration"
    !insertmacro stopUnsafeInstall "Windows 的安装记录与程序或卸载器不一致。请先核对原安装，切勿手动删除目录。"
  ${ElseIf} $1 == "older"
    !insertmacro stopUnsafeInstall "已经安装了更新的 Lllllvlv 版本，已取消降级。"
  ${EndIf}
  StrCpy $existingVersion $1
!macroend

!macro customInit
  ${If} ${Silent}
    !insertmacro inspectInstallation setup
  ${Else}
    !insertmacro inspectInstallation initial
  ${EndIf}
!macroend

!macro customInstallMode
  ${If} $existingVersion != "new"
    ${If} $installMode == "all"
      StrCpy $isForceMachineInstall "1"
    ${Else}
      StrCpy $isForceCurrentInstall "1"
    ${EndIf}
  ${EndIf}
!macroend

!macro customPageAfterChangeDir
  ; Keep the standard new-install directory handling. Validate the final selection
  ; before NSIS enters installSection and invokes uninstallOldVersion.
  !undef MUI_PAGE_CUSTOMFUNCTION_PRE
  !define MUI_PAGE_CUSTOMFUNCTION_PRE confirmInstallation
  Function confirmInstallation
    ${If} $existingVersion == "new"
      Call instFilesPre
    ${EndIf}
    !insertmacro inspectInstallation setup
    ${If} $existingVersion == "new"
      Return
    ${EndIf}
    ${If} $existingVersion == "${VERSION}"
      StrCpy $2 "已安装 Lllllvlv v$existingVersion。要修复此版本吗？"
    ${Else}
      StrCpy $2 "要将 Lllllvlv 从 v$existingVersion 更新至 v${VERSION} 吗？"
    ${EndIf}
    MessageBox MB_OKCANCEL|MB_ICONQUESTION "$2$\r$\n$\r$\n安装位置：$INSTDIR$\r$\n保留已有设置、登录信息和观影记录。" /SD IDCANCEL IDOK proceed
    Quit
    proceed:
  FunctionEnd
!macroend

!macro customUnInit
  !insertmacro inspectInstallation uninstall
!macroend
