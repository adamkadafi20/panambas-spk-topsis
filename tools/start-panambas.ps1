#requires -Version 5.1
# Menyalakan MySQL XAMPP + backend Panambas, lalu membuka browser.
param([switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$mysqlExe = 'C:\xampp\mysql\bin\mysqld.exe'
$mysqlIni = 'C:\xampp\mysql\bin\my.ini'
$apiOut = Join-Path $root 'backend\logs\api.out.log'
$apiErr = Join-Path $root 'backend\logs\api.err.log'
$base = 'http://localhost:4000'

function Test-Api {
  try {
    $response = Invoke-WebRequest -Uri "$base/api/health" -UseBasicParsing -TimeoutSec 3
    return $response.StatusCode -eq 200
  } catch {
    return $false
  }
}

Write-Host "`n=== Panambas Launcher ===`n" -ForegroundColor Cyan

if (-not (Get-Process mysqld -ErrorAction SilentlyContinue)) {
  Write-Host '[1/3] Menyalakan MySQL XAMPP...' -ForegroundColor Yellow
  Start-Process -FilePath $mysqlExe -ArgumentList "--defaults-file=$mysqlIni" -WindowStyle Hidden
  Start-Sleep -Seconds 5
} else {
  Write-Host '[1/3] MySQL sudah berjalan.' -ForegroundColor Green
}

if (-not (Test-Api)) {
  Write-Host '[2/3] Menyalakan backend Panambas...' -ForegroundColor Yellow
  New-Item -ItemType Directory -Force (Join-Path $root 'backend\logs') | Out-Null
  Start-Process -FilePath 'node' -ArgumentList 'src/server.js' `
    -WorkingDirectory (Join-Path $root 'backend') -WindowStyle Hidden `
    -RedirectStandardOutput $apiOut -RedirectStandardError $apiErr

  $ready = $false
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 1
    if (Test-Api) { $ready = $true; break }
  }
  if (-not $ready) {
    Write-Host '[GAGAL] Backend tidak merespons. Cek log:' -ForegroundColor Red
    Write-Host "  $apiErr"
    if (Test-Path $apiErr) { Get-Content $apiErr -Tail 20 }
    exit 1
  }
} else {
  Write-Host '[2/3] Backend sudah berjalan.' -ForegroundColor Green
}

if (-not $NoBrowser) {
  Write-Host '[3/3] Membuka browser...' -ForegroundColor Green
  Start-Process $base
} else {
  Write-Host '[3/3] Browser tidak dibuka (mode cek otomatis).' -ForegroundColor DarkGray
}
Write-Host "`nAplikasi: $base" -ForegroundColor Cyan
Write-Host 'Login    : gunakan akun yang tersimpan di database.'
Write-Host 'Pelanggan baru dapat mendaftar melalui halaman /register.'
Write-Host "`nUntuk cek tampilan + screenshot otomatis: .\check-ui.bat" -ForegroundColor DarkGray
