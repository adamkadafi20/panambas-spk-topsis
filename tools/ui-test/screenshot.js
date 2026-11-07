const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const BASE = process.env.PANAMBAS_URL || 'http://localhost:4000';
const OUT_DIR = path.join(__dirname, '..', 'screenshots');
const RESULT_FILE = path.join(OUT_DIR, 'ui-check-result.json');

const BROWSER_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];

function findBrowser() {
  const found = BROWSER_CANDIDATES.find((candidate) => fs.existsSync(candidate));
  if (!found) {
    throw new Error('Chrome/Edge tidak ditemukan. Install Chrome atau sesuaikan BROWSER_CANDIDATES di screenshot.js.');
  }
  return found;
}

const shots = [];
const consoleErrors = [];
let sequence = 0;

function slug(value) {
  return value.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
}

function nextFile(label) {
  sequence += 1;
  return `${String(sequence).padStart(2, '0')}-${slug(label)}.png`;
}

async function capture(page, route, label) {
  await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle0', timeout: 30000 });
  await page.waitForFunction(() => document.body && document.body.innerText.trim().length > 30, { timeout: 15000 });
  await new Promise((resolve) => setTimeout(resolve, 350));
  const file = path.join(OUT_DIR, nextFile(label));
  await page.screenshot({ path: file, fullPage: true });
  const body = await page.evaluate(() => document.body.innerText);
  const hasError = /Unexpected Application Error|Cannot read propert|Minified React error|Application error/i.test(body);
  shots.push({ route, label, file: path.relative(OUT_DIR, file), blank: body.trim().length < 30, hasError });
  console.log(`${hasError ? 'WARN' : 'OK  '} ${label.padEnd(26)} ${route}`);
}

async function login(page, email, password, expectedPath) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle0' });
  await page.type('#email', email);
  await page.type('#password', password);
  await Promise.all([
    page.waitForFunction((target) => window.location.pathname === target, { timeout: 15000 }, expectedPath),
    page.click('button[type="submit"]'),
  ]);
}

function track(page) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));
  page.on('requestfailed', (req) => {
    if (req.url().includes('favicon')) return;
    const failure = req.failure();
    consoleErrors.push(`requestfailed: ${req.url()} ${failure ? failure.errorText : ''}`);
  });
}

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: findBrowser(),
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=id-ID', '--force-device-scale-factor=1'],
    defaultViewport: { width: 1440, height: 900 },
  });

  try {
    const page = await browser.newPage();
    track(page);

    await capture(page, '/login', 'Login');
    await login(page, 'budi@example.com', 'pelanggan123', '/app');

    const customerRoutes = [
      ['/app', 'Pelanggan - Beranda'],
      ['/app/katalog', 'Pelanggan - Katalog'],
      ['/app/katalog/monstera-deliciosa', 'Pelanggan - Detail Tanaman'],
      ['/app/konsultasi', 'Pelanggan - Konsultasi'],
      ['/app/riwayat', 'Pelanggan - Riwayat'],
      ['/app/favorit', 'Pelanggan - Favorit'],
      ['/app/panduan', 'Pelanggan - Panduan'],
      ['/app/perbandingan', 'Pelanggan - Perbandingan'],
      ['/app/profil', 'Pelanggan - Profil'],
    ];
    for (const [route, label] of customerRoutes) await capture(page, route, label);

    await page.goto(`${BASE}/app`, { waitUntil: 'networkidle0' });
    const resultRoute = await page.evaluate(() => {
      const link = [...document.querySelectorAll('a[href]')]
        .map((item) => item.getAttribute('href'))
        .find((href) => /^\/app\/(hasil|riwayat)\/\d+$/.test(href || ''));
      return link || null;
    });
    if (resultRoute) await capture(page, resultRoute, 'Pelanggan - Hasil TOPSIS');

    const mobile = await browser.newPage();
    track(mobile);
    await mobile.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await mobile.goto(`${BASE}/app/katalog`, { waitUntil: 'networkidle0' });
    await mobile.waitForFunction(() => document.body.innerText.includes('Monstera Deliciosa'), { timeout: 15000 });
    const overflow = await mobile.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    const mobileFile = nextFile('Pelanggan - Katalog Mobile');
    await mobile.screenshot({ path: path.join(OUT_DIR, mobileFile), fullPage: true });
    shots.push({ route: '/app/katalog', label: 'Pelanggan - Katalog Mobile 390px', file: mobileFile, overflow });
    console.log(`${overflow > 1 ? 'WARN' : 'OK  '} ${'Pelanggan - Katalog Mobile'.padEnd(26)} overflow ${overflow}px`);
    await mobile.close();

    const adminContext = await browser.createBrowserContext();
    const admin = await adminContext.newPage();
    track(admin);
    await login(admin, 'admin@panambas.id', 'admin123', '/admin');
    const adminRoutes = [
      ['/admin', 'Admin - Dashboard'],
      ['/admin/tanaman', 'Admin - Data Tanaman'],
      ['/admin/kriteria', 'Admin - Kriteria & Bobot'],
      ['/admin/matriks', 'Admin - Matriks'],
      ['/admin/analitik', 'Admin - Analitik'],
      ['/admin/profil', 'Admin - Profil'],
    ];
    for (const [route, label] of adminRoutes) await capture(admin, route, label);
    await adminContext.close();
  } finally {
    await browser.close();
  }

  const warnings = shots.filter((shot) => shot.hasError || shot.blank || shot.overflow > 1);
  fs.writeFileSync(RESULT_FILE, JSON.stringify({ base: BASE, generatedAt: new Date().toISOString(), shots, consoleErrors: [...new Set(consoleErrors)], warnings }, null, 2));

  console.log(`\n=== SELESAI: ${shots.length} halaman disimpan di ${OUT_DIR} ===`);
  if (consoleErrors.length) {
    console.log('\nCatatan console/network:');
    for (const error of [...new Set(consoleErrors)]) console.log(`  - ${error}`);
  } else {
    console.log('Tidak ada error console/network.');
  }
  if (warnings.length) {
    console.log(`\n${warnings.length} halaman perlu dicek manual (lihat ui-check-result.json).`);
    process.exitCode = 1;
  }
})().catch((error) => {
  console.error('\nGAGAL:', error.message);
  console.error('Pastikan backend berjalan di', BASE, 'dan database sudah di-seed.');
  process.exit(1);
});
