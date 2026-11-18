import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultDevLogDir = path.join(__dirname, '..', '..', 'logs');
const isProduction = process.env.NODE_ENV === 'production';

let transporter = null;

function smtpConfigured() {
  return Boolean(process.env.MAIL_HOST && process.env.MAIL_USER && process.env.MAIL_PASS);
}

function maskEmail(value) {
  const text = String(value || '').trim();
  const at = text.indexOf('@');
  if (!text || at < 1) return text ? '***' : '';
  return `${text.slice(0, 1)}***${text.slice(at)}`;
}

/**
 * Status SMTP yang aman ditampilkan ke admin/UI.
 * Tidak pernah memuat password, App Password, atau isi MAIL_PASS.
 */
export function smtpStatus() {
  const configured = smtpConfigured();
  const devLogEnabled = !isProduction && String(process.env.MAIL_DEV_LOG || '').toLowerCase() === 'true';
  return {
    configured,
    mode: configured ? 'smtp' : devLogEnabled ? 'dev-log' : 'disabled',
    host: configured ? String(process.env.MAIL_HOST) : null,
    port: configured ? Number(process.env.MAIL_PORT || 587) : null,
    secure: String(process.env.MAIL_SECURE || '').toLowerCase() === 'true',
    user: configured ? maskEmail(process.env.MAIL_USER) : null,
    fromConfigured: Boolean(process.env.MAIL_FROM),
    devLogEnabled,
  };
}

/**
 * Terjemahkan kegagalan SMTP menjadi pesan aman berbahasa Indonesia.
 * Tidak pernah menyertakan kredensial atau respons mentah server email.
 */
export function safeMailError(error) {
  const code = String(error?.code || error?.responseCode || '');
  const raw = String(error?.message || '');
  let message = 'Pengiriman email gagal. Periksa konfigurasi SMTP dan koneksi internet server.';

  if (code === 'EAUTH' || /username and password not accepted|invalid login|authentication failed|535/i.test(raw)) {
    message = 'Gmail menolak autentikasi SMTP. Pastikan MAIL_USER adalah alamat Gmail dan MAIL_PASS berisi App Password 16 karakter, bukan password Gmail biasa. Aktifkan verifikasi 2 langkah lalu buat App Password baru.';
  } else if (code === 'ETIMEDOUT' || code === 'ESOCKET' || /timeout|timed out/i.test(raw)) {
    message = 'Koneksi ke server SMTP timeout. Periksa MAIL_HOST, MAIL_PORT, MAIL_SECURE, dan jaringan server.';
  } else if (code === 'ECONNECTION' || code === 'ECONNREFUSED' || /connect ECONN|connection refused/i.test(raw)) {
    message = 'Tidak dapat terhubung ke server SMTP. Periksa MAIL_HOST dan MAIL_PORT (587 dengan MAIL_SECURE=false atau 465 dengan MAIL_SECURE=true).';
  } else if (code === 'ENOTFOUND' || /getaddrinfo|dns/i.test(raw)) {
    message = 'Alamat server SMTP tidak ditemukan. Periksa kembali nilai MAIL_HOST.';
  }

  const safe = new Error(message);
  safe.status = 502;
  safe.code = code || undefined;
  return safe;
}

function getTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.MAIL_HOST,
    port: Number(process.env.MAIL_PORT || 587),
    secure: String(process.env.MAIL_SECURE || '').toLowerCase() === 'true',
    auth: {
      user: process.env.MAIL_USER,
      pass: process.env.MAIL_PASS,
    },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
  });
  return transporter;
}

/**
 * Periksa koneksi + autentikasi SMTP tanpa mengirim email dan tanpa membocorkan
 * kredensial. Dipakai endpoint admin dan skrip `npm run check:smtp`.
 */
export async function verifySmtpConnection() {
  if (!smtpConfigured()) {
    const error = new Error('SMTP belum dikonfigurasi. Isi MAIL_HOST, MAIL_USER, dan MAIL_PASS di backend/.env.');
    error.status = 503;
    throw error;
  }
  try {
    await getTransporter().verify();
    return { verified: true, message: 'Koneksi dan autentikasi SMTP berhasil.' };
  } catch (error) {
    throw safeMailError(error);
  }
}


function otpTemplate({ name, code, minutes }) {
  const safeName = String(name || 'Pengguna Panambas').replace(/[<>&]/g, '');
  const text = [
    `Halo ${safeName},`,
    '',
    'Kami menerima permintaan untuk mengatur ulang password akun Panambas Anda.',
    `Kode OTP Anda: ${code}`,
    `Kode ini berlaku selama ${minutes} menit dan hanya dapat digunakan satu kali.`,
    '',
    'Jangan berikan kode ini kepada siapa pun, termasuk pihak yang mengaku sebagai admin Panambas.',
    'Jika Anda tidak meminta reset password, abaikan email ini. Password Anda tidak akan berubah.',
    '',
    'Salam,',
    'Tim Panambas — Plant Decision Lab',
  ].join('\n');

  const html = `<!doctype html>
<html lang="id">
  <body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1f5f9;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
            <tr>
              <td style="background:#052e16;padding:24px 28px;">
                <p style="margin:0;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#86efac;font-weight:bold;">Panambas</p>
                <p style="margin:6px 0 0;font-size:20px;font-weight:bold;color:#ffffff;">Plant Decision Lab</p>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <p style="margin:0 0 12px;font-size:15px;">Halo <strong>${safeName}</strong>,</p>
                <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#334155;">
                  Kami menerima permintaan untuk mengatur ulang password akun Panambas Anda.
                  Masukkan kode OTP berikut pada halaman verifikasi:
                </p>
                <div style="margin:0 0 18px;padding:18px;border-radius:12px;background:#f0fdf4;border:1px solid #bbf7d0;text-align:center;">
                  <p style="margin:0 0 6px;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#15803d;font-weight:bold;">Kode OTP</p>
                  <p style="margin:0;font-size:34px;letter-spacing:10px;font-weight:bold;color:#14532d;">${code}</p>
                </div>
                <p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#334155;">
                  Kode ini berlaku selama <strong>${minutes} menit</strong> dan hanya dapat digunakan satu kali.
                </p>
                <p style="margin:0 0 18px;padding:12px 14px;border-radius:10px;background:#fff7ed;border:1px solid #fed7aa;font-size:13px;line-height:1.6;color:#9a3412;">
                  Jangan berikan kode ini kepada siapa pun, termasuk pihak yang mengaku sebagai admin Panambas.
                </p>
                <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">
                  Jika Anda tidak meminta reset password, abaikan email ini. Password Anda tidak akan berubah.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;">
                <p style="margin:0;font-size:11px;color:#94a3b8;line-height:1.5;">
                  Email otomatis dari Panambas. Mohon tidak membalas email ini.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject: 'Kode OTP Reset Password Panambas', text, html };
}

/**
 * Kirim OTP. Pada produksi wajib memakai SMTP. Pada pengembangan, bila
 * MAIL_DEV_LOG=true dan SMTP belum diisi, email ditulis ke logs/mail-dev.log
 * agar alur dapat diuji tanpa kredensial. File ini TIDAK boleh dipakai di produksi
 * dan tidak pernah berisi OTP pada log server produksi.
 */
export async function sendPasswordOtp({ to, name, code, minutes = 10 }) {
  const message = otpTemplate({ name, code, minutes });
  const from = process.env.MAIL_FROM || process.env.MAIL_USER || 'Panambas <no-reply@panambas.local>';

  if (smtpConfigured()) {
    try {
      await getTransporter().sendMail({
        from,
        to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
    } catch (error) {
      throw safeMailError(error);
    }
    return { mode: 'smtp' };
  }

  const devLogEnabled = !isProduction && String(process.env.MAIL_DEV_LOG || '').toLowerCase() === 'true';
  if (devLogEnabled) {
    const dir = process.env.MAIL_DEV_DIR || defaultDevLogDir;
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'mail-dev.log');
    const entry = {
      sentAt: new Date().toISOString(),
      mode: 'dev-log',
      from,
      to,
      subject: message.subject,
      code,
      text: message.text,
    };
    fs.appendFileSync(file, `${JSON.stringify(entry)}\n`, 'utf8');
    return { mode: 'dev-log', file };
  }

  const error = new Error('Layanan email belum dikonfigurasi. Hubungi administrator.');
  error.status = 503;
  throw error;
}
