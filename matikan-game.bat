@echo off
setlocal
echo Mematikan Server Mahjong dan Ngrok Tunnel...

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\stop-game.ps1"

taskkill /FI "WINDOWTITLE eq Mahjong Server (Port 3000)*" /F >nul 2>nul
taskkill /FI "WINDOWTITLE eq Mahjong Tunnel (Ngrok)*" /F >nul 2>nul

echo.
echo ============================================================
echo   Server Mahjong dan Ngrok Tunnel sudah DIMATIKAN.
echo   Untuk menyalakan lagi kapan saja, klik 2x: nyalakan-game.bat
echo ============================================================
echo.
pause
