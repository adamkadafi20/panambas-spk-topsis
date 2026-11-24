# Panambas — Plant Decision Lab

Sistem Pendukung Keputusan (SPK) pemilihan tanaman hias indoor menggunakan metode **TOPSIS** berbasis website. Pelanggan mengisi preferensi ruangan, sistem memberi ranking tanaman yang paling sesuai; admin mengelola tanaman, kriteria, bobot, matriks keputusan, dan laporan.

| | |
| --- | --- |
| Frontend | React 18 + Vite + Tailwind CSS + React Router + Lucide |
| Backend | Node.js + Express + JWT + bcrypt + multer + Nodemailer |
| Database | MySQL/MariaDB (`panambas_spk`) |
| Hosting lokal | **http://localhost:4000** (frontend produksi + API) |
| Autentikasi | Login universal, registrasi pelanggan, avatar, ubah password terverifikasi, lupa password via OTP email |
| Penyimpanan | Lokal `backend/uploads` atau Vercel Blob (produksi) |
| Data | 8 tanaman seed · 8 kriteria · bobot 100% · akun admin + pelanggan terdaftar |

---

## Mulai Cepat

Prasyarat: Node.js ≥ 20, XAMPP MySQL, Chrome/Edge.

```powershell
# 1. Dari root proyek
cd C:\xampp\htdocs\panambas

# 2. Sekali saja: siapkan database (lihat bagian Setup)
#    seed bersifat opsional dan DESTRUKTIF — jangan jalankan pada data produksi
cd backend
npm install
# npm run seed   # hanya untuk instalasi lokal baru
cd ..

# 3. Jalankan semuanya (MySQL + backend + browser)
.\start-panambas.bat
```

Aplikasi terbuka di **http://localhost:4000**.

### Login & Registrasi

- Semua pengguna memakai satu halaman login di `/login`; tidak ada akun demo atau pilihan role di antarmuka.
- Pelanggan baru dapat mendaftar sendiri melalui `/register` (nama lengkap, email, password, konfirmasi password). Role akun baru selalu `customer`.
- Password minimal 8 karakter dan harus mengandung huruf serta angka. Password disimpan sebagai hash bcrypt.
- Admin dan pelanggan diarahkan otomatis ke dashboard sesuai role yang diverifikasi backend.
- **Lupa password** tersedia di `/lupa-password`: email → OTP 6 digit → password baru. OTP dikirim via email (Gmail App Password) dan hanya dapat dipakai sekali.
- **Ubah password** di halaman Profil wajib mengisi password sebelumnya; server memverifikasinya dan menonaktifkan sesi lama.
- **Avatar** dapat diunggah, diganti, dan dihapus dari halaman Profil (JPEG/PNG/WebP, maksimal 2 MB).
- Kredensial admin tidak dicantumkan di dokumentasi. Ganti password admin melalui halaman **Profil → Ubah password** sebelum produksi.

---

## Cara Cek Tampilan Tanpa AI / Saat Kuota Habis

Tampilan dapat diperiksa **sepenuhnya secara lokal**, tanpa memanggil AI:

### A. Cek manual (paling cepat)

```powershell
.\start-panambas.bat
```

Browser terbuka otomatis di `http://localhost:4000`. Login memakai akun yang terdaftar; pelanggan baru dapat mendaftar di `/register`.

### B. Cek otomatis + screenshot semua halaman

```powershell
.\check-ui.bat
```

Perintah ini:

1. Menyalakan MySQL & backend bila belum hidup.
2. Login sebagai pelanggan dan admin.
3. Membuka 18 halaman utama, memeriksa error console/network dan overflow mobile.
4. Menyimpan screenshot ke `tools/screenshots/`.
5. Membuka folder hasil di Explorer dan menulis `ui-check-result.json`.

Screenshot terakhir tersimpan di:

```
tools/screenshots/
├─ 01-login.png
├─ 02-pelanggan-beranda.png
├─ 03-pelanggan-katalog.png
├─ 04-pelanggan-detail-tanaman.png
├─ 05-pelanggan-konsultasi.png
├─ 06-pelanggan-riwayat.png
├─ 07-pelanggan-favorit.png
├─ 08-pelanggan-panduan.png
├─ 09-pelanggan-perbandingan.png
├─ 10-pelanggan-profil.png
├─ 11-pelanggan-hasil-topsis.png
├─ 12-pelanggan-katalog-mobile.png
├─ 13-admin-dashboard.png
├─ 14-admin-data-tanaman.png
├─ 15-admin-kriteria-bobot.png
├─ 16-admin-matriks.png
├─ 17-admin-analitik.png
├─ 18-admin-profil.png
└─ ui-check-result.json
```

### C. Regresi lengkap

```powershell
# API regresi modul (27 kasus)
powershell -ExecutionPolicy Bypass -File .\tools\api-test.ps1

# UI regresi modul (26 alur)
cd .\tools\ui-test
npm install   # sekali saja
node ui-test.js

# UI autentikasi: login, registrasi, profil, avatar, OTP, role guard (24 alur)
node auth-test.js

HEAD
# Opsional: arahkan uji ke instance lain (default http://localhost:4000)
$env:PANAMBAS_BASE_URL='http://localhost:4010'; node auth-test.js

# Unit helper detail TOPSIS (33 kasus)
cd ..\..\frontend
npm run test:detail
2780454 (Finalize Panambas TOPSIS and production features)
```

Uji backend (tanpa seed/reset):

```powershell
cd .\backend
npm run test:auth     # 60 kasus auth, password, avatar, OTP (salah/kedaluwarsa/terpakai)
npm run test:topsis   # 36 kasus perhitungan + detail snapshot
npm run test:snapshot # 479 kasus integritas angka dari snapshot konsultasi nyata
npm run test:mailer   # 10 kasus keamanan status/error SMTP
npm run check:smtp    # cek koneksi/autentikasi SMTP (tanpa mengirim email, tanpa membocorkan kredensial)
npm run test:gmail    # kirim 1 email OTP tes ke MAIL_USER via SMTP (kode tidak dicetak)
```

> `tools/api-test.ps1` dan `ui-test.js` kini memakai akun QA terisolasi (`qa.*@panambas.test`) dan menghapusnya otomatis (beserta konsultasi/rekomendasi/log via cascade) sehingga data pelanggan lama tidak tersentuh. `auth-test.js` menguji autentikasi tanpa membuat konsultasi.

> Tips saat kuota AI habis: cukup jalankan `check-ui.bat`, buka screenshot yang relevan, lalu lanjutkan pekerjaan dari status di `IMPLEMENTATION_PLAN.md`. Tidak perlu membuka ulang seluruh percakapan.

Distribusi dokumen + source (tanpa `node_modules`, `.env`, dan screenshot) tersedia sebagai `panambas-source.zip` di root proyek.

---

## Fitur (12 Modul)

**Pelanggan**

1. Login universal, registrasi pelanggan, profil, avatar, ubah password terverifikasi, dan lupa password via OTP.
2. Beranda ringkasan.
3. Katalog + pencarian/filter/detail.
4. Konsultasi wizard 4 langkah.
5. Hasil TOPSIS + 4 tabel transparansi + detail perhitungan 7 tahap.
6. Riwayat konsultasi (snapshot).
7. Favorit.
8. Panduan perawatan.
9. Perbandingan 2–4 tanaman.

**Admin**

10. Dashboard statistik & tren.
11. CRUD tanaman + upload foto.
12. Kriteria & bobot (validasi total 100%).
13. Matriks keputusan 8×8 (skor 1–5).
14. Analitik, filter periode, ekspor CSV.

Detail perilaku: `MODULE_SPEC.md`.

---

## Struktur Proyek

```
panambas/
├─ backend/                 # Express API + seed + upload
│  ├─ api/index.js          # entry Vercel Functions
│  ├─ src/app.js            # aplikasi API murni
│  ├─ src/server.js         # listen + static frontend lokal
│  ├─ src/routes/           # auth, passwordReset, plants, criteria, matrix,
│  │                        # consultations, favorites, analytics, uploads
│  ├─ src/utils/topsis.js   # mesin TOPSIS deterministik + detail
│  ├─ src/utils/            # imageStorage, mailer, publicUser
│  └─ src/db/               # schema.sql, seed.js, migrate.js, migrations/
├─ frontend/                # React + Vite + Tailwind
│  ├─ src/pages/            # customer/*, admin/*, Login, Register,
│  │                        # ForgotPassword, Profile, NotFound
│  ├─ src/components/       # layout + UI reusable + Avatar
│  ├─ src/lib/              # api client, constants, format, topsisDetail
│  └─ dist/                 # build produksi (disajikan backend)
├─ docs/                    # laporan pembelajaran, deployment, ngrok
├─ tools/
│  ├─ api-test.ps1
│  ├─ ui-test/              # ui-test.js, auth-test.js, screenshot.js
│  └─ screenshots/          # hasil cek tampilan
├─ start-panambas.bat
├─ check-ui.bat
├─ stop-panambas.bat
└─ *.md                     # dokumentasi SOT
```

---

## Setup Database (sekali saja)

Jalankan MySQL XAMPP, lalu:

```sql
CREATE DATABASE IF NOT EXISTS panambas_spk
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'panambas'@'localhost' IDENTIFIED BY '<password-db-anda>';
GRANT ALL PRIVILEGES ON panambas_spk.* TO 'panambas'@'localhost';
FLUSH PRIVILEGES;
```

Lalu:

```powershell
cd backend
Copy-Item .env.example .env
# edit .env: isi DB_PASSWORD, JWT_SECRET, dan CLIENT_ORIGIN
npm install
npm run migrate   # NON-DESTRUKTIF: menerapkan migrasi yang belum ada
# npm run seed    # opsional, hanya untuk instalasi lokal baru
```

`npm run seed` bersifat **destruktif**: menghapus tabel lama dan mengisi data awal (8 tanaman, 8 kriteria, akun, konsultasi, favorit). **Jangan jalankan pada database yang datanya ingin dipertahankan.** Gunakan `npm run migrate` untuk database yang sudah berisi data.

### Environment Variable

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `DB_HOST` | Ya | Host MySQL/MariaDB/cloud; wajib dari environment, tanpa default hardcoded |
| `DB_PORT` | Ya | Port MySQL, mis. `3306` lokal / `4000` TiDB Cloud |
| `DB_USER` | Ya | User database |
| `DB_PASSWORD` | Ya | Password database (jangan di-commit) |
| `DB_NAME` | Ya | Nama database, mis. `panambas_spk` |
| `DB_SSL` | Produksi | `true` untuk koneksi TLS ke MySQL terkelola |
| `DB_SSL_REJECT_UNAUTHORIZED` | Produksi | `false` hanya bila penyedia memakai certificate self-signed |
| `DB_SSL_CA` | Produksi | PEM CA inline, bukan path file di Vercel |
| `DB_SSL_VERIFY_IDENTITY` | Produksi | `true` untuk verifikasi hostname |
| `DB_POOL_LIMIT` | Disarankan | `3` di Vercel; default 10 lokal |
| `PORT` | Tidak | Port API lokal, default `4000` (diabaikan Vercel) |
| `JWT_SECRET` | Ya | Secret penandatangan JWT; wajib diisi di semua lingkungan |
| `CORS_ORIGIN` | Produksi | Origin frontend yang diizinkan (alias `CLIENT_ORIGIN`), pisahkan dengan koma |
| `CLIENT_ORIGIN` | Produksi | Nama lama untuk origin yang diizinkan; tetap didukung |
| `NODE_ENV` | Produksi | Set `production` di Vercel |
| `STORAGE_DRIVER` | Produksi | `vercel-blob` di Vercel; `local` hanya untuk lokal |
| `CATALOG_BLOB_STORE_ID` / `AVATAR_BLOB_STORE_ID` | Produksi | Id dua store Blob (public untuk katalog, private untuk avatar); OIDC di Vercel |
| `CATALOG_BLOB_READ_WRITE_TOKEN` / `AVATAR_BLOB_READ_WRITE_TOKEN` | Alternatif | Token statis per store bila tidak memakai OIDC; keduanya wajib berbeda |
| `BLOB_READ_WRITE_TOKEN` | Kompatibilitas | Fallback katalog saja; jangan dipakai untuk avatar |
| `BLOB_AVATAR_ACCESS` | Produksi | Default `private`; avatar dibaca lewat `/api/uploads/avatar/:id` ber-auth |
| `MAIL_HOST` / `MAIL_PORT` | OTP | Gmail `smtp.gmail.com` / `587` (STARTTLS) atau `465` (`MAIL_SECURE=true`) |
| `MAIL_SECURE` | OTP | `false` untuk 587, `true` untuk 465 |
| `MAIL_USER` / `MAIL_PASS` | OTP | Email Gmail + **App Password 16 karakter** (bukan password akun) |
| `MAIL_FROM` | OTP | Nama + email pengirim, mis. `Panambas <no-reply@...>` |
| `MAIL_DEV_LOG` | Lokal | `true` hanya untuk pengembangan; menulis OTP ke `backend/logs/mail-dev.log`, tidak aktif di produksi |
| `OTP_TTL_MINUTES` | Tidak | Masa berlaku OTP 5–10 menit (default 10) |
| `OTP_MAX_ATTEMPTS` | Tidak | Percobaan OTP 3–10 (default 5) |
| `VITE_API_BASE_URL` | Frontend | Hanya bila API dipisah dari frontend; jangan isi rahasia |

Generate secret yang kuat, misalnya:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Jangan pernah menaruh `.env`, password database, App Password, token Blob, atau `JWT_SECRET` di repositori/frontend. Variabel `VITE_*` terlihat oleh browser.

---

## Mode Pengembangan

```powershell
# Terminal 1 — API
cd backend
npm run dev

# Terminal 2 — Vite
cd frontend
npm run dev      # http://localhost:5173
```

Vite mem-proxy `/api` dan `/uploads` ke `http://localhost:4000`.

Build produksi:

```powershell
cd frontend
npm run build
# backend otomatis menyajikan frontend/dist di http://localhost:4000
```

---

## Deployment (persiapan, belum dijalankan)

- **Vercel**: frontend root `frontend` (build `npm run build`, output `dist`, SPA rewrite) dan backend sebagai Vercel Functions melalui `backend/api/index.js`. Database wajib MySQL eksternal dengan TLS, bukan XAMPP lokal.
- **Penyimpanan produksi**: set `STORAGE_DRIVER=vercel-blob` dan sambungkan dua Blob store ke project backend — public untuk katalog, private untuk avatar. Filesystem Vercel tidak persisten. URL avatar privat tidak pernah dikirim ke browser; frontend memuatnya lewat endpoint `/api/uploads/avatar/:id` ber-auth.
- **Email OTP**: set Gmail App Password pada environment Vercel; jangan aktifkan `MAIL_DEV_LOG` di produksi.
- **Jangan jalankan seed** di produksi. Backup database, lalu jalankan migrasi non-destruktif.
- Panduan lengkap: `docs/DEPLOYMENT_VERCEL.md`.
- **Demo sementara via ngrok**: `ngrok http 4000`, lindungi dengan Basic Auth/Google OAuth, jangan pernah membuka port MySQL 3306. Panduan: `docs/NGROK_DEMO.md`. Authtoken tidak boleh di-commit.

Status: konfigurasi dan dokumen siap, tetapi belum ada URL Vercel/ngrok nyata dan kredensial produksi belum tersedia. Jangan mengklaim deploy berhasil sebelum diuji.

---

## Dokumentasi SOT

| Dokumen | Isi |
| --- | --- |
| `SOT.md` | Visi, ruang lingkup, aturan bisnis, kriteria, TOPSIS, acceptance |
| `DESIGN_SYSTEM.md` | Warna, tipografi, spacing, komponen, aturan UI |
| `MODULE_SPEC.md` | Spesifikasi rinci 12 modul |
| `DATA_MODEL.md` | Tabel, relasi, snapshot perhitungan |
| `ROUTES.md` | Route frontend & kontrak API |
| `IMPLEMENTATION_PLAN.md` | Urutan, status, bukti uji, troubleshooting |
| `docs/LAPORAN_PEMBELAJARAN_PANAMBAS.md` | Laporan pembelajaran lengkap BAB I–X + lampiran (versi `.docx` dan `.pdf` tersedia di folder yang sama) |
| `docs/DEPLOYMENT_VERCEL.md` | Langkah deploy Vercel + MySQL + Blob + email |
| `docs/NGROK_DEMO.md` | Demo sementara via ngrok + keamanan |
| `AGENTS.md` | Kontrak kerja AI/developer |
| `EXECUTION_PROMPT.md` | Prompt siap pakai untuk memulai/melanjutkan |

Hierarki: `SOT.md` → `DATA_MODEL.md` → `ROUTES.md` → `MODULE_SPEC.md` → `DESIGN_SYSTEM.md` → `IMPLEMENTATION_PLAN.md`.

---

## Troubleshooting

| Gejala | Penyebab umum | Solusi |
| --- | --- | --- |
| `HEALTH-FAIL` / API tidak jalan | Backend/MySQL mati | `.\start-panambas.bat` |
| `ECONNREFUSED 3306` | MySQL belum hidup | Start MySQL XAMPP / jalankan launcher |
| `Access denied for user 'panambas'` | User/password DB beda | Sesuaikan `backend/.env` |
| Halaman login tapi data kosong | Database baru belum dimigrasi/diisi | `cd backend; npm run migrate`; seed hanya untuk instalasi baru |
| Perubahan tidak terlihat | `dist/` belum di-build | `cd frontend; npm run build` |
| Port 4000 dipakai proses lain | Instance lama masih hidup | `.\stop-panambas.bat` lalu start lagi |
| Screenshot gagal | Chrome/Edge tidak ada | Install Chrome atau ubah `BROWSER_CANDIDATES` di `tools/ui-test/screenshot.js` |
| UI test gagal login | Data/akun uji tidak tersedia | Periksa database; jangan seed database berisi data pengguna |
| OTP tidak terkirim | Kredensial SMTP belum diisi atau App Password ditolak | Isi `MAIL_*`; jalankan `cd backend; npm run check:smtp` lalu `npm run test:gmail`, atau buka `GET /api/mail/health` sebagai admin; untuk lokal set `MAIL_DEV_LOG=true` dan cek `backend/logs/mail-dev.log` |

Log backend: `backend/logs/api.out.log` dan `backend/logs/api.err.log`.

---

## Lisensi

Proyek akademik. Data dan gambar tanaman digunakan untuk keperluan demonstrasi.
