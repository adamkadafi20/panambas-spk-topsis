@echo off
setlocal
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\start-panambas.ps1"
if errorlevel 1 (
  echo.
  echo Gagal menjalankan Panambas. Periksa pesan di atas.
  pause
)
endlocal
