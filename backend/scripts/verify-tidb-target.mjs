/**
 * Verifikasi target TiDB Cloud — READ ONLY.
 *
 * Jalankan dari folder backend:
 *   node scripts/verify-tidb-target.mjs preflight  # sebelum DDL: harus 0 tabel
 *   node scripts/verify-tidb-target.mjs schema     # setelah DDL: struktur 11 tabel
 *   node scripts/verify-tidb-target.mjs data       # setelah impor: bandingkan dengan lokal
 *
 * Kredensial dibaca dari .env.tidbcloud dan tidak pernah dicetak.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { query as localQuery, pool as localPool } from '../src/config/db.js';

const TARGET_DB = 'panambas_spk';
const ENV_PATH = path.resolve(process.cwd(), '.env.tidbcloud');
const MODE = process.argv[2] || 'preflight';

const EXPECTED_TABLES = [
  'schema_migrations', 'users', 'plants', 'criteria', 'plant_scores', 'consultations',
  'recommendations', 'favorites', 'password_reset_otps', 'password_reset_tokens', 'activity_logs',
];
const EXPECTED_COLUMNS = {
  schema_migrations: 2, users: 10, plants: 21, criteria: 7, plant_scores: 3,
  consultations: 16, recommendations: 6, favorites: 3, password_reset_otps: 10,
  password_reset_tokens: 6, activity_logs: 5,
};
const EXPECTED_INDEXES = {
  users: ['PRIMARY', 'email'], plants: ['PRIMARY', 'slug'], criteria: ['PRIMARY', 'code'],
  plant_scores: ['PRIMARY', 'idx_plant_scores_criteria'],
  consultations: ['PRIMARY', 'idx_consult_user', 'idx_consult_created'],
  recommendations: ['PRIMARY', 'idx_rec_consult'], favorites: ['PRIMARY', 'idx_fav_plant'],
  password_reset_otps: ['PRIMARY', 'idx_otp_user_created', 'idx_otp_email_created', 'idx_otp_ip_created'],
  password_reset_tokens: ['PRIMARY', 'uq_reset_token_hash', 'idx_reset_token_user', 'idx_reset_token_expiry'],
  activity_logs: ['PRIMARY', 'idx_log_created'], schema_migrations: ['PRIMARY'],
};
const EXPECTED_FKS = [
  'fk_score_plant', 'fk_score_criteria', 'fk_consult_user', 'fk_rec_consult', 'fk_rec_plant',
  'fk_fav_user', 'fk_fav_plant', 'fk_otp_user', 'fk_reset_token_user', 'fk_log_user',
];
const AI_TABLES = [
  'users', 'plants', 'criteria', 'consultations', 'recommendations',
  'password_reset_otps', 'password_reset_tokens', 'activity_logs',
];

dotenv.config({ path: ENV_PATH });
const password = String(process.env.TIDB_CLOUD_PASSWORD || '');
function sanitize(value) {
  let msg = String(value?.message || value || '').replace(/\r?\n/g, ' ');
  if (password) msg = msg.split(password).join('***');
  return msg;
}
function fail(msg) { console.error(`GAGAL: ${sanitize(msg)}`); process.exitCode = 1; }

function canonical(value) {
  let v = value;
  if (Buffer.isBuffer(v)) v = v.toString('utf8');
  if (typeof v === 'string') {
    try { return canonical(JSON.parse(v)); } catch { return v; }
  }
  if (Array.isArray(v)) return v.map(canonical);
  if (v && typeof v === 'object') {
    return Object.keys(v).sort().reduce((acc, key) => { acc[key] = canonical(v[key]); return acc; }, {});
  }
  return v;
}

async function cloudConnection() {
  const required = ['TIDB_CLOUD_HOST', 'TIDB_CLOUD_USER', 'TIDB_CLOUD_PASSWORD', 'TIDB_CLOUD_SSL_CA'];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length) throw new Error(`Konfigurasi cloud kurang: ${missing.join(', ')}`);
  const caRaw = String(process.env.TIDB_CLOUD_SSL_CA).trim();
  const ca = caRaw.includes('BEGIN CERTIFICATE') ? caRaw : fs.readFileSync(path.resolve(caRaw), 'utf8');
  return mysql.createConnection({
    host: process.env.TIDB_CLOUD_HOST,
    port: Number(process.env.TIDB_CLOUD_PORT || 4000),
    user: process.env.TIDB_CLOUD_USER,
    password,
    database: TARGET_DB,
    ssl: { ca, rejectUnauthorized: true, verifyIdentity: true },
    connectTimeout: 15000,
    dateStrings: true,
    decimalNumbers: true,
  });
}

async function preflight(conn) {
  console.log('=== TAHAP B: TARGET CLOUD (READ-ONLY) ===');
  const [info] = await conn.query('SELECT DATABASE() AS db, VERSION() AS version');
  const [ssl] = await conn.query("SHOW SESSION STATUS LIKE 'Ssl_cipher'");
  console.log(`Database aktif : ${info[0].db}`);
  console.log(`Versi server   : ${info[0].version}`);
  console.log(`TLS cipher     : ${ssl[0]?.Value || '(tidak dilaporkan)'}`);
  if (String(info[0].db) !== TARGET_DB) throw new Error(`Target salah: ${info[0].db}`);
  if (!ssl[0]?.Value || ssl[0].Value === '') throw new Error('Koneksi tidak memakai TLS');

  const [tables] = await conn.execute(
    'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME',
    [TARGET_DB]
  );
  console.log(`Jumlah tabel   : ${tables.length}`);
  if (tables.length) {
    console.log(`Tabel ditemukan: ${tables.map((t) => t.TABLE_NAME).join(', ')}`);
    throw new Error('Target tidak kosong — BERHENTI, tidak ada penimpaan');
  }
  console.log('Kesimpulan     : target panambas_spk KOSONG, aman untuk DDL create-only.');
}

async function schemaCheck(conn) {
  console.log('=== TAHAP C: AUDIT STRUKTUR CLOUD (READ-ONLY) ===');
  let bad = 0;
  const check = (name, ok, detail = '') => {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' -> ' + detail : ''}`);
    if (!ok) bad += 1;
  };
  const [tables] = await conn.execute(
    'SELECT TABLE_NAME, TABLE_COLLATION FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME',
    [TARGET_DB]
  );
  const names = tables.map((t) => t.TABLE_NAME);
  check('11 tabel sesuai kontrak', names.length === 11 && EXPECTED_TABLES.every((t) => names.includes(t)),
    names.join(', '));
  check('Kolasi utf8mb4_general_ci', tables.every((t) => t.TABLE_COLLATION === 'utf8mb4_general_ci'),
    [...new Set(tables.map((t) => t.TABLE_COLLATION))].join(', '));

  const [cols] = await conn.execute(
    'SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE, EXTRA FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ?',
    [TARGET_DB]
  );
  for (const table of EXPECTED_TABLES) {
    const n = cols.filter((c) => c.TABLE_NAME === table).length;
    check(`Kolom ${table}`, n === EXPECTED_COLUMNS[table], `${n}/${EXPECTED_COLUMNS[table]}`);
  }
  const json = cols.filter((c) => c.DATA_TYPE === 'json').map((c) => `${c.TABLE_NAME}.${c.COLUMN_NAME}`);
  check('JSON hanya consultations.calculation', json.length === 1 && json[0] === 'consultations.calculation',
    json.join(', ') || 'tidak ada');
  const ai = cols.filter((c) => /auto_increment/i.test(c.EXTRA)).map((c) => c.TABLE_NAME);
  check('AUTO_INCREMENT pada 8 tabel', ai.length === 8 && AI_TABLES.every((t) => ai.includes(t)), ai.join(', '));

  const [idx] = await conn.execute(
    'SELECT TABLE_NAME, INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = ?', [TARGET_DB]
  );
  for (const table of EXPECTED_TABLES) {
    const actual = new Set(idx.filter((i) => i.TABLE_NAME === table).map((i) => i.INDEX_NAME));
    const missing = EXPECTED_INDEXES[table].filter((i) => !actual.has(i));
    check(`Index ${table}`, missing.length === 0, missing.length ? `kurang ${missing.join(', ')}` : `${actual.size} index`);
  }
  const [fks] = await conn.execute(
    `SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = ? AND REFERENCED_TABLE_NAME IS NOT NULL`, [TARGET_DB]
  );
  const fkNames = fks.map((f) => f.CONSTRAINT_NAME);
  check('10 foreign key', EXPECTED_FKS.every((f) => fkNames.includes(f)) && fkNames.length === 10,
    `${fkNames.length} ditemukan`);
  if (bad) throw new Error(`${bad} pemeriksaan struktur gagal`);
  console.log('Kesimpulan : struktur 11 tabelcloud sesuai schema-tidb.sql.');
}

async function dataCheck(conn) {
  console.log('=== TAHAP E: VERIFIKASI DATA CLOUD vs LOKAL (READ-ONLY) ===');
  let bad = 0;
  const check = (name, ok, detail = '') => {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' -> ' + detail : ''}`);
    if (!ok) bad += 1;
  };
  const expected = {};
  for (const table of EXPECTED_TABLES) {
    const rows = await localQuery(`SELECT COUNT(*) AS n FROM \`${table}\``);
    expected[table] = Number(rows[0].n);
  }
  for (const table of EXPECTED_TABLES) {
    const rows = await conn.execute(`SELECT COUNT(*) AS n FROM \`${table}\``);
    const actual = Number(rows[0][0].n);
    check(`Baris ${table}`, actual === expected[table], `${actual}/${expected[table]}`);
  }

  const p14 = await conn.execute(
    'SELECT id, slug, name, category FROM plants WHERE id = 14'
  );
  check('Tanaman ID 14 ada', p14[0].length === 1, JSON.stringify(p14[0][0] || null));
  for (const [label, sql, want] of [
    ['Relasi plant_scores ID 14', 'SELECT COUNT(*) AS n FROM plant_scores WHERE plant_id = 14', 8],
    ['Relasi recommendations ID 14', 'SELECT COUNT(*) AS n FROM recommendations WHERE plant_id = 14', 17],
    ['Relasi favorites ID 14', 'SELECT COUNT(*) AS n FROM favorites WHERE plant_id = 14', 0],
  ]) {
    const r = await conn.execute(sql);
    check(label, Number(r[0][0].n) === want, `${r[0][0].n}/${want}`);
  }
  check('Konsultasi 37', expected.consultations === 37, String(expected.consultations));
  check('Rekomendasi 228', expected.recommendations === 228, String(expected.recommendations));

  const critLocal = await localQuery('SELECT code, weight FROM criteria ORDER BY sort_order, id');
  const [critCloud] = await conn.execute('SELECT code, weight FROM criteria ORDER BY sort_order, id');
  check('Kriteria & bobot identik',
    JSON.stringify(critLocal.map((c) => [c.code, Number(c.weight)])) ===
    JSON.stringify(critCloud.map((c) => [c.code, Number(c.weight)])),
    `total ${critCloud.reduce((s, c) => s + Number(c.weight), 0)}`);

  const localSnaps = await localQuery('SELECT id, calculation FROM consultations WHERE calculation IS NOT NULL ORDER BY id');
  const [cloudSnaps] = await conn.execute('SELECT id, calculation FROM consultations WHERE calculation IS NOT NULL ORDER BY id');
  const hashOf = (rows) => {
    const h = crypto.createHash('sha256');
    for (const r of rows) {
      const value = Buffer.isBuffer(r.calculation) ? r.calculation.toString('utf8') : r.calculation;
      h.update(String(r.id)).update(':').update(JSON.stringify(canonical(value))).update('\n');
    }
    return h.digest('hex');
  };
  const hLocal = hashOf(localSnaps);
  const hCloud = hashOf(cloudSnaps);
  check('Snapshot TOPSIS kanonik identik', hLocal === hCloud, `${hLocal} / ${hCloud}`);

  for (const table of AI_TABLES) {
    const [maxRows] = await conn.execute(`SELECT MAX(id) AS max_id FROM \`${table}\``);
    // TiDB melaporkan 0 di information_schema.TABLES.AUTO_INCREMENT; nilai nyata
    // (termasuk cache allocator) ada di SHOW CREATE TABLE.
    const [showRows] = await conn.query(`SHOW CREATE TABLE \`${table}\``);
    const matched = String(showRows[0]['Create Table'] || '').match(/AUTO_INCREMENT\s*=\s*(\d+)/i);
    const max = Number(maxRows[0].max_id || 0);
    const next = matched ? Number(matched[1]) : 0;
    check(`AUTO_INCREMENT ${table}`, next > max, `next=${next} > max=${max}`);
  }

  const [orphans] = await conn.execute(`
    SELECT
      (SELECT COUNT(*) FROM plant_scores s LEFT JOIN plants p ON s.plant_id=p.id WHERE p.id IS NULL) +
      (SELECT COUNT(*) FROM recommendations r LEFT JOIN consultations c ON r.consultation_id=c.id WHERE c.id IS NULL) +
      (SELECT COUNT(*) FROM favorites f LEFT JOIN plants p ON f.plant_id=p.id WHERE p.id IS NULL) +
      (SELECT COUNT(*) FROM consultations c LEFT JOIN users u ON c.user_id=u.id WHERE u.id IS NULL) AS n
  `);
  check('Tidak ada orphan FK', Number(orphans[0].n) === 0, `${orphans[0].n} orphan`);
  if (bad) throw new Error(`${bad} pemeriksaan data gagal`);
  console.log('Kesimpulan : seluruh data terverifikasi identik dengan sumber lokal.');
}

let conn;
try {
  conn = await cloudConnection();
  if (MODE === 'preflight') await preflight(conn);
  else if (MODE === 'schema') await schemaCheck(conn);
  else if (MODE === 'data') await dataCheck(conn);
  else throw new Error(`Mode tidak dikenal: ${MODE}`);
} catch (error) {
  fail(error.message || error);
} finally {
  if (conn) await conn.end().catch(() => {});
  if (localPool) await localPool.end().catch(() => {});
}
