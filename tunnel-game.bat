@echo off
rem Underwater Evolution - public access via Cloudflare tunnel.
rem Prints a random https URL (changes on every restart).
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js not found. Install it from https://nodejs.org and run again.
  pause
  exit /b 1
)
call npm run tunnel
pause
