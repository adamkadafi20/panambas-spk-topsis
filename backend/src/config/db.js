import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

// Serverless (Vercel) sebaiknya memakai koneksi lebih sedikit per instance agar
// tidak menghabiskan kuota koneksi database. Default: 3 di Vercel, 10 lokal.
const isServerless = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
const defaultPoolLimit = isServerless ? 3 : 10;
const poolLimitValue = Number(process.env.DB_POOL_LIMIT || defaultPoolLimit);
const connectionLimit =
  Number.isFinite(poolLimitValue) && poolLimitValue > 0 ? poolLimitValue : defaultPoolLimit;

/**
 * Membaca CA sertifikat untuk TLS.
 * - Nilai yang mengandung "BEGIN CERTIFICATE" diperlakukan sebagai PEM inline
 *   (wajib di Vercel karena filesystem serverless bersifat read-only).
 * - Nilai lain diperlakukan sebagai path file PEM (berguna untuk lokal/CI).
 *   Kegagalan membaca path tidak melempar error saat import; health check akan
 *   melaporkan database "disconnected" bila koneksi memang gagal.
 */
function readSslCa(value) {
  const raw = String(value || '').trim();
  if (!raw) return undefined;
  if (raw.includes('BEGIN CERTIFICATE')) return raw;
  try {
    return fs.readFileSync(path.resolve(raw), 'utf8');
  } catch (error) {
    console.warn(`[DB] DB_SSL_CA tidak dapat dibaca sebagai path; gunakan PEM inline. ${error.message}`);
    return undefined;
  }
}

/**
 * Konfigurasi koneksi bersama untuk pool aplikasi dan runner migrasi.
 * Semua kredensial berasal dari environment variable; tidak ada default
 * host/user/database hardcoded di source.
 */
export function buildDbConfig() {
  const sslEnabled = String(process.env.DB_SSL || '').toLowerCase() === 'true';
  const rejectUnauthorized = process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false';
  const ssl = sslEnabled ? { rejectUnauthorized } : undefined;

  if (ssl && process.env.DB_SSL_CA) {
    ssl.ca = readSslCa(process.env.DB_SSL_CA);
    const wantsVerifyIdentity = process.env.DB_SSL_VERIFY_IDENTITY !== 'false';
    ssl.verifyIdentity = wantsVerifyIdentity && rejectUnauthorized;
    if (wantsVerifyIdentity && !rejectUnauthorized) {
      console.warn('[DB] DB_SSL_VERIFY_IDENTITY dinonaktifkan karena DB_SSL_REJECT_UNAUTHORIZED=false.');
    }
  }

  return {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit,
    maxIdle: connectionLimit,
    idleTimeout: 60000,
    queueLimit: 0,
    dateStrings: true,
    decimalNumbers: true,
    ...(ssl ? { ssl } : {}),
  };
}

// Pool dibuat sekali saat modul dimuat dan dipakai ulang antar-invocation
// hangat. Tidak ada koneksi baru per request.
export const pool = mysql.createPool(buildDbConfig());

export async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/** Health check ringan; tidak mengembalikan detail kredensial. */
export async function pingDatabase() {
  await pool.query('SELECT 1');
}
