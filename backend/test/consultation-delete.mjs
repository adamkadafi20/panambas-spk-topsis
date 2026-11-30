/**
 * Regresi hapus riwayat konsultasi — mock DB, TANPA database lokal/cloud.
 *
 * Menjamin:
 * - customer hanya menghapus konsultasi miliknya, admin boleh menghapus semua;
 * - identitas berasal dari JWT, bukan body/query;
 * - rekomendasi terkait hilang, data master & konsultasi lain utuh;
 * - cascade tidak dihapus dua kali; tanpa cascade baris turunan dihapus eksplisit;
 * - transaksi rollback bila audit gagal;
 * - 400/401/403/404 jelas dan tidak ada endpoint hapus semua.
 */
import assert from 'node:assert/strict';
import express from 'express';
import { after, beforeEach, test } from 'node:test';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-secret-not-for-production';
process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = '3306';
process.env.DB_USER = 'mock';
process.env.DB_PASSWORD = 'mock';
process.env.DB_NAME = 'panambas_spk_mock';
process.env.DB_POOL_LIMIT = '1';

const { pool } = await import('../src/config/db.js');
const { signToken } = await import('../src/middleware/auth.js');
const { default: consultationRoutes } = await import('../src/routes/consultations.js');
const { errorHandler, notFound } = await import('../src/middleware/error.js');

const USERS = [
  { id: 1, name: 'Admin Uji', email: 'admin@example.test', role: 'admin', phone: null, address: null, avatar: null, token_version: 1, created_at: '2026-11-01 00:00:00' },
  { id: 14, name: 'Pelanggan Satu', email: 'satu@example.test', role: 'customer', phone: null, address: null, avatar: null, token_version: 3, created_at: '2026-11-02 00:00:00' },
  { id: 15, name: 'Pelanggan Dua', email: 'dua@example.test', role: 'customer', phone: null, address: null, avatar: null, token_version: 1, created_at: '2026-11-03 00:00:00' },
];

const PLANTS = [
  { id: 1, name: 'Monstera Deliciosa', price: 150000 },
  { id: 2, name: 'Sansevieria', price: 90000 },
  { id: 3, name: 'Pothos Aureum', price: 60000 },
];
const CRITERIA = [{ id: 1, code: 'C1', weight: 50 }, { id: 2, code: 'C5', weight: 20 }, { id: 3, code: 'C7', weight: 30 }];
const PLANT_SCORES = [
  { plant_id: 1, criteria_id: 1, score: 5 },
  { plant_id: 1, criteria_id: 2, score: 4 },
  { plant_id: 2, criteria_id: 1, score: 4 },
];

const state = {};

function consultation(id, userId, day) {
  return {
    id,
    user_id: userId,
    light: 'bright',
    temperature: 26,
    humidity: 'medium',
    area: 'medium',
    water: 'weekly',
    experience: 'beginner',
    budget: 200000,
    pet_owner: 0,
    notes: null,
    photo: null,
    eligible_count: 2,
    excluded_count: 1,
    calculation: JSON.stringify({ method: 'TOPSIS', rows: [{ plantId: 1, preference: 0.8, rank: 1 }] }),
    created_at: `2026-11-${day} 10:15:00`,
  };
}

function recommendation(id, consultationId, plantId, rankNo) {
  return { id, consultation_id: consultationId, plant_id: plantId, score: 0.9 - (rankNo - 1) * 0.1, rank_no: rankNo, reason: 'Uji' };
}

function resetState() {
  state.users = USERS.map((user) => ({ ...user }));
  state.consultations = [consultation(101, 14, '28'), consultation(102, 14, '29'), consultation(103, 15, '30')];
  state.recommendations = [
    recommendation(1, 101, 1, 1),
    recommendation(2, 101, 2, 2),
    recommendation(3, 102, 3, 1),
    recommendation(4, 103, 2, 1),
  ];
  state.activityLogs = [{ id: 1, user_id: 14, type: 'consultation', message: 'Aktivitas lama yang harus tetap ada', created_at: '2026-11-29 12:00:00' }];
  state.cascade = true;
  state.failAuditLog = false;
  state.sqlCalls = [];
  state.transactions = { begin: 0, commit: 0, rollback: 0 };
  state.snapshot = null;
}

const norm = (sql) => String(sql).replace(/\s+/g, ' ').trim();
const masterData = () => JSON.stringify({ users: state.users, plants: PLANTS, criteria: CRITERIA, plantScores: PLANT_SCORES });

function fakeExecute(sql, params = []) {
  const key = norm(sql);
  state.sqlCalls.push({ sql: key, params: [...params] });

  if (key === 'SELECT id, name, email, role, phone, address, avatar, token_version, created_at FROM users WHERE id = ?') {
    const user = state.users.find((item) => item.id === Number(params[0]));
    return [user ? [user] : []];
  }

  if (key.startsWith('SELECT COUNT(*) AS total FROM information_schema.REFERENTIAL_CONSTRAINTS')) {
    return [[{ total: state.cascade ? 1 : 0 }]];
  }

  if (key.startsWith('SELECT c.id, c.user_id AS userId, c.created_at AS createdAt')) {
    const id = Number(params[0]);
    const isCustomerQuery = key.includes('AND c.user_id = ?');
    const ownerId = isCustomerQuery ? Number(params[1]) : null;
    const row = state.consultations.find((item) => item.id === id && (ownerId === null || item.user_id === ownerId));
    if (!row) return [[]];
    const user = state.users.find((item) => item.id === row.user_id);
    return [[{
      id: row.id,
      userId: row.user_id,
      createdAt: row.created_at,
      userName: user.name,
      userEmail: user.email,
    }]];
  }

  if (key === 'SELECT id FROM consultations WHERE id = ? FOR UPDATE') {
    const row = state.consultations.find((item) => item.id === Number(params[0]));
    return [row ? [{ id: row.id }] : []];
  }

  if (key === 'DELETE FROM recommendations WHERE consultation_id = ?') {
    const before = state.recommendations.length;
    state.recommendations = state.recommendations.filter((item) => item.consultation_id !== Number(params[0]));
    return [{ affectedRows: before - state.recommendations.length }];
  }

  if (key === 'DELETE FROM consultations WHERE id = ?') {
    const consultationId = Number(params[0]);
    const before = state.consultations.length;
    state.consultations = state.consultations.filter((item) => item.id !== consultationId);
    if (state.cascade) {
      // Meniru ON DELETE CASCADE pada database nyata.
      state.recommendations = state.recommendations.filter((item) => item.consultation_id !== consultationId);
    }
    return [{ affectedRows: before - state.consultations.length }];
  }

  if (key === 'INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)') {
    if (state.failAuditLog) throw new Error('Gagal menulis audit log (disimulasikan).');
    const log = {
      id: Math.max(0, ...state.activityLogs.map((item) => item.id)) + 1,
      user_id: Number(params[0]),
      type: params[1],
      message: params[2],
      created_at: new Date().toISOString(),
    };
    state.activityLogs.push(log);
    return [{ insertId: log.id }];
  }

  throw new Error(`SQL mock tidak dikenal: ${key}`);
}

pool.execute = async (sql, params) => fakeExecute(sql, params);
pool.getConnection = async () => ({
  execute: async (sql, params) => fakeExecute(sql, params),
  beginTransaction: async () => {
    state.transactions.begin += 1;
    state.snapshot = {
      consultations: structuredClone(state.consultations),
      recommendations: structuredClone(state.recommendations),
      activityLogs: structuredClone(state.activityLogs),
    };
  },
  commit: async () => { state.transactions.commit += 1; },
  rollback: async () => {
    state.transactions.rollback += 1;
    if (!state.snapshot) return;
    state.consultations = state.snapshot.consultations;
    state.recommendations = state.snapshot.recommendations;
    state.activityLogs = state.snapshot.activityLogs;
  },
  release: async () => {},
});

const app = express();
app.use(express.json());
app.use('/api/consultations', consultationRoutes);
app.use(notFound);
app.use(errorHandler);

const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const baseUrl = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());
beforeEach(resetState);

const adminToken = signToken(USERS[0]);
const customerToken = signToken(USERS[1]);
const otherCustomerToken = signToken(USERS[2]);

async function del(path, token, body) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'DELETE',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return { status: response.status, data: await response.json() };
}

const ids = (items) => items.map((item) => item.id).sort((a, b) => a - b);
const deleteCalls = () => state.sqlCalls.filter((call) => call.sql.startsWith('DELETE '));
const explicitRecommendationDeletes = () => state.sqlCalls.filter((call) => call.sql === 'DELETE FROM recommendations WHERE consultation_id = ?');

test('customer menghapus konsultasinya sendiri dengan cascade dan audit log', async () => {
  const before = masterData();
  const response = await del('/api/consultations/101', customerToken);
  assert.equal(response.status, 200);
  assert.match(response.data.message, /berhasil dihapus permanen/i);
  assert.deepEqual(response.data.consultation, {
    id: 101,
    userId: 14,
    userName: 'Pelanggan Satu',
    createdAt: '2026-11-28 10:15:00',
  });

  assert.deepEqual(ids(state.consultations), [102, 103]);
  assert.deepEqual(ids(state.recommendations), [3, 4]);
  assert.equal(explicitRecommendationDeletes().length, 0, 'cascade tidak boleh dihapus dua kali');
  assert.equal(state.transactions.begin, 1);
  assert.equal(state.transactions.commit, 1);
  assert.equal(state.transactions.rollback, 0);

  assert.equal(masterData(), before, 'users/plants/criteria/plant_scores tidak boleh berubah');
  assert.equal(state.activityLogs.length, 2);
  const audit = state.activityLogs.at(-1);
  assert.equal(audit.user_id, 14);
  assert.equal(audit.type, 'consultation_delete');
  assert.match(audit.message, /konsultasi #101/);
  assert.match(audit.message, /Pelanggan Satu/);
  assert.match(audit.message, /pelanggan #14/);
  assert.ok(audit.created_at, 'audit log harus memiliki waktu');
  for (const secret of ['password', 'token', 'jwt', 'secret']) {
    assert.equal(audit.message.toLowerCase().includes(secret), false);
  }

  const again = await del('/api/consultations/101', customerToken);
  assert.equal(again.status, 404);
  assert.equal(again.data.message, 'Riwayat konsultasi tidak ditemukan.');
});

test('customer tidak dapat menghapus konsultasi pelanggan lain meski body user_id disuntik', async () => {
  const before = masterData();
  const response = await del('/api/consultations/103', customerToken, { user_id: 14 });
  assert.equal(response.status, 403);
  assert.equal(response.data.message, 'Anda tidak memiliki akses untuk menghapus konsultasi ini.');
  assert.deepEqual(ids(state.consultations), [101, 102, 103]);
  assert.deepEqual(ids(state.recommendations), [1, 2, 3, 4]);
  assert.equal(deleteCalls().length, 0, 'tidak boleh ada DELETE setelah penolakan akses');
  assert.equal(state.activityLogs.length, 1);
  assert.equal(masterData(), before);
});

test('admin menghapus konsultasi pelanggan mana pun dan mencatat aktor admin', async () => {
  const before = masterData();
  const response = await del('/api/consultations/103', adminToken);
  assert.equal(response.status, 200);
  assert.deepEqual(response.data.consultation, {
    id: 103,
    userId: 15,
    userName: 'Pelanggan Dua',
    createdAt: '2026-11-30 10:15:00',
  });

  assert.deepEqual(ids(state.consultations), [101, 102]);
  assert.deepEqual(ids(state.recommendations), [1, 2, 3]);
  assert.equal(explicitRecommendationDeletes().length, 0);
  assert.equal(masterData(), before);

  const audit = state.activityLogs.at(-1);
  assert.equal(audit.user_id, 1);
  assert.equal(audit.type, 'consultation_delete');
  assert.match(audit.message, /admin #1/);
  assert.match(audit.message, /Pelanggan Dua \(user 15\)/);
});

test('tanpa cascade, rekomendasi dihapus eksplisit di dalam transaksi yang sama', async () => {
  state.cascade = false;
  const response = await del('/api/consultations/101', customerToken);
  assert.equal(response.status, 200);
  assert.equal(explicitRecommendationDeletes().length, 1);
  assert.deepEqual(explicitRecommendationDeletes()[0].params, [101]);
  assert.deepEqual(ids(state.consultations), [102, 103]);
  assert.deepEqual(ids(state.recommendations), [3, 4]);
  assert.equal(state.transactions.commit, 1);
  assert.equal(state.transactions.rollback, 0);
});

test('transaksi rollback saat audit gagal sehingga tidak ada data yang terhapus', async () => {
  state.failAuditLog = true;
  const before = masterData();
  const response = await del('/api/consultations/101', adminToken);
  assert.equal(response.status, 500);
  assert.equal(response.data.message, 'Terjadi kesalahan pada server.');

  assert.deepEqual(ids(state.consultations), [101, 102, 103]);
  assert.deepEqual(ids(state.recommendations), [1, 2, 3, 4]);
  assert.equal(state.activityLogs.length, 1);
  assert.equal(state.activityLogs[0].message, 'Aktivitas lama yang harus tetap ada');
  assert.equal(state.transactions.begin, 1);
  assert.equal(state.transactions.rollback, 1);
  assert.equal(state.transactions.commit, 0);
  assert.equal(masterData(), before);
});

test('id invalid, konsultasi tidak ditemukan, dan tamu ditolak sebelum mutasi', async () => {
  const invalid = await del('/api/consultations/not-a-number', customerToken);
  assert.equal(invalid.status, 400);
  assert.equal(invalid.data.message, 'ID konsultasi tidak valid.');

  const missing = await del('/api/consultations/999', customerToken);
  assert.equal(missing.status, 404);

  const guest = await del('/api/consultations/101');
  assert.equal(guest.status, 401);

  assert.deepEqual(ids(state.consultations), [101, 102, 103]);
  assert.equal(deleteCalls().length, 0);
  assert.equal(state.activityLogs.length, 1);
});

test('tidak ada endpoint yang menghapus semua riwayat sekaligus', async () => {
  const response = await del('/api/consultations', adminToken);
  assert.equal(response.status, 404);
  assert.deepEqual(ids(state.consultations), [101, 102, 103]);
  assert.deepEqual(ids(state.recommendations), [1, 2, 3, 4]);
  assert.equal(deleteCalls().length, 0);
});

test('pemilik kedua tetap konsisten setelah konsultasi lain dihapus', async () => {
  const response = await del('/api/consultations/101', customerToken);
  assert.equal(response.status, 200);
  const own = state.consultations.find((item) => item.id === 102);
  assert.equal(own.user_id, 14);
  assert.equal(own.calculation, consultation(102, 14, '29').calculation);
  const other = state.consultations.find((item) => item.id === 103);
  assert.equal(other.user_id, 15);
  assert.equal(other.calculation, consultation(103, 15, '30').calculation);

  const forbidden = await del('/api/consultations/103', otherCustomerToken);
  assert.equal(forbidden.status, 200, 'pemilik sah tetap dapat menghapus konsultasinya sendiri');
  assert.deepEqual(ids(state.consultations), [102]);
  assert.deepEqual(ids(state.recommendations), [3]);
});
