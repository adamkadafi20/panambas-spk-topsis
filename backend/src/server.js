import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pool } from './config/db.js';
import { notFound, errorHandler } from './middleware/error.js';
import authRoutes from './routes/auth.js';
import plantRoutes from './routes/plants.js';
import criteriaRoutes from './routes/criteria.js';
import matrixRoutes from './routes/matrix.js';
import consultationRoutes from './routes/consultations.js';
import favoriteRoutes from './routes/favorites.js';
import analyticsRoutes from './routes/analytics.js';
import uploadRoutes from './routes/uploads.js';

dotenv.config();

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..', '..');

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
app.use('/uploads', express.static(path.join(rootDir, 'backend', 'uploads')));

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected', time: new Date().toISOString() });
  } catch (error) {
    res.status(500).json({ status: 'error', database: 'disconnected' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/plants', plantRoutes);
app.use('/api/criteria', criteriaRoutes);
app.use('/api/matrix', matrixRoutes);
app.use('/api/consultations', consultationRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/uploads', uploadRoutes);

const distDir = path.join(rootDir, 'frontend', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^\/(?!api|uploads).*/, (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.json({ message: 'API Panambas aktif. Jalankan frontend dengan npm run dev.' });
  });
}

app.use('/api', notFound);
app.use(notFound);
app.use(errorHandler);

const port = Number(process.env.PORT || 4000);
app.listen(port, '0.0.0.0', () => {
  console.log(`\n🌿 Panambas API berjalan di http://localhost:${port}`);
  console.log(`   Database : ${process.env.DB_NAME || 'panambas_spk'} @ ${process.env.DB_HOST || '127.0.0.1'}`);
  if (fs.existsSync(distDir)) console.log(`   Frontend : http://localhost:${port}`);
  console.log('');
});
