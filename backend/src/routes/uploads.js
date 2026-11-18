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

    const stored = await putImage(req.file.buffer, { ...detected, prefix: `avatar-${req.user.id}` });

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

    res.status(201).json({
      message: oldAvatar ? 'Foto profil berhasil diganti.' : 'Foto profil berhasil diunggah.',
      avatar: stored.url,
      url: stored.url,
      driver: stored.driver,
      user: publicUser(rows[0]),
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
