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
  const configured = String(process.env.STORAGE_DRIVER || '').toLowerCase();
  if (configured) return configured;
  return process.env.BLOB_READ_WRITE_TOKEN ? 'vercel-blob' : 'local';
}

function randomName(prefix, ext) {
  const safePrefix = String(prefix || 'img').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'img';
  return `${safePrefix}-${Date.now()}-${crypto.randomBytes(10).toString('hex')}.${ext}`;
}

function localFilePath(reference) {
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
 * @returns {Promise<{url:string, driver:string, reference:string}>}
 */
export async function putImage(buffer, { mime, ext, prefix = 'img' }) {
  const filename = randomName(prefix, ext);
  const driver = storageDriver();

  if (driver === 'vercel-blob') {
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) {
      const error = new Error('Penyimpanan gambar produksi belum dikonfigurasi (BLOB_READ_WRITE_TOKEN).');
      error.status = 503;
      throw error;
    }
    const { put } = await import('@vercel/blob');
    const blob = await put(filename, buffer, {
      access: 'public',
      contentType: mime,
      token,
      addRandomSuffix: true,
    });
    return { url: blob.url, driver, reference: blob.url };
  }

  if (driver !== 'local') {
    const error = new Error(`Driver penyimpanan "${driver}" tidak didukung.`);
    error.status = 500;
    throw error;
  }

  fs.mkdirSync(uploadDir, { recursive: true });
  const target = path.join(uploadDir, filename);
  await fs.promises.writeFile(target, buffer, { flag: 'wx' });
  return { url: `/uploads/${filename}`, driver, reference: `/uploads/${filename}` };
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

  const isBlobUrl = /^https:\/\/[^/]*\.blob\.vercel-storage\.com\//i.test(reference)
    || /^https:\/\/[^/]*blob\.vercel-storage\.com\//i.test(reference);
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (isBlobUrl && token) {
    try {
      const { del } = await import('@vercel/blob');
      await del(reference, { token });
      return { deleted: true };
    } catch (error) {
      console.warn('[STORAGE] Gagal menghapus blob lama:', error.message);
      return { deleted: false, warning: error.message };
    }
  }
  return { deleted: false };
}

export function isManagedReference(reference) {
  return Boolean(localFilePath(reference))
    || /^https:\/\/[^/]*blob\.vercel-storage\.com\//i.test(String(reference || ''));
}
