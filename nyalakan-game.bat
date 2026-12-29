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

set "NGROK_EXE="
if exist "%LOCALAPPDATA%\Microsoft\WinGet\Packages\Ngrok.Ngrok_Microsoft.Winget.Source_8wekyb3d8bbwe\ngrok.exe" (
  set "NGROK_EXE=%LOCALAPPDATA%\Microsoft\WinGet\Packages\Ngrok.Ngrok_Microsoft.Winget.Source_8wekyb3d8bbwe\ngrok.exe"
) else if exist "%LOCALAPPDATA%\Microsoft\WinGet\Links\ngrok.exe" (
  set "NGROK_EXE=%LOCALAPPDATA%\Microsoft\WinGet\Links\ngrok.exe"
) else (
  where ngrok >nul 2>nul
  if %errorlevel%==0 set "NGROK_EXE=ngrok"
)

set "STATIC_DOMAIN="
if exist "%~dp0ngrok-domain.txt" (
  set /p STATIC_DOMAIN=<"%~dp0ngrok-domain.txt"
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

if not "%NGROK_EXE%"=="" (
  if /i "%TUNNEL%"=="True" (
    echo Ngrok Tunnel sudah aktif.
  ) else (
    echo Menyalakan Ngrok Tunnel ^(routing otomatis server terdekat^)...
    if not "%STATIC_DOMAIN%"=="" (
      start "Mahjong Tunnel (Ngrok)" cmd /k ""%NGROK_EXE%" http 3000 --url https://%STATIC_DOMAIN%"
    ) else (
      start "Mahjong Tunnel (Ngrok)" cmd /k ""%NGROK_EXE%" http 3000"
    )
  )
) else (
  echo [Info] Ngrok belum ditemukan. Game tetap jalan secara lokal di http://localhost:3000
)

echo.
echo ============================================================
echo   MEJA MAHJONG 3D MULTIPLAYER AKTIF
echo   - Akses kamu  : http://localhost:3000
if not "%STATIC_DOMAIN%"=="" (
  echo   - Link teman  : https://%STATIC_DOMAIN%
) else (
  echo   - Link teman  : lihat baris "Forwarding" di jendela
  echo                   "Mahjong Tunnel (Ngrok)" ^(https://...ngrok-free.app^)
)
echo   - Mematikan   : klik 2x matikan-game.bat
echo ============================================================
echo.

start "" "http://localhost:3000"
timeout /t 3 /nobreak >nul
exit /b 0
