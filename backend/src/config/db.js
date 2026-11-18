import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

// Serverless (Vercel) sebaiknya memakai koneksi lebih sedikit agar tidak
// menghabiskan kuota koneksi database. Nilai dapat diatur lewat DB_POOL_LIMIT.
const connectionLimit = Number(process.env.DB_POOL_LIMIT || 10);

export const pool = mysql.createPool({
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
  // Database produksi (mis. PlanetScale/Aiven/Railway) umumnya mewajibkan TLS.
  ...(String(process.env.DB_SSL || '').toLowerCase() === 'true'
    ? { ssl: { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' } }
    : {}),
});

export async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}
