@echo off
setlocal
set "BOOKERSLOT_LOCAL=0"
title BookerSlot
cd /d "%~dp0" || exit /b 1
if not exist "node_modules\@supabase\ssr\package.json" (
  call npm.cmd ci
  if errorlevel 1 goto failed
)
echo Opening BookerSlot when ready. Keep this window open. Press Ctrl+C to stop.
start "" /b powershell.exe -NoProfile -Command "$url='http://localhost:3000'; for($i=0;$i -lt 60;$i++){try{$r=Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 3; if($r.Content -match 'BookerSlot'){Write-Host $url; try {Start-Process $url -ErrorAction Stop} catch {Write-Host 'Open the link above in your browser.'}; exit}}catch{};Start-Sleep -Seconds 1}"
call npm.cmd run dev -- --hostname 127.0.0.1 --port 3000
if not errorlevel 1 exit /b 0
:failed
echo Check the messages above. If BookerSlot is already running, use http://localhost:3000.
pause
exit /b 1
