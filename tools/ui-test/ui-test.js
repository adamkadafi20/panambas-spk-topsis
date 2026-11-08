const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.PANAMBAS_BASE_URL || 'http://localhost:4000';
const stamp = Date.now();
const qaEmail = `qa.ui.regress.${stamp}@panambas.test`;
const qaPassword = 'Panambas2026';
const results = [];
const consoleErrors = [];

function ok(name, extra = '') {
  results.push({ name, status: 'PASS', extra });
  console.log(`PASS  ${name}${extra ? ' -> ' + extra : ''}`);
}
function fail(name, error) {
  results.push({ name, status: 'FAIL', extra: String(error) });
  console.log(`FAIL  ${name} -> ${error}`);
}

async function track(page) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));
  page.on('requestfailed', (req) => {
    const url = req.url();
    if (url.includes('favicon')) return;
    consoleErrors.push(`requestfailed: ${url} ${req.failure() ? req.failure().errorText : ''}`);
  });
}

async function cleanupQaUser() {
  try {
    const mysql = require(path.join(__dirname, '..', '..', 'backend', 'node_modules', 'mysql2', 'promise'));
    const envPath = path.join(__dirname, '..', '..', 'backend', '.env');
    const env = {};
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m) env[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
    }
    const pool = mysql.createPool({
      host: env.DB_HOST || '127.0.0.1',
      port: Number(env.DB_PORT || 3306),
      user: env.DB_USER,
      password: env.DB_PASSWORD,
      database: env.DB_NAME || 'panambas_spk',
    });
    const [rows] = await pool.query('SELECT id FROM users WHERE email = ?', [qaEmail]);
    if (rows.length) {
      await pool.query('DELETE FROM activity_logs WHERE user_id = ?', [rows[0].id]);
      await pool.query('DELETE FROM users WHERE id = ?', [rows[0].id]);
    }
    await pool.end();
    return rows.length ? 'akun QA dihapus' : 'tidak ada akun QA untuk dibersihkan';
  } catch (error) {
    return `gagal membersihkan akun QA: ${error.message}`;
  }
}

async function login(page, email, password, expectedPath) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle0' });
  await page.type('#email', email);
  await page.type('#password', password);
  await Promise.all([
    page.waitForFunction((p) => window.location.pathname === p, { timeout: 15000 }, expectedPath),
    page.click('button[type="submit"]'),
  ]);
}

async function assertRoute(page, path, expectedTexts, label) {
  try {
    await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle0' });
    await page.waitForFunction(
      (texts) => {
        const body = document.body.innerText.toLowerCase();
        return texts.every((text) => body.includes(text.toLowerCase()));
      },
      { timeout: 15000 },
      expectedTexts
    );
    const body = await page.evaluate(() => document.body.innerText);
    for (const text of expectedTexts) {
      if (!body.toLowerCase().includes(text.toLowerCase())) throw new Error(`teks "${text}" tidak ditemukan`);
    }
    if (/Unexpected Application Error|Cannot read propert|Minified React error/i.test(body)) {
      throw new Error('pesan error React terdeteksi di halaman');
    }
    const title = await page.title();
    ok(label || path, title);
  } catch (error) {
    fail(label || path, error);
  }
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=id-ID'],
    defaultViewport: { width: 1440, height: 900 },
  });

  try {
    const page = await browser.newPage();
    await track(page);

    // ---- Customer flow ----
    try {
      await login(page, 'budi@example.com', 'pelanggan123', '/app');
      ok('Login pelanggan lewat UI', 'redirect /app');
    } catch (error) {
      fail('Login pelanggan lewat UI', error);
    }

    await assertRoute(page, '/app', ['Halo,', 'Rekomendasi terbaru', 'Tanaman pilihan Panambas'], 'Customer dashboard');
    await assertRoute(page, '/app/katalog', ['Monstera Deliciosa', 'Spider Plant', 'Katalog'], 'Customer katalog');
    await assertRoute(page, '/app/katalog/monstera-deliciosa', ['Monstera Deliciosa', 'Skor matriks keputusan', 'Tersimpan'], 'Detail tanaman');
    await assertRoute(page, '/app/konsultasi', ['Konsultasi Preferensi', 'Intensitas cahaya', 'Lanjutkan'], 'Konsultasi step 1');
    await assertRoute(page, '/app/riwayat', ['Riwayat'], 'Riwayat konsultasi');
    await assertRoute(page, '/app/favorit', ['Favorit'], 'Favorit');
    await assertRoute(page, '/app/panduan', ['Panduan'], 'Panduan perawatan');
    await assertRoute(page, '/app/perbandingan', ['Perbandingan Tanaman', 'Pilih tanaman'], 'Perbandingan tanaman');
    await assertRoute(page, '/app/profil', ['Profil'], 'Profil pelanggan');

    // Role guard: customer -> /admin should go back to /app
    try {
      await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle0' });
      await page.waitForFunction(() => window.location.pathname.startsWith('/app'), { timeout: 10000 });
      ok('Role guard pelanggan tidak bisa masuk /admin', 'redirect /app');
    } catch (error) {
      fail('Role guard pelanggan tidak bisa masuk /admin', error);
    }

    // Full consultation wizard — memakai akun QA terisolasi agar riwayat pelanggan asli tidak berubah
    let qaContext = null;
    try {
      const registerResponse = await fetch(`${BASE}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'QA UI Regresi', email: qaEmail, password: qaPassword, confirmPassword: qaPassword }),
      });
      if (!registerResponse.ok) throw new Error(`registrasi QA gagal: HTTP ${registerResponse.status}`);

      qaContext = await browser.createBrowserContext();
      const qaPage = await qaContext.newPage();
      await track(qaPage);
      await login(qaPage, qaEmail, qaPassword, '/app');

      await qaPage.goto(`${BASE}/app/konsultasi`, { waitUntil: 'networkidle0' });
      for (let i = 0; i < 3; i += 1) {
        await qaPage.evaluate(() => {
          const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Lanjutkan'));
          if (!btn) throw new Error('tombol Lanjutkan tidak ada');
          btn.click();
        });
        await new Promise((r) => setTimeout(r, 350));
      }
      await qaPage.evaluate(() => {
        const box = document.querySelector('input[type="checkbox"]');
        if (!box) throw new Error('checkbox persetujuan tidak ada');
        if (!box.checked) box.click();
      });
      await qaPage.evaluate(() => {
        const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Proses Rekomendasi'));
        if (!btn) throw new Error('tombol Proses Rekomendasi tidak ada');
        btn.click();
      });
      await qaPage.waitForFunction(() => /^\/app\/hasil\/\d+$/.test(window.location.pathname), { timeout: 20000 });
      await qaPage.waitForFunction(() => document.body.innerText.includes('Peringkat lengkap'), { timeout: 15000 });
      const body = await qaPage.evaluate(() => document.body.innerText);
      if (!body.includes('Rekomendasi #1')) throw new Error('kartu rekomendasi #1 tidak tampil');
      ok('Wizard konsultasi 4 langkah sampai hasil TOPSIS', await qaPage.evaluate(() => window.location.pathname));

      // Traceability tabs
      for (const tab of ['Matriks Keputusan (X)', 'Normalisasi (R)', 'Terbobot (Y)', 'Jarak & Preferensi']) {
        await qaPage.evaluate((label) => {
          const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes(label));
          if (!btn) throw new Error(`tab ${label} tidak ada`);
          btn.click();
        }, tab);
        await new Promise((r) => setTimeout(r, 250));
      }
      ok('Tab transparansi perhitungan dapat dibuka', '4 tab');
    } catch (error) {
      fail('Wizard konsultasi sampai hasil TOPSIS', error);
    } finally {
      if (qaContext) await qaContext.close();
    }

    // Mobile responsiveness + overflow
    try {
      const mobile = await browser.newPage();
      await track(mobile);
      await mobile.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
      await mobile.goto(`${BASE}/app/katalog`, { waitUntil: 'networkidle0' });
      await mobile.waitForFunction(() => document.body.innerText.includes('Monstera Deliciosa'), { timeout: 15000 });
      const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 1) throw new Error(`horizontal overflow ${overflow}px`);
      const hasMenu = await mobile.evaluate(() => Boolean(document.querySelector('button[aria-label]')) || Boolean(document.querySelector('header button')));
      if (!hasMenu) throw new Error('tombol menu mobile tidak ditemukan');
      ok('Responsif mobile 390px tanpa overflow horizontal');
      await mobile.close();
    } catch (error) {
      fail('Responsif mobile 390px', error);
    }

    // ---- Admin flow ----
    const adminContext = await browser.createBrowserContext();
    const admin = await adminContext.newPage();
    await track(admin);
    try {
      await login(admin, 'admin@panambas.id', 'admin123', '/admin');
      ok('Login admin lewat UI', 'redirect /admin');
    } catch (error) {
      fail('Login admin lewat UI', error);
    }

    await assertRoute(admin, '/admin', ['Dashboard Admin', 'Data tanaman', 'Kriteria & bobot'], 'Admin dashboard');
    await assertRoute(admin, '/admin/tanaman', ['Tanaman', 'Tambah'], 'Admin kelola tanaman');
    await assertRoute(admin, '/admin/kriteria', ['Kriteria', 'Bobot', '100'], 'Admin kriteria & bobot');
    await assertRoute(admin, '/admin/matriks', ['Matriks'], 'Admin matriks keputusan');
    await assertRoute(admin, '/admin/analitik', ['Analitik', 'Laporan'], 'Admin analitik & laporan');
    await assertRoute(admin, '/admin/profil', ['Profil'], 'Profil admin');

    try {
      await admin.goto(`${BASE}/app`, { waitUntil: 'networkidle0' });
      await admin.waitForFunction(() => window.location.pathname.startsWith('/admin'), { timeout: 10000 });
      ok('Role guard admin diarahkan dari /app ke /admin');
    } catch (error) {
      fail('Role guard admin diarahkan dari /app ke /admin', error);
    }

    // Admin plant modal opens (no submit)
    try {
      await admin.goto(`${BASE}/admin/tanaman`, { waitUntil: 'networkidle0' });
      await admin.evaluate(() => {
        const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Tambah'));
        if (!btn) throw new Error('tombol Tambah tidak ada');
        btn.click();
      });
      await admin.waitForFunction(() => document.body.innerText.includes('Tambah Tanaman') || document.body.innerText.includes('Simpan'), { timeout: 8000 });
      ok('Modal tambah tanaman terbuka');
      await admin.keyboard.press('Escape');
    } catch (error) {
      fail('Modal tambah tanaman terbuka', error);
    }

    await adminContext.close();
  } finally {
    await browser.close();
  }

  const qaCleanup = await cleanupQaUser();
  console.log(`\nQA cleanup: ${qaCleanup}`);

  const failures = results.filter((r) => r.status === 'FAIL');
  console.log(`\n=== UI RESULT: ${results.length - failures.length} passed, ${failures.length} failed ===`);
  if (consoleErrors.length) {
    console.log('\n=== BROWSER ERRORS ===');
    for (const err of [...new Set(consoleErrors)]) console.log(err);
  } else {
    console.log('Browser console/network errors: none');
  }
  fs.writeFileSync('ui-test-result.json', JSON.stringify({ results, consoleErrors: [...new Set(consoleErrors)] }, null, 2));
  process.exit(failures.length ? 1 : 0);
})().catch((error) => {
  console.error('FATAL', error);
  process.exit(1);
});
