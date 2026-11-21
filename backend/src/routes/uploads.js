import { Readable } from 'node:stream';
import { Router } from 'express';
import multer from 'multer';
import { query } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { publicUser } from '../utils/publicUser.js';
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  deleteImage,
  detectImageType,
  getPrivateImage,
  isPrivateBlobReference,
  localFilePath,
  putImage,
  storageDriver,
} from '../utils/imageStorage.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (req, file, callback) => {
    if (!Object.hasOwn(ALLOWED_IMAGE_TYPES, file.mimetype)) {
      const error = new Error('Format gambar harus JPEG, PNG, atau WebP.');
      error.status = 400;
      return callback(error);
    }
    return callback(null, true);
  },
});

function singleImage(req, res, next) {
  upload.single('image')(req, res, (error) => {
    if (!error) return next();
    if (error.code === 'LIMIT_FILE_SIZE') error.message = 'Ukuran gambar maksimal 2 MB.';
    else if (error.code === 'LIMIT_UNEXPECTED_FILE') error.message = 'Field unggahan harus bernama "image".';
    else if (!error.message) error.message = 'Unggah gambar gagal.';
    error.status = 400;
    return next(error);
  });
}

function validateUploadedImage(file) {
  if (!file) {
    const error = new Error('Pilih file gambar terlebih dahulu.');
    error.status = 400;
    throw error;
  }
  if (!Buffer.isBuffer(file.buffer) || !file.buffer.length) {
    const error = new Error('File gambar kosong atau tidak valid.');
    error.status = 400;
    throw error;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    const error = new Error('Ukuran gambar maksimal 2 MB.');
    error.status = 400;
    throw error;
  }
  const detected = detectImageType(file.buffer);
  if (!detected) {
    const error = new Error('Isi file bukan gambar JPEG, PNG, atau WebP yang valid.');
    error.status = 400;
    throw error;
  }
  return detected;
}

/**
 * Sajikan avatar privat lewat endpoint ber-autentikasi. AuthZ: pemilik akun atau
 * admin. Referensi Blob privat dibaca server-side dan tidak pernah dikirim
 * mentah ke browser.
 */
async function serveAvatar(req, res, next, rawId) {
  try {
    const requestedId = rawId === 'me' ? req.user.id : Number(rawId);
    if (!Number.isInteger(requestedId) || requestedId <= 0) {
      return res.status(404).json({ message: 'Avatar tidak ditemukan.' });
    }
    if (requestedId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Anda tidak memiliki akses ke avatar ini.' });
    }

    const rows = await query('SELECT avatar FROM users WHERE id = ? LIMIT 1', [requestedId]);
    const reference = rows[0]?.avatar || null;
    if (!reference) return res.status(404).json({ message: 'Avatar tidak ditemukan.' });

    const baseHeaders = {
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-cache',
    };

    if (isPrivateBlobReference(reference)) {
      const result = await getPrivateImage(reference, { ifNoneMatch: req.headers['if-none-match'] });
      if (!result) return res.status(404).json({ message: 'Avatar tidak ditemukan.' });
      if (result.statusCode === 304) {
        res.set({ ...baseHeaders, ETag: result.etag }).status(304).end();
        return;
      }
      res.set({ ...baseHeaders, 'Content-Type': result.contentType, ETag: result.etag });
      const stream = Readable.fromWeb(result.stream);
      stream.on('error', (error) => {
        console.warn('[STORAGE] Gagal mengalirkan avatar:', error.message);
        if (!res.headersSent) res.status(502).json({ message: 'Gagal memuat avatar.' });
        else res.destroy();
      });
      stream.pipe(res);
      return;
    }

    // Blob publik dan path lama lokal tidak memuat rahasia; redirect aman.
    if (/^https?:\/\//i.test(reference)) return res.redirect(302, reference);

    const local = localFilePath(reference);
    if (!local) return res.status(404).json({ message: 'Avatar tidak ditemukan.' });
    return res.sendFile(local, { cacheControl: false });
  } catch (error) {
    return next(error);
  }
}

router.get('/avatar', requireAuth, (req, res, next) => serveAvatar(req, res, next, String(req.user.id)));
router.get('/avatar/:userId', requireAuth, (req, res, next) => serveAvatar(req, res, next, req.params.userId));

router.post('/', requireAuth, singleImage, async (req, res, next) => {
  try {
    const detected = validateUploadedImage(req.file);
    const stored = await putImage(req.file.buffer, { ...detected, prefix: 'img' });
    res.status(201).json({
      message: 'Gambar berhasil diunggah.',
      url: stored.url,
      driver: stored.driver,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/avatar', requireAuth, singleImage, async (req, res, next) => {
  try {
    const detected = validateUploadedImage(req.file);
    const previous = await query('SELECT avatar FROM users WHERE id = ? LIMIT 1', [req.user.id]);
    const oldAvatar = previous[0]?.avatar || null;

    const stored = await putImage(req.file.buffer, {
      ...detected,
      prefix: `avatar-${req.user.id}`,
      kind: 'avatar',
    });

    await query('UPDATE users SET avatar = ? WHERE id = ?', [stored.url, req.user.id]);

    // Hapus berkas lama hanya setelah referensi database baru tersimpan.
    if (oldAvatar && oldAvatar !== stored.url) {
      try {
        await deleteImage(oldAvatar);
      } catch (error) {
        console.warn('[STORAGE] Gagal menghapus foto profil lama:', error.message);
      }
    }

    const rows = await query(
      'SELECT id, name, email, role, phone, address, avatar, created_at FROM users WHERE id = ? LIMIT 1',
      [req.user.id]
    );
    await query('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
      req.user.id, 'profile', `${req.user.name} memperbarui foto profil`,
    ]);

    const safeUser = publicUser(rows[0]);
    res.status(201).json({
      message: oldAvatar ? 'Foto profil berhasil diganti.' : 'Foto profil berhasil diunggah.',
      avatar: safeUser.avatar,
      url: safeUser.avatar,
      driver: stored.driver,
      user: safeUser,
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/avatar', requireAuth, async (req, res, next) => {
  try {
    const rows = await query('SELECT avatar FROM users WHERE id = ? LIMIT 1', [req.user.id]);
    const oldAvatar = rows[0]?.avatar || null;
    await query('UPDATE users SET avatar = NULL WHERE id = ?', [req.user.id]);
    if (oldAvatar) {
      try {
        await deleteImage(oldAvatar);
      } catch (error) {
        console.warn('[STORAGE] Gagal menghapus foto profil lama:', error.message);
      }
    }
    await query('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
      req.user.id, 'profile', `${req.user.name} menghapus foto profil`,
    ]);
    const updated = await query(
      'SELECT id, name, email, role, phone, address, avatar, created_at FROM users WHERE id = ? LIMIT 1',
      [req.user.id]
    );
    res.json({
      message: 'Foto profil berhasil dihapus.',
      avatar: null,
      driver: storageDriver(),
      user: publicUser(updated[0]),
    });
  } catch (error) {
    next(error);
  }
});

export default router;
