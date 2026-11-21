/**
 * Audit nama environment variable Vercel (read-only, tanpa nilai rahasia).
 * Memastikan nama yang dipakai kode terdokumentasi dan variabel rahasia tidak
 * diberikan ke frontend. Tidak membaca/menulis database atau Vercel API.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

const backendExample = read('backend/.env.example');
const frontendExample = read('frontend/.env.example');
const deploymentDoc = read('docs/DEPLOYMENT_VERCEL.md');
const frontendSources = fs.readdirSync(path.join(root, 'frontend', 'src'), { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(js|jsx|ts|tsx)$/.test(entry.name))
  .map((entry) => fs.readFileSync(path.join(entry.parentPath || entry.path, entry.name), 'utf8'))
  .join('\n');

const BACKEND_NAMES = [
  'NODE_ENV', 'JWT_SECRET', 'CLIENT_ORIGIN', 'TRUST_PROXY',
  'DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'DB_NAME',
  'DB_SSL', 'DB_SSL_REJECT_UNAUTHORIZED', 'DB_SSL_CA', 'DB_SSL_VERIFY_IDENTITY', 'DB_POOL_LIMIT',
  'STORAGE_DRIVER', 'CATALOG_BLOB_STORE_ID', 'AVATAR_BLOB_STORE_ID', 'VERCEL_OIDC_TOKEN',
  'CATALOG_BLOB_READ_WRITE_TOKEN', 'AVATAR_BLOB_READ_WRITE_TOKEN', 'BLOB_READ_WRITE_TOKEN',
  'BLOB_CATALOG_ACCESS', 'BLOB_AVATAR_ACCESS',
  'MAIL_HOST', 'MAIL_PORT', 'MAIL_SECURE', 'MAIL_USER', 'MAIL_PASS', 'MAIL_FROM', 'MAIL_DEV_LOG',
];
const FRONTEND_NAMES = ['VITE_API_URL', 'VITE_API_BASE_URL'];
const SECRET_NAMES = [
  'JWT_SECRET', 'DB_PASSWORD', 'MAIL_PASS', 'BLOB_READ_WRITE_TOKEN',
  'CATALOG_BLOB_READ_WRITE_TOKEN', 'AVATAR_BLOB_READ_WRITE_TOKEN', 'VERCEL_OIDC_TOKEN',
];

let passed = 0;
let failed = 0;
function check(label, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${label}`);
  } else {
    failed += 1;
    console.log(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

for (const name of BACKEND_NAMES) {
  check(`backend/.env.example menyebut ${name}`, backendExample.includes(name));
  check(`dokumen deployment menyebut ${name}`, deploymentDoc.includes(name));
}
for (const name of FRONTEND_NAMES) {
  check(`frontend/.env.example menyebut ${name}`, frontendExample.includes(name));
  check(`dokumen deployment menyebut ${name}`, deploymentDoc.includes(name));
}
for (const name of SECRET_NAMES) {
  const assignedInFrontend = new RegExp(`^\\s*${name}\\s*=`, 'm').test(frontendExample)
    || new RegExp(`process\\.env\\.${name}\\b`).test(frontendSources);
  check(`rahasia ${name} tidak dikirim ke frontend`, !assignedInFrontend);
}
check('dokumen memakai prefix CATALOG_BLOB_', deploymentDoc.includes('CATALOG_BLOB_'));
check('dokumen memakai prefix AVATAR_BLOB_', deploymentDoc.includes('AVATAR_BLOB_'));
check('dokumen menjelaskan OIDC otomatis', /VERCEL_OIDC_TOKEN/.test(deploymentDoc) && /OIDC/.test(deploymentDoc));
check('dokumen menjelaskan storeId per operasi', deploymentDoc.includes('storeId'));
check('urutan deploy backend sebelum frontend',
  deploymentDoc.indexOf('### 6.1 Backend') > -1
  && deploymentDoc.indexOf('### 6.2 Frontend') > deploymentDoc.indexOf('### 6.1 Backend'));
check('frontend/src tidak memuat URL Blob privat',
  !frontendSources.includes('.private.blob.vercel-storage.com'));

console.log(`\n=== VERCEL ENV NAME AUDIT: ${passed} passed, ${failed} failed ===`);
if (failed) process.exitCode = 1;
