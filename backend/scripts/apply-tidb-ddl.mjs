/**
 * Menerapkan DDL create-only Panambas ke TiDB Cloud.
 *
 * Jalankan dari folder backend:
 *   npm run apply:tidb-ddl            # DRY RUN: validasi saja, tanpa eksekusi
 *   npm run apply:tidb-ddl -- --apply # benar-benar menjalankan DDL
 *
 * Aman terhadap data:
 * - Hanya menerapkan src/db/schema-tidb.sql (CREATE TABLE IF NOT EXISTS).
 * - Tidak ada DROP, TRUNCATE, ALTER, DELETE, INSERT, seed, atau import data.
 * - Kredensial dibaca dari .env.tidbcloud dan tidak pernah dicetak.
 * - Diperlukan persetujuan eksplisit sebelum memakai flag --apply.
 */
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

const DDL_PATH = path.resolve(process.cwd(), 'src/db/schema-tidb.sql');
const ENV_PATH = path.resolve(process.cwd(), '.env.tidbcloud');
const TARGET_DB = 'panambas_spk';
const APPLY = process.argv.includes('--apply');

function sanitize(value) {
  return String(value?.message || value || '').replace(/\r?\n/g, ' ');
}

function validate(raw) {
  const sql = raw
    .replace(/--[^\r\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/ON\s+UPDATE\s+CURRENT_TIMESTAMP/gi, '')
    .replace(/ON\s+DELETE\s+(CASCADE|SET\s+NULL|RESTRICT|NO\s+ACTION)/gi, '');
  const forbidden = /\b(DROP|TRUNCATE|ALTER|INSERT|UPDATE|DELETE|REPLACE|RENAME|CREATE\s+(DATABASE|INDEX|TRIGGER|VIEW|PROCEDURE))\b/i;
  if (forbidden.test(sql)) throw new Error('DDL mengandung pernyataan di luar CREATE TABLE.');
  const statements = sql.split(';').map((s) => s.trim()).filter(Boolean);
  if (!statements.length || !statements.every((s) => /^CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+/i.test(s))) {
    throw new Error('DDL harus hanya berisi CREATE TABLE IF NOT EXISTS.');
  }
  return statements.length;
}

dotenv.config({ path: ENV_PATH });
const required = ['TIDB_CLOUD_HOST', 'TIDB_CLOUD_USER', 'TIDB_CLOUD_PASSWORD', 'TIDB_CLOUD_SSL_CA'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Konfigurasi cloud kurang: ${missing.join(', ')}`);
  process.exit(1);
}

let connection;
try {
  const caRaw = String(process.env.TIDB_CLOUD_SSL_CA).trim();
  const ca = caRaw.includes('BEGIN CERTIFICATE') ? caRaw : fs.readFileSync(path.resolve(caRaw), 'utf8');
  const count = validate(fs.readFileSync(DDL_PATH, 'utf8'));
  console.log(`DDL lolos validasi: ${count} pernyataan CREATE TABLE IF NOT EXISTS.`);

  connection = await mysql.createConnection({
    host: process.env.TIDB_CLOUD_HOST,
    port: Number(process.env.TIDB_CLOUD_PORT || 4000),
    user: process.env.TIDB_CLOUD_USER,
    password: process.env.TIDB_CLOUD_PASSWORD,
    database: TARGET_DB,
    ssl: { ca, rejectUnauthorized: true, verifyIdentity: true },
    connectTimeout: 15000,
    multipleStatements: true,
  });

  const [dbRows] = await connection.execute(
    'SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?', [TARGET_DB]
  );
  if (!dbRows.length) throw new Error(`Database ${TARGET_DB} belum ada.`);

  if (!APPLY) {
    console.log('MODE DRY RUN — tidak ada DDL yang dijalankan. Tambahkan --apply untuk menerapkan.');
  } else {
    await connection.query(fs.readFileSync(DDL_PATH, 'utf8'));
    const [tables] = await connection.execute(
      'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?', [TARGET_DB]
    );
    console.log(`DDL diterapkan. Tabel di ${TARGET_DB}: ${tables.length}.`);
    console.log('Tidak ada data yang diimpor. Import data masih menunggu pemeriksaan terpisah.');
  }
} catch (error) {
  console.error(`GAGAL: ${sanitize(error)}`);
  process.exitCode = 1;
} finally {
  if (connection) await connection.end().catch(() => {});
}
