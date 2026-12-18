@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "BOOKERSLOT_LOCAL=1"
if not exist "node_modules\@supabase\ssr\package.json" call npm.cmd ci
echo Test accounts only. Open http://127.0.0.1:3001 in your browser.
call npm.cmd run dev -- --hostname 127.0.0.1 --port 3001
pause
