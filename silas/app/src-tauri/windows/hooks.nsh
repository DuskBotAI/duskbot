; Windows caches the icons of pinned and desktop shortcuts by file path, so a new icon at the same path stays hidden
; until the shell is told. 0x08000000 is SHCNE_ASSOCCHANGED, which drops that cache; 0x2000 is SHCNE_UPDATEITEM and
; 0x1005 is SHCNF_PATHW | SHCNF_FLUSH.
!macro NSIS_HOOK_POSTINSTALL
  System::Call 'shell32::SHChangeNotify(i 0x2000, i 0x1005, w "$INSTDIR\${MAINBINARYNAME}.exe", p 0)'
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0x1000, p 0, p 0)'
!macroend
