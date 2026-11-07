import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const BASE = `http://localhost:${process.env.PORT || 4000}/api`;
const stamp = Date.now();
const testEmail = `qa.api.${stamp}@panambas.test`;
const testName = 'QA API Auth';
const testPassword = 'Panambas2026';

const results = [];
let pass = 0;
let fail = 0;

function check(name, condition, detail = '') {
  if (condition) {
    pass += 1;
    results.push(`PASS  ${name}`);
  } else {
    fail += 1;
    results.push(`FAIL  ${name}${detail ? ` -> ${detail}` : ''}`);
  }
}

async function call(method, pathName, { token, body } = {}) {
  const response = await fetch(BASE + pathName, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await response.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
  return { status: response.status, data };
}

async function cleanupTestUser() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'panambas_spk',
    dateStrings: true,
  });
  try {
    const [users] = await pool.query('SELECT * FROM users WHERE email = ?', [testEmail]);
    if (users.length !== 1) return 'tidak ada akun uji untuk dibersihkan';
    const user = users[0];
    const [logs] = await pool.query('SELECT * FROM activity_logs WHERE user_id = ?', [user.id]);
    const [children] = await pool.query(
      'SELECT (SELECT COUNT(*) FROM consultations WHERE user_id = ?) AS consultations, (SELECT COUNT(*) FROM favorites WHERE user_id = ?) AS favorites',
      [user.id, user.id]
    );
    if (Number(children[0].consultations) || Number(children[0].favorites)) {
      return 'akun uji memiliki data turunan; tidak dihapus';
    }
    const backup = path.join(os.tmpdir(), `panambas-qa-api-${Date.now()}.json`);
    fs.writeFileSync(backup, JSON.stringify({ user, logs }, null, 2));
    await pool.query('DELETE FROM activity_logs WHERE user_id = ?', [user.id]);
    await pool.query('DELETE FROM users WHERE id = ? AND email = ?', [user.id, testEmail]);
    return `akun uji dibersihkan (backup: ${backup})`;
  } finally {
    await pool.end();
  }
}

async function run() {
  const health = await call('GET', '/health');
  check('health 200 connected', health.status === 200 && health.data.database === 'connected', JSON.stringify(health));

  const adminLogin = await call('POST', '/auth/login', { body: { email: 'admin@panambas.id', password: 'admin123' } });
  check('admin login 200 + role admin', adminLogin.status === 200 && adminLogin.data.user?.role === 'admin', JSON.stringify(adminLogin));
  const adminToken = adminLogin.data.token;

  const wrongPass = await call('POST', '/auth/login', { body: { email: 'admin@panambas.id', password: 'wrong213' } });
  const unknownEmail = await call('POST', '/auth/login', { body: { email: `nobody.${stamp}@panambas.test`, password: 'wrong213' } });
  check('wrong password 401', wrongPass.status === 401);
  check('unknown email 401', unknownEmail.status === 401);
  check('login error messages identical', wrongPass.data.message === unknownEmail.data.message);

  const missing = await call('POST', '/auth/register', { body: { name: '', email: testEmail, password: testPassword, confirmPassword: testPassword } });
  check('register empty name 400', missing.status === 400);
  const badEmail = await call('POST', '/auth/register', { body: { name: testName, email: 'not-an-email', password: testPassword, confirmPassword: testPassword } });
  check('register invalid email 400', badEmail.status === 400);
  const shortPass = await call('POST', '/auth/register', { body: { name: testName, email: testEmail, password: 'abc123', confirmPassword: 'abc123' } });
  check('register short password 400', shortPass.status === 400);
  const noDigit = await call('POST', '/auth/register', { body: { name: testName, email: testEmail, password: 'abcdefgh', confirmPassword: 'abcdefgh' } });
  check('register password without digit 400', noDigit.status === 400);
  const mismatch = await call('POST', '/auth/register', { body: { name: testName, email: testEmail, password: testPassword, confirmPassword: 'Panambas2027' } });
  check('register password mismatch 400', mismatch.status === 400);

  const register = await call('POST', '/auth/register', {
    body: { name: testName, email: testEmail, password: testPassword, confirmPassword: testPassword, role: 'admin' },
  });
  check('register success 201', register.status === 201, JSON.stringify(register));
  check('register forces customer role', register.data.user?.role === 'customer', JSON.stringify(register.data));
  check('register response has no password', !('password' in (register.data.user || {})));

  const duplicate = await call('POST', '/auth/register', { body: { name: testName, email: testEmail, password: testPassword, confirmPassword: testPassword } });
  check('duplicate email 409', duplicate.status === 409);

  const customerLogin = await call('POST', '/auth/login', { body: { email: testEmail, password: testPassword } });
  check('new customer login 200 + role customer', customerLogin.status === 200 && customerLogin.data.user?.role === 'customer');
  const customerToken = customerLogin.data.token;

  const oldCustomer = await call('POST', '/auth/login', { body: { email: 'budi@example.com', password: 'pelanggan123' } });
  check('existing customer login still works', oldCustomer.status === 200 && oldCustomer.data.user?.role === 'customer');

  const me = await call('GET', '/auth/me', { token: customerToken });
  check('GET /auth/me 200 customer', me.status === 200 && me.data.user?.role === 'customer');

  const customerMatrix = await call('GET', '/matrix', { token: customerToken });
  const customerAnalytics = await call('GET', '/analytics/summary', { token: customerToken });
  const customerCriteriaWrite = await call('PUT', '/criteria/weights', { token: customerToken, body: { weights: [] } });
  check('customer blocked from GET /matrix 403', customerMatrix.status === 403);
  check('customer blocked from GET /analytics/summary 403', customerAnalytics.status === 403);
  check('customer blocked from PUT /criteria/weights 403', customerCriteriaWrite.status === 403);

  const customerFavorites = await call('GET', '/favorites', { token: customerToken });
  const customerConsultations = await call('GET', '/consultations', { token: customerToken });
  check('customer can read favorites 200', customerFavorites.status === 200);
  check('customer can read own consultations 200', customerConsultations.status === 200);

  const publicPlants = await call('GET', '/plants');
  check('public plant catalog 200', publicPlants.status === 200);

  const noTokenFavorites = await call('GET', '/favorites');
  const noTokenConsultations = await call('GET', '/consultations');
  const noTokenMatrix = await call('GET', '/matrix');
  check('no token favorites 401', noTokenFavorites.status === 401);
  check('no token consultations 401', noTokenConsultations.status === 401);
  check('no token matrix 401', noTokenMatrix.status === 401);

  const adminMatrix = await call('GET', '/matrix', { token: adminToken });
  const adminAnalytics = await call('GET', '/analytics/summary', { token: adminToken });
  check('admin can read matrix 200', adminMatrix.status === 200);
  check('admin can read analytics 200', adminAnalytics.status === 200);

  const tampered = await call('GET', '/matrix', { token: `${customerToken}x` });
  check('tampered token 401', tampered.status === 401);
}

try {
  await run();
} catch (error) {
  fail += 1;
  results.push(`FAIL  skrip berhenti -> ${error.message}`);
} finally {
  const cleanupStatus = await cleanupTestUser();
  console.log(results.join('\n'));
  console.log(`\nCleanup: ${cleanupStatus}`);
  console.log(`\n=== AUTH API RESULT: ${pass} passed, ${fail} failed ===`);
  process.exit(fail ? 1 : 0);
}
