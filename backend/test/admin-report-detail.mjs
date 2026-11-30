/**
 * Regresi endpoint detail laporan admin — mock DB, TANPA database lokal/cloud.
 *
 * Menjamin:
 * - alias admin-only /api/analytics/reports/:id memakai handler yang sama dengan detail customer;
 * - customer tidak bisa memakai endpoint admin dan tidak bisa membaca konsultasi orang lain;
 * - snapshot dikembalikan apa adanya (historis tidak dihitung ulang);
 * - snapshot lengkap/lama/tidak lengkap dibedakan dengan benar;
 * - tidak ada field rahasia pada respons.
 */
import assert from 'node:assert/strict';
import express from 'express';
import { after, test } from 'node:test';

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
const { calculateTopsis } = await import('../src/utils/topsis.js');
const { buildTopsisDetail, isTopsisDetailComplete } = await import('../../frontend/src/lib/topsisDetail.js');
const { default: analyticsRoutes } = await import('../src/routes/analytics.js');
const { default: consultationRoutes } = await import('../src/routes/consultations.js');
const { errorHandler } = await import('../src/middleware/error.js');

const USERS = [
  { id: 1, name: 'Admin Uji', email: 'admin@example.test', role: 'admin', phone: null, address: null, avatar: null, token_version: 1, created_at: '2026-11-01 00:00:00' },
  { id: 14, name: 'Pelanggan Satu', email: 'satu@example.test', role: 'customer', phone: null, address: null, avatar: null, token_version: 3, created_at: '2026-11-02 00:00:00' },
  { id: 15, name: 'Pelanggan Dua', email: 'dua@example.test', role: 'customer', phone: null, address: null, avatar: null, token_version: 1, created_at: '2026-11-03 00:00:00' },
];

const CRITERIA = [
  { code: 'C1', name: 'Cahaya', weight: 50, attribute: 'benefit' },
  { code: 'C5', name: 'Penyiraman', weight: 20, attribute: 'benefit' },
  { code: 'C7', name: 'Anggaran', weight: 30, attribute: 'cost' },
];

const PLANTS = [
  { id: 1, name: 'Monstera Deliciosa', price: 150000, light: 'bright', humidity: 'medium', size: 'medium', water: 'weekly', care: 'medium', temp_min: 18, temp_max: 30, pet_safe: false },
  { id: 2, name: 'Sansevieria', price: 90000, light: 'low', humidity: 'low', size: 'small', water: 'rare', care: 'easy', temp_min: 15, temp_max: 32, pet_safe: true },
  { id: 3, name: 'Pothos Aureum', price: 60000, light: 'medium', humidity: 'medium', size: 'medium', water: 'weekly', care: 'easy', temp_min: 16, temp_max: 30, pet_safe: true },
];

const SCORES = {
  1: { C1: 5, C5: 4, C7: 3 },
  2: { C1: 4, C5: 5, C7: 5 },
  3: { C1: 3, C5: 4, C7: 5 },
};

const PREFERENCES = {
  light: 'bright',
  temperature: 26,
  humidity: 'medium',
  area: 'medium',
  water: 'weekly',
  experience: 'beginner',
  budget: 200000,
  petOwner: false,
};

function makeSnapshot(withDistance = true) {
  const result = calculateTopsis(PLANTS, CRITERIA, SCORES, PREFERENCES);
  const rows = result.rows.map((row) => ({
    plantId: row.plant.id,
    plantName: row.plant.name,
    price: row.plant.price,
    base: row.base,
    compat: row.compat,
    values: row.values,
    normalized: row.normalized,
    weighted: row.weighted,
    ...(withDistance ? { distance: row.distance } : {}),
    dPlus: row.dPlus,
    dMinus: row.dMinus,
    preference: row.preference,
    rank: row.rank,
    reasons: row.reasons.map((reason) => reason.text),
  }));
  return {
    method: 'TOPSIS',
    criteria: result.criteria,
    idealPositive: result.idealPositive,
    idealNegative: result.idealNegative,
    denominators: result.denominators,
    normalization: result.normalization,
    decisionScore: result.decisionScore,
    tieBreak: result.tieBreak,
    totalWeight: result.totalWeight,
    excluded: result.excluded,
    rows,
    calculatedAt: result.calculatedAt,
  };
}

const COMPLETE_SNAPSHOT = makeSnapshot();
const OLD_SNAPSHOT = makeSnapshot(false);
const INCOMPLETE_SNAPSHOT = { method: 'TOPSIS', criteria: [], rows: [] };

function consultationRow(id, userId, snapshot) {
  return {
    id,
    userId,
    light: PREFERENCES.light,
    temperature: PREFERENCES.temperature,
    humidity: PREFERENCES.humidity,
    area: PREFERENCES.area,
    water: PREFERENCES.water,
    experience: PREFERENCES.experience,
    budget: PREFERENCES.budget,
    petOwner: 0,
    notes: 'Catatan uji tanpa data pribadi.',
    photo: null,
    eligibleCount: snapshot.rows.length,
    excludedCount: 0,
    createdAt: '2026-11-30 10:15:00',
    userName: USERS.find((user) => user.id === userId).name,
    userEmail: USERS.find((user) => user.id === userId).email,
    calculation: JSON.stringify(snapshot),
  };
}

const CONSULTATIONS = [
  consultationRow(101, 14, COMPLETE_SNAPSHOT),
  consultationRow(102, 14, INCOMPLETE_SNAPSHOT),
  consultationRow(103, 15, COMPLETE_SNAPSHOT),
  consultationRow(104, 14, OLD_SNAPSHOT),
];

const RECOMMENDATIONS = {
  101: COMPLETE_SNAPSHOT.rows,
  102: [],
  103: COMPLETE_SNAPSHOT.rows,
  104: OLD_SNAPSHOT.rows,
};

const norm = (sql) => String(sql).replace(/\s+/g, ' ').trim();

function fakeExecute(sql, params = []) {
  const key = norm(sql);

  if (key === 'SELECT id, name, email, role, phone, address, avatar, token_version, created_at FROM users WHERE id = ?') {
    const user = USERS.find((item) => item.id === Number(params[0]));
    return [user ? [user] : []];
  }

  if (key.startsWith('SELECT c.id, c.user_id AS userId')) {
    const id = Number(params[0]);
    const ownerId = params.length > 1 ? Number(params[1]) : null;
    const row = CONSULTATIONS.find((item) => item.id === id && (ownerId === null || item.userId === ownerId));
    // Handler menghapus field calculation dari objek hasil query; kembalikan salinan
    // seperti mysql2 agar baris mock tidak ikut termutasi antar-request.
    return [row ? [{ ...row }] : []];
  }

  if (key === 'SELECT id FROM consultations WHERE id = ?') {
    const row = CONSULTATIONS.find((item) => item.id === Number(params[0]));
    return [row ? [{ id: row.id }] : []];
  }

  if (key.startsWith('SELECT r.id, r.rank_no AS rankNo')) {
    return [RECOMMENDATIONS[Number(params[0])] || []];
  }

  throw new Error(`SQL mock tidak dikenal: ${key}`);
}

pool.execute = async (sql, params) => fakeExecute(sql, params);

const app = express();
app.use(express.json());
app.use('/api/analytics', analyticsRoutes);
app.use('/api/consultations', consultationRoutes);
app.use(errorHandler);

const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const baseUrl = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());

async function get(path, token) {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return { status: response.status, data: await response.json() };
}

const adminToken = signToken(USERS[0]);
const customerToken = signToken(USERS[1]);
const otherCustomerToken = signToken(USERS[2]);

test('endpoint admin mengembalikan snapshot historis apa adanya', async () => {
  const response = await get('/api/analytics/reports/101', adminToken);
  assert.equal(response.status, 200);
  assert.deepEqual(response.data.calculation, COMPLETE_SNAPSHOT);
  assert.equal(response.data.consultation.userName, 'Pelanggan Satu');
  assert.equal(response.data.recommendations.length, COMPLETE_SNAPSHOT.rows.length);

  const detail = buildTopsisDetail(response.data.calculation);
  assert.equal(isTopsisDetailComplete(detail), true);
  assert.equal(detail.ranking[0].plantName, COMPLETE_SNAPSHOT.rows[0].plantName);
  assert.equal(detail.ranking[0].preference, COMPLETE_SNAPSHOT.rows[0].preference);
  assert.equal(detail.totalWeight, 100);

  const serialized = JSON.stringify(response.data).toLowerCase();
  for (const secret of ['password', 'password_hash', 'otp', 'jwt', 'authorization']) {
    assert.equal(serialized.includes(secret), false, `field rahasia ${secret} bocor`);
  }
});

test('pelanggan dan tamu tidak dapat memakai endpoint admin', async () => {
  const customer = await get('/api/analytics/reports/101', customerToken);
  assert.equal(customer.status, 403);

  const guest = await get('/api/analytics/reports/101');
  assert.equal(guest.status, 401);
});

test('detail customer tetap terisolasi per pemilik', async () => {
  const own = await get('/api/consultations/101', customerToken);
  assert.equal(own.status, 200);
  assert.equal(own.data.consultation.userId, 14);

  const other = await get('/api/consultations/103', customerToken);
  assert.equal(other.status, 403);

  const otherOwner = await get('/api/consultations/103', otherCustomerToken);
  assert.equal(otherOwner.status, 200);
  assert.equal(otherOwner.data.consultation.userId, 15);

  const admin = await get('/api/consultations/103', adminToken);
  assert.equal(admin.status, 200);
  assert.equal(admin.data.consultation.userId, 15);
  assert.deepEqual(admin.data.calculation, COMPLETE_SNAPSHOT);
});

test('snapshot lama tanpa rincian jarak tetap lengkap dan tidak diubah', async () => {
  const response = await get('/api/analytics/reports/104', adminToken);
  assert.equal(response.status, 200);
  assert.deepEqual(response.data.calculation, OLD_SNAPSHOT);

  const detail = buildTopsisDetail(response.data.calculation);
  assert.equal(isTopsisDetailComplete(detail), true);
  assert.equal(detail.hasStoredDistance, false);
  assert.equal(detail.ranking[0].preference, OLD_SNAPSHOT.rows[0].preference);
});

test('snapshot tidak lengkap tidak diarang menjadi angka perkiraan', async () => {
  const response = await get('/api/analytics/reports/102', adminToken);
  assert.equal(response.status, 200);
  assert.deepEqual(response.data.calculation, INCOMPLETE_SNAPSHOT);

  const detail = buildTopsisDetail(response.data.calculation);
  assert.equal(isTopsisDetailComplete(detail), false);
  assert.equal(detail.rows.length, 0);
  assert.equal(detail.ranking.length, 0);
});

test('id invalid dan konsultasi tidak ditemukan ditolak', async () => {
  const invalid = await get('/api/analytics/reports/not-a-number', adminToken);
  assert.equal(invalid.status, 400);

  const missing = await get('/api/analytics/reports/999', adminToken);
  assert.equal(missing.status, 404);
});
