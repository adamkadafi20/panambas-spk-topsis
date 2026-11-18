/**
 * Runner migrasi aman Panambas.
 *
 * Aturan:
 * - Hanya menjalankan file .sql di folder migrations yang belum tercatat.
 * - Tidak pernah menjalankan seed, DROP DATABASE, atau reset data.
 * - Setiap migrasi dijalankan sekali dan dicatat di schema_migrations.
 *
 * Jalankan dari folder backend: npm run migrate
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(__dirname, 'migrations');

async function run() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'panambas',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'panambas_spk',
    multipleStatements: true,
  });

  try {
    await connection.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id VARCHAR(120) PRIMARY KEY,
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    const [appliedRows] = await connection.query('SELECT id FROM schema_migrations');
    const applied = new Set(appliedRows.map((row) => row.id));
    const files = fs.existsSync(migrationsDir)
      ? fs.readdirSync(migrationsDir).filter((file) => file.endsWith('.sql')).sort()
      : [];

    let count = 0;
    for (const file of files) {
      if (applied.has(file)) {
        console.log(`SKIP  ${file} (sudah diterapkan)`);
        continue;
      }
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      console.log(`APPLY ${file}`);
      await connection.query(sql);
      await connection.query('INSERT INTO schema_migrations (id) VALUES (?)', [file]);
      count += 1;
    }
    console.log(count ? `\nSelesai: ${count} migrasi baru diterapkan.` : '\nTidak ada migrasi baru.');
  } finally {
    await connection.end();
  }
}

run().catch((error) => {
  console.error('Migrasi gagal:', error.message);
  process.exit(1);
});
