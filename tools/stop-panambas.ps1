#requires -Version 5.1
# Menghentikan backend Panambas di port 4000. Tambahkan argumen "all" untuk MySQL juga.
param([string]$Mode = '')
$ErrorActionPreference = 'SilentlyContinue'

$connection = Get-NetTCPConnection -LocalPort 4000 -State Listen
if ($connection) {
  $processId = $connection.OwningProcess
  $process = Get-Process -Id $processId
  Write-Host "Menghentikan backend PID $processId ($($process.ProcessName))..." -ForegroundColor Yellow
  try {
    Stop-Process -Id $processId -Force -ErrorAction Stop
  } catch {
    Write-Host "Gagal menghentikan proses: $($_.Exception.Message)" -ForegroundColor Red
  }

  Start-Sleep -Milliseconds 800
  $stillListening = Get-NetTCPConnection -LocalPort 4000 -State Listen -ErrorAction SilentlyContinue
  if ($stillListening) {
    Write-Host 'Port 4000 masih dipakai. Proses kemungkinan berjalan pada level elevasi Windows yang berbeda.' -ForegroundColor Yellow
    Write-Host 'Buka PowerShell sebagai Administrator, lalu jalankan:' -ForegroundColor Yellow
    Write-Host '  .\stop-panambas.bat' -ForegroundColor Cyan
    exit 1
  }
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
