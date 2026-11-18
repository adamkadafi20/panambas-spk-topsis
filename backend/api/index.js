/**
 * Entry point Vercel Functions untuk API Panambas.
 *
 * Vercel mengarahkan seluruh permintaan /api/* ke fungsi ini melalui
 * vercel.json. Tidak ada `app.listen()` dan frontend disajikan terpisah
 * sebagai project Vercel statis.
 */
import app from '../src/app.js';

export default app;
