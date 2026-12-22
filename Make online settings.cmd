@echo off
rem Double-click after downloading the Firebase key. Makes the settings file to import into Vercel.
cd /d "%~dp0"
node scripts\online-settings.mjs
pause
