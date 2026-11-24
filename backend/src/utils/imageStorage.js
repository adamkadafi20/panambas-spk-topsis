import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const uploadDir = path.join(__dirname, '..', '..', 'uploads');

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export const ALLOWED_IMAGE_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const PRIVATE_BLOB_URL = /^https:\/\/[^/]+\.private\.blob\.vercel-storage\.com\//i;
const PUBLIC_BLOB_URL = /^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\//i;
const LEGACY_BLOB_URL = /^https:\/\/[^/]+\.blob\.vercel-storage\.com\//i;

function env(name) {
  return String(process.env[name] || '').trim();
}

/** Deteksi tipe gambar dari signature file, bukan dari nama/Content-Type klien. */
export function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((byte, index) => buffer[index] === byte)) {
    return { mime: 'image/png', ext: 'png' };
  }
  // WebP: "RIFF" .... "WEBP"
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

export function storageDriver() {
  const configured = env('STORAGE_DRIVER').toLowerCase();
  if (configured) return configured;
  const blobConfigured = [
    'BLOB_READ_WRITE_TOKEN',
    'BLOB_STORE_ID',
    'CATALOG_BLOB_READ_WRITE_TOKEN',
    'CATALOG_BLOB_STORE_ID',
    'AVATAR_BLOB_READ_WRITE_TOKEN',
    'AVATAR_BLOB_STORE_ID',
  ].some((key) => Boolean(env(key)));
  return blobConfigured ? 'vercel-blob' : 'local';
}

/**
 * Mode akses Blob per jenis gambar. @vercel/blob >= 2.3 (terpasang 2.9.x)
 * mendukung public dan private. Katalog wajib public; avatar default private
 * dan hanya boleh dibenarkan public untuk kompatibilitas store lama.
 */
export function blobAccess(kind = 'catalog') {
  const isAvatar = kind === 'avatar';
  const key = isAvatar ? 'BLOB_AVATAR_ACCESS' : 'BLOB_CATALOG_ACCESS';
  const fallback = isAvatar ? 'private' : 'public';
  const mode = String(env(key) || env('BLOB_ACCESS') || fallback).toLowerCase();
  if (!isAvatar && mode !== 'public') {
    const error = new Error('Gambar katalog harus memakai Blob public.');
    error.status = 503;
    throw error;
  }
  if (mode !== 'public' && mode !== 'private') {
    const error = new Error(`Mode akses Blob "${mode}" tidak dikenal. Gunakan public atau private.`);
    error.status = 503;
    throw error;
  }
  return mode;
}

/**
 * Kredensial per store. Dua store yang tersambung ke satu project Vercel
 * dibedakan lewat prefix environment variable (CATALOG_BLOB_ / AVATAR_BLOB_).
 *
 * - Di Vercel: <PREFIX>_STORE_ID + VERCEL_OIDC_TOKEN. Cukup kirim `storeId`;
 *   SDK membaca dan memperbarui OIDC token dari environment secara otomatis.
 * - Di luar Vercel: token read-write statis per store.
 *
 * Token eksplisit selalu menang atas OIDC dan tidak dirotasi otomatis, jadi
 * token statis TIDAK pernah dipakai bila OIDC tersedia. Bila OIDC ada tetapi
 * store id tidak dapat dipastikan, operasi ditolak daripada salah store.
 * Katalog masih menerima nama variabel lama (BLOB_*) sebagai fallback.
 */
export function blobCredentials(kind = 'catalog') {
  const isAvatar = kind === 'avatar';
  const prefix = isAvatar ? 'AVATAR_BLOB' : 'CATALOG_BLOB';
  const ownStoreId = env(`${prefix}_STORE_ID`);
  const globalOidc = env('VERCEL_OIDC_TOKEN');
  const scopedOidc = env(`${prefix}_VERCEL_OIDC_TOKEN`);
  const hasOidc = Boolean(globalOidc || scopedOidc);

  if (hasOidc) {
    // Fallback BLOB_STORE_ID hanya untuk katalog pada store lama tunggal.
    // Bila store avatar juga terhubung, fallback itu dilarang agar operasi
    // katalog tidak pernah diarahkan ke store avatar.
    const legacyStoreId = !isAvatar && !env('AVATAR_BLOB_STORE_ID') ? env('BLOB_STORE_ID') : '';
    const storeId = ownStoreId || legacyStoreId;
    if (!storeId) {
      const error = new Error(`STORE_ID Blob ${kind} belum dikonfigurasi untuk OIDC.`);
      error.status = 503;
      throw error;
    }
    return globalOidc ? { storeId } : { storeId, oidcToken: scopedOidc };
  }

  const token = env(`${prefix}_READ_WRITE_TOKEN`) || (isAvatar ? '' : env('BLOB_READ_WRITE_TOKEN'));
  return token ? { token } : {};
}

function requireBlobCredentials(kind, credentials) {
  if (Object.keys(credentials).length) return;
  const hint = kind === 'avatar'
    ? 'AVATAR_BLOB_STORE_ID + VERCEL_OIDC_TOKEN, atau AVATAR_BLOB_READ_WRITE_TOKEN'
    : 'CATALOG_BLOB_STORE_ID + VERCEL_OIDC_TOKEN, atau BLOB_READ_WRITE_TOKEN';
  const error = new Error(`Kredensial Blob ${kind} belum dikonfigurasi (${hint}).`);
  error.status = 503;
  throw error;
}

/** Prefix objek di dalam store. Dipakai semua operasi put agar tidak tertukar. */
export function blobObjectPath(kind, filename) {
  const safe = String(filename || '').replace(/[^a-zA-Z0-9_.-]/g, '');
  return `${kind === 'avatar' ? 'avatars' : 'catalog'}/${safe}`;
}

/**
 * Satu-satunya pembangun argumen SDK @vercel/blob. Semua operasi (put/get/del)
 * memakai fungsi ini sehingga storeId, prefix objek, dan mode akses selalu
 * mengikuti `kind`. Diekspor untuk pengujian isolasi dua store tanpa jaringan.
 */
export function blobCall(kind, operation, payload = {}) {
  const credentials = blobCredentials(kind);
  requireBlobCredentials(kind, credentials);

  if (operation === 'put') {
    const access = blobAccess(kind);
    return {
      method: 'put',
      access,
      args: [
        blobObjectPath(kind, payload.filename),
        payload.buffer,
        {
          access,
          contentType: payload.mime,
          ...credentials,
          addRandomSuffix: true,
        },
      ],
    };
  }

  if (operation === 'get') {
    return {
      method: 'get',
      access: 'private',
      args: [
        payload.reference,
        {
          access: 'private',
          ...credentials,
          ...(payload.ifNoneMatch ? { ifNoneMatch: payload.ifNoneMatch } : {}),
        },
      ],
    };
  }

  if (operation === 'del') {
    return { method: 'del', access: null, args: [payload.reference, credentials] };
  }

  const error = new Error(`Operasi Blob "${operation}" tidak dikenal.`);
  error.status = 500;
  throw error;
}

async function invokeBlob(call) {
  const sdk = await import('@vercel/blob');
  return sdk[call.method](...call.args);
}

export function isPrivateBlobReference(reference) {
  return PRIVATE_BLOB_URL.test(String(reference || ''));
}

export function isPublicBlobReference(reference) {
  return PUBLIC_BLOB_URL.test(String(reference || ''));
}

export function isBlobReference(reference) {
  const value = String(reference || '');
  return PRIVATE_BLOB_URL.test(value) || PUBLIC_BLOB_URL.test(value) || LEGACY_BLOB_URL.test(value);
}

/** Jalur endpoint aplikasi yang dipakai klien untuk memuat avatar privat. */
export function avatarPublicPath(userId) {
  const id = Number(userId);
  return `/api/uploads/avatar/${Number.isInteger(id) && id > 0 ? id : 'me'}`;
}

function randomName(prefix, ext) {
  const safePrefix = String(prefix || 'img').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'img';
  return `${safePrefix}-${Date.now()}-${crypto.randomBytes(10).toString('hex')}.${ext}`;
}

export function localFilePath(reference) {
  if (!reference || typeof reference !== 'string') return null;
  if (!reference.startsWith('/uploads/')) return null;
  const filename = path.basename(reference);
  if (!filename || filename === '.' || filename === '..') return null;
  const resolved = path.resolve(uploadDir, filename);
  const base = path.resolve(uploadDir);
  if (resolved !== path.join(base, filename) || !resolved.startsWith(`${base}${path.sep}`)) return null;
  return resolved;
}

/**
 * Simpan buffer gambar yang sudah lolos validasi signature.
 * @returns {Promise<{url:string, driver:string, reference:string, access:string}>}
 */
export async function putImage(buffer, { mime, ext, prefix = 'img', kind = 'catalog' }) {
  const filename = randomName(prefix, ext);
  const driver = storageDriver();

  if (driver === 'vercel-blob') {
    const call = blobCall(kind, 'put', { filename, buffer, mime });
    const blob = await invokeBlob(call);
    return { url: blob.url, driver, reference: blob.url, access: call.access };
  }

  if (driver !== 'local') {
    const error = new Error(`Driver penyimpanan "${driver}" tidak didukung.`);
    error.status = 500;
    throw error;
  }

  // Filesystem Vercel bersifat read-only: jangan mencoba mkdir/write saat
  // STORAGE_DRIVER tidak dikonfigurasi. Beri 503 yang jelas, bukan crash 500.
  if (process.env.VERCEL || process.env.VERCEL_ENV) {
    const error = new Error('Penyimpanan lokal tidak tersedia di Vercel. Atur STORAGE_DRIVER=vercel-blob.');
    error.status = 503;
    throw error;
  }

  fs.mkdirSync(uploadDir, { recursive: true });
  const target = path.join(uploadDir, filename);
  await fs.promises.writeFile(target, buffer, { flag: 'wx' });
  return { url: `/uploads/${filename}`, driver, reference: `/uploads/${filename}`, access: 'local' };
}

/**
 * Baca avatar privat lewat SDK. Dipakai endpoint ber-auth; URL privat tidak
 * pernah dikirim ke browser. Mengembalikan null bila blob tidak ditemukan.
 */
export async function getPrivateImage(reference, { ifNoneMatch } = {}) {
  if (!isPrivateBlobReference(reference)) return null;
  const result = await invokeBlob(blobCall('avatar', 'get', { reference, ifNoneMatch }));
  if (!result) return null;
  if (result.statusCode === 304) {
    return { statusCode: 304, etag: result.blob?.etag || '' };
  }
  if (result.statusCode !== 200 || !result.stream) return null;
  return {
    statusCode: 200,
    stream: result.stream,
    contentType: result.blob?.contentType || 'application/octet-stream',
    etag: result.blob?.etag || '',
  };
}

/**
 * Hapus gambar lama. Hanya dipanggil setelah referensi database diperbarui.
 * Tidak pernah menghapus path di luar backend/uploads.
 */
export async function deleteImage(reference) {
  if (!reference || typeof reference !== 'string') return { deleted: false };
  const local = localFilePath(reference);
  if (local) {
    try {
      await fs.promises.unlink(local);
      return { deleted: true };
    } catch (error) {
      if (error.code === 'ENOENT') return { deleted: false };
      throw error;
    }
  }

  if (isBlobReference(reference)) {
    const kind = isPrivateBlobReference(reference) ? 'avatar' : 'catalog';
    try {
      await invokeBlob(blobCall(kind, 'del', { reference }));
      return { deleted: true };
    } catch (error) {
      console.warn('[STORAGE] Gagal menghapus blob lama:', error.message);
      return { deleted: false, warning: error.message };
    }
  }
  return { deleted: false };
}

export function isManagedReference(reference) {
  return Boolean(localFilePath(reference)) || isBlobReference(reference);
}
