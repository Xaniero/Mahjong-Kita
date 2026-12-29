param(
  [switch]$CheckOnly
)

$portConns = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
$sshTunnels = Get-CimInstance Win32_Process -Filter "Name='ssh.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like '*127.0.0.1:3000*' -and $_.CommandLine -like '*serveo.net*' }
$cfTunnels = Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like '*3000*' }

if ($CheckOnly) {
  $serverRunning = [bool]($portConns)
  $tunnelRunning = [bool]($sshTunnels -or $cfTunnels)
  Write-Output ("SERVER={0};TUNNEL={1}" -f $serverRunning, $tunnelRunning)
  exit 0
}

$stopped = 0
foreach ($c in $portConns) {
  if ($c.OwningProcess -gt 0) {
    Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue
    $stopped++
  }
}
foreach ($t in $sshTunnels) {
  Stop-Process -Id $t.ProcessId -Force -ErrorAction SilentlyContinue
  $stopped++
}
foreach ($p in $cfTunnels) {
  Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
  $stopped++
}

Write-Host "Proses yang dihentikan: $stopped"
