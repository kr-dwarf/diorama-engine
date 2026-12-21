@echo off
rem Diorama engine desktop app: try it on Windows with one double-click (0.67).
rem 0.95: this is for working on the app's code. To just use the app, install it from the Releases page:
rem https://github.com/kr-dwarf/diorama-engine/releases
rem What this does, in order:
rem   1. checks that Node.js 22.12 or newer is installed
rem   2. the first time only, downloads Electron into this folder (desktop\node_modules), about 200 MB
rem   3. opens the engine in its own window
rem Nothing is installed outside this folder. To remove it, delete desktop\node_modules.
setlocal
cd /d "%~dp0"
title Diorama engine (desktop)

where node >nul 2>&1
if errorlevel 1 goto nonode
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=12)?0:1)" >nul 2>&1
if errorlevel 1 goto oldnode

echo  Diorama engine desktop app, from the code (for working on the app).
echo  To just use it, install the Windows app from the Releases page instead.
echo.
if exist node_modules\electron goto run
echo  The first time, Electron is downloaded into this folder. This can take a few minutes.
call npm install --no-audit --no-fund
if errorlevel 1 goto failed

:run
call npm start
goto end

:nonode
echo  Node.js was not found on this computer.
echo  Install Node.js 22 or newer from https://nodejs.org/ and double-click this file again.
pause
exit /b 1

:oldnode
echo  This Node.js is too old. Install Node.js 22.12 or newer from https://nodejs.org/ and try again.
pause
exit /b 1

:failed
echo  The download did not finish. Check the internet connection and try again.
pause
exit /b 1

:end
endlocal
