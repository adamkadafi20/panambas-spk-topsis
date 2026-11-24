import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Secret diambil saat dipakai, bukan saat modul di-import.
 * Di serverless, throw saat import menyebabkan FUNCTION_INVOCATION_FAILED;
 * dengan ini konfigurasi yang hilang menjadi JSON 500 yang terkontrol.
 */
function getJwtSecret() {
  const secret = String(process.env.JWT_SECRET || '');
  if (!secret) {
    const error = new Error('JWT_SECRET wajib diisi melalui environment variable.');
    error.status = 500;
    throw error;
  }
  return secret;
}

export function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      tokenVersion: Number(user.token_version ?? user.tokenVersion ?? 0),
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

export const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ message: 'Sesi tidak ditemukan. Silakan login kembali.' });
  }
  // asyncHandler meneruskan error ke errorHandler bila secret belum di-set.
  const secret = getJwtSecret();
  try {
    const payload = jwt.verify(token, secret);
    const users = await query(
      'SELECT id, name, email, role, phone, address, avatar, token_version, created_at FROM users WHERE id = ?',
      [payload.id]
    );
    if (!users.length) {
      return res.status(401).json({ message: 'Akun tidak ditemukan.' });
    }
    const user = users[0];
    const tokenVersion = Number(payload.tokenVersion ?? 0);
    if (tokenVersion !== Number(user.token_version)) {
      return res.status(401).json({ message: 'Sesi telah berakhir karena perubahan keamanan akun. Silakan login kembali.' });
    }
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: 'Sesi kedaluwarsa. Silakan login kembali.' });
  }
});

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Anda tidak memiliki akses ke fitur ini.' });
    }
    next();
  };
}
