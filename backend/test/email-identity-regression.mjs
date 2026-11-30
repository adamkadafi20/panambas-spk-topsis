/**
 * Regresi identitas email — Mock DB, TANPA menyentuh database lokal/cloud.
 *
 * Menjamin:
 * - plus-tag tidak dihapus saat register/login/forgot/verify;
 * - admin (id 1) dan customer (id 14) tetap dua identitas terpisah;
 * - OTP dan reset token selalu terikat pada user_id pemiliknya;
 * - reset password hanya mengubah akun pemilik token.
 *
 * Kode OTP/token hanya dibaca dari log sementara oleh test dan tidak pernah
 * dicetak. Password yang dipakai di sini adalah password dummy khusus test.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import express from 'express';
import bcrypt from 'bcryptjs';
import { test } from 'node:test';
import { normalizeEmail } from '../src/utils/email.js';

const ADMIN_EMAIL = 'adamkadafi170+admin@gmail.com';
const CUSTOMER_EMAIL = 'adamkadafi170@gmail.com';
const ADMIN_ID = 1;
const CUSTOMER_ID = 14;

// Environment test dipaksa sebelum modul apa pun di-import.
const mailDir = path.join(os.tmpdir(), 'panambas-email-identity-test');
const mailFile = path.join(mailDir, 'mail-dev.log');
fs.mkdirSync(mailDir, { recursive: true });
fs.writeFileSync(mailFile, '');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-secret-not-for-production';
process.env.MAIL_DEV_LOG = 'true';
process.env.MAIL_DEV_DIR = mailDir;
process.env.MAIL_HOST = '';
process.env.MAIL_USER = '';
process.env.MAIL_PASS = '';
process.env.MAIL_FROM = 'Panambas Test <test@example.test>';
process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = '3306';
process.env.DB_USER = 'mock';
process.env.DB_PASSWORD = 'mock';
process.env.DB_NAME = 'panambas_spk_mock';
process.env.DB_POOL_LIMIT = '1';

const { pool } = await import('../src/config/db.js');

const state = {
  users: [],
  otps: [],
  tokens: [],
  logs: [],
  nextOtpId: 1,
  nextTokenId: 1,
  nextLogId: 1,
};

const ADMIN_HASH = bcrypt.hashSync('AdminPass123', 10);
const CUSTOMER_HASH = bcrypt.hashSync('CustomerPass123', 10);

function resetState() {
  state.users = [
    {
      id: ADMIN_ID,
      name: 'Admin Uji',
      email: ADMIN_EMAIL,
      password: ADMIN_HASH,
      role: 'admin',
      phone: null,
      address: null,
      avatar: null,
      token_version: 1,
      created_at: new Date('2026-11-01T00:00:00Z'),
    },
    {
      id: CUSTOMER_ID,
      name: 'Customer Uji',
      email: CUSTOMER_EMAIL,
      password: CUSTOMER_HASH,
      role: 'customer',
      phone: null,
      address: null,
      avatar: null,
      token_version: 3,
      created_at: new Date('2026-11-02T00:00:00Z'),
    },
  ];
  state.otps = [];
  state.tokens = [];
  state.logs = [];
  state.nextOtpId = 1;
  state.nextTokenId = 1;
  state.nextLogId = 1;
  fs.writeFileSync(mailFile, '');
}

const norm = (sql) => String(sql).replace(/\s+/g, ' ').trim();
const findUserByEmail = (email) => state.users.find((u) => u.email.toLowerCase() === String(email).toLowerCase());
const findUserById = (id) => state.users.find((u) => u.id === Number(id));

function fakeExecute(sql, params = []) {
  const key = norm(sql);
  const now = new Date();

  switch (key) {
    case 'SELECT id FROM users WHERE email = ? LIMIT 1': {
      const user = findUserByEmail(params[0]);
      return [user ? [{ id: user.id }] : []];
    }
    case 'SELECT * FROM users WHERE email = ? LIMIT 1': {
      const user = findUserByEmail(params[0]);
      return [user ? [user] : []];
    }
    case 'SELECT id, name, email FROM users WHERE email = ? LIMIT 1': {
      const user = findUserByEmail(params[0]);
      return [user ? [{ id: user.id, name: user.name, email: user.email }] : []];
    }
    case 'SELECT id, name, email, role, phone, address, avatar, token_version, created_at FROM users WHERE email = ? LIMIT 1': {
      const user = findUserByEmail(params[0]);
      return [user ? [{ ...user }] : []];
    }
    case 'SELECT id, name, email, role, phone, address, avatar, created_at FROM users WHERE id = ? LIMIT 1': {
      const user = findUserById(params[0]);
      return [user ? [{ ...user }] : []];
    }
    case 'SELECT token_version FROM users WHERE id = ? LIMIT 1': {
      const user = findUserById(params[0]);
      return [user ? [{ token_version: user.token_version }] : []];
    }
    case 'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, \'customer\')': {
      const id = Math.max(...state.users.map((u) => u.id)) + 1;
      state.users.push({
        id,
        name: params[0],
        email: params[1],
        password: params[2],
        role: 'customer',
        phone: null,
        address: null,
        avatar: null,
        token_version: 0,
        created_at: now,
      });
      return [{ insertId: id }];
    }
    case 'INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)': {
      const id = state.nextLogId++;
      state.logs.push({ id, user_id: params[0], type: params[1], message: params[2], created_at: now });
      return [{ insertId: id }];
    }
    case 'SELECT COUNT(*) AS total FROM password_reset_otps WHERE request_ip = ? AND created_at > (NOW() - INTERVAL ? MINUTE)': {
      const cutoff = Date.now() - Number(params[1]) * 60_000;
      return [[{ total: state.otps.filter((o) => o.request_ip === params[0] && o.created_at.getTime() > cutoff).length }]];
    }
    case 'SELECT COUNT(*) AS total FROM password_reset_otps WHERE email = ? AND created_at > (NOW() - INTERVAL ? MINUTE)': {
      const cutoff = Date.now() - Number(params[1]) * 60_000;
      return [[{ total: state.otps.filter((o) => o.email.toLowerCase() === String(params[0]).toLowerCase() && o.created_at.getTime() > cutoff).length }]];
    }
    case 'SELECT created_at, (created_at > (NOW() - INTERVAL ? SECOND)) AS tooSoon FROM password_reset_otps WHERE user_id = ? ORDER BY id DESC LIMIT 1': {
      const seconds = Number(params[0]);
      const latest = state.otps.filter((o) => o.user_id === Number(params[1])).sort((a, b) => b.id - a.id)[0];
      if (!latest) return [[]];
      return [[{
        created_at: latest.created_at,
        tooSoon: latest.created_at.getTime() > Date.now() - seconds * 1000 ? 1 : 0,
      }]];
    }
    case 'UPDATE password_reset_otps SET consumed_at = NOW() WHERE user_id = ? AND consumed_at IS NULL': {
      for (const otp of state.otps) {
        if (otp.user_id === Number(params[0]) && !otp.consumed_at) otp.consumed_at = now;
      }
      return [{ affectedRows: 1 }];
    }
    case 'INSERT INTO password_reset_otps (user_id, email, otp_hash, expires_at, max_attempts, request_ip, created_at) VALUES (?, ?, ?, (NOW() + INTERVAL ? MINUTE), ?, ?, NOW())': {
      const otp = {
        id: state.nextOtpId++,
        user_id: Number(params[0]),
        email: params[1],
        otp_hash: params[2],
        expires_at: new Date(Date.now() + Number(params[3]) * 60_000),
        max_attempts: Number(params[4]),
        request_ip: params[5],
        attempts: 0,
        consumed_at: null,
        created_at: now,
      };
      state.otps.push(otp);
      return [{ insertId: otp.id }];
    }
    case 'DELETE FROM password_reset_otps WHERE id = ?': {
      state.otps = state.otps.filter((o) => o.id !== Number(params[0]));
      return [{ affectedRows: 1 }];
    }
    case 'DELETE FROM password_reset_otps WHERE created_at < (NOW() - INTERVAL 30 DAY)':
      return [{ affectedRows: 0 }];
    case 'DELETE FROM password_reset_tokens WHERE created_at < (NOW() - INTERVAL 30 DAY)':
      return [{ affectedRows: 0 }];
    case 'SELECT id, otp_hash, attempts, max_attempts, (expires_at > NOW()) AS stillValid, consumed_at FROM password_reset_otps WHERE user_id = ? AND consumed_at IS NULL ORDER BY id DESC LIMIT 1': {
      const otp = state.otps.filter((o) => o.user_id === Number(params[0]) && !o.consumed_at).sort((a, b) => b.id - a.id)[0];
      if (!otp) return [[]];
      return [[{
        id: otp.id,
        otp_hash: otp.otp_hash,
        attempts: otp.attempts,
        max_attempts: otp.max_attempts,
        stillValid: otp.expires_at.getTime() > Date.now() ? 1 : 0,
        consumed_at: otp.consumed_at,
      }]];
    }
    case 'UPDATE password_reset_otps SET consumed_at = NOW() WHERE id = ?': {
      const otp = state.otps.find((o) => o.id === Number(params[0]));
      if (otp) otp.consumed_at = now;
      return [{ affectedRows: otp ? 1 : 0 }];
    }
    case 'UPDATE password_reset_otps SET attempts = attempts + 1 WHERE id = ?': {
      const otp = state.otps.find((o) => o.id === Number(params[0]));
      if (otp) otp.attempts += 1;
      return [{ affectedRows: otp ? 1 : 0 }];
    }
    case 'UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL': {
      for (const token of state.tokens) {
        if (token.user_id === Number(params[0]) && !token.used_at) token.used_at = now;
      }
      return [{ affectedRows: 1 }];
    }
    case 'INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, created_at) VALUES (?, ?, (NOW() + INTERVAL ? MINUTE), NOW())': {
      const token = {
        id: state.nextTokenId++,
        user_id: Number(params[0]),
        token_hash: params[1],
        expires_at: new Date(Date.now() + Number(params[2]) * 60_000),
        used_at: null,
        created_at: now,
      };
      state.tokens.push(token);
      return [{ insertId: token.id }];
    }
    case 'SELECT id, user_id FROM password_reset_tokens WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW() LIMIT 1 FOR UPDATE': {
      const token = state.tokens.find((t) => t.token_hash === params[0] && !t.used_at && t.expires_at.getTime() > Date.now());
      return [token ? [{ id: token.id, user_id: token.user_id }] : []];
    }
    case 'UPDATE users SET password = ?, token_version = token_version + 1 WHERE id = ?': {
      const user = findUserById(params[1]);
      if (user) {
        user.password = params[0];
        user.token_version += 1;
      }
      return [{ affectedRows: user ? 1 : 0 }];
    }
    case 'UPDATE password_reset_tokens SET used_at = NOW() WHERE id = ?': {
      const token = state.tokens.find((t) => t.id === Number(params[0]));
      if (token) token.used_at = now;
      return [{ affectedRows: token ? 1 : 0 }];
    }
    default:
      throw new Error(`SQL mock tidak dikenal: ${key}`);
  }
}

pool.execute = async (sql, params) => fakeExecute(sql, params);
pool.getConnection = async () => ({
  execute: async (sql, params) => fakeExecute(sql, params),
  beginTransaction: async () => {},
  commit: async () => {},
  rollback: async () => {},
  release: async () => {},
});

const { default: passwordResetRoutes } = await import('../src/routes/passwordReset.js');
const { default: authRoutes } = await import('../src/routes/auth.js');
const { errorHandler } = await import('../src/middleware/error.js');

const app = express();
app.use(express.json());
app.use('/api/auth', passwordResetRoutes);
app.use('/api/auth', authRoutes);
app.use(errorHandler);

const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const baseUrl = `http://127.0.0.1:${server.address().port}`;

async function post(endpoint, body) {
  const response = await fetch(`${baseUrl}${endpoint}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

/** Membaca OTP dari log sementara; nilai tidak pernah dikembalikan ke laporan. */
function lastOtpFor(to) {
  const lines = fs.readFileSync(mailFile, 'utf8').split(/\r?\n/).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const entry = JSON.parse(lines[i]);
    if (entry.to === to) return entry.code;
  }
  return null;
}

async function requestOtp(email) {
  const response = await post('/api/auth/forgot-password', { email });
  assert.equal(response.status, 200);
  const code = lastOtpFor(normalizeEmail(email));
  assert.match(String(code), /^\d{6}$/);
  return code;
}

function hashes() {
  return {
    admin: state.users.find((u) => u.id === ADMIN_ID).password,
    customer: state.users.find((u) => u.id === CUSTOMER_ID).password,
  };
}

test('identitas email Panambas (mock DB, tanpa data produksi)', async (t) => {
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(mailDir, { recursive: true, force: true });
  });

  await t.test('normalisasi hanya trim + lowercase, plus-tag dan titik dipertahankan', () => {
    assert.equal(normalizeEmail('  AdamKadafi170+Admin@Gmail.com  '), ADMIN_EMAIL);
    assert.equal(normalizeEmail(' ADAMKADAFI170@GMAIL.COM '), CUSTOMER_EMAIL);
    assert.equal(normalizeEmail(' Adam.Kadafi170+Admin@Gmail.com '), 'adam.kadafi170+admin@gmail.com');
  });

  await t.test('login admin dan customer memakai email masing-masing', async () => {
    resetState();
    const admin = await post('/api/auth/login', {
      email: '  ADAMKADAFI170+ADMIN@GMAIL.COM  ',
      password: 'AdminPass123',
    });
    assert.equal(admin.status, 200);
    assert.equal(admin.data.user.id, ADMIN_ID);
    assert.equal(admin.data.user.role, 'admin');
    assert.equal(admin.data.user.email, ADMIN_EMAIL);

    const customer = await post('/api/auth/login', {
      email: ' AdamKadafi170@Gmail.com ',
      password: 'CustomerPass123',
    });
    assert.equal(customer.status, 200);
    assert.equal(customer.data.user.id, CUSTOMER_ID);
    assert.equal(customer.data.user.role, 'customer');
    assert.equal(customer.data.user.email, CUSTOMER_EMAIL);
  });

  await t.test('forgot password admin hanya menargetkan user_id admin', async () => {
    resetState();
    const before = hashes();
    await requestOtp('  AdamKadafi170+Admin@Gmail.com  ');
    assert.equal(state.otps.length, 1);
    assert.equal(state.otps[0].user_id, ADMIN_ID);
    assert.equal(state.otps[0].email, ADMIN_EMAIL);
    assert.equal(hashes().customer, before.customer);
    assert.equal(hashes().admin, before.admin);
  });

  await t.test('forgot password customer hanya menargetkan user_id customer', async () => {
    resetState();
    const before = hashes();
    await requestOtp(' ADAMKADAFI170@GMAIL.COM ');
    assert.equal(state.otps.length, 1);
    assert.equal(state.otps[0].user_id, CUSTOMER_ID);
    assert.equal(state.otps[0].email, CUSTOMER_EMAIL);
    assert.equal(hashes().admin, before.admin);
    assert.equal(hashes().customer, before.customer);
  });

  await t.test('OTP admin tidak dapat mereset password customer', async () => {
    resetState();
    const adminCode = await requestOtp(ADMIN_EMAIL);
    await requestOtp(CUSTOMER_EMAIL);

    const wrong = await post('/api/auth/verify-otp', { email: CUSTOMER_EMAIL, otp: adminCode });
    assert.equal(wrong.status, 400);
    assert.equal(state.tokens.length, 0);

    const verified = await post('/api/auth/verify-otp', { email: ADMIN_EMAIL, otp: adminCode });
    assert.equal(verified.status, 200);
    assert.equal(state.tokens.at(-1).user_id, ADMIN_ID);

    const before = hashes();
    const reset = await post('/api/auth/reset-password', {
      resetToken: verified.data.resetToken,
      password: 'NewAdminPass123',
      confirmPassword: 'NewAdminPass123',
    });
    assert.equal(reset.status, 200);
    assert.equal(reset.data.user.id, ADMIN_ID);
    assert.notEqual(hashes().admin, before.admin);
    assert.equal(hashes().customer, before.customer);
  });

  await t.test('OTP customer tidak dapat mereset password admin', async () => {
    resetState();
    const customerCode = await requestOtp(CUSTOMER_EMAIL);
    await requestOtp(ADMIN_EMAIL);

    const wrong = await post('/api/auth/verify-otp', { email: ADMIN_EMAIL, otp: customerCode });
    assert.equal(wrong.status, 400);
    assert.equal(state.tokens.length, 0);

    const verified = await post('/api/auth/verify-otp', { email: CUSTOMER_EMAIL, otp: customerCode });
    assert.equal(verified.status, 200);
    assert.equal(state.tokens.at(-1).user_id, CUSTOMER_ID);

    const before = hashes();
    const reset = await post('/api/auth/reset-password', {
      resetToken: verified.data.resetToken,
      password: 'NewCustomerPass123',
      confirmPassword: 'NewCustomerPass123',
    });
    assert.equal(reset.status, 200);
    assert.equal(reset.data.user.id, CUSTOMER_ID);
    assert.notEqual(hashes().customer, before.customer);
    assert.equal(hashes().admin, before.admin);
  });

  await t.test('alias plus tidak digabung menjadi akun baru', async () => {
    resetState();
    const before = state.users.length;

    const adminDuplicate = await post('/api/auth/register', {
      name: 'Uji Admin',
      email: '  ADAMKADAFI170+ADMIN@GMAIL.COM  ',
      password: 'TestPass123',
      confirmPassword: 'TestPass123',
    });
    assert.equal(adminDuplicate.status, 409);

    const customerDuplicate = await post('/api/auth/register', {
      name: 'Uji Customer',
      email: ' adamkadafi170@gmail.com ',
      password: 'TestPass123',
      confirmPassword: 'TestPass123',
    });
    assert.equal(customerDuplicate.status, 409);

    assert.equal(state.users.length, before);
    assert.equal(findUserByEmail(ADMIN_EMAIL).id, ADMIN_ID);
    assert.equal(findUserByEmail(CUSTOMER_EMAIL).id, CUSTOMER_ID);
  });
});
