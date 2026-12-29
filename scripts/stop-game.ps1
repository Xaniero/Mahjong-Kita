param(
  [switch]$CheckOnly
)

function Get-MahjongTargets {
  $portConns = @(Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue)
  $nodeProcs = @(Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like '*mahjong-multiplayer*' })
  $ngrokProcs = @(Get-CimInstance Win32_Process -Filter "Name='ngrok.exe'" -ErrorAction SilentlyContinue)
  $sshTunnels = @(Get-CimInstance Win32_Process -Filter "Name='ssh.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like '*127.0.0.1:3000*' -or $_.CommandLine -like '*localhost:3000*' })
  $cfTunnels = @(Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like '*3000*' })
  $cmdWrappers = @(Get-CimInstance Win32_Process -Filter "Name='cmd.exe'" -ErrorAction SilentlyContinue |
    Where-Object {
      $_.CommandLine -like '*mahjong-multiplayer*server\index.js*' -or
      ($_.CommandLine -like '*ngrok*' -and $_.CommandLine -like '*3000*')
    })

  return @{
    PortConns   = $portConns
    NodeProcs   = $nodeProcs
    NgrokProcs  = $ngrokProcs
    SshTunnels  = $sshTunnels
    CfTunnels   = $cfTunnels
    CmdWrappers = $cmdWrappers
  }
}

$targets = Get-MahjongTargets

if ($CheckOnly) {
  $serverRunning = ($targets.PortConns.Count -gt 0) -or ($targets.NodeProcs.Count -gt 0)
  $tunnelRunning = ($targets.NgrokProcs.Count -gt 0) -or ($targets.SshTunnels.Count -gt 0) -or ($targets.CfTunnels.Count -gt 0)
  Write-Output ("SERVER={0};TUNNEL={1}" -f $serverRunning, $tunnelRunning)
  exit 0
}

$stoppedIds = New-Object System.Collections.Generic.HashSet[int]

function Stop-PidSafe([int]$ProcessId) {
  if ($ProcessId -le 0) { return }
  if ($stoppedIds.Add($ProcessId)) {
    Stop-Process -Id $ProcessId -Force -ErrorAction SilentlyContinue
  }
}

foreach ($c in $targets.PortConns)   { Stop-PidSafe $c.OwningProcess }
foreach ($p in $targets.NodeProcs)   { Stop-PidSafe $p.ProcessId }
foreach ($p in $targets.NgrokProcs)  { Stop-PidSafe $p.ProcessId }
foreach ($p in $targets.SshTunnels)  { Stop-PidSafe $p.ProcessId }
foreach ($p in $targets.CfTunnels)   { Stop-PidSafe $p.ProcessId }
foreach ($p in $targets.CmdWrappers) { Stop-PidSafe $p.ProcessId }

Start-Sleep -Milliseconds 450

$after = Get-MahjongTargets
$cleanPort   = ($after.PortConns.Count -eq 0)
$cleanNode   = ($after.NodeProcs.Count -eq 0)
$cleanNgrok  = ($after.NgrokProcs.Count -eq 0)
$cleanOther  = ($after.SshTunnels.Count -eq 0) -and ($after.CfTunnels.Count -eq 0)

Write-Host ""
Write-Host "Proses dihentikan : $($stoppedIds.Count)"
Write-Host "--------------------------------------------"
Write-Host ("Port 3000         : {0}" -f ($(if ($cleanPort)  { "BERSIH (mati)" } else { "MASIH AKTIF!" })))
Write-Host ("Server Node.js    : {0}" -f ($(if ($cleanNode)  { "BERSIH (mati)" } else { "MASIH AKTIF!" })))
Write-Host ("Tunnel Ngrok      : {0}" -f ($(if ($cleanNgrok) { "BERSIH (mati)" } else { "MASIH AKTIF!" })))
Write-Host ("Tunnel Lainnya    : {0}" -f ($(if ($cleanOther) { "BERSIH (mati)" } else { "MASIH AKTIF!" })))
Write-Host "--------------------------------------------"

if ($cleanPort -and $cleanNode -and $cleanNgrok -and $cleanOther) {
  Write-Host "SEMUA SUDAH BERSIH. Tidak ada server atau tunnel yang menyala."
  exit 0
} else {
  Write-Host "PERINGATAN: Masih ada proses yang belum berhenti. Coba jalankan sebagai Administrator."
  exit 1
}
