@echo off
rem Double-click to run the rebuilt AeraLiving site and dashboard on this computer.
rem Opens two windows: the local database and the website. Press Ctrl+C in each to stop
rem (stop the database window first so it saves its data).
cd /d "%~dp0"
curl -s -o nul http://127.0.0.1:3000/ && (echo Something is already running on port 3000. Close it first. & pause & exit /b 1)
start "AeraLiving database" cmd /k call "%~dp0local-db\start-database.cmd"
echo Waiting for the local database to start...
:wait
timeout /t 3 /nobreak >nul
curl -s -o nul http://127.0.0.1:8080/ || goto wait
if not exist ".next\BUILD_ID" (
  echo First run: building the site. This takes a minute...
  call npm run build || (echo Build failed. & pause & exit /b 1)
)
start "AeraLiving website" cmd /k "cd /d "%~dp0" && npm run start"
timeout /t 5 /nobreak >nul
start "" http://localhost:3000
start "" http://localhost:3000/su/login
