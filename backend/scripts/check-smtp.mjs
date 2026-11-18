/**
 * Pemeriksaan koneksi + autentikasi SMTP Gmail tanpa mengirim email.
 *
 * Jalankan dari folder backend: npm run check:smtp
 * Skrip ini tidak pernah mencetak MAIL_PASS, App Password, atau OTP.
 */
import 'dotenv/config';
import { smtpStatus, verifySmtpConnection } from '../src/utils/mailer.js';

const status = smtpStatus();
console.log('=== STATUS SMTP PANAMBAS (nilai rahasia tidak ditampilkan) ===');
console.log(`Mode        : ${status.mode}`);
console.log(`Host        : ${status.host || '-'}`);
console.log(`Port        : ${status.port ?? '-'}`);
console.log(`Secure      : ${status.secure ? 'true (465/TLS)' : 'false (587/STARTTLS)'}`);
console.log(`User        : ${status.user || '-'}`);
console.log(`MAIL_FROM   : ${status.fromConfigured ? 'terisi' : 'belum diisi'}`);
console.log(`Dev log     : ${status.devLogEnabled ? 'aktif (hanya pengembangan)' : 'nonaktif'}`);

if (!status.configured) {
  console.log('\nSMTP belum dikonfigurasi. Isi MAIL_HOST, MAIL_USER, dan MAIL_PASS di backend/.env.');
  process.exit(1);
}

try {
  const result = await verifySmtpConnection();
  console.log(`\nHASIL: ${result.message}`);
  process.exit(0);
} catch (error) {
  console.error(`\nGAGAL: ${error.message}`);
  process.exit(1);
}
