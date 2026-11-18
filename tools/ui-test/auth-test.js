const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.PANAMBAS_BASE_URL || 'http://localhost:4000';
const stamp = Date.now();
const testEmail = `qa.ui.${stamp}@panambas.test`;
const testName = 'QA UI Register';
const testPassword = 'Panambas2026';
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
async function check(name, fn) {
  try {
    const extra = await fn();
    ok(name, extra || '');
  } catch (error) {
    fail(name, error);
  }
}
function track(page) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const location = msg.location && msg.location();
      const where = location && location.url ? ` @ ${location.url}` : '';
      consoleErrors.push(`console: ${msg.text()}${where}`);
    }
  });
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));
  page.on('requestfailed', (request) => {
    if (request.url().includes('favicon')) return;
    consoleErrors.push(`requestfailed: ${request.url()} ${request.failure()?.errorText || ''}`);
  });
}
async function login(page, email, password, expectedPath) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('#email');
  await page.type('#email', email);
  await page.type('#password', password);
  await Promise.all([
    page.waitForFunction((path) => window.location.pathname === path, { timeout: 20000 }, expectedPath),
    page.click('button[type="submit"]'),
  ]);
}
async function noOverflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}
async function bodyText(page) {
  return page.evaluate(() => document.body.innerText);
}

async function cleanupTestUser(email) {
  if (process.env.AUTH_TEST_KEEP_USER === '1') return 'dilewati (AUTH_TEST_KEEP_USER=1)';
  try {
    const mysql = require(path.join(__dirname, '..', '..', 'backend', 'node_modules', 'mysql2', 'promise'));
    const envPath = path.join(__dirname, '..', '..', 'backend', '.env');
    const env = {};
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (match) env[match[1]] = match[2].replace(/^"(.*)"$/, '$1');
    }
    const pool = mysql.createPool({
      host: env.DB_HOST || '127.0.0.1',
      port: Number(env.DB_PORT || 3306),
      user: env.DB_USER,
      password: env.DB_PASSWORD,
      database: env.DB_NAME || 'panambas_spk',
      dateStrings: true,
    });
    const [users] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (users.length === 1) {
      const [children] = await pool.query(
        'SELECT (SELECT COUNT(*) FROM consultations WHERE user_id = ?) AS consultations, (SELECT COUNT(*) FROM favorites WHERE user_id = ?) AS favorites',
        [users[0].id, users[0].id]
      );
      if (Number(children[0].consultations) === 0 && Number(children[0].favorites) === 0) {
        await pool.query('DELETE FROM activity_logs WHERE user_id = ?', [users[0].id]);
        await pool.query('DELETE FROM users WHERE id = ? AND email = ?', [users[0].id, email]);
        await pool.end();
        return 'akun uji dibersihkan';
      }
      await pool.end();
      return 'akun uji memiliki data turunan; tidak dihapus';
    }
    await pool.end();
    return 'tidak ada akun uji untuk dibersihkan';
  } catch (error) {
    return `gagal membersihkan akun uji: ${error.message}`;
  }
}
async function gotoAndExpect(page, path, texts) {
  await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(
    (expected) => {
      const body = document.body.innerText.toLowerCase();
      return expected.every((text) => body.includes(text.toLowerCase()));
    },
    { timeout: 20000 },
    texts
  );
  const body = await bodyText(page);
  if (/Unexpected Application Error|Cannot read propert|Minified React error/i.test(body)) {
    throw new Error('pesan error React terdeteksi');
  }
  return page.title();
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
    track(page);

    await check('Halaman login tanpa elemen akun demo', async () => {
      await page.goto(`${BASE}/login`, { waitUntil: 'networkidle0' });
      const text = (await bodyText(page)).toLowerCase();
      for (const forbidden of ['akun demo', 'aplikasi demo akademik', 'admin123', 'pelanggan123', 'budi@example.com', 'admin@panambas.id']) {
        if (text.includes(forbidden)) throw new Error(`teks terlarang ditemukan: ${forbidden}`);
      }
      const values = await page.evaluate(() => ({
        email: document.querySelector('#email')?.value,
        password: document.querySelector('#password')?.value,
      }));
      if (values.email !== '' || values.password !== '') throw new Error('kolom login terisi otomatis');
      const link = await page.$eval('a[href="/register"]', (el) => el.textContent.trim());
      if (!/Daftar sebagai Pelanggan/i.test(link)) throw new Error('tautan registrasi tidak ada');
      return 'form kosong, tanpa kredensial demo';
    });

    await check('Layout dua kolom login di desktop', async () => {
      const info = await page.evaluate(() => {
        const sections = [...document.querySelectorAll('section')];
        return sections.map((section) => {
          const rect = section.getBoundingClientRect();
          return { width: Math.round(rect.width), x: Math.round(rect.x) };
        });
      });
      if (info.length < 2) throw new Error('panel kiri/kanan tidak ditemukan');
      if (info[0].width < 300 || info[1].width < 300) throw new Error(`lebar panel tidak sesuai: ${JSON.stringify(info)}`);
      return JSON.stringify(info);
    });

    await check('Registrasi tampil dengan form lengkap', async () => {
      await page.goto(`${BASE}/register`, { waitUntil: 'networkidle0' });
      await page.waitForSelector('#name');
      const fields = await page.evaluate(() => ['name', 'email', 'password', 'confirmPassword'].every((id) => Boolean(document.getElementById(id))));
      if (!fields) throw new Error('field registrasi tidak lengkap');
      const text = await bodyText(page);
      if (!/Daftar ke Panambas/i.test(text)) throw new Error('judul registrasi tidak ditemukan');
      if (!/Kembali ke halaman masuk/i.test(text)) throw new Error('tautan kembali ke login tidak ada');
      return '4 field + tautan login';
    });

    await check('Validasi registrasi di sisi klien', async () => {
      await page.click('button[type="submit"]');
      await page.waitForFunction(() => document.body.innerText.includes('Nama lengkap minimal 2 karakter.'), { timeout: 8000 });
      await page.type('#name', testName);
      await page.type('#email', 'email-tidak-valid');
      await page.type('#password', 'abc123');
      await page.type('#confirmPassword', 'abc124');
      await page.click('button[type="submit"]');
      await page.waitForFunction(() => document.body.innerText.includes('Konfirmasi password tidak sama.'), { timeout: 8000 });
      const text = await bodyText(page);
      if (!text.includes('Masukkan alamat email yang valid.')) throw new Error('validasi email tidak tampil');
      if (!text.includes('Password minimal 8 karakter.')) throw new Error('validasi panjang password tidak tampil');
      return 'nama, email, password, konfirmasi';
    });

    await check('Registrasi pelanggan lewat UI', async () => {
      await page.goto(`${BASE}/register`, { waitUntil: 'networkidle0' });
      await page.type('#name', testName);
      await page.type('#email', testEmail);
      await page.type('#password', testPassword);
      await page.type('#confirmPassword', testPassword);
      await Promise.all([
        page.waitForFunction(() => window.location.pathname === '/login', { timeout: 20000 }),
        page.click('button[type="submit"]'),
      ]);
      await page.waitForFunction(() => document.body.innerText.includes('Akun berhasil dibuat'), { timeout: 8000 });
      return testEmail;
    });

    await check('Login pelanggan hasil registrasi lewat UI', async () => {
      await login(page, testEmail, testPassword, '/app');
      await page.waitForFunction(() => document.body.innerText.includes('Halo,'), { timeout: 15000 });
      return 'redirect /app';
    });

    await check('Logout pelanggan menghapus sesi', async () => {
      await page.click('button[title="Logout"]');
      await page.waitForFunction(() => window.location.pathname === '/login', { timeout: 10000 });
      await page.goto(`${BASE}/app`, { waitUntil: 'networkidle0' });
      await page.waitForFunction(() => window.location.pathname === '/login', { timeout: 10000 });
      return 'route privat kembali ke /login';
    });

    await check('Login pelanggan lama tetap berfungsi', async () => {
      await login(page, 'budi@example.com', 'pelanggan123', '/app');
      return 'redirect /app';
    });

    await check('Halaman lupa password menampilkan langkah OTP', async () => {
      await page.goto(`${BASE}/lupa-password`, { waitUntil: 'networkidle0' });
      await page.waitForSelector('#reset-email');
      const text = (await bodyText(page)).toLowerCase();
      for (const expected of ['lupa password?', 'kirim kode otp', 'email akun', 'kode otp 6 digit']) {
        if (!text.includes(expected)) throw new Error(`teks "${expected}" tidak ditemukan`);
      }
      const registerLinks = await page.$$eval('a[href="/login"]', (links) => links.length);
      if (!registerLinks) throw new Error('tautan kembali ke login tidak ada');
      return '3 langkah, tanpa OTP di UI';
    });

    await check('Profil menampilkan password sebelumnya dan avatar', async () => {
      await page.goto(`${BASE}/app/profil`, { waitUntil: 'networkidle0' });
      await page.waitForFunction(
        () => document.body.innerText.toLowerCase().includes('password sebelumnya'),
        { timeout: 15000 }
      );
      const text = (await bodyText(page)).toLowerCase();
      if (!text.includes('foto profil')) throw new Error('panel foto profil tidak ada');
      const avatarInput = await page.$('input[type="file"]');
      if (!avatarInput) throw new Error('input unggah foto tidak ada');
      const accept = await page.$eval('input[type="file"]', (el) => el.getAttribute('accept') || '');
      if (!accept.includes('image/jpeg') || !accept.includes('image/png') || !accept.includes('image/webp')) {
        throw new Error('accept foto tidak sesuai');
      }
      await page.type('input[placeholder="Kosongkan jika tidak diubah"]', 'Panambas2027');
      const confirm = await page.$('input[placeholder="Ulangi password baru"]');
      if (confirm) await confirm.type('Panambas2027');
      await page.evaluate(() => {
        const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Simpan perubahan'));
        if (!btn) throw new Error('tombol simpan tidak ada');
        btn.click();
      });
      await page.waitForFunction(
        () => document.body.innerText.toLowerCase().includes('password sebelumnya wajib diisi.'),
        { timeout: 8000 }
      );
      return 'validasi password sebelumnya tampil di klien';
    });

    await gotoAndExpect(page, '/app/katalog', ['Monstera Deliciosa', 'Katalog']);
    ok('Halaman katalog pelanggan');
    await gotoAndExpect(page, '/app/konsultasi', ['Konsultasi Preferensi', 'Lanjutkan']);
    ok('Halaman konsultasi pelanggan');
    await gotoAndExpect(page, '/app/riwayat', ['Riwayat']);
    ok('Halaman riwayat pelanggan');

    await check('Pelanggan membuka hasil rekomendasi tersimpan', async () => {
      const consultationId = await page.evaluate(async () => {
        const token = localStorage.getItem('panambas_token');
        const response = await fetch('/api/consultations', { headers: { Authorization: `Bearer ${token}` } });
        const data = await response.json();
        return data.consultations?.[0]?.id || null;
      });
      if (!consultationId) throw new Error('tidak ada konsultasi tersimpan');
      await page.goto(`${BASE}/app/hasil/${consultationId}`, { waitUntil: 'networkidle0' });
      await page.waitForFunction(() => document.body.innerText.includes('Peringkat lengkap'), { timeout: 20000 });
      await page.goto(`${BASE}/app/hasil/${consultationId}/detail`, { waitUntil: 'networkidle0' });
      await page.waitForFunction(
        () => document.body.innerText.includes('Detail Perhitungan Langkah demi Langkah'),
        { timeout: 20000 }
      );
      const detailText = await bodyText(page);
      if (!detailText.includes('Jarak D+ dan D−')) throw new Error('tahap jarak tidak tampil');
      return `konsultasi #${consultationId} + detail TOPSIS`;
    });

    await check('Role guard pelanggan tidak bisa masuk /admin', async () => {
      await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle0' });
      await page.waitForFunction(() => window.location.pathname.startsWith('/app'), { timeout: 10000 });
      return 'redirect /app';
    });

    try {
      await page.click('button[title="Logout"]');
      await page.waitForFunction(() => window.location.pathname === '/login', { timeout: 10000 });
    } catch (error) {
      fail('Logout pelanggan kedua', error);
    }

    const adminContext = await browser.createBrowserContext();
    const admin = await adminContext.newPage();
    track(admin);

    await check('Login admin lewat UI', async () => {
      await login(admin, 'admin@panambas.id', 'admin123', '/admin');
      const text = await bodyText(admin);
      if (!text.includes('Dashboard Admin')) throw new Error('dashboard admin tidak tampil');
      return 'redirect /admin';
    });

    await gotoAndExpect(admin, '/admin/tanaman', ['Tanaman', 'Tambah']);
    ok('Menu admin: kelola tanaman');
    await gotoAndExpect(admin, '/admin/kriteria', ['Kriteria', 'Bobot']);
    ok('Menu admin: kriteria & bobot');
    await gotoAndExpect(admin, '/admin/matriks', ['Matriks']);
    ok('Menu admin: matriks keputusan');
    await gotoAndExpect(admin, '/admin/analitik', ['Analitik', 'Laporan']);
    ok('Menu admin: analitik & laporan');

    await check('Role guard admin diarahkan dari /app ke /admin', async () => {
      await admin.goto(`${BASE}/app`, { waitUntil: 'networkidle0' });
      await admin.waitForFunction(() => window.location.pathname.startsWith('/admin'), { timeout: 10000 });
      return 'redirect /admin';
    });

    await check('Logout admin menghapus sesi', async () => {
      await admin.click('button[title="Logout"]');
      await admin.waitForFunction(() => window.location.pathname === '/login', { timeout: 10000 });
      await admin.goto(`${BASE}/admin`, { waitUntil: 'networkidle0' });
      await admin.waitForFunction(() => window.location.pathname === '/login', { timeout: 10000 });
      return 'route privat kembali ke /login';
    });

    await adminContext.close();

    const mobile = await browser.newPage();
    track(mobile);
    await mobile.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await check('Login responsif 390px tanpa overflow', async () => {
      await mobile.goto(`${BASE}/login`, { waitUntil: 'networkidle0' });
      await mobile.waitForSelector('#email');
      const overflow = await noOverflow(mobile);
      if (overflow > 1) throw new Error(`horizontal overflow ${overflow}px`);
      const leftPanelVisible = await mobile.evaluate(() => {
        const section = document.querySelector('section');
        return Boolean(section && section.getBoundingClientRect().width > 0);
      });
      if (leftPanelVisible) throw new Error('panel branding seharusnya tersembunyi di mobile');
      return 'tanpa overflow, panel kiri tersembunyi';
    });

    await check('Registrasi responsif 390px tanpa overflow', async () => {
      await mobile.goto(`${BASE}/register`, { waitUntil: 'networkidle0' });
      await mobile.waitForSelector('#name');
      const overflow = await noOverflow(mobile);
      if (overflow > 1) throw new Error(`horizontal overflow ${overflow}px`);
      return 'tanpa overflow';
    });

    await mobile.close();
  } finally {
    await browser.close();
  }

  const cleanupStatus = await cleanupTestUser(testEmail);
  console.log(`\nCleanup: ${cleanupStatus}`);

  const failures = results.filter((result) => result.status === 'FAIL');
  console.log(`\n=== AUTH UI RESULT: ${results.length - failures.length} passed, ${failures.length} failed ===`);
  if (consoleErrors.length) {
    console.log('\n=== BROWSER ERRORS ===');
    for (const error of [...new Set(consoleErrors)]) console.log(error);
  } else {
    console.log('Browser console/network errors: none');
  }
  console.log(`TEST_EMAIL=${testEmail}`);
  fs.writeFileSync('auth-test-result.json', JSON.stringify({ results, consoleErrors: [...new Set(consoleErrors)], testEmail, cleanupStatus }, null, 2));
  process.exit(failures.length ? 1 : 0);
})().catch((error) => {
  console.error('FATAL', error);
  process.exit(1);
});
