@echo off
setlocal
title AUTOPILOT
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-autopilot.ps1"
