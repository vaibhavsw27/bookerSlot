@echo off
cd /d "%~dp0"
if not exist node_modules\.bin\next.cmd call npm.cmd ci
if errorlevel 1 goto end
call npm.cmd run dev
:end
pause
