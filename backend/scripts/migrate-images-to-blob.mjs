/**
 * Migrasi BANTUAN gambar lokal backend/uploads -> Vercel Blob.
 *
 * DEFAULT: DRY RUN. Tidak mengunggah apa pun, tidak mengubah database, tidak
 * menghapus file lokal. Jalankan dengan --apply hanya setelah file yang akan
 * diunggah diperiksa satu per satu dan disetujui.
 *
 *   node scripts/migrate-images-to-blob.mjs                          # rencana katalog
 *   node scripts/migrate-images-to-blob.mjs --file=nama.jpg           # satu berkas
 *   node scripts/migrate-images-to-blob.mjs --prefix=avatars          # avatar privat
 *   node scripts/migrate-images-to-blob.mjs --apply --prefix=catalog   # butuh persetujuan
 *
 * Output --apply adalah peta { "/uploads/nama-lama": "https://...blob..." }
 * yang dipakai manusia untuk memperbarui referensi database secara manual.
 * Skrip ini TIDAK menulis ke database dan TIDAK menghapus file asli.
 */
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { blobAccess, blobCredentials } from '../src/utils/imageStorage.js';

dotenv.config();

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const fileArg = args.find((a) => a.startsWith('--file='))?.slice('--file='.length) || '';
const prefixArg = args.find((a) => a.startsWith('--prefix='))?.slice('--prefix='.length) || 'catalog';
const PREFIX = ['catalog', 'avatars'].includes(prefixArg) ? prefixArg : null;
const KIND = PREFIX === 'avatars' ? 'avatar' : 'catalog';
const credentials = PREFIX ? blobCredentials(KIND) : {};
const SECRET_KEYS = [
  'BLOB_READ_WRITE_TOKEN', 'CATALOG_BLOB_READ_WRITE_TOKEN', 'AVATAR_BLOB_READ_WRITE_TOKEN',
  'VERCEL_OIDC_TOKEN', 'AVATAR_BLOB_VERCEL_OIDC_TOKEN', 'CATALOG_BLOB_VERCEL_OIDC_TOKEN',
];

const EXT_TO_MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

function sanitize(value) {
  let msg = String(value?.message || value || '').replace(/\r?\n/g, ' ');
  for (const name of SECRET_KEYS) {
    const secret = String(process.env[name] || '');
    if (secret) msg = msg.split(secret).join('***');
  }
  return msg;
}

function fail(message) {
  console.error(`GAGAL: ${sanitize(message)}`);
  process.exitCode = 1;
}

if (!PREFIX) fail(`Prefix tidak dikenal: ${prefixArg}. Gunakan catalog atau avatars.`);

function listFiles() {
  if (!fs.existsSync(UPLOAD_DIR)) return [];
  return fs.readdirSync(UPLOAD_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => !fileArg || name === fileArg)
    .filter((name) => Object.hasOwn(EXT_TO_MIME, path.extname(name).toLowerCase()))
    .sort();
}

async function putToBlob(filename, buffer, access) {
  const { put } = await import('@vercel/blob');
  const blob = await put(`${PREFIX}/${filename}`, buffer, {
    access,
    contentType: EXT_TO_MIME[path.extname(filename).toLowerCase()],
    ...credentials,
    addRandomSuffix: false,
  });
  return blob.url;
}

async function main() {
  const files = listFiles();
  if (fileArg && files.length === 0) throw new Error(`Berkas tidak ditemukan atau bukan gambar yang didukung: ${fileArg}`);
  const access = blobAccess(KIND);
  console.log('=== MIGRASI GAMBAR LOKAL -> VERCEL BLOB (baca dulu) ===');
  console.log(`Folder lokal : ${UPLOAD_DIR}`);
  console.log(`Mode         : ${APPLY ? 'APPLY (butuh persetujuan)' : 'DRY RUN (tidak ada unggahan)'}`);
  console.log(`Jenis/akses  : ${KIND} / ${access}`);
  console.log(`Prefix Blob  : ${PREFIX}/`);
  console.log(`Jumlah berkas: ${files.length}`);
  if (!files.length) {
    console.log('Tidak ada berkas gambar untuk diproses.');
    return;
  }

  if (!APPLY) {
    for (const name of files) {
      const bytes = fs.statSync(path.join(UPLOAD_DIR, name)).size;
      console.log(`RENCANA  /uploads/${name.padEnd(48)} ${String(bytes).padStart(9)} B  -> ${PREFIX}/${name}`);
    }
    console.log('\nTidak ada unggahan. Periksa daftar di atas, lalu jalankan dengan --apply bila disetujui.');
    return;
  }

  if (!Object.keys(credentials).length) {
    throw new Error(`Kredensial Blob ${KIND} belum dikonfigurasi. Isi ${KIND === 'avatar' ? 'AVATAR_BLOB_READ_WRITE_TOKEN' : 'BLOB_READ_WRITE_TOKEN/CATALOG_BLOB_READ_WRITE_TOKEN'} atau koneksikan store via OIDC.`);
  }
  const mapping = {};
  for (const name of files) {
    const buffer = await fs.promises.readFile(path.join(UPLOAD_DIR, name));
    const url = await putToBlob(name, buffer, access);
    mapping[`/uploads/${name}`] = url;
    console.log(`UPLOADED /uploads/${name} -> ${url}`);
  }
  console.log('\nPETA REFERENSI (perbarui database secara manual setelah ditinjau):');
  console.log(JSON.stringify(mapping, null, 2));
  if (KIND === 'avatar') {
    console.log('\nUntuk avatar privat, jangan kirim URL di atas ke browser. Simpan di database,');
    console.log('biarkan publicUser() menerjemahkannya menjadi /api/uploads/avatar/<userId>.');
  }
  console.log('\nFile lokal sengaja DITINGGALKAN. Tidak ada query database yang dijalankan skrip ini.');
}

try {
  if (PREFIX) await main();
} catch (error) {
  fail(error.message || error);
}
