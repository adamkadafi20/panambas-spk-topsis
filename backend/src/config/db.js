import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

// Serverless (Vercel) sebaiknya memakai koneksi lebih sedikit agar tidak
// menghabiskan kuota koneksi database. Nilai dapat diatur lewat DB_POOL_LIMIT.
const connectionLimit = Number(process.env.DB_POOL_LIMIT || 10);

/**
 * Membaca CA sertifikat untuk TLS.
 * - Nilai yang mengandung "BEGIN CERTIFICATE" diperlakukan sebagai PEM inline
 *   (berguna untuk environment variable hosting yang tidak punya filesystem).
 * - Nilai lain diperlakukan sebagai path file PEM relatif terhadap cwd.
 */
function readSslCa(value) {
  const raw = String(value || '').trim();
  if (!raw) return undefined;
  if (raw.includes('BEGIN CERTIFICATE')) return raw;
  return fs.readFileSync(path.resolve(raw), 'utf8');
}

/**
 * Konfigurasi koneksi bersama untuk pool aplikasi dan runner migrasi.
 *
 * Lokal (XAMPP): DB_SSL tidak di-set / false → tidak ada opsi `ssl` sama
 * sekali, sehingga perilaku lama tidak berubah dan kredensial lokal utuh.
 *
 * Cloud (TiDB Cloud Starter): set DB_SSL=true, DB_SSL_CA=<path/PEM>,
 * DB_SSL_VERIFY_IDENTITY=true (default saat CA dipakai). Hostname dicek
 * otomatis oleh mysql2 memakai `host` sebagai servername.
 */
export function buildDbConfig() {
  const sslEnabled = String(process.env.DB_SSL || '').toLowerCase() === 'true';
  const ssl = sslEnabled
    ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' }
    : undefined;

  if (ssl && process.env.DB_SSL_CA) {
    ssl.ca = readSslCa(process.env.DB_SSL_CA);
    ssl.verifyIdentity = process.env.DB_SSL_VERIFY_IDENTITY !== 'false';
    if (ssl.verifyIdentity && !ssl.rejectUnauthorized) {
      throw new Error('DB_SSL_VERIFY_IDENTITY=true memerlukan DB_SSL_REJECT_UNAUTHORIZED=true.');
    }
  }

  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'panambas',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'panambas_spk',
    waitForConnections: true,
    connectionLimit: Number.isFinite(connectionLimit) && connectionLimit > 0 ? connectionLimit : 10,
    maxIdle: Number.isFinite(connectionLimit) && connectionLimit > 0 ? connectionLimit : 10,
    idleTimeout: 60000,
    queueLimit: 0,
    dateStrings: true,
    decimalNumbers: true,
    ...(ssl ? { ssl } : {}),
  };
}

export const pool = mysql.createPool(buildDbConfig());

export async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}
