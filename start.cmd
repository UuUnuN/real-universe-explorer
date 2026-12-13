@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Please install Node.js 24 or later before starting.
 pause
 exit /b 1
)
node launch.mjs
pause
