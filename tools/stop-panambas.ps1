#requires -Version 5.1
# Menghentikan backend Panambas di port 4000. Tambahkan argumen "all" untuk MySQL juga.
param([string]$Mode = '')
$ErrorActionPreference = 'SilentlyContinue'

$connection = Get-NetTCPConnection -LocalPort 4000 -State Listen
if ($connection) {
  $process = Get-Process -Id $connection.OwningProcess
  Write-Host "Menghentikan backend PID $($process.Id) ($($process.ProcessName))..." -ForegroundColor Yellow
  Stop-Process -Id $process.Id -Force
  Write-Host 'Backend dihentikan.' -ForegroundColor Green
} else {
  Write-Host 'Backend tidak sedang berjalan.' -ForegroundColor DarkGray
}

if ($Mode -eq 'all') {
  $mysql = Get-Process mysqld
  if ($mysql) {
    Write-Host 'Menghentikan MySQL XAMPP...' -ForegroundColor Yellow
    Stop-Process -Id $mysql.Id -Force
    Write-Host 'MySQL dihentikan. Ingat: proyek lain yang memakai MySQL juga berhenti.' -ForegroundColor Green
  }
}
