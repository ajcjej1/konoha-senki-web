@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Node.js is required. Install Node.js 24, then run this file again.
  pause
  exit /b 1
)
set "HOST=127.0.0.1"
set "PORT=8766"
echo Open http://127.0.0.1:8766/ in your browser.
echo Press Ctrl+C to stop the server.
node tools\multiplayer-server.mjs
set "SERVER_EXIT=%ERRORLEVEL%"
if not "%SERVER_EXIT%"=="0" pause
exit /b %SERVER_EXIT%

