/**
 * Uji jalur data backend memakai konfigurasi cloud TANPA mengubah backend/.env.
 * Variabel TIDB_CLOUD_* dari .env.tidbcloud dipetakan ke DB_* di process.env,
 * lalu modul aplikasi (src/config/db.js) di-import secara dinamis.
 *
 * Jalankan: node scripts/smoke-cloud-backend.mjs
 * Kredensial tidak pernah dicetak. Hanya SELECT yang dijalankan.
 */
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env.tidbcloud') });
const secret = String(process.env.TIDB_CLOUD_PASSWORD || '');
function sanitize(value) {
  let msg = String(value?.message || value || '').replace(/\r?\n/g, ' ');
  if (secret) msg = msg.split(secret).join('***');
  return msg;
}
const required = ['TIDB_CLOUD_HOST', 'TIDB_CLOUD_USER', 'TIDB_CLOUD_PASSWORD', 'TIDB_CLOUD_SSL_CA'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Konfigurasi cloud kurang: ${missing.join(', ')}`);
  process.exit(1);
}

process.env.DB_HOST = process.env.TIDB_CLOUD_HOST;
process.env.DB_PORT = process.env.TIDB_CLOUD_PORT || '4000';
process.env.DB_USER = process.env.TIDB_CLOUD_USER;
process.env.DB_PASSWORD = process.env.TIDB_CLOUD_PASSWORD;
process.env.DB_NAME = 'panambas_spk';
process.env.DB_SSL = 'true';
process.env.DB_SSL_REJECT_UNAUTHORIZED = 'true';
process.env.DB_SSL_CA = process.env.TIDB_CLOUD_SSL_CA;
process.env.DB_SSL_VERIFY_IDENTITY = 'true';

let pool;
try {
  const mod = await import('../src/config/db.js');
  const cfg = mod.buildDbConfig();
  console.log('=== SMOKE BACKEND MENGGUNAKAN KONFIGURASI CLOUD ===');
  console.log(`Host     : ${cfg.host}`);
  console.log(`Port     : ${cfg.port}`);
  console.log(`Database : ${cfg.database}`);
  console.log(`TLS      : ${cfg.ssl ? 'aktif (CA + verifyIdentity)' : 'TIDAK AKTIF'}`);
  console.log('Lokal .env : tidak diubah (hanya environment process ini).');
  if (!cfg.ssl || cfg.ssl.rejectUnauthorized !== true || cfg.ssl.verifyIdentity !== true) {
    throw new Error('Konfigurasi TLS tidak memenuhi syarat');
  }

  const counts = await mod.query(
    `SELECT
      (SELECT COUNT(*) FROM plants) AS plants,
      (SELECT COUNT(*) FROM users) AS users,
      (SELECT COUNT(*) FROM criteria) AS criteria,
      (SELECT COUNT(*) FROM consultations) AS consultations,
      (SELECT COUNT(*) FROM recommendations) AS recommendations`
  );
  console.log(`Baca tabel : ${JSON.stringify(counts[0])}`);

  const plant = await mod.query('SELECT id, slug, name FROM plants WHERE id = 14');
  if (plant.length !== 1) throw new Error('Detail tanaman ID 14 gagal dibaca');
  console.log(`Detail ID 14: ${JSON.stringify(plant[0])}`);

  const snap = await mod.query(
    'SELECT id, calculation FROM consultations WHERE calculation IS NOT NULL ORDER BY id DESC LIMIT 1'
  );
  if (!snap.length) throw new Error('Snapshot TOPSIS tidak ditemukan');
  const parsed = typeof snap[0].calculation === 'string'
    ? JSON.parse(snap[0].calculation)
    : snap[0].calculation;
  if (!parsed || typeof parsed !== 'object') throw new Error('Snapshot TOPSIS bukan objek JSON');
  console.log(`Snapshot TOPSIS: terbaca & valid JSON (konsultasi id=${snap[0].id}).`);
  console.log('\nHASIL: backend berhasil membaca database cloud memakai konfigurasi terpisah.');
} catch (error) {
  console.error(`GAGAL: ${sanitize(error.message || error)}`);
  process.exitCode = 1;
} finally {
  const mod = await import('../src/config/db.js').catch(() => null);
  if (mod?.pool) await mod.pool.end().catch(() => {});
}
