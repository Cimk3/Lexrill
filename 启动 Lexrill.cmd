@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 24 and try again.
  pause
  exit /b 1
)
if not exist "node_modules\.bin\vite.cmd" (
  call npm.cmd ci
  if errorlevel 1 goto failed
)
if not exist "dist\index.html" (
  call npm.cmd run build
  if errorlevel 1 goto failed
)
node.exe scripts\launch.mjs
if errorlevel 1 goto failed
exit /b 0
:failed
echo Could not start Lexrill. Check the messages above.
pause
exit /b 1
