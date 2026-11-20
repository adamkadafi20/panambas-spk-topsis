/**
 * Tes koneksi TLS ke TiDB Cloud Starter + (opsional) menyiapkan database.
 *
 * Jalankan dari folder backend:
 *   npm run check:tidb-cloud              # tes koneksi saja (read-only)
 *   npm run prepare:tidb-cloud-db         # tes + CREATE DATABASE IF NOT EXISTS
 *
 * Skrip ini TIDAK membaca backend/.env lokal agar konfigurasi XAMPP tidak berubah.
 * Kredensial dibaca dari backend/.env.tidbcloud (diabaikan git) atau environment
 * variable shell. Password tidak pernah dicetak.
 *
 * Contoh isi backend/.env.tidbcloud (jangan commit):
 *   TIDB_CLOUD_HOST=gateway01.ap-southeast-1.prod.aws.tidbcloud.com
 *   TIDB_CLOUD_PORT=4000
 *   TIDB_CLOUD_USER=<prefix dari dialog Connect TiDB Cloud>.root
 *   TIDB_CLOUD_PASSWORD=<password database>
 *   TIDB_CLOUD_DATABASE=sys
 *   TIDB_CLOUD_SSL_CA=C:\path\ke\isrgrootx1.pem
 */
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

const TARGET_DATABASE = 'panambas_spk';
const CREATE_DATABASE = process.argv.includes('--create-db');
const envPath = process.env.TIDB_CLOUD_ENV_FILE
  ? path.resolve(process.env.TIDB_CLOUD_ENV_FILE)
  : path.resolve(process.cwd(), '.env.tidbcloud');

// dotenv tanpa override: environment variable shell tetap lebih prioritas.
dotenv.config({ path: envPath });

const cloud = {
  host: process.env.TIDB_CLOUD_HOST,
  port: Number(process.env.TIDB_CLOUD_PORT || 4000),
  user: process.env.TIDB_CLOUD_USER,
  password: process.env.TIDB_CLOUD_PASSWORD,
  database: process.env.TIDB_CLOUD_DATABASE || 'sys',
  caPath: process.env.TIDB_CLOUD_SSL_CA,
};

function sanitize(value) {
  let message = String(value?.message || value || '').replace(/\r?\n/g, ' ');
  if (cloud.password) message = message.split(cloud.password).join('***');
  return message;
}

function missingConfig() {
  return ['TIDB_CLOUD_HOST', 'TIDB_CLOUD_USER', 'TIDB_CLOUD_PASSWORD', 'TIDB_CLOUD_SSL_CA']
    .filter((key) => !process.env[key]);
}

if (missingConfig().length) {
  console.error('Konfigurasi cloud belum lengkap:', missingConfig().join(', '));
  console.error(`File env dibaca: ${envPath}`);
  console.error('Buat backend/.env.tidbcloud dengan kunci di header skrip ini. Jangan commit file tersebut.');
  console.error('Prefix username wajib diambil dari dialog Connect TiDB Cloud, bukan dari nama instance.');
  process.exit(1);
}

let connection;
try {
  const resolvedCaPath = path.resolve(cloud.caPath);
  if (!fs.existsSync(resolvedCaPath)) {
    throw new Error(`File CA tidak ditemukan: ${resolvedCaPath}`);
  }
  const ca = fs.readFileSync(resolvedCaPath, 'utf8');
  if (!ca.includes('BEGIN CERTIFICATE')) {
    throw new Error('File CA bukan PEM sertifikat yang valid.');
  }
  if (!Number.isInteger(cloud.port) || cloud.port <= 0) {
    throw new Error('TIDB_CLOUD_PORT tidak valid.');
  }

  console.log('=== TES KONEKSI TIDB CLOUD (kredensial tidak ditampilkan) ===');
  console.log(`Host     : ${cloud.host}`);
  console.log(`Port     : ${cloud.port}`);
  console.log(`Database : ${cloud.database}`);
  console.log(`CA       : ${resolvedCaPath}`);
  console.log(`TLS      : rejectUnauthorized=true, verifyIdentity=true`);

  connection = await mysql.createConnection({
    host: cloud.host,
    port: cloud.port,
    user: cloud.user,
    password: cloud.password,
    database: cloud.database,
    ssl: { ca, rejectUnauthorized: true, verifyIdentity: true },
    connectTimeout: 15000,
    decimalNumbers: true,
    dateStrings: true,
    multipleStatements: false,
  });

  const [versionRows] = await connection.query('SELECT VERSION() AS version');
  console.log(`\nAutentikasi : OK`);
  console.log(`Versi server: ${versionRows[0].version}`);

  try {
    const [sslRows] = await connection.query("SHOW SESSION STATUS LIKE 'Ssl_cipher'");
    console.log(`Ssl_cipher  : ${sslRows[0]?.Value || '(tidak dilaporkan server)'}`);
  } catch {
    console.log('Ssl_cipher  : tidak tersedia pada instance ini');
  }

  try {
    const [checkRows] = await connection.query('SELECT @@tidb_enable_check_constraint AS enabled');
    console.log(`CHECK constraint: ${checkRows[0].enabled}`);
  } catch {
    console.log('CHECK constraint: variabel tidak tersedia pada instance ini');
  }

  const [dbRows] = await connection.execute(
    'SELECT SCHEMA_NAME AS name FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?',
    [TARGET_DATABASE]
  );
  console.log(`Database ${TARGET_DATABASE}: ${dbRows.length ? 'sudah ada' : 'belum ada'}`);

  if (CREATE_DATABASE) {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${TARGET_DATABASE}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`
    );
    console.log(`CREATE DATABASE IF NOT EXISTS ${TARGET_DATABASE}: OK`);
  } else {
    console.log('\nMode tes saja: tidak ada DDL/DML yang dijalankan.');
  }

  console.log('\nTidak ada DROP, TRUNCATE, seed, reset, atau import data yang dijalankan.');
  process.exitCode = 0;
} catch (error) {
  console.error(`\nGAGAL: ${sanitize(error)}`);
  console.error('Periksa prefix username, password, file CA, serta IP allowlist Public Endpoint TiDB Cloud.');
  process.exitCode = 1;
} finally {
  if (connection) await connection.end().catch(() => {});
}
