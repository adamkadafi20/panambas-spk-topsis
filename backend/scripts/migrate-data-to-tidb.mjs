/**
 * Migrasi data XAMPP (MariaDB) -> TiDB Cloud. SATU KALI, AMAN, INSERT SAJA.
 *
 * Jalankan dari folder backend: node scripts/migrate-data-to-tidb.mjs
 *
 * Aturan:
 * - Target wajib bersih (0 baris di ke-11 tabel). Jika tidak, BERHENTI.
 * - Nama kolom eksplisit; parent sebelum child; INSERT biasa tanpa upsert/replace.
 * - Semua INSERT berada dalam satu transaksi; rollback bila ada kegagalan.
 * - AUTO_INCREMENT disinkronkan setelah commit sesuai TIDB_MIGRATION.md §5.
 * - Tidak ada DROP/TRUNCATE/DELETE/seed/reset; database lokal tidak diubah.
 * - Kredensial lokal (.env) dan cloud (.env.tidbcloud) terpisah, tidak dicetak.
 */
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { buildDbConfig } from '../src/config/db.js';

const TARGET_DB = 'panambas_spk';
const ENV_PATH = path.resolve(process.cwd(), '.env.tidbcloud');
const BATCH = 100;

// Urutan FK-safe sesuai TIDB_MIGRATION.md §4; kolom eksplisit sesuai schema-tidb.sql.
const TABLES = [
  { name: 'schema_migrations', columns: ['id', 'applied_at'] },
  { name: 'users', columns: ['id', 'name', 'email', 'password', 'role', 'phone', 'address', 'avatar', 'token_version', 'created_at'] },
  { name: 'plants', columns: ['id', 'slug', 'name', 'latin_name', 'category', 'price', 'size', 'light', 'water', 'humidity', 'temp_min', 'temp_max', 'care', 'pet_safe', 'stock', 'description', 'tips', 'warning', 'image', 'created_at', 'updated_at'] },
  { name: 'criteria', columns: ['id', 'code', 'name', 'description', 'weight', 'attribute', 'sort_order'] },
  { name: 'plant_scores', columns: ['plant_id', 'criteria_id', 'score'] },
  { name: 'consultations', columns: ['id', 'user_id', 'light', 'temperature', 'humidity', 'area', 'water', 'experience', 'budget', 'pet_owner', 'notes', 'photo', 'eligible_count', 'excluded_count', 'calculation', 'created_at'] },
  { name: 'recommendations', columns: ['id', 'consultation_id', 'plant_id', 'score', 'rank_no', 'reason'] },
  { name: 'favorites', columns: ['user_id', 'plant_id', 'created_at'] },
  { name: 'password_reset_otps', columns: ['id', 'user_id', 'email', 'otp_hash', 'expires_at', 'attempts', 'max_attempts', 'consumed_at', 'request_ip', 'created_at'] },
  { name: 'password_reset_tokens', columns: ['id', 'user_id', 'token_hash', 'expires_at', 'used_at', 'created_at'] },
  { name: 'activity_logs', columns: ['id', 'user_id', 'type', 'message', 'created_at'] },
];
const AI_TABLES = [
  'users', 'plants', 'criteria', 'consultations', 'recommendations',
  'password_reset_otps', 'password_reset_tokens', 'activity_logs',
];
// Baseline Tahap A — mengunci kondisi sumber agar tidak ada selisih saat transfer.
const BASELINE = {
  schema_migrations: 1, users: 4, plants: 9, criteria: 8, plant_scores: 72,
  consultations: 37, recommendations: 228, favorites: 4, password_reset_otps: 5,
  password_reset_tokens: 3, activity_logs: 275,
};

dotenv.config({ path: ENV_PATH });
const cloudPassword = String(process.env.TIDB_CLOUD_PASSWORD || '');
function sanitize(value) {
  let msg = String(value?.message || value || '').replace(/\r?\n/g, ' ');
  if (cloudPassword) msg = msg.split(cloudPassword).join('***');
  return msg;
}

const quote = (id) => `\`${id}\``;
let local;
let cloud;
let transactionOpen = false;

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
    password: cloudPassword,
    database: TARGET_DB,
    ssl: { ca, rejectUnauthorized: true, verifyIdentity: true },
    connectTimeout: 15000,
    dateStrings: true,
    decimalNumbers: true,
    multipleStatements: false,
  });
}

async function preflight() {
  console.log('=== PRA-IMPORT (READ-ONLY) ===');
  const [localInfo] = await local.query('SELECT DATABASE() AS db');
  const [cloudInfo] = await cloud.query('SELECT DATABASE() AS db');
  if (String(localInfo[0].db) !== TARGET_DB) throw new Error(`Schema lokal salah: ${localInfo[0].db}`);
  if (String(cloudInfo[0].db) !== TARGET_DB) throw new Error(`Schema cloud salah: ${cloudInfo[0].db}`);
  console.log(`Sumber & target: ${TARGET_DB} (kredensial terpisah, tidak dicetak)`);

  const [active] = await local.query(
    "SELECT COUNT(*) AS n FROM information_schema.PROCESSLIST WHERE COMMAND <> 'Sleep' AND ID <> CONNECTION_ID()"
  );
  if (Number(active[0].n) > 0) throw new Error(`Ada ${active[0].n} koneksi aktif di sumber — transfer dibatalkan`);
  console.log('Sumber: tidak ada koneksi aktif yang menulis.');

  for (const { name, columns } of TABLES) {
    const [cols] = await local.execute(
      'SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION',
      [TARGET_DB, name]
    );
    const actual = cols.map((c) => c.COLUMN_NAME).sort();
    const wanted = [...columns].sort();
    if (JSON.stringify(actual) !== JSON.stringify(wanted)) {
      throw new Error(`Kolom sumber ${name} tidak sesuai peta eksplisit: ${actual.join(',')}`);
    }
    const [cnt] = await local.execute(`SELECT COUNT(*) AS n FROM ${quote(name)}`);
    const n = Number(cnt[0].n);
    if (n !== BASELINE[name]) throw new Error(`Baseline ${name} berubah: ${n} (diharapkan ${BASELINE[name]})`);
  }
  console.log(`Sumber: 11 tabel, peta kolom & baseline cocok (total ${Object.values(BASELINE).reduce((a, b) => a + b, 0)} baris).`);

  const [cloudTables] = await cloud.execute(
    'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?', [TARGET_DB]
  );
  if (cloudTables.length !== 11) throw new Error(`Target punya ${cloudTables.length} tabel, diharapkan 11`);
  for (const { name } of TABLES) {
    const [cnt] = await cloud.execute(`SELECT COUNT(*) AS n FROM ${quote(name)}`);
    if (Number(cnt[0].n) !== 0) {
      throw new Error(`Target ${name} sudah berisi data — impor ditolak (tidak ada penimpaan)`);
    }
  }
  console.log('Target: 11 tabel, seluruhnya 0 baris — aman untuk INSERT pertama.');
}

async function importAll() {
  console.log('\n=== IMPOR (SATU TRANSAKSI, INSERT SAJA) ===');
  transactionOpen = true;
  await cloud.beginTransaction();
  for (const { name, columns } of TABLES) {
    const colList = columns.map(quote).join(', ');
    const [rows] = await local.execute(`SELECT ${colList} FROM ${quote(name)}`);
    const placeholders = `(${columns.map(() => '?').join(', ')})`;
    let done = 0;
    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH);
      const values = batch.map((row) => columns.map((c) => row[c]));
      const sql = `INSERT INTO ${quote(name)} (${colList}) VALUES ${batch.map(() => placeholders).join(', ')}`;
      await cloud.execute(sql, values.flat());
      done += batch.length;
    }
    console.log(`INSERT ${name.padEnd(24)} ${done} baris`);
  }
  await cloud.commit();
  transactionOpen = false;
  console.log('COMMIT berhasil — seluruh INSERT dalam satu transaksi.');
}

async function syncAutoIncrement() {
  console.log('\n=== SINKRONISASI AUTO_INCREMENT (sesuai runbook §5) ===');
  for (const table of AI_TABLES) {
    const [maxRows] = await cloud.execute(`SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM ${quote(table)}`);
    const next = Number(maxRows[0].next_id);
    // DDL tidak didukung lewat prepared statement (execute), pakai query().
    await cloud.query(`ALTER TABLE ${quote(table)} AUTO_INCREMENT = ${next}`);
    console.log(`${table.padEnd(24)} AUTO_INCREMENT = ${next}`);
  }
}

async function quickVerify() {
  console.log('\n=== CEPAT: JUMLAH BARIS TARGET ===');
  for (const { name } of TABLES) {
    const [cnt] = await cloud.execute(`SELECT COUNT(*) AS n FROM ${quote(name)}`);
    const actual = Number(cnt[0].n);
    if (actual !== BASELINE[name]) throw new Error(`Verifikasi ${name} gagal: ${actual}/${BASELINE[name]}`);
    console.log(`${name.padEnd(24)} ${actual}/${BASELINE[name]}`);
  }
  const [p14] = await cloud.execute('SELECT COUNT(*) AS n FROM plants WHERE id = 14');
  if (Number(p14[0].n) !== 1) throw new Error('Tanaman ID 14 tidak ditemukan di target');
  console.log('Tanaman ID 14: ada.');
}

try {
  local = await mysql.createConnection({ ...buildDbConfig(), multipleStatements: false });
  cloud = await cloudConnection();
  await preflight();
  await importAll();
  await syncAutoIncrement();
  await quickVerify();
  console.log('\nMIGRASI SELESAI. Database lokal tidak diubah. Jangan jalankan ulang skrip ini.');
} catch (error) {
  if (cloud && transactionOpen) {
    try { await cloud.rollback(); console.log('ROLLBACK dilakukan — tidak ada data parsial.'); }
    catch (e) { console.error(`ROLLBACK GAGAL: ${sanitize(e.message || e)}`); }
  }
  console.error(`GAGAL: ${sanitize(error.message || error)}`);
  console.error('Jangan menjalankan ulang impor. Periksa kondisi target dan laporkan dahulu.');
  process.exitCode = 1;
} finally {
  if (local) await local.end().catch(() => {});
  if (cloud) await cloud.end().catch(() => {});
}
