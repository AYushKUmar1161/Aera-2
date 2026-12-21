@echo off
rem Starts the local AeraLiving (rebuild) database (Firebase emulator) on this computer only.
rem Data is kept in the "data" folder next to this file. Nothing goes to the real Firebase.
cd /d "%~dp0"
rem Needs Java 21+ and the Firebase CLI (npm install -g firebase-tools).
rem Uses JAVA_HOME if set, else a JDK in %USERPROFILE%\rea-tools\jdk, else java on PATH.
if not defined JAVA_HOME if exist "%USERPROFILE%\rea-tools\jdk\jdk-25.0.5.1+2\bin\java.exe" set "JAVA_HOME=%USERPROFILE%\rea-tools\jdk\jdk-25.0.5.1+2"
if defined JAVA_HOME set "PATH=%JAVA_HOME%\bin;%PATH%"
set FIREBASE_CLI_DISABLE_UPDATE_CHECK=1
if exist "data\firebase-export-metadata.json" (
  call firebase emulators:start --project demo-aera-rebuild --import data --export-on-exit data
) else (
  call firebase emulators:start --project demo-aera-rebuild --export-on-exit data
)
