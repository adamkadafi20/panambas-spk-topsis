/**
 * Uji pengiriman OTP Gmail nyata memakai konfigurasi backend/.env.
 *
 * Skrip ini hanya mengirim satu email tes ke MAIL_USER melalui jalur pengirim
 * yang sama dengan fitur lupa password. Kode OTP sengaja TIDAK dicetak agar
 * tidak bocor ke konsol/log. Periksa kotak masuk Gmail untuk memastikan email
 * diterima; setelah itu gunakan alur UI `/lupa-password` untuk verifikasi.
 *
 * Jalankan dari folder backend: npm run test:gmail
 */
import 'dotenv/config';
import crypto from 'node:crypto';
import { smtpStatus, sendPasswordOtp } from '../src/utils/mailer.js';

const status = smtpStatus();
if (status.mode !== 'smtp') {
  console.error('Gagal: SMTP belum terkonfigurasi. Isi MAIL_HOST, MAIL_USER, dan MAIL_PASS di backend/.env, lalu set MAIL_DEV_LOG=false.');
  process.exit(1);
}
if (!process.env.MAIL_USER) {
  console.error('Gagal: MAIL_USER belum diisi.');
  process.exit(1);
}

const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
const masked = process.env.MAIL_USER.replace(/^(.{1,2}).*(@.*)$/, '$1***$2');

try {
  const result = await sendPasswordOtp({
    to: process.env.MAIL_USER,
    name: 'Uji Pengiriman Panambas',
    code,
    minutes: Number(process.env.OTP_TTL_MINUTES || 10),
  });
  console.log(`Mode pengiriman: ${result.mode}`);
  console.log(`Email tes dikirim ke ${masked}.`);
  console.log('Kode OTP tidak ditampilkan di konsol. Periksa kotak masuk dan folder spam Gmail.');
  process.exit(0);
} catch (error) {
  console.error(`Gagal mengirim email tes: ${error.message}`);
  process.exit(1);
}
