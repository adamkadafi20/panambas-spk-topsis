/**
 * Entry point server lokal Panambas.
 *
 * Menjalankan API dari ./app.js, menyajikan hasil build frontend pada mode
 * produksi lokal, dan membuka port HTTP. Vercel memakai api/index.js, bukan
 * file ini, sehingga `app.listen()` tidak pernah berjalan di serverless.
 */
import 'dotenv/config';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import app from './app.js';
import { notFound } from './middleware/error.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..', '..');
const distDir = path.join(rootDir, 'frontend', 'dist');

app.use('/uploads', express.static(path.join(rootDir, 'backend', 'uploads')));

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

app.use(notFound);

const port = Number(process.env.PORT || 4000);

// Vercel memakai api/index.js. Guard ini memastikan listen tidak pernah
// berjalan di serverless meskipun file ini tidak sengaja di-import.
if (!process.env.VERCEL && !process.env.VERCEL_ENV) {
  app.listen(port, '0.0.0.0', () => {
    console.log(`\n🌿 Panambas API berjalan di http://localhost:${port}`);
    console.log(`   Database : ${process.env.DB_NAME || '(tidak di-set)'} @ ${process.env.DB_HOST || '(tidak di-set)'}`);
    if (fs.existsSync(distDir)) console.log(`   Frontend : http://localhost:${port}`);
    console.log('');
  });
}
