#requires -Version 5.1
# Menjalankan smoke test UI dan menyimpan screenshot semua halaman utama.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$uiDir = Join-Path $root 'tools\ui-test'
$shotDir = Join-Path $root 'tools\screenshots'

Write-Host "`n=== Panambas UI Check ===`n" -ForegroundColor Cyan

# 1. Pastikan layanan hidup (memakai launcher yang sama).
& (Join-Path $PSScriptRoot 'start-panambas.ps1') -NoBrowser | Out-Host

# 2. Pastikan dependensi puppeteer-core tersedia.
if (-not (Test-Path (Join-Path $uiDir 'node_modules\puppeteer-core'))) {
  Write-Host "`nMenyiapkan puppeteer-core (sekali saja)..." -ForegroundColor Yellow
  Push-Location $uiDir
  try { npm install --no-audit --no-fund | Out-Host } finally { Pop-Location }
}

# 3. Ambil screenshot.
Write-Host "`nMengambil screenshot..." -ForegroundColor Yellow
Push-Location $uiDir
try {
  node screenshot.js
  $exit = $LASTEXITCODE
} finally {
  Pop-Location
}

# 4. Buka folder hasil.
if (Test-Path $shotDir) { Start-Process explorer.exe $shotDir }
Write-Host "`nScreenshot & laporan: $shotDir" -ForegroundColor Cyan
Write-Host 'Buka file PNG untuk melihat tampilan terakhir tanpa perlu AI/kuota.' -ForegroundColor DarkGray

if ($exit -ne 0) { exit $exit }
