@echo off
setlocal
echo Mematikan Server Mahjong dan semua tool tunnel...

taskkill /FI "WINDOWTITLE eq Mahjong Server (Port 3000)*" /T /F >nul 2>nul
taskkill /FI "WINDOWTITLE eq Mahjong Tunnel (Ngrok)*" /T /F >nul 2>nul
taskkill /FI "WINDOWTITLE eq Mahjong Tunnel (Link Teman)*" /T /F >nul 2>nul

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\stop-game.ps1"

echo.
pause
