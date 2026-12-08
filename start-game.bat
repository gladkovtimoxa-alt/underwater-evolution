@echo off
rem Underwater Evolution - zapusk igry dvoinym klikom.
rem Trebuyst ustanovlennyy Node.js (https://nodejs.org).
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js not found. Install it from https://nodejs.org and run again.
  pause
  exit /b 1
)
call npm run start
pause
