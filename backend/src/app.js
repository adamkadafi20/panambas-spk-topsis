/**
 * Aplikasi Express Panambas (API saja).
 *
 * File ini sengaja tidak memanggil `app.listen()` dan tidak menyajikan
 * frontend, sehingga dapat dipakai baik oleh server lokal (src/server.js)
 * maupun Vercel Functions (api/index.js).
 */
import express from 'express';
import cors from 'cors';
import { pool } from './config/db.js';
import { notFound, errorHandler } from './middleware/error.js';
// Catatan urutan: hanya 404 untuk prefix /api yang didaftarkan di sini agar
// server lokal masih dapat menyajikan frontend setelah modul ini dimuat.
import authRoutes from './routes/auth.js';
import passwordResetRoutes from './routes/passwordReset.js';
import plantRoutes from './routes/plants.js';
import criteriaRoutes from './routes/criteria.js';
import matrixRoutes from './routes/matrix.js';
import consultationRoutes from './routes/consultations.js';
import favoriteRoutes from './routes/favorites.js';
import analyticsRoutes from './routes/analytics.js';
import uploadRoutes from './routes/uploads.js';
import mailRoutes from './routes/mail.js';

const app = express();

// Di Vercel, Express berada di belakang proxy. Aktifkan `trust proxy` agar
// req.ip mencerminkan alamat klien untuk rate limiting OTP berbasis IP.
// Lokal tetap tidak mempercayai proxy agar perilaku XAMPP tidak berubah.
const trustProxyRaw = String(process.env.TRUST_PROXY || '').trim();
if (trustProxyRaw) {
  app.set('trust proxy', trustProxyRaw === 'true' ? true : Number(trustProxyRaw) || false);
} else if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

const configuredOrigins = String(process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Produksi: hanya origin yang terdaftar di CLIENT_ORIGIN. Bila variabel tidak
// diisi, CORS lintas-origin ditolak (frontend tetap aman karena satu origin).
// Pengembangan lokal tetap mengizinkan Vite secara default.
const allowedOrigins = configuredOrigins.length
  ? configuredOrigins
  : (process.env.NODE_ENV === 'production'
    ? []
    : ['http://localhost:5173', 'http://127.0.0.1:5173']);

app.disable('x-powered-by');
app.use(cors({ origin: allowedOrigins.length ? allowedOrigins : false }));
app.use(express.json({ limit: '6mb' }));

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected', time: new Date().toISOString() });
  } catch (error) {
    res.status(500).json({ status: 'error', database: 'disconnected' });
  }
});

app.use('/api/auth', passwordResetRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/plants', plantRoutes);
app.use('/api/criteria', criteriaRoutes);
app.use('/api/matrix', matrixRoutes);
app.use('/api/consultations', consultationRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/mail', mailRoutes);

app.use('/api', notFound);
app.use(errorHandler);

export default app;
