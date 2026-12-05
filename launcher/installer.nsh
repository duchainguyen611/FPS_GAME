; Thêm vào bộ cài NSIS của launcher (electron-builder gọi các macro này).

; Gỡ cài đặt: xoá cả bộ cài launcher đã tải khi tự cập nhật (%LOCALAPPDATA%\diem-nong-updater).
; Game đã tải (%APPDATA%\Diem Nong) do tuỳ chọn deleteAppDataOnUninstall xoá.
; Khi bộ cài chạy để cập nhật launcher thì giữ nguyên, không xoá gì.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    SetShellVarContext current
    RMDir /r "$LOCALAPPDATA\diem-nong-updater"
  ${endIf}
!macroend
