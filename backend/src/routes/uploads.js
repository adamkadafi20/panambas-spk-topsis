import { Router } from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, callback) => callback(null, uploadDir),
  filename: (req, file, callback) => {
    const extension = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const safe = ['jpg', 'jpeg', 'png', 'webp'].includes(extension.replace('.', '')) ? extension : '.jpg';
    callback(null, `img-${Date.now()}-${Math.round(Math.random() * 1e6)}${safe}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!file.mimetype.startsWith('image/')) {
      return callback(new Error('File harus berupa gambar.'));
    }
    callback(null, true);
  },
});

router.post('/', requireAuth, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Pilih file gambar terlebih dahulu.' });
  res.status(201).json({ message: 'Gambar berhasil diunggah.', url: `/uploads/${req.file.filename}` });
});

export default router;
