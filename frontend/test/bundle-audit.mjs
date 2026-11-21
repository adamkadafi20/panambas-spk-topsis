/**
 * Audit bundle produksi: tidak boleh ada localhost, alamat lokal, nama
 * variabel rahasia, atau URL private Blob. Dijalankan setelah npm run build.
 */
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve(import.meta.dirname, '..', 'dist');
if (!fs.existsSync(dist)) {
  console.error('GAGAL: frontend/dist belum ada. Jalankan npm run build terlebih dahulu.');
  process.exit(1);
}

const files = fs.readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => path.join(entry.parentPath || entry.path, entry.name));

const FORBIDDEN = [
  'localhost', '127.0.0.1', '192.168.', '10.0.0.',
  'JWT_SECRET', 'DB_PASSWORD', 'MAIL_PASS',
  'BLOB_READ_WRITE_TOKEN', 'CATALOG_BLOB_READ_WRITE_TOKEN',
  'AVATAR_BLOB_READ_WRITE_TOKEN', 'VERCEL_OIDC_TOKEN',
  '.private.blob.vercel-storage.com',
];

let hits = 0;
for (const file of files) {
  const content = fs.readFileSync(file, 'utf8');
  for (const pattern of FORBIDDEN) {
    if (content.includes(pattern)) {
      hits += 1;
      console.log(`FAIL  ${path.relative(dist, file)} mengandung "${pattern}"`);
    }
  }
}

console.log(`Diperiksa ${files.length} file di frontend/dist.`);
console.log(`=== BUNDLE AUDIT: ${hits === 0 ? 'BERSIH' : `${hits} temuan`} ===`);
if (hits) process.exitCode = 1;
