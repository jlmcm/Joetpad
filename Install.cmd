@echo off
setlocal
powershell.exe -NoLogo -NoProfile -File "%~dp0tools\Install-Desktop.ps1"
if errorlevel 1 (
  echo Could not install Joetpad. No existing project was replaced.
  pause
  exit /b 1
)
echo Joetpad is ready on your desktop.
