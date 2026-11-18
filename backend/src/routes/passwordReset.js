import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { query, pool } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { signToken } from '../middleware/auth.js';
import { publicUser } from '../utils/publicUser.js';
import { sendPasswordOtp } from '../utils/mailer.js';
import { EMAIL_PATTERN, passwordPolicyError } from './auth.js';

const router = Router();

const OTP_TTL_MINUTES = Math.min(10, Math.max(5, Number(process.env.OTP_TTL_MINUTES || 10)));
const OTP_MAX_ATTEMPTS = Math.min(10, Math.max(3, Number(process.env.OTP_MAX_ATTEMPTS || 5)));
const OTP_COOLDOWN_SECONDS = 60;
const OTP_EMAIL_WINDOW_MINUTES = 15;
const OTP_EMAIL_LIMIT = 5;
const OTP_IP_WINDOW_MINUTES = 15;
const OTP_IP_LIMIT = 20;
const RESET_TOKEN_TTL_MINUTES = 15;

const GENERIC_SENT = 'Jika email tersebut terdaftar, kode OTP telah dikirim. Periksa kotak masuk dan folder spam Anda.';
const GENERIC_INVALID = 'Kode OTP salah atau sudah kedaluwarsa. Periksa kembali kode Anda atau minta kode baru.';
const GENERIC_RESET_INVALID = 'Tautan reset tidak valid atau sudah digunakan. Silakan minta kode OTP baru.';

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function otpHash(code) {
  return bcrypt.hash(code, 10);
}

function hashResetToken(raw) {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function newOtpCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}

function requestIp(req) {
  return String(req.ip || req.headers['x-forwarded-for'] || '').split(',')[0].trim().slice(0, 64) || null;
}

router.post('/forgot-password', asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!EMAIL_PATTERN.test(email) || email.length > 150) {
    return res.status(400).json({ message: 'Masukkan alamat email yang valid.' });
  }

  const ip = requestIp(req);
  if (ip) {
    const ipRows = await query(
      'SELECT COUNT(*) AS total FROM password_reset_otps WHERE request_ip = ? AND created_at > (NOW() - INTERVAL ? MINUTE)',
      [ip, OTP_IP_WINDOW_MINUTES]
    );
    if (Number(ipRows[0].total) >= OTP_IP_LIMIT) {
      return res.status(429).json({ message: 'Terlalu banyak permintaan kode. Coba lagi beberapa menit lagi.' });
    }
  }

  const users = await query(
    'SELECT id, name, email FROM users WHERE email = ? LIMIT 1',
    [email]
  );

  // Email tidak terdaftar tetap mendapat respons generik agar tidak bocor.
  if (!users.length) {
    return res.json({ message: GENERIC_SENT, cooldownSeconds: OTP_COOLDOWN_SECONDS });
  }

  const user = users[0];
  const latest = await query(
    'SELECT created_at, (created_at > (NOW() - INTERVAL ? SECOND)) AS tooSoon FROM password_reset_otps WHERE user_id = ? ORDER BY id DESC LIMIT 1',
    [OTP_COOLDOWN_SECONDS, user.id]
  );
  if (latest.length && Number(latest[0].tooSoon)) {
    return res.json({ message: GENERIC_SENT, cooldownSeconds: OTP_COOLDOWN_SECONDS });
  }

  const emailRows = await query(
    'SELECT COUNT(*) AS total FROM password_reset_otps WHERE email = ? AND created_at > (NOW() - INTERVAL ? MINUTE)',
    [email, OTP_EMAIL_WINDOW_MINUTES]
  );
  if (Number(emailRows[0].total) >= OTP_EMAIL_LIMIT) {
    return res.json({ message: GENERIC_SENT, cooldownSeconds: OTP_COOLDOWN_SECONDS });
  }

  const code = newOtpCode();
  const hash = await otpHash(code);

  await query('UPDATE password_reset_otps SET consumed_at = NOW() WHERE user_id = ? AND consumed_at IS NULL', [user.id]);
  const inserted = await query(
    `INSERT INTO password_reset_otps
     (user_id, email, otp_hash, expires_at, max_attempts, request_ip, created_at)
     VALUES (?, ?, ?, (NOW() + INTERVAL ? MINUTE), ?, ?, NOW())`,
    [user.id, email, hash, OTP_TTL_MINUTES, OTP_MAX_ATTEMPTS, ip]
  );

  try {
    await sendPasswordOtp({ to: email, name: user.name, code, minutes: OTP_TTL_MINUTES });
  } catch (error) {
    // OTP tidak pernah dikirim ke klien; hapus agar pengguna dapat mencoba lagi.
    await query('DELETE FROM password_reset_otps WHERE id = ?', [inserted.insertId]);
    console.error('[MAIL] Gagal mengirim OTP:', error.message);
  }

  // Bersihkan arsip OTP/token lama tanpa menyentuh data bisnis.
  await query('DELETE FROM password_reset_otps WHERE created_at < (NOW() - INTERVAL 30 DAY)');
  await query('DELETE FROM password_reset_tokens WHERE created_at < (NOW() - INTERVAL 30 DAY)');

  res.json({
    message: GENERIC_SENT,
    cooldownSeconds: OTP_COOLDOWN_SECONDS,
    expiresInMinutes: OTP_TTL_MINUTES,
  });
}));

router.post('/verify-otp', asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const otp = String(req.body?.otp || '').trim();

  if (!EMAIL_PATTERN.test(email) || !/^\d{6}$/.test(otp)) {
    return res.status(400).json({ message: GENERIC_INVALID });
  }

  const users = await query(
    'SELECT id, name, email, role, phone, address, avatar, token_version, created_at FROM users WHERE email = ? LIMIT 1',
    [email]
  );
  if (!users.length) {
    return res.status(400).json({ message: GENERIC_INVALID });
  }
  const user = users[0];

  const rows = await query(
    `SELECT id, otp_hash, attempts, max_attempts,
       (expires_at > NOW()) AS stillValid, consumed_at
     FROM password_reset_otps
     WHERE user_id = ? AND consumed_at IS NULL
     ORDER BY id DESC LIMIT 1`,
    [user.id]
  );
  if (!rows.length) {
    return res.status(400).json({ message: GENERIC_INVALID });
  }
  const record = rows[0];
  if (!Number(record.stillValid) || Number(record.attempts) >= Number(record.max_attempts)) {
    await query('UPDATE password_reset_otps SET consumed_at = NOW() WHERE id = ?', [record.id]);
    return res.status(400).json({ message: GENERIC_INVALID });
  }

  const matches = await bcrypt.compare(otp, record.otp_hash);
  if (!matches) {
    await query('UPDATE password_reset_otps SET attempts = attempts + 1 WHERE id = ?', [record.id]);
    return res.status(400).json({ message: 'Kode OTP salah. Periksa kembali atau minta kode baru.' });
  }

  await query('UPDATE password_reset_otps SET consumed_at = NOW() WHERE id = ?', [record.id]);
  await query('UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL', [user.id]);

  const rawToken = crypto.randomBytes(32).toString('hex');
  await query(
    'INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, created_at) VALUES (?, ?, (NOW() + INTERVAL ? MINUTE), NOW())',
    [user.id, hashResetToken(rawToken), RESET_TOKEN_TTL_MINUTES]
  );

  res.json({
    message: 'Kode OTP berhasil diverifikasi. Silakan buat password baru.',
    resetToken: rawToken,
    expiresInMinutes: RESET_TOKEN_TTL_MINUTES,
  });
}));

router.post('/reset-password', asyncHandler(async (req, res) => {
  const resetToken = String(req.body?.resetToken || '').trim();
  const password = String(req.body?.password || '');
  const confirmPassword = String(req.body?.confirmPassword || '');

  if (!/^[a-f0-9]{64}$/i.test(resetToken)) {
    return res.status(400).json({ message: GENERIC_RESET_INVALID });
  }
  const policyError = passwordPolicyError(password);
  if (policyError) return res.status(400).json({ message: policyError });
  if (!confirmPassword) {
    return res.status(400).json({ message: 'Konfirmasi password baru wajib diisi.' });
  }
  if (password !== confirmPassword) {
    return res.status(400).json({ message: 'Konfirmasi password baru tidak sama.' });
  }

  const tokenHash = hashResetToken(resetToken);
  const connection = await pool.getConnection();
  let user;
  try {
    await connection.beginTransaction();
    const [tokenRows] = await connection.execute(
      `SELECT id, user_id FROM password_reset_tokens
       WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()
       LIMIT 1 FOR UPDATE`,
      [tokenHash]
    );
    if (!tokenRows.length) {
      await connection.rollback();
      return res.status(400).json({ message: GENERIC_RESET_INVALID });
    }
    const tokenRow = tokenRows[0];

    const [userRows] = await connection.execute(
      'SELECT id, name, email, role, phone, address, avatar, created_at FROM users WHERE id = ? LIMIT 1',
      [tokenRow.user_id]
    );
    if (!userRows.length) {
      await connection.rollback();
      return res.status(400).json({ message: GENERIC_RESET_INVALID });
    }

    const hash = await bcrypt.hash(password, 10);
    await connection.execute(
      'UPDATE users SET password = ?, token_version = token_version + 1 WHERE id = ?',
      [hash, tokenRow.user_id]
    );
    await connection.execute('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = ?', [tokenRow.id]);
    await connection.execute(
      'UPDATE password_reset_otps SET consumed_at = NOW() WHERE user_id = ? AND consumed_at IS NULL',
      [tokenRow.user_id]
    );
    await connection.execute(
      'INSERT INTO activity_logs (user_id, type, message) VALUES (?, ?, ?)',
      [tokenRow.user_id, 'auth', `${userRows[0].name} mereset password melalui OTP email`]
    );
    await connection.commit();
    user = userRows[0];
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  const versionRows = await query('SELECT token_version FROM users WHERE id = ? LIMIT 1', [user.id]);
  const tokenVersion = versionRows[0]?.token_version ?? 0;
  const token = signToken({ id: user.id, role: user.role, token_version: tokenVersion });

  res.json({
    message: 'Password berhasil diubah. Anda telah masuk ke akun Anda.',
    token,
    user: publicUser(user),
  });
}));

export default router;
