import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Hash dummy agar waktu respons login relatif sama saat email tidak ditemukan.
const DUMMY_HASH = bcrypt.hashSync('panambas-invalid-placeholder', 10);

function passwordPolicyError(password) {
  const value = String(password || '');
  if (value.length < 8) return 'Password minimal 8 karakter.';
  if (value.length > 72) return 'Password maksimal 72 karakter.';
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    return 'Password harus mengandung huruf dan angka.';
  }
  return '';
}

router.post('/register', asyncHandler(async (req, res) => {
  const body = req.body || {};
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const confirmPassword = body.confirmPassword;

  const errors = [];
  if (name.length < 2) errors.push('Nama lengkap minimal 2 karakter.');
  if (name.length > 100) errors.push('Nama lengkap maksimal 100 karakter.');
  if (!EMAIL_PATTERN.test(email) || email.length > 150) {
    errors.push('Masukkan alamat email yang valid.');
  }
  const passwordError = passwordPolicyError(password);
  if (passwordError) errors.push(passwordError);
  if (confirmPassword === undefined || confirmPassword === '') {
    errors.push('Konfirmasi password wajib diisi.');
  } else if (password !== String(confirmPassword)) {
    errors.push('Konfirmasi password tidak sama.');
  }
  if (errors.length) {
    return res.status(400).json({ message: errors[0], errors });
  }

  const existing = await query('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
  if (existing.length) {
    return res.status(409).json({ message: 'Email sudah terdaftar. Silakan masuk menggunakan email tersebut.' });
  }

  const hash = await bcrypt.hash(password, 10);
  let result;
  try {
    // Role selalu dipaksa customer; nilai role dari body diabaikan.
    result = await query(
      "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'customer')",
      [name, email, hash]
    );
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Email sudah terdaftar. Silakan masuk menggunakan email tersebut.' });
    }
    throw error;
  }

  await query('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
    result.insertId, 'auth', `${name} mendaftar sebagai pelanggan`,
  ]);

  res.status(201).json({
    message: 'Registrasi berhasil. Silakan masuk menggunakan akun baru Anda.',
    user: { id: result.insertId, name, email, role: 'customer' },
  });
}));

router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ message: 'Email dan password wajib diisi.' });
  }
  const users = await query('SELECT * FROM users WHERE email = ? LIMIT 1', [String(email).trim().toLowerCase()]);
  const user = users[0];
  const passwordMatches = await bcrypt.compare(String(password), user ? user.password : DUMMY_HASH);
  if (!user || !passwordMatches) {
    return res.status(401).json({ message: 'Email atau password salah.' });
  }
  const safeUser = {
    id: user.id, name: user.name, email: user.email, role: user.role,
    phone: user.phone, address: user.address, createdAt: user.created_at,
  };
  await query('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
    user.id, 'auth', `${user.name} masuk ke aplikasi`,
  ]);
  res.json({ token: signToken(user), user: safeUser });
}));

router.get('/me', requireAuth, (req, res) => {
  const user = req.user;
  res.json({
    user: {
      id: user.id, name: user.name, email: user.email, role: user.role,
      phone: user.phone, address: user.address, createdAt: user.created_at,
    },
  });
});

router.put('/profile', requireAuth, asyncHandler(async (req, res) => {
  const { name, phone, address, password } = req.body || {};
  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ message: 'Nama minimal 2 karakter.' });
  }
  if (password) {
    const passwordError = passwordPolicyError(password);
    if (passwordError) {
      return res.status(400).json({ message: passwordError });
    }
    const hash = await bcrypt.hash(password, 10);
    await query('UPDATE users SET name = ?, phone = ?, address = ?, password = ? WHERE id = ?', [
      String(name).trim(), phone || null, address || null, hash, req.user.id,
    ]);
  } else {
    await query('UPDATE users SET name = ?, phone = ?, address = ? WHERE id = ?', [
      String(name).trim(), phone || null, address || null, req.user.id,
    ]);
  }
  await query('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
    req.user.id, 'profile', `${name} memperbarui profil`,
  ]);
  res.json({ message: 'Profil berhasil diperbarui.' });
}));

export default router;
