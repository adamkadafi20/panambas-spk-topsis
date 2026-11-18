import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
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

async function uploadAvatar(token, blob, filename = 'avatar.jpg') {
  const form = new FormData();
  form.append('image', blob, filename);
  const response = await fetch(`${BASE}/uploads/avatar`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const text = await response.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
  return { status: response.status, data };
}

function latestOtpFor(email) {
  const file = path.resolve(process.cwd(), 'logs', 'mail-dev.log');
  if (!fs.existsSync(file)) return null;
  const lines = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/).filter(Boolean);
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    try {
      const entry = JSON.parse(lines[index]);
      if (entry.to === email && /^\d{6}$/.test(String(entry.code || ''))) return entry.code;
    } catch {
      // baris rusak diabaikan
    }
  }
  return null;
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

  // ---- Perubahan password wajib memverifikasi password sebelumnya ----
  const newPassword = 'Panambas2027';
  const resetPasswordValue = 'Panambas2028';
  const profileBase = { name: testName, phone: '081234567890', address: 'Ruang uji otomatis' };

  const missingCurrent = await call('PUT', '/auth/profile', {
    token: customerToken,
    body: { ...profileBase, password: newPassword, confirmPassword: newPassword },
  });
  check(
    'profile change without current password 400',
    missingCurrent.status === 400 && /sebelumnya/i.test(missingCurrent.data.message || ''),
    JSON.stringify(missingCurrent.data)
  );

  const wrongCurrent = await call('PUT', '/auth/profile', {
    token: customerToken,
    body: { ...profileBase, password: newPassword, confirmPassword: newPassword, currentPassword: 'Salah12345' },
  });
  check('profile change with wrong current password 400', wrongCurrent.status === 400, JSON.stringify(wrongCurrent.data));

  const changed = await call('PUT', '/auth/profile', {
    token: customerToken,
    body: { ...profileBase, password: newPassword, confirmPassword: newPassword, currentPassword: testPassword },
  });
  check('profile change with correct current password 200', changed.status === 200, JSON.stringify(changed.data));
  check('password change returns fresh token', Boolean(changed.data.token));
  check('password change response has no password field', !('password' in (changed.data.user || {})));

  const oldSession = await call('GET', '/auth/me', { token: customerToken });
  const freshSession = await call('GET', '/auth/me', { token: changed.data.token });
  check('old session invalid after password change 401', oldSession.status === 401);
  check('fresh session valid after password change 200', freshSession.status === 200);

  const oldLoginAfterChange = await call('POST', '/auth/login', { body: { email: testEmail, password: testPassword } });
  const newLoginAfterChange = await call('POST', '/auth/login', { body: { email: testEmail, password: newPassword } });
  check('old password rejected after change 401', oldLoginAfterChange.status === 401);
  check('new password accepted after change 200', newLoginAfterChange.status === 200);

  // ---- OTP lupa password (mode dev-log lokal, bukan SMTP) ----
  const unknownOtp = await call('POST', '/auth/forgot-password', { body: { email: `nobody.${stamp}@panambas.test` } });
  const knownOtp = await call('POST', '/auth/forgot-password', { body: { email: testEmail } });
  check('forgot password unknown email 200 generic', unknownOtp.status === 200);
  check('forgot password known email 200 generic', knownOtp.status === 200);
  check('forgot password does not disclose account existence', unknownOtp.data.message === knownOtp.data.message);
  check('forgot password response has no OTP', !('otp' in knownOtp.data) && !('code' in knownOtp.data));

  const otpCode = latestOtpFor(testEmail);
  check('dev mail log contains 6-digit OTP', /^\d{6}$/.test(String(otpCode || '')), String(otpCode || 'missing'));

  const wrongOtpCode = otpCode === '000000' ? '111111' : '000000';
  const wrongOtp = await call('POST', '/auth/verify-otp', { body: { email: testEmail, otp: wrongOtpCode } });
  check('wrong OTP rejected 400', wrongOtp.status === 400);

  // OTP kedaluwarsa: buat arsip uji dengan expires_at di masa lalu. Baris ini
  // akan ditandai consumed saat diverifikasi, sehingga OTP asli tetap usable.
  const otpPool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'panambas_spk',
  });
  try {
    const [userRows] = await otpPool.query('SELECT id FROM users WHERE email = ? LIMIT 1', [testEmail]);
    const expiredCode = '999999';
    await otpPool.query(
      `INSERT INTO password_reset_otps
       (user_id, email, otp_hash, expires_at, max_attempts, created_at)
       VALUES (?, ?, ?, (NOW() - INTERVAL 1 MINUTE), ?, NOW())`,
      [userRows[0].id, testEmail, await bcrypt.hash(expiredCode, 10), 5]
    );
    const expiredOtp = await call('POST', '/auth/verify-otp', { body: { email: testEmail, otp: expiredCode } });
    check('expired OTP rejected 400', expiredOtp.status === 400, JSON.stringify(expiredOtp.data));
  } finally {
    await otpPool.end();
  }

  const verified = await call('POST', '/auth/verify-otp', { body: { email: testEmail, otp: otpCode } });
  check('correct OTP returns single-use reset token', verified.status === 200 && /^[a-f0-9]{64}$/i.test(verified.data.resetToken || ''), JSON.stringify(verified.data));

  const otpReuse = await call('POST', '/auth/verify-otp', { body: { email: testEmail, otp: otpCode } });
  check('OTP cannot be reused 400', otpReuse.status === 400);

  const weakReset = await call('POST', '/auth/reset-password', {
    body: { resetToken: verified.data.resetToken, password: 'abc', confirmPassword: 'abc' },
  });
  check('reset password enforces policy 400', weakReset.status === 400);

  const reset = await call('POST', '/auth/reset-password', {
    body: { resetToken: verified.data.resetToken, password: resetPasswordValue, confirmPassword: resetPasswordValue },
  });
  check('reset password with valid token 200', reset.status === 200 && Boolean(reset.data.token), JSON.stringify(reset.data));

  const resetReuse = await call('POST', '/auth/reset-password', {
    body: { resetToken: verified.data.resetToken, password: 'Panambas2029', confirmPassword: 'Panambas2029' },
  });
  check('reset token cannot be reused 400', resetReuse.status === 400);

  const sessionBeforeReset = await call('GET', '/auth/me', { token: newLoginAfterChange.data.token });
  const sessionAfterReset = await call('GET', '/auth/me', { token: reset.data.token });
  check('session before reset invalidated 401', sessionBeforeReset.status === 401);
  check('reset returns usable fresh session 200', sessionAfterReset.status === 200);

  const loginAfterReset = await call('POST', '/auth/login', { body: { email: testEmail, password: resetPasswordValue } });
  check('login with reset password 200', loginAfterReset.status === 200);
  const activeToken = loginAfterReset.data.token;

  // ---- Avatar: unggah, validasi, ganti, hapus ----
  const imageBuffer = fs.readFileSync(path.resolve(process.cwd(), '..', 'frontend', 'public', 'plants', 'monstera.jpg'));
  const avatarUpload = await uploadAvatar(activeToken, new Blob([imageBuffer], { type: 'image/jpeg' }));
  check('avatar upload JPEG 201', avatarUpload.status === 201 && /^\/uploads\/avatar-/.test(avatarUpload.data.avatar || ''), JSON.stringify(avatarUpload.data));

  const meWithAvatar = await call('GET', '/auth/me', { token: activeToken });
  check('avatar visible in /auth/me', meWithAvatar.data.user?.avatar === avatarUpload.data.avatar);

  const invalidSignature = await uploadAvatar(
    activeToken,
    new Blob([Buffer.from('bukan gambar')], { type: 'image/jpeg' })
  );
  check('avatar rejects spoofed MIME/signature 400', invalidSignature.status === 400, JSON.stringify(invalidSignature.data));

  const invalidMime = await uploadAvatar(activeToken, new Blob([imageBuffer], { type: 'text/plain' }), 'avatar.txt');
  check('avatar rejects non-image MIME 400', invalidMime.status === 400);

  const oversized = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(2 * 1024 * 1024)]);
  const oversizedUpload = await uploadAvatar(activeToken, new Blob([oversized], { type: 'image/jpeg' }));
  check('avatar rejects file above 2 MB 400', oversizedUpload.status === 400, JSON.stringify(oversizedUpload.data));

  const avatarDelete = await call('DELETE', '/uploads/avatar', { token: activeToken });
  const meWithoutAvatar = await call('GET', '/auth/me', { token: activeToken });
  check('avatar delete 200 and null', avatarDelete.status === 200 && avatarDelete.data.avatar === null);
  check('avatar removed from /auth/me', meWithoutAvatar.data.user?.avatar === null);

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
