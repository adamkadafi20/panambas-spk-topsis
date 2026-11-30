import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { publicUser } from '../utils/publicUser.js';
import { normalizeEmail } from '../utils/email.js';

const router = Router();

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Hash dummy agar waktu respons login relatif sama saat email tidak ditemukan.
const DUMMY_HASH = bcrypt.hashSync('panambas-invalid-placeholder', 10);

export function passwordPolicyError(password) {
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
  const email = normalizeEmail(body.email);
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
    user: { id: result.insertId, name, email, role: 'customer', phone: null, address: null, avatar: null },
  });
}));

router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ message: 'Email dan password wajib diisi.' });
  }
  const users = await query('SELECT * FROM users WHERE email = ? LIMIT 1', [normalizeEmail(email)]);
  const user = users[0];
  const passwordMatches = await bcrypt.compare(String(password), user ? user.password : DUMMY_HASH);
  if (!user || !passwordMatches) {
    return res.status(401).json({ message: 'Email atau password salah.' });
  }
  await query('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
    user.id, 'auth', `${user.name} masuk ke aplikasi`,
  ]);
  res.json({ token: signToken(user), user: publicUser(user) });
}));

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.put('/profile', requireAuth, asyncHandler(async (req, res) => {
  const body = req.body || {};
  const name = String(body.name || '').trim();
  const phone = body.phone === undefined || body.phone === null ? '' : String(body.phone).trim();
  const address = body.address === undefined || body.address === null ? '' : String(body.address).trim();
  const password = body.password === undefined || body.password === null ? '' : String(body.password);
  const confirmPassword = body.confirmPassword === undefined || body.confirmPassword === null
    ? ''
    : String(body.confirmPassword);
  const currentPassword = body.currentPassword === undefined || body.currentPassword === null
    ? ''
    : String(body.currentPassword);

  if (name.length < 2) return res.status(400).json({ message: 'Nama minimal 2 karakter.' });
  if (name.length > 100) return res.status(400).json({ message: 'Nama maksimal 100 karakter.' });
  if (phone && !/^[0-9+\-\s()]{8,20}$/.test(phone)) {
    return res.status(400).json({ message: 'Nomor telepon tidak valid.' });
  }
  if (address.length > 255) return res.status(400).json({ message: 'Alamat maksimal 255 karakter.' });

  let newToken = null;

  if (password) {
    if (!currentPassword) {
      return res.status(400).json({ message: 'Password sebelumnya wajib diisi untuk mengubah password.' });
    }
    const passwordError = passwordPolicyError(password);
    if (passwordError) return res.status(400).json({ message: passwordError });
    if (!confirmPassword) {
      return res.status(400).json({ message: 'Konfirmasi password baru wajib diisi.' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ message: 'Konfirmasi password baru tidak sama.' });
    }

    const rows = await query('SELECT password, token_version FROM users WHERE id = ? LIMIT 1', [req.user.id]);
    if (!rows.length) return res.status(404).json({ message: 'Akun tidak ditemukan.' });

    const matches = await bcrypt.compare(currentPassword, rows[0].password);
    if (!matches) {
      return res.status(400).json({ message: 'Password sebelumnya salah. Password tidak diubah.' });
    }
    const sameAsOld = await bcrypt.compare(password, rows[0].password);
    if (sameAsOld) {
      return res.status(400).json({ message: 'Password baru harus berbeda dari password sebelumnya.' });
    }

    const hash = await bcrypt.hash(password, 10);
    await query(
      `UPDATE users SET name = ?, phone = ?, address = ?, password = ?,
       token_version = token_version + 1 WHERE id = ?`,
      [name, phone || null, address || null, hash, req.user.id]
    );
    const updatedRows = await query('SELECT token_version FROM users WHERE id = ? LIMIT 1', [req.user.id]);
    newToken = signToken({ id: req.user.id, role: req.user.role, token_version: updatedRows[0].token_version });
    await query('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
      req.user.id, 'profile', `${name} mengubah password akun`,
    ]);
  } else {
    await query('UPDATE users SET name = ?, phone = ?, address = ? WHERE id = ?', [
      name, phone || null, address || null, req.user.id,
    ]);
    await query('INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)', [
      req.user.id, 'profile', `${name} memperbarui profil`,
    ]);
  }

  const updated = await query(
    'SELECT id, name, email, role, phone, address, avatar, created_at FROM users WHERE id = ? LIMIT 1',
    [req.user.id]
  );

  res.json({
    message: password ? 'Password berhasil diubah.' : 'Profil berhasil diperbarui.',
    user: publicUser(updated[0]),
    ...(newToken ? { token: newToken } : {}),
  });
}));

export default router;
