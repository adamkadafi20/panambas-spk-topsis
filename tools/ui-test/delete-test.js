/**
 * Regresi UI penghapusan riwayat — built frontend + mock API, tanpa database.
 *
 * Menjamin:
 * - tombol Hapus ada di riwayat pelanggan dan tabel laporan admin;
 * - Batal tidak mengirim DELETE;
 * - double-click konfirmasi hanya mengirim satu DELETE;
 * - tabel, statistik, dan agregat dimuat ulang tanpa reload aplikasi;
 * - tidak ada error console/network.
 *
 * Jalankan: cd tools/ui-test && npm run test:delete
 * (frontend/dist harus sudah dibuat dengan npm run build).
 */
const fs = require('node:fs');
const path = require('node:path');
const express = require('../../backend/node_modules/express');
const puppeteer = require('puppeteer-core');

const root = path.resolve(__dirname, '../..');
const dist = path.join(root, 'frontend/dist');
const chrome = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

if (!fs.existsSync(dist)) throw new Error('frontend/dist tidak ditemukan. Jalankan npm run build di folder frontend.');
if (!fs.existsSync(chrome)) throw new Error('Chrome tidak ditemukan. Atur CHROME_PATH bila perlu.');

const USERS = {
  customer: { id: 14, name: 'Pelanggan Uji', email: 'pelanggan@uji.test', role: 'customer', phone: null, address: null, avatar: null, createdAt: '2026-11-01T00:00:00.000Z' },
  admin: { id: 1, name: 'Admin Uji', email: 'admin@uji.test', role: 'admin', phone: null, address: null, avatar: null, createdAt: '2026-11-01T00:00:00.000Z' },
};

function report(id, userId, day, name, email, topPlant) {
  return {
    id,
    userId,
    userName: name,
    userEmail: email,
    createdAt: `2026-11-${day}T10:15:00.000Z`,
    light: 'bright',
    temperature: 26,
    humidity: 'medium',
    area: 'medium',
    water: 'weekly',
    experience: 'beginner',
    petOwner: 0,
    budget: 200000,
    topPlant,
    topImage: null,
    topScore: 0.86,
    eligibleCount: 3,
    excludedCount: 1,
    notes: 'Catatan uji.',
  };
}

const state = {
  reports: [],
  deletes: [],
  summaryGets: 0,
  reportGets: 0,
};

function resetState() {
  state.reports = [
    report(201, 14, '27', 'Pelanggan Uji', 'pelanggan@uji.test', 'Monstera Deliciosa'),
    report(202, 14, '28', 'Pelanggan Uji', 'pelanggan@uji.test', 'Sansevieria'),
    report(203, 15, '29', 'Pelanggan Lain', 'lain@uji.test', 'Pothos Aureum'),
  ];
  state.deletes = [];
  state.summaryGets = 0;
  state.reportGets = 0;
}

function summary() {
  const top = state.reports.length;
  return {
    stats: { plants: 8, criteria: 8, customers: 2, consultations: top, recommendations: top * 3, favorites: 0, avgPreference: 0.86 },
    trend: [{ month: '2026-11', label: 'Nov', total: top }],
    topPlants: [{ name: 'Monstera Deliciosa', total: top }],
    distribution: [{ name: 'Monstera Deliciosa', total: top }],
    scoreBuckets: { sangatSesuai: top, sesuai: 0, cukup: 0, kurang: 0 },
    recentActivity: [],
    recentConsultations: state.reports.slice(0, 3),
  };
}

const app = express();
app.use(express.json());
app.get('/api/auth/me', (req, res) => {
  const role = String(req.get('authorization') || '').includes('admin') ? 'admin' : 'customer';
  res.json({ user: USERS[role] });
});
app.get('/api/consultations', (req, res) => {
  res.json({ consultations: state.reports.filter((item) => item.userId === 14) });
});
app.delete('/api/consultations/:id', (req, res) => {
  state.deletes.push({ id: Number(req.params.id), body: req.body || {} });
  const index = state.reports.findIndex((item) => item.id === Number(req.params.id));
  if (index < 0) return res.status(404).json({ message: 'Riwayat konsultasi tidak ditemukan.' });
  const [removed] = state.reports.splice(index, 1);
  return res.json({
    message: 'Riwayat konsultasi dan rekomendasi terkait berhasil dihapus permanen.',
    consultation: { id: removed.id, userId: removed.userId, userName: removed.userName, createdAt: removed.createdAt },
  });
});
app.get('/api/consultations/:id', (req, res) => res.status(404).json({ message: 'Riwayat konsultasi tidak ditemukan.' }));
app.get('/api/analytics/summary', (req, res) => {
  state.summaryGets += 1;
  res.json(summary());
});
app.get('/api/analytics/reports', (req, res) => {
  state.reportGets += 1;
  res.json({ reports: state.reports });
});
app.get('/api/analytics/reports/:id', (req, res) => res.status(404).json({ message: 'Riwayat konsultasi tidak ditemukan.' }));
app.use('/api', (req, res) => res.status(404).json({ message: `Endpoint mock tidak dikenal: ${req.method} ${req.originalUrl}` }));
app.use(express.static(dist));
app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));

const server = app.listen(0, '127.0.0.1');

let pass = 0;
let fail = 0;
const errors = [];

function check(label, condition, detail = '') {
  if (condition) {
    pass += 1;
    console.log(`PASS  ${label}`);
  } else {
    fail += 1;
    console.log(`FAIL  ${label}${detail ? ` -> ${detail}` : ''}`);
  }
}

async function waitFor(condition, timeout = 15000, message = 'kondisi tidak tercapai') {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(message);
}

async function waitForText(page, text, timeout = 15000) {
  await page.waitForFunction(
    (needle) => document.body.innerText.toLowerCase().includes(needle.toLowerCase()),
    { timeout },
    text
  );
}

async function clickButtonByText(page, text) {
  const clicked = await page.evaluate((label) => {
    const button = [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === label);
    if (!button) return false;
    button.click();
    return true;
  }, text);
  if (!clicked) throw new Error(`Tombol "${text}" tidak ditemukan.`);
}

async function statValue(page, label) {
  return page.evaluate((needle) => {
    const card = [...document.querySelectorAll('.card')].find((item) => {
      const first = item.querySelector('p');
      return first && first.textContent.trim() === needle;
    });
    const values = card ? card.querySelectorAll('p') : [];
    return values[1] ? values[1].textContent.trim() : null;
  }, label);
}

async function openPage(browser, role, route, viewport = { width: 1440, height: 900 }) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  await page.evaluateOnNewDocument((token, user) => {
    localStorage.setItem('panambas_token', token);
    localStorage.setItem('panambas_user', JSON.stringify(user));
  }, `mock-token-${role}`, USERS[role]);
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const url = String(msg.location()?.url || '');
    // 404 dari detail yang sengaja dihapus pada skenario ini bukan error tak terduga.
    if (msg.text().includes('404') && /\/api\/(consultations|analytics\/reports)\/\d+/.test(url)) return;
    errors.push(`${role} console: ${msg.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`${role} pageerror: ${error.message}`));
  page.on('requestfailed', (request) => {
    if (request.url().includes('favicon')) return;
    errors.push(`${role} requestfailed: ${request.url()}`);
  });
  await page.goto(`http://127.0.0.1:${server.address().port}${route}`, { waitUntil: 'networkidle0', timeout: 30000 });
  return page;
}

async function runCustomerScenario(browser) {
  resetState();
  const page = await openPage(browser, 'customer', '/app/riwayat');
  try {
    await waitForText(page, 'Daftar konsultasi');
    await waitForText(page, 'ID #201');
    check('riwayat pelanggan menampilkan tombol Hapus per baris', Boolean(await page.$('button[aria-label^="Hapus riwayat konsultasi #201"]')));
    check('statistik awal total konsultasi = 2', (await statValue(page, 'Total konsultasi')) === '2');

    await page.click('button[aria-label^="Hapus riwayat konsultasi #201"]');
    await waitForText(page, 'Ya, Hapus Riwayat');
    await waitForText(page, 'pelanggan@uji.test');
    check('dialog menampilkan identitas pemilik dan tanggal', (await page.evaluate(() => document.body.innerText)).includes('2026'));

    await clickButtonByText(page, 'Batal');
    await page.waitForFunction(() => ![...document.querySelectorAll('button')].some((item) => item.textContent.trim() === 'Ya, Hapus Riwayat'), { timeout: 15000 });
    check('Batal tidak mengirim request DELETE', state.deletes.length === 0);
    check('Batal tidak mengubah baris', (await page.$('button[aria-label^="Hapus riwayat konsultasi #201"]')) !== null);

    await page.click('button[aria-label^="Hapus riwayat konsultasi #201"]');
    await waitForText(page, 'Ya, Hapus Riwayat');
    await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Ya, Hapus Riwayat');
      button.click();
      button.click();
    });
    await waitFor(() => state.deletes.length === 1, 15000, 'DELETE tidak terkirim');
    await waitForText(page, 'dihapus permanen');
    check('double-click hanya mengirim satu DELETE', state.deletes.length === 1, `actual=${state.deletes.length}`);
    check('DELETE customer memakai id konsultasi yang dipilih', state.deletes[0].id === 201 && Object.keys(state.deletes[0].body).length === 0);

    await page.waitForFunction(() => !document.body.innerText.includes('ID #201'), { timeout: 15000 });
    check('baris yang dihapus hilang dari tabel', true);
    check('statistik total konsultasi diperbarui ke 1', (await statValue(page, 'Total konsultasi')) === '1');
    check('konsultasi pelanggan lain tetap ada di state mock', state.reports.some((item) => item.id === 203));

    const detailPage = await openPage(browser, 'customer', '/app/riwayat/201/detail');
    try {
      await waitForText(detailPage, 'Riwayat konsultasi telah dihapus atau tidak ditemukan.');
      check('detail customer yang sudah dihapus menampilkan empty state 404', true);
    } finally {
      await detailPage.close();
    }
  } finally {
    await page.close();
  }
}

async function runAdminScenario(browser) {
  resetState();
  const page = await openPage(browser, 'admin', '/admin/analitik');
  try {
    await waitForText(page, 'Tabel laporan rekomendasi');
    await waitForFunctionSelector(page, 'button[aria-label^="Hapus laporan konsultasi #202"]');
    check('tabel laporan admin memiliki kolom Aksi dengan Detail dan Hapus', Boolean(await page.$('a[aria-label^="Lihat detail laporan Pelanggan Uji"]')));
    check('statistik awal konsultasi periode = 3', (await statValue(page, 'Konsultasi periode')) === '3');

    const summaryBefore = state.summaryGets;
    const reportsBefore = state.reportGets;

    await page.click('button[aria-label^="Hapus laporan konsultasi #202"]');
    await waitForText(page, 'Ya, Hapus Riwayat');
    await waitForText(page, 'pelanggan@uji.test');
    await clickButtonByText(page, 'Batal');
    await page.waitForFunction(() => ![...document.querySelectorAll('button')].some((item) => item.textContent.trim() === 'Ya, Hapus Riwayat'), { timeout: 15000 });
    check('Batal admin tidak mengirim DELETE', state.deletes.length === 0);
    await waitForFunctionSelector(page, 'button[aria-label^="Hapus laporan konsultasi #202"]');

    await page.click('button[aria-label^="Hapus laporan konsultasi #202"]');
    await waitForText(page, 'Ya, Hapus Riwayat');
    await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((item) => item.textContent.trim() === 'Ya, Hapus Riwayat');
      button.click();
      button.click();
    });
    await waitFor(() => state.deletes.length === 1, 15000, 'DELETE admin tidak terkirim');
    await waitForText(page, 'dihapus permanen');
    check('double-click admin hanya mengirim satu DELETE', state.deletes.length === 1, `actual=${state.deletes.length}`);

    await waitForFunctionGone(page, 'button[aria-label^="Hapus laporan konsultasi #202"]');
    await waitFor(() => state.summaryGets > summaryBefore && state.reportGets > reportsBefore, 15000, 'agregat tidak dimuat ulang');
    check('baris laporan hilang setelah hapus', true);
    check('statistik konsultasi periode diperbarui ke 2', (await statValue(page, 'Konsultasi periode')) === '2');
    check('summary dan reports dimuat ulang tanpa reload aplikasi', state.summaryGets > summaryBefore && state.reportGets > reportsBefore);
    check('konsultasi pelanggan lain tetap ada di state mock', state.reports.some((item) => item.id === 203));

    const detailPage = await openPage(browser, 'admin', '/admin/analitik/202/detail');
    try {
      await waitForText(detailPage, 'Riwayat konsultasi telah dihapus atau tidak ditemukan.');
      check('detail admin yang sudah dihapus menampilkan empty state 404', true);
    } finally {
      await detailPage.close();
    }
  } finally {
    await page.close();
  }
}

async function runResponsiveCheck(browser) {
  resetState();
  const mobile = { width: 390, height: 844 };
  const cases = [
    { role: 'customer', route: '/app/riwayat', text: 'Daftar konsultasi', selector: 'button[aria-label^="Hapus riwayat konsultasi #201"]', label: 'Riwayat pelanggan' },
    { role: 'admin', route: '/admin/analitik', text: 'Tabel laporan rekomendasi', selector: 'button[aria-label^="Hapus laporan konsultasi #201"]', label: 'Laporan admin' },
  ];
  for (const item of cases) {
    const page = await openPage(browser, item.role, item.route, mobile);
    try {
      await waitForText(page, item.text);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      check(`${item.label} mobile tanpa overflow horizontal`, metrics.scrollWidth <= metrics.clientWidth + 1, `${metrics.scrollWidth} > ${metrics.clientWidth}`);
      check(`${item.label} mobile tetap memiliki tombol Hapus`, Boolean(await page.$(item.selector)));
    } finally {
      await page.close();
    }
  }
}

async function waitForFunctionSelector(page, selector) {
  await page.waitForSelector(selector, { timeout: 15000 });
}

async function waitForFunctionGone(page, selector) {
  await page.waitForFunction((value) => !document.querySelector(value), { timeout: 15000 }, selector);
}

(async () => {
  await new Promise((resolve) => server.once('listening', resolve));
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=id-ID'],
  });

  try {
    await runCustomerScenario(browser);
    await runAdminScenario(browser);
    await runResponsiveCheck(browser);
  } catch (error) {
    fail += 1;
    console.log(`FAIL  skenario berhenti -> ${error.message}`);
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }

  const uniqueErrors = [...new Set(errors)];
  for (const error of uniqueErrors) console.log(`ERROR ${error}`);
  console.log(`\n=== DELETE UI REGRESSION: ${pass}/${pass + fail} passed, ${uniqueErrors.length} console/network error ===`);
  process.exit(fail || uniqueErrors.length ? 1 : 0);
})();
