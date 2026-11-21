/**
 * Audit REFERENSI GAMBAR di database cloud — READ ONLY.
 *
 * Jalankan dari folder backend:
 *   node scripts/audit-image-references.mjs
 *
 * Kredensial dibaca dari .env.tidbcloud dan tidak pernah dicetak. Skrip ini
 * hanya SELECT: tidak mengubah data, tidak mengunggah file, tidak menjalankan
 * migrasi, dan tidak menyentuh IP access list TiDB.
 */
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

const ENV_PATH = path.resolve(process.cwd(), '.env.tidbcloud');
dotenv.config({ path: ENV_PATH });

const password = String(process.env.TIDB_CLOUD_PASSWORD || '');
function sanitize(value) {
  let msg = String(value?.message || value || '').replace(/\r?\n/g, ' ');
  if (password) msg = msg.split(password).join('***');
  return msg;
}

async function connect() {
  const required = ['TIDB_CLOUD_HOST', 'TIDB_CLOUD_USER', 'TIDB_CLOUD_PASSWORD', 'TIDB_CLOUD_SSL_CA'];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) throw new Error(`Konfigurasi cloud kurang: ${missing.join(', ')}`);
  const caRaw = String(process.env.TIDB_CLOUD_SSL_CA).trim();
  const ca = caRaw.includes('BEGIN CERTIFICATE') ? caRaw : fs.readFileSync(path.resolve(caRaw), 'utf8');
  return mysql.createConnection({
    host: process.env.TIDB_CLOUD_HOST,
    port: Number(process.env.TIDB_CLOUD_PORT || 4000),
    user: process.env.TIDB_CLOUD_USER,
    password,
    database: 'panambas_spk',
    ssl: { ca, rejectUnauthorized: true, verifyIdentity: true },
    connectTimeout: 15000,
    dateStrings: true,
  });
}

async function main() {
  const conn = await connect();
  try {
    const [counts] = await conn.query(`
      SELECT
        (SELECT COUNT(*) FROM plants WHERE image LIKE '/uploads/%') AS plants_uploads,
        (SELECT COUNT(*) FROM plants WHERE image IS NULL OR image = '') AS plants_empty,
        (SELECT COUNT(*) FROM users WHERE avatar LIKE '/uploads/%') AS users_uploads,
        (SELECT COUNT(*) FROM users WHERE avatar IS NULL OR avatar = '') AS users_empty,
        (SELECT COUNT(*) FROM consultations WHERE photo LIKE '/uploads/%') AS consultations_uploads
    `);
    console.log('RINGKASAN', JSON.stringify(counts[0]));

    const [plants] = await conn.query(
      "SELECT id, name, image FROM plants WHERE image LIKE '/uploads/%' ORDER BY id"
    );
    console.log('PLANTS', JSON.stringify(plants));

    const [users] = await conn.query(
      "SELECT id, name, avatar FROM users WHERE avatar LIKE '/uploads/%' ORDER BY id"
    );
    console.log('USERS', JSON.stringify(users));

    const [consultations] = await conn.query(
      "SELECT id, photo FROM consultations WHERE photo LIKE '/uploads/%' ORDER BY id"
    );
    console.log('CONSULTATIONS', JSON.stringify(consultations));
  } finally {
    await conn.end();
  }
}

try {
  await main();
} catch (error) {
  console.error(`GAGAL: ${sanitize(error)}`);
  process.exitCode = 1;
}
