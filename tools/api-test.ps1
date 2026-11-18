$ErrorActionPreference = 'Stop'
$base = 'http://localhost:4000/api'
$pass = 0
$fail = 0

function Test-Case {
  param([string]$Name, [scriptblock]$Action)
  try {
    & $Action | Out-Null
    Write-Host "PASS  $Name" -ForegroundColor Green
    $script:pass++
  } catch {
    Write-Host "FAIL  $Name -> $($_.Exception.Message)" -ForegroundColor Red
    $script:fail++
  }
}

function Invoke-Api {
  param([string]$Method, [string]$Path, $Body, [string]$Token, [int[]]$Expect)
  $headers = @{}
  if ($Token) { $headers['Authorization'] = "Bearer $Token" }
  $params = @{ Uri = "$base$Path"; Method = $Method; Headers = $headers; ContentType = 'application/json' }
  if ($null -ne $Body) { $params['Body'] = ($Body | ConvertTo-Json -Depth 12) }
  try {
    $response = Invoke-WebRequest @params -UseBasicParsing
    $status = [int]$response.StatusCode
    $data = $response.Content | ConvertFrom-Json
  } catch {
    $status = [int]$_.Exception.Response.StatusCode
    $stream = $_.Exception.Response.GetResponseStream()
    $reader = New-Object System.IO.StreamReader($stream)
    $text = $reader.ReadToEnd()
    $data = $text | ConvertFrom-Json
  }
  if ($Expect -and $status -notin $Expect) {
    throw "HTTP $status (expected $($Expect -join ',')): $($data.message)"
  }
  return [pscustomobject]@{ Status = $status; Data = $data }
}

# Menghapus akun QA terisolasi beserta turunannya (konsultasi, rekomendasi, favorit, log).
# Data pengguna asli tidak disentuh.
function Remove-IsolatedUser {
  param([string]$Email)
  if (-not $Email) { return }
  $env:QA_CLEANUP_EMAIL = $Email
  $env:PANAMBAS_ROOT = (Split-Path -Parent $PSScriptRoot)
  $cleanupSource = @'
const fs = require('fs');
const path = require('path');
const root = process.env.PANAMBAS_ROOT;
const mysql = require(path.join(root, 'backend', 'node_modules', 'mysql2', 'promise'));
const env = {};
try {
  const text = fs.readFileSync(path.join(root, 'backend', '.env'), 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
  }
} catch (e) {}
(async () => {
  const pool = mysql.createPool({
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME || 'panambas_spk',
  });
  const [rows] = await pool.query('SELECT id FROM users WHERE email = ?', [process.env.QA_CLEANUP_EMAIL]);
  if (rows.length) {
    await pool.query('DELETE FROM activity_logs WHERE user_id = ?', [rows[0].id]);
    await pool.query('DELETE FROM users WHERE id = ?', [rows[0].id]);
  }
  await pool.end();
})().catch((e) => { console.error('cleanup error:', e.message); process.exitCode = 1; });
'@
  $cleanupSource | node --input-type=commonjs -
}

Write-Host "`n=== Panambas API Test Suite ===`n" -ForegroundColor Cyan

$health = $null
Test-Case 'Health check reports connected database' {
  $script:health = Invoke-Api GET '/health' $null $null @(200)
  if ($health.Data.database -ne 'connected') { throw 'database not connected' }
}

$admin = $null
Test-Case 'Admin login returns JWT + role admin' {
  $script:admin = Invoke-Api POST '/auth/login' @{ email = 'admin@panambas.id'; password = 'admin123' } $null @(200)
  if ($admin.Data.user.role -ne 'admin') { throw 'role mismatch' }
  if (-not $admin.Data.token) { throw 'token missing' }
}

$existingCustomer = $null
Test-Case 'Existing customer login returns JWT + role customer' {
  $script:existingCustomer = Invoke-Api POST '/auth/login' @{ email = 'budi@example.com'; password = 'pelanggan123' } $null @(200)
  if ($existingCustomer.Data.user.role -ne 'customer') { throw 'role mismatch' }
}

Test-Case 'Wrong password is rejected (401)' {
  Invoke-Api POST '/auth/login' @{ email = 'admin@panambas.id'; password = 'salah123' } $null @(401)
}

Test-Case 'Protected route without token is rejected (401)' {
  Invoke-Api GET '/favorites' $null $null @(401)
}

# Akun QA terisolasi: konsultasi & favorit uji tidak boleh mencemari data pengguna asli.
$customer = $null
$qaEmail = $null
$qaPassword = 'Panambas2026'
Test-Case 'Isolated QA customer registration + login' {
  $script:qaEmail = "qa.api.$([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())@panambas.test"
  Invoke-Api POST '/auth/register' @{ name = 'QA API Regresi'; email = $qaEmail; password = $qaPassword; confirmPassword = $qaPassword } $null @(201)
  $script:customer = Invoke-Api POST '/auth/login' @{ email = $qaEmail; password = $qaPassword } $null @(200)
  if ($customer.Data.user.role -ne 'customer') { throw 'role mismatch' }
}

Test-Case 'Customer cannot access admin matrix (403)' {
  Invoke-Api GET '/matrix' $null $customer.Data.token @(403)
}

$plants = $null
Test-Case 'Plant catalog contains all 8 seeded alternatives' {
  $script:plants = Invoke-Api GET '/plants'
  $seededSlugs = @(
    'monstera-deliciosa', 'snake-plant', 'peace-lily', 'golden-pothos',
    'zz-plant', 'calathea-orbifolia', 'aloe-vera', 'spider-plant'
  )
  $slugs = @($plants.Data.plants | ForEach-Object { $_.slug })
  # Data tambahan buatan pengguna boleh ada; minimal 8 tanaman seed harus lengkap.
  if ($slugs.Count -lt 8) { throw "expected at least 8 plants, got $($slugs.Count)" }
  foreach ($slug in $seededSlugs) {
    if ($slug -notin $slugs) { throw "seeded plant missing: $slug" }
  }
}

Test-Case 'Plant detail by slug returns scores' {
  $detail = Invoke-Api GET '/plants/monstera-deliciosa'
  if (-not $detail.Data.plant.name) { throw 'plant payload missing' }
  if (($detail.Data.scores | Measure-Object).Count -ne 8) { throw 'expected 8 criterion scores' }
}

$criteria = $null
Test-Case 'Criteria total weight equals exactly 100%' {
  $script:criteria = Invoke-Api GET '/criteria'
  if ([math]::Abs([double]$criteria.Data.totalWeight - 100) -gt 0.01) { throw "total=$($criteria.Data.totalWeight)" }
  if (($criteria.Data.criteria | Measure-Object).Count -ne 8) { throw 'expected 8 criteria' }
}

Test-Case 'Admin decision matrix covers every plant and criterion' {
  $matrix = Invoke-Api GET '/matrix' $null $admin.Data.token
  if (($matrix.Data.plants | Measure-Object).Count -lt 8) { throw 'expected at least 8 rows' }
  if (($matrix.Data.criteria | Measure-Object).Count -ne 8) { throw 'expected 8 columns' }
  foreach ($plant in $matrix.Data.plants) {
    $row = $matrix.Data.matrix.($plant.id)
    if ($null -eq $row) { throw "missing matrix row for plant $($plant.id)" }
    foreach ($criterion in $matrix.Data.criteria) {
      if ($null -eq $row.($criterion.code)) { throw "missing score $($criterion.code) for plant $($plant.id)" }
    }
  }
}

Test-Case 'Admin weights validation rejects total under 100 (400)' {
  $body = @{ weights = @($criteria.Data.criteria | ForEach-Object { [pscustomobject]@{ id = $_.id; weight = 1 } }) }
  Invoke-Api PUT '/criteria/weights' $body $admin.Data.token @(400)
}

$history = $null
Test-Case 'Customer history is scoped to own consultations' {
  $script:history = Invoke-Api GET '/consultations' $null $existingCustomer.Data.token
  if (-not ($history.Data.consultations | Measure-Object).Count) { throw 'expected seeded history' }
}

$created = $null
Test-Case 'Customer consultation is processed by TOPSIS (201)' {
  $body = @{
    light = 'bright'; temperature = 27; humidity = 'high'; area = 'large'
    water = 'weekly'; experience = 'beginner'; budget = 250000; petOwner = $true
    notes = 'Uji otomatis: ruang tamu terang dengan kucing.'
  }
  $script:created = Invoke-Api POST '/consultations' $body $customer.Data.token @(201)
  if (-not $created.Data.consultationId) { throw 'consultationId missing' }
  if (-not ($created.Data.result.rows | Measure-Object).Count) { throw 'no ranking rows' }
  $ranking = $created.Data.result.rows
  for ($i = 1; $i -lt $ranking.Count; $i++) {
    if ([double]$ranking[$i-1].preference -lt [double]$ranking[$i].preference) { throw 'ranking not descending' }
  }
}

Test-Case 'Consultation excludes non-pet-safe plants when pet owner' {
  $excluded = @($created.Data.result.excluded)
  if (-not $excluded.Count) { throw 'expected exclusions with pet filter' }
  if ($excluded | Where-Object { $_.reason -notmatch 'hewan' }) { throw 'unexpected exclusion reason' }
}

Test-Case 'Consultation detail stores traceable calculation snapshot' {
  $detail = Invoke-Api GET "/consultations/$($created.Data.consultationId)" $null $customer.Data.token
  if (-not $detail.Data.calculation) { throw 'calculation snapshot missing' }
  if (-not $detail.Data.calculation.idealPositive) { throw 'ideal positive missing' }
  if (-not $detail.Data.recommendations.Count) { throw 'recommendations missing' }
  $calc = $detail.Data.calculation
  if (-not $calc.denominators) { throw 'denominators missing' }
  if (-not $calc.normalization) { throw 'normalization method missing' }
  if (-not $calc.rows[0].distance.dPlusTerms) { throw 'distance detail missing' }
  $criterion = $calc.criteria[0]
  $row = $calc.rows[0]
  $y = [double]$row.weighted.($criterion.code)
  $aPlus = [double]$calc.idealPositive.($criterion.code)
  $expectedSquared = [math]::Round([math]::Pow($y - $aPlus, 2), 6)
  $storedSquared = [double]$row.distance.dPlusTerms.($criterion.code).squared
  if ([math]::Abs($storedSquared - $expectedSquared) -gt 0.000001) {
    throw "stored distance term mismatch: $storedSquared vs $expectedSquared"
  }
  $sum = 0.0
  foreach ($code in $calc.idealPositive.PSObject.Properties.Name) {
    $sum += [double]$row.distance.dPlusTerms.($code).squared
  }
  $dPlus = [math]::Round([math]::Sqrt($sum), 4)
  if ([math]::Abs([double]$row.dPlus - $dPlus) -gt 0.0001) {
    throw "D+ mismatch: $($row.dPlus) vs $dPlus"
  }
}

Test-Case 'Other customer cannot read someone else consultation (403)' {
  $siti = Invoke-Api POST '/auth/login' @{ email = 'siti@example.com'; password = 'pelanggan123' } $null @(200)
  Invoke-Api GET "/consultations/$($created.Data.consultationId)" $null $siti.Data.token @(403)
}

Test-Case 'Favorites add + list + remove lifecycle' {
  $plantId = $plants.Data.plants[0].id
  Invoke-Api POST "/favorites/$plantId" $null $customer.Data.token @(200, 201)
  $list = Invoke-Api GET '/favorites' $null $customer.Data.token
  if (-not ($list.Data.favorites | Where-Object { $_.id -eq $plantId })) { throw 'favorite not listed' }
  Invoke-Api DEL "/favorites/$plantId" $null $customer.Data.token @(200)
  $after = Invoke-Api GET '/favorites' $null $customer.Data.token
  if ($after.Data.favorites | Where-Object { $_.id -eq $plantId }) { throw 'favorite not removed' }
}

Test-Case 'Analytics summary returns stats, trend and distributions' {
  $summary = Invoke-Api GET '/analytics/summary' $null $admin.Data.token
  if ($null -eq $summary.Data.stats.plants) { throw 'stats missing' }
  if (-not ($summary.Data.trend | Measure-Object).Count) { throw 'trend missing' }
}

Test-Case 'Analytics reports support period filter' {
  $from = (Get-Date).AddMonths(-6).ToString('yyyy-MM-dd')
  $to = (Get-Date).ToString('yyyy-MM-dd')
  $reports = Invoke-Api GET "/analytics/reports?from=$from&to=$to" $null $admin.Data.token
  if (-not ($reports.Data.reports | Measure-Object).Count) { throw 'expected reports in range' }
}

Test-Case 'Admin plant validation rejects invalid payload (400)' {
  Invoke-Api POST '/plants' @{ name = 'X'; price = -5 } $admin.Data.token @(400)
}

Test-Case 'Admin can create, update and delete a plant' {
  $createBody = @{
    name = 'Uji Tanaman'; latinName = 'Testus plantus'; category = 'Daun Lebar'; price = 50000
    size = 'small'; light = 'low'; water = 'rare'; humidity = 'low'; tempMin = 18; tempMax = 28
    care = 'easy'; petSafe = 1; stock = 5; description = 'Tanaman untuk pengujian otomatis.'
    tips = 'Siram dua minggu sekali.'; warning = ''
  }
  $createdPlant = Invoke-Api POST '/plants' $createBody $admin.Data.token @(201)
  $id = $createdPlant.Data.plant.id
  $updateBody = $createBody.Clone()
  $updateBody.price = 60000
  $updateBody.name = 'Uji Tanaman Edit'
  Invoke-Api PUT "/plants/$id" $updateBody $admin.Data.token @(200)
  Invoke-Api DEL "/plants/$id" $null $admin.Data.token @(200)
}

Test-Case 'Customer is blocked from plant mutation (403)' {
  Invoke-Api POST '/plants' @{ name = 'Nope' } $customer.Data.token @(403)
}

Test-Case 'Admin criteria create/update/delete lifecycle' {
  $createBody = @{ name = 'Kriteria Uji Otomatis'; description = 'Kriteria sementara untuk pengujian.'; weight = 0; attribute = 'benefit' }
  $newCriterion = Invoke-Api POST '/criteria' $createBody $admin.Data.token @(201)
  $id = $newCriterion.Data.criterion.id
  if (-not $id) { throw 'criterion id missing' }
  if ($newCriterion.Data.criterion.code -ne 'C9') { throw "expected C9, got $($newCriterion.Data.criterion.code)" }
  $updateBody = @{ name = 'Kriteria Uji Diperbarui'; description = 'Diperbarui.'; weight = 0; attribute = 'benefit' }
  Invoke-Api PUT "/criteria/$id" $updateBody $admin.Data.token @(200)
  Invoke-Api DEL "/criteria/$id" $null $admin.Data.token @(200)
  $after = Invoke-Api GET '/criteria'
  if (($after.Data.criteria | Measure-Object).Count -ne 8) { throw 'criteria count not restored' }
  if ([math]::Abs([double]$after.Data.totalWeight - 100) -gt 0.01) { throw 'weight total changed' }
}

Test-Case 'Admin matrix save is idempotent for all criteria' {
  $matrix = Invoke-Api GET '/matrix' $null $admin.Data.token
  $plant = $matrix.Data.plants[0]
  $scores = @{}
  $row = $matrix.Data.matrix.($plant.id)
  foreach ($criterion in $matrix.Data.criteria) {
    $scores[$criterion.code] = [double]$row.($criterion.code)
  }
  Invoke-Api PUT "/matrix/$($plant.id)" @{ scores = $scores } $admin.Data.token @(200)
}

Test-Case 'Authenticated upload accepts a 2 MB-limited image' {
  $image = 'C:\xampp\htdocs\panambas\frontend\public\plants\monstera.jpg'
  $raw = & curl.exe -s -X POST 'http://localhost:4000/api/uploads' -H "Authorization: Bearer $($customer.Data.token)" -F "image=@$image;type=image/jpeg"
  $upload = $raw | ConvertFrom-Json
  if (-not $upload.url) { throw "upload failed: $raw" }
  $uploaded = Join-Path 'C:\xampp\htdocs\panambas\backend' ($upload.url.TrimStart('/') -replace '/', '\')
  if (-not (Test-Path $uploaded)) { throw 'uploaded file not found on disk' }
  Remove-Item $uploaded -Force
}

Test-Case 'Anonymous upload is rejected (401)' {
  $image = 'C:\xampp\htdocs\panambas\frontend\public\plants\monstera.jpg'
  $status = & curl.exe -s -o NUL -w '%{http_code}' -X POST 'http://localhost:4000/api/uploads' -F "image=@$image;type=image/jpeg"
  if ([int]$status -ne 401) { throw "expected 401, got $status" }
}

Remove-IsolatedUser -Email $qaEmail

Write-Host "`n=== Result: $pass passed, $fail failed ===`n" -ForegroundColor $(if ($fail) { 'Red' } else { 'Green' })
if ($fail -gt 0) { exit 1 }
