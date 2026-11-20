/**
 * Audit skema Panambas untuk migrasi TiDB Cloud — READ ONLY.
 *
 * Jalankan dari folder backend:
 *   npm run audit:tidb-schema              # validasi statis DDL + inventaris lokal (.env)
 *   npm run audit:tidb-schema -- --cloud   # validasi statis + inventaris cloud (.env.tidbcloud)
 *
 * Skrip ini TIDAK menjalankan DDL, DML, seed, DROP, TRUNCATE, atau reset.
 * Kredensial tidak pernah dicetak.
 */
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { buildDbConfig } from '../src/config/db.js';

const DDL_PATH = path.resolve(process.cwd(), 'src/db/schema-tidb.sql');
const CLOUD_ENV = path.resolve(process.cwd(), '.env.tidbcloud');
const CLOUD_DB = 'panambas_spk';
const useCloud = process.argv.includes('--cloud');

const EXPECTED = {
  tables: [
    'schema_migrations', 'users', 'plants', 'criteria', 'plant_scores', 'consultations',
    'recommendations', 'favorites', 'password_reset_otps', 'password_reset_tokens', 'activity_logs',
  ],
  columns: {
    schema_migrations: 2, users: 10, plants: 21, criteria: 7, plant_scores: 3,
    consultations: 16, recommendations: 6, favorites: 3, password_reset_otps: 10,
    password_reset_tokens: 6, activity_logs: 5,
  },
  indexes: {
    users: ['PRIMARY', 'email'],
    plants: ['PRIMARY', 'slug'],
    criteria: ['PRIMARY', 'code'],
    plant_scores: ['PRIMARY', 'idx_plant_scores_criteria'],
    consultations: ['PRIMARY', 'idx_consult_user', 'idx_consult_created'],
    recommendations: ['PRIMARY', 'idx_rec_consult'],
    favorites: ['PRIMARY', 'idx_fav_plant'],
    password_reset_otps: ['PRIMARY', 'idx_otp_user_created', 'idx_otp_email_created', 'idx_otp_ip_created'],
    password_reset_tokens: ['PRIMARY', 'uq_reset_token_hash', 'idx_reset_token_user', 'idx_reset_token_expiry'],
    activity_logs: ['PRIMARY', 'idx_log_created'],
    schema_migrations: ['PRIMARY'],
  },
  foreignKeys: [
    'fk_score_plant', 'fk_score_criteria', 'fk_consult_user', 'fk_rec_consult', 'fk_rec_plant',
    'fk_fav_user', 'fk_fav_plant', 'fk_otp_user', 'fk_reset_token_user', 'fk_log_user',
  ],
  autoIncrement: ['users', 'plants', 'criteria', 'consultations', 'recommendations', 'password_reset_otps', 'password_reset_tokens', 'activity_logs'],
  json: [{ table: 'consultations', column: 'calculation' }],
};

const results = [];
const ok = (name, extra = '') => { results.push(true); console.log(`PASS  ${name}${extra ? ' -> ' + extra : ''}`); };
const fail = (name, detail) => { results.push(false); console.log(`FAIL  ${name} -> ${detail}`); };
const check = (name, condition, detail = '') => condition ? ok(name, detail) : fail(name, detail || 'tidak memenuhi');

function stripComments(sql) {
  return sql.replace(/--[^\r\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

function validateDdl() {
  console.log('=== VALIDASI STATIS DDL CREATE-ONLY ===');
  const raw = fs.readFileSync(DDL_PATH, 'utf8');
  // Klausa definisi kolom/FK, bukan pernyataan DML.
  const sql = stripComments(raw)
    .replace(/ON\s+UPDATE\s+CURRENT_TIMESTAMP/gi, '')
    .replace(/ON\s+DELETE\s+(CASCADE|SET\s+NULL|RESTRICT|NO\s+ACTION)/gi, '');

  const forbidden = /\b(DROP|TRUNCATE|ALTER|INSERT|UPDATE|DELETE|REPLACE|RENAME|CREATE\s+(DATABASE|INDEX|TRIGGER|VIEW|PROCEDURE))\b/i;
  check('DDL tidak mengandung pernyataan destruktif/DML', !forbidden.test(sql), (sql.match(forbidden) || [''])[0]);

  const createStatements = sql.split(';').map((s) => s.trim()).filter(Boolean);
  check('Semua pernyataan adalah CREATE TABLE IF NOT EXISTS',
    createStatements.every((s) => /^CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+/i.test(s)),
    `${createStatements.length} pernyataan`);

  const found = [...sql.matchAll(/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+`?(\w+)`?/gi)].map((m) => m[1]);
  check('11 tabel sesuai kontrak', EXPECTED.tables.every((t) => found.includes(t)) && found.length === EXPECTED.tables.length,
    found.join(', '));

  const missingCollate = found.filter((table) => {
    const block = sql.match(new RegExp(`CREATE\\s+TABLE\\s+IF\\s+NOT\\s+EXISTS\\s+${table}[\\s\\S]*?;`))?.[0] || '';
    return !/COLLATE\s*=/.test(block);
  });
  check('Semua tabel punya COLLATE eksplisit', missingCollate.length === 0, missingCollate.join(', ') || 'utf8mb4_general_ci');

  const fkNames = [...sql.matchAll(/CONSTRAINT\s+`?(\w+)`?\s+FOREIGN\s+KEY/gi)].map((m) => m[1]);
  check('10 foreign key sesuai kontrak',
    EXPECTED.foreignKeys.every((f) => fkNames.includes(f)) && fkNames.length === EXPECTED.foreignKeys.length,
    `${fkNames.length} FK`);

  const referenced = [...sql.matchAll(/REFERENCES\s+`?(\w+)`?\s*\(/gi)].map((m) => m[1]);
  check('Semua FK mereferensi tabel yang dibuat', referenced.every((t) => found.includes(t)),
    [...new Set(referenced)].join(', '));

  const aiBlocks = found.filter((table) => {
    const block = sql.match(new RegExp(`CREATE\\s+TABLE\\s+IF\\s+NOT\\s+EXISTS\\s+${table}[\\s\\S]*?;`))?.[0] || '';
    return /AUTO_INCREMENT/i.test(block);
  });
  check('AUTO_INCREMENT hanya pada 8 tabel PK tunggal',
    aiBlocks.length === EXPECTED.autoIncrement.length && EXPECTED.autoIncrement.every((t) => aiBlocks.includes(t)),
    aiBlocks.join(', '));

  const jsonBlocks = found.filter((table) => {
    const block = sql.match(new RegExp(`CREATE\\s+TABLE\\s+IF\\s+NOT\\s+EXISTS\\s+${table}[\\s\\S]*?;`))?.[0] || '';
    return /\bJSON\b/i.test(block);
  });
  check('Kolom JSON hanya di consultations.calculation',
    jsonBlocks.length === 1 && jsonBlocks[0] === 'consultations', jsonBlocks.join(', ') || 'tidak ada');

  const checkConstraint = /\bCHECK\s*\(/i.test(sql);
  check('CHECK plant_scores dipertahankan (diperlu paritas lokal)', checkConstraint,
    'TiDB: ENFORCED hanya bila tidb_enable_check_constraint=ON');
}

function cloudConfig() {
  dotenv.config({ path: CLOUD_ENV });
  const required = ['TIDB_CLOUD_HOST', 'TIDB_CLOUD_USER', 'TIDB_CLOUD_PASSWORD', 'TIDB_CLOUD_SSL_CA'];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length) throw new Error(`Konfigurasi cloud kurang: ${missing.join(', ')}`);
  const caRaw = String(process.env.TIDB_CLOUD_SSL_CA).trim();
  const ca = caRaw.includes('BEGIN CERTIFICATE')
    ? caRaw
    : fs.readFileSync(path.resolve(caRaw), 'utf8');
  return {
    host: process.env.TIDB_CLOUD_HOST,
    port: Number(process.env.TIDB_CLOUD_PORT || 4000),
    user: process.env.TIDB_CLOUD_USER,
    password: process.env.TIDB_CLOUD_PASSWORD,
    database: CLOUD_DB,
    ssl: { ca, rejectUnauthorized: true, verifyIdentity: true },
    connectTimeout: 15000,
    dateStrings: true,
    decimalNumbers: true,
  };
}

async function inspectLocal() {
  console.log('\n=== INVENTARIS LOKAL (XAMPP, read-only) ===');
  const connection = await mysql.createConnection(buildDbConfig());
  const schema = process.env.DB_NAME || 'panambas_spk';
  try {
    const [cols] = await connection.execute(
      `SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE, EXTRA FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME, ORDINAL_POSITION`, [schema]
    );
    const [fks] = await connection.execute(
      `SELECT CONSTRAINT_NAME, TABLE_NAME, REFERENCED_TABLE_NAME FROM information_schema.KEY_COLUMN_USAGE
       WHERE TABLE_SCHEMA = ? AND REFERENCED_TABLE_NAME IS NOT NULL`, [schema]
    );
    const [idx] = await connection.execute(
      `SELECT TABLE_NAME, INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = ?`, [schema]
    );
    const [tables] = await connection.execute(
      `SELECT TABLE_NAME, TABLE_COLLATION, AUTO_INCREMENT FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME`, [schema]
    );

    const actualTables = tables.map((r) => r.TABLE_NAME);
    check('Tabel lokal lengkap', EXPECTED.tables.every((t) => actualTables.includes(t)), actualTables.join(', '));

    for (const table of EXPECTED.tables) {
      const n = cols.filter((c) => c.TABLE_NAME === table).length;
      check(`Kolom ${table}`, n === EXPECTED.columns[table], `${n}/${EXPECTED.columns[table]}`);
    }

    const actualFks = fks.map((r) => r.CONSTRAINT_NAME);
    check('Foreign key lokal lengkap', EXPECTED.foreignKeys.every((f) => actualFks.includes(f)),
      `${actualFks.length} ditemukan`);

    for (const table of EXPECTED.tables) {
      const actual = new Set(idx.filter((r) => r.TABLE_NAME === table).map((r) => r.INDEX_NAME));
      const missing = EXPECTED.indexes[table].filter((i) => !actual.has(i));
      check(`Index ${table}`, missing.length === 0, missing.length ? `kurang: ${missing.join(', ')}` : `${actual.size} index`);
    }

    const ai = tables.filter((r) => r.AUTO_INCREMENT && r.AUTO_INCREMENT > 0).map((r) => r.TABLE_NAME);
    check('AUTO_INCREMENT lokal sesuai', EXPECTED.autoIncrement.every((t) => ai.includes(t)), ai.join(', '));

    // MariaDB menyimpan JSON sebagai LONGTEXT + CHECK; TiDB memakai tipe JSON asli.
    const jsonCols = cols
      .filter((c) => c.DATA_TYPE === 'json' ||
        (c.DATA_TYPE === 'longtext' && c.TABLE_NAME === 'consultations' && c.COLUMN_NAME === 'calculation'))
      .map((c) => `${c.TABLE_NAME}.${c.COLUMN_NAME}`);
    check('Kolom JSON lokal (alias MariaDB LONGTEXT diterima)',
      EXPECTED.json.every((j) => jsonCols.includes(`${j.table}.${j.column}`)),
      jsonCols.join(', ') || 'tidak ada');

    console.log(`\nKolasi lokal: ${[...new Set(tables.map((r) => r.TABLE_COLLATION))].join(', ')}`);
  } finally {
    await connection.end();
  }
}

async function inspectCloud() {
  console.log('\n=== INVENTARIS CLOUD (read-only) ===');
  const connection = await mysql.createConnection(cloudConfig());
  try {
    const [version] = await connection.query('SELECT VERSION() AS v');
    console.log(`Versi server   : ${version[0].v}`);
    const [dbRows] = await connection.execute(
      `SELECT SCHEMA_NAME, DEFAULT_CHARACTER_SET_NAME, DEFAULT_COLLATION_NAME
       FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?`, [CLOUD_DB]
    );
    check(`Database ${CLOUD_DB} ada`, dbRows.length === 1, JSON.stringify(dbRows[0] || {}));
    const [tables] = await connection.execute(
      `SELECT TABLE_NAME, TABLE_COLLATION, AUTO_INCREMENT FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME`, [CLOUD_DB]
    );
    console.log(`Tabel di cloud : ${tables.length} (0 = DDL belum diterapkan, sesuai sebelum migrasi)`);
    try {
      const [flag] = await connection.query('SELECT @@tidb_enable_check_constraint AS v');
      console.log(`CHECK constraint: ${flag[0].v}`);
    } catch {
      console.log('CHECK constraint: variabel tidak tersedia');
    }
    console.log('Tidak ada DDL/DML yang dijalankan pada mode audit cloud.');
  } finally {
    await connection.end();
  }
}

validateDdl();
try {
  if (useCloud) await inspectCloud();
  else await inspectLocal();
} catch (error) {
  const msg = String(error?.message || error).replace(/\r?\n/g, ' ');
  fail('Koneksi audit', msg);
}
const failed = results.filter((r) => !r).length;
console.log(`\n=== AUDIT: ${results.length - failed} passed, ${failed} failed ===`);
process.exit(failed ? 1 : 0);
