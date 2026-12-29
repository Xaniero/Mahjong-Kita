@echo off
setlocal
cd /d "%~dp0"

set "NODE_EXE="
where node >nul 2>nul
if %errorlevel%==0 (
  set "NODE_EXE=node"
  set "NPM_CMD=npm"
) else if exist "C:\laragon\bin\nodejs\node-v18\node.exe" (
  set "PATH=C:\laragon\bin\nodejs\node-v18;%PATH%"
  set "NODE_EXE=C:\laragon\bin\nodejs\node-v18\node.exe"
  set "NPM_CMD=C:\laragon\bin\nodejs\node-v18\npm.cmd"
) else if exist "C:\Program Files\nodejs\node.exe" (
  set "PATH=C:\Program Files\nodejs;%PATH%"
  set "NODE_EXE=C:\Program Files\nodejs\node.exe"
  set "NPM_CMD=C:\Program Files\nodejs\npm.cmd"
)

if "%NODE_EXE%"=="" (
  echo Node.js tidak ditemukan. Pasang Node.js atau aktifkan Laragon terlebih dahulu.
  pause
  exit /b 1
)

if not exist "node_modules\express" (
  echo Memasang paket dependencies pertama kali...
  call "%NPM_CMD%" install
  if errorlevel 1 (
    echo Gagal memasang paket. Periksa koneksi internetmu.
    pause
    exit /b 1
  )
)

for /f "tokens=1,2 delims=;" %%A in ('powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\stop-game.ps1" -CheckOnly') do (
  set "%%A"
  set "%%B"
)

if /i "%SERVER%"=="True" (
  echo Server Mahjong sudah aktif di port 3000.
) else (
  echo Menyalakan Server Mahjong di port 3000...
  start "Mahjong Server (Port 3000)" cmd /k ""%NODE_EXE%" "%~dp0server\index.js""
  timeout /t 2 /nobreak >nul
)

where ssh >nul 2>nul
if %errorlevel%==0 (
  if /i "%TUNNEL%"=="True" (
    echo Tunnel Serveo sudah aktif.
  ) else (
    echo Menyalakan Tunnel jarak jauh ^(Serveo^)...
    start "Mahjong Tunnel (Link Teman)" cmd /k "ssh -o StrictHostKeyChecking=no -o ServerAliveInterval=30 -R 80:127.0.0.1:3000 serveo.net"
  )
) else (
  echo [Info] OpenSSH tidak ditemukan. Game tetap jalan secara lokal di http://localhost:3000
)

echo.
echo ============================================================
echo   MEJA MAHJONG 3D MULTIPLAYER AKTIF
echo   - Akses lokal : http://localhost:3000
echo   - Link teman  : lihat jendela "Mahjong Tunnel (Link Teman)"
echo                   (salin link https://...serveousercontent.com)
echo   - Untuk mematikan semuanya, klik 2x: matikan-game.bat
echo ============================================================
echo.

start "" "http://localhost:3000"
timeout /t 3 /nobreak >nul
exit /b 0
