/**
 * Uji unit keamanan mailer: status aman dan pesan error SMTP.
 * Tidak melakukan koneksi jaringan dan tidak membaca/menampilkan .env asli.
 *
 * Jalankan dari folder backend: npm run test:mailer
 */
const original = { ...process.env };
process.env.MAIL_HOST = 'smtp.example.test';
process.env.MAIL_PORT = '587';
process.env.MAIL_SECURE = 'false';
process.env.MAIL_USER = 'qa.user@example.test';
process.env.MAIL_PASS = 'secret-yang-tidak-boleh-muncul';
process.env.MAIL_FROM = 'Panambas <no-reply@example.test>';

const { smtpStatus, safeMailError } = await import('../src/utils/mailer.js');

let pass = 0;
let fail = 0;
function check(name, condition, detail = '') {
  if (condition) {
    pass += 1;
    console.log(`PASS  ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL  ${name}${detail ? ` -> ${detail}` : ''}`);
  }
}

const status = smtpStatus();
check('status mendeteksi SMTP terkonfigurasi', status.configured === true && status.mode === 'smtp');
check('user dimasker', status.user === 'q***@example.test', status.user);
check('password tidak pernah masuk status', !JSON.stringify(status).includes(process.env.MAIL_PASS));
check('host/port terbaca dari environment', status.host === 'smtp.example.test' && status.port === 587);

const auth = safeMailError({ code: 'EAUTH', message: '535 Username and Password not accepted' });
check('EAUTH memberi pesan App Password', /App Password/i.test(auth.message), auth.message);
check('EAUTH tidak menyertakan kredensial', !auth.message.includes(process.env.MAIL_PASS));
check('EAUTH berstatus 502', auth.status === 502);

const timeout = safeMailError({ code: 'ETIMEDOUT', message: 'Connect timeout' });
check('timeout dijelaskan', /timeout/i.test(timeout.message), timeout.message);
const refuse = safeMailError({ code: 'ECONNECTION', message: 'Connection refused' });
check('kesalahan koneksi dijelaskan', /terhubung/i.test(refuse.message), refuse.message);
const generic = safeMailError(new Error('kesalahan tak dikenal'));
check('error umum tetap aman', /Pengiriman email gagal/.test(generic.message), generic.message);

process.env = original;
console.log(`\n=== MAILER UNIT RESULT: ${pass} passed, ${fail} failed ===`);
process.exit(fail ? 1 : 0);
