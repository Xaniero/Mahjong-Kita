@echo off
setlocal
echo Mematikan Server Mahjong dan Tunnel jarak jauh...

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\stop-game.ps1"

taskkill /FI "WINDOWTITLE eq Mahjong Server (Port 3000)*" /F >nul 2>nul
taskkill /FI "WINDOWTITLE eq Mahjong Tunnel (Link Teman)*" /F >nul 2>nul

echo.
echo ============================================================
echo   Server Mahjong dan Tunnel jarak jauh sudah DIMATIKAN.
echo   Untuk menyalakan lagi kapan saja, klik 2x: nyalakan-game.bat
echo ============================================================
echo.
pause
