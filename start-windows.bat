@echo off
rem Diorama engine: start it on Windows with one double-click (0.27).
rem 0.95: this is for trying the code in a browser. To just use the engine, install the Windows app
rem from the Releases page: https://github.com/kr-dwarf/diorama-engine/releases
rem What this does, in order:
rem   1. finds Python (or, if there is none, Node.js)
rem   2. starts a small web server for this folder, on this computer only
rem   3. opens the engine in Chrome, or in your default browser
rem Nothing is installed and nothing is changed on your computer. Close this window to stop.
setlocal
cd /d "%~dp0"
title Diorama engine

rem Find a free port, starting at 8765
set PORT=8765
:findport
netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul 2>&1
if errorlevel 1 goto portfree
set /a PORT+=1
if %PORT% GEQ 8775 goto noport
goto findport
:portfree
set URL=http://localhost:%PORT%/

rem Python 3? "python" can be a Microsoft Store shortcut that is not Python, so ask it to really run.
set PY=
python -c "import sys; sys.exit(0 if sys.version_info[0] == 3 else 1)" >nul 2>&1
if not errorlevel 1 set PY=python
if not defined PY (
  py -3 -c "import sys" >nul 2>&1
  if not errorlevel 1 set PY=py -3
)

rem Chrome if it is installed, otherwise the default browser
set OPEN=start "" %URL%
reg query "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe" >nul 2>&1
if not errorlevel 1 set OPEN=start "" chrome %URL%
reg query "HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe" >nul 2>&1
if not errorlevel 1 set OPEN=start "" chrome %URL%

echo.
echo  Diorama engine
echo  -------------------------------------------
echo  (For trying the code. The Windows app on the Releases page is easier.)
echo  Address : %URL%
echo  To stop : close this window, or press Ctrl+C
echo  -------------------------------------------
echo.

if defined PY goto python

where npx >nul 2>&1
if not errorlevel 1 goto node

echo  Python was not found on this computer, and neither was Node.js.
echo.
echo  To fix it:
echo    1. Go to https://www.python.org/downloads/ and install Python 3.
echo    2. On the first screen of the installer, tick "Add python.exe to PATH".
echo    3. Double-click start-windows.bat again.
echo.
pause
exit /b 1

:python
echo  Starting the server with Python...
start "" /b cmd /c ping -n 3 127.0.0.1 ^>nul ^& %OPEN%
%PY% tools\serve.py %PORT%
goto end

:node
echo  Python was not found, so this uses Node.js (npx serve) instead.
echo  npx may ask to download "serve" the first time. Type y and press Enter to allow it.
echo.
start "" /b cmd /c ping -n 6 127.0.0.1 ^>nul ^& %OPEN%
call npx serve -l tcp://127.0.0.1:%PORT% .
goto end

:noport
echo  Ports 8765 to 8774 are all in use. Close another server window and try again.
echo.
pause
exit /b 1

:end
echo.
echo  The server has stopped.
pause
