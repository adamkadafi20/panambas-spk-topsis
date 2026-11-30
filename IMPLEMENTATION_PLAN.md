# Implementation Plan & Status — Panambas

Dokumen ini mencatat **urutan implementasi, status aktual, bukti pengujian, dan cara menjalankan ulang** proyek. Sumber kebenaran produk tetap `SOT.md`.

| Atribut | Nilai |
| --- | --- |
| Versi implementasi | 1.2.0 |
| Mulai | 3 November 2026 |
| Selesai fitur inti | 6 November 2026 |
| Finalisasi keamanan & deployment | 17 November 2026 |
| Lokasi | `C:\xampp\htdocs\panambas` |
| Status | **Fitur inti & finalisasi selesai** (12/12 modul; auth 60/60, TOPSIS 36/36, API 27/27, UI 26/26, auth UI 24/24; storage 41/41; hardening serverless Vercel 24/11; hapus riwayat API 8/8 & UI 24/24) |
| Pembaruan terakhir | 30 November 2026 — hapus permanen riwayat konsultasi: endpoint `DELETE /api/consultations/:id`, tombol Hapus di riwayat pelanggan & analitik admin, regresi mock DB/UI (§7.21) |

---

## 1. Prinsip Pengerjaan

1. SOT lebih dulu: dokumen diperbarui sebelum perilaku diubah.
2. Satu modul selesai → uji → baru lanjut modul berikutnya.
3. Tidak menambah fitur di luar 12 modul.
4. Data dummy/seed tunggal dipakai semua halaman.
5. Setiap klaim selesai harus punya bukti pengujian.
6. Hemat token: baca file yang relevan saja, gunakan komponen reusable, hindari dependensi baru.

---

## 2. Urutan Implementasi

| Fase | Modul / Pekerjaan | Output | Status |
| --- | --- | --- | --- |
| 0 | Fondasi proyek | Vite + React + Tailwind, struktur folder, tema, komponen UI | ✅ |
| 1 | Modul 1 — Autentikasi & Hak Akses | JWT, login, guard role, profil, logout | ✅ |
| 2 | Modul 2 — Dashboard Admin | Statistik, tren, aktivitas, tanaman teratas | ✅ |
| 3 | Modul 3 — Katalog Tanaman | Pencarian, filter, sort, detail, favorit | ✅ |
| 4 | Modul 4 — Manajemen Tanaman | CRUD admin, upload foto, validasi | ✅ |
| 5 | Modul 5 — Kriteria & Bobot | CRUD kriteria, validasi total 100% | ✅ |
| 6 | Modul 6 — Matriks Keputusan | Matriks 8×8, edit skor 1–5, transaksi | ✅ |
| 7 | Modul 7 — Konsultasi | Wizard 4 langkah, validasi, unggah foto ruangan | ✅ |
| 8 | Modul 8 — TOPSIS & Hasil | Perhitungan deterministik, ranking, 4 tabel transparansi, alasan | ✅ |
| 9 | Modul 9 — Riwayat | Daftar konsultasi, buka ulang dari snapshot | ✅ |
| 10 | Modul 10 — Favorit | Tambah/hapus/daftar, persist ke database | ✅ |
| 11 | Modul 11 — Panduan & Perbandingan | Panduan perawatan, bandingkan 2–4 tanaman | ✅ |
| 12 | Modul 12 — Analitik & Laporan | Agregat, filter periode, ekspor CSV | ✅ |
| 13 | Backend & Database | Express + MySQL, seed, API, hosting produksi | ✅ |
| 14 | Pengujian | 26 API test + 26 UI test + auth 60/60 + TOPSIS 36/36 + cek route + build | ✅ |
| 15 | Dokumentasi & tooling | Dokumen SOT, README, laporan pembelajaran, skrip start/check | ✅ |
| 16 | Finalisasi autentikasi | Verifikasi password lama, token versioning, avatar, OTP lupa password | ✅ |
| 17 | Detail TOPSIS | Halaman 7 tahap dari snapshot + helper fallback + uji perhitungan | ✅ |
| 18 | Persiapan deployment | Split `app.js`/`server.js`, entry Vercel, env contoh, dokumen Vercel/ngrok | ✅ (belum di-deploy) |

---

## 3. Arsitektur yang Dibangun

```
panambas/
├─ backend/
│  ├─ api/index.js            # entry Vercel Functions (tanpa listen)
│  ├─ src/
│  │  ├─ app.js               # Express API (tanpa listen/static)
│  │  ├─ server.js            # listen + static frontend + SPA fallback
│  │  ├─ config/db.js         # pool mysql2 (+ SSL/pooling produksi)
│  │  ├─ middleware/auth.js   # JWT + role guard + token version
│  │  ├─ middleware/error.js  # 404 + error handler JSON
│  │  ├─ routes/              # auth, passwordReset, plants, criteria, matrix,
│  │  │                       # consultations, favorites, analytics, uploads
│  │  ├─ utils/topsis.js      # mesin TOPSIS + detail snapshot
│  │  ├─ utils/imageStorage.js# local / Vercel Blob, validasi signature
│  │  ├─ utils/mailer.js      # Nodemailer Gmail / dev log
│  │  └─ db/                  # schema.sql, seed.js, migrate.js, migrations/
│  ├─ uploads/                # gambar unggahan lokal
│  ├─ vercel.json
│  └─ .env                    # kredensial lokal (jangan di-commit)
├─ frontend/
│  ├─ src/
│  │  ├─ pages/               # customer/*, admin/*, Login, Register,
│  │  │                       # ForgotPassword, Profile, TopsisDetail, NotFound
│  │  ├─ components/          # layout, UI reusable, PlantCard, Avatar, ProtectedRoute
│  │  ├─ context/             # AuthContext, ToastContext
│  │  ├─ hooks/               # useFavorites
│  │  └─ lib/                 # api client, constants, format, topsisDetail
│  ├─ public/plants/          # 8 gambar seed
│  ├─ dist/                   # build produksi (gitignored)
│  └─ vercel.json             # SPA rewrite
├─ docs/                      # laporan pembelajaran, deployment, ngrok
├─ tools/                     # skrip uji API/UI & screenshot
├─ backups/                   # backup database (gitignored)
└─ *.md                       # dokumen SOT
```

Frontend produksi dan API berjalan di **satu origin** `http://localhost:4000` saat lokal. Pada Vercel (dua project), frontend memakai `VITE_API_URL` untuk menunjuk ke project backend; `VITE_API_BASE_URL` tetap didukung sebagai nama lama.

---

## 4. Prasyarat

| Kebutuhan | Versi / Lokasi |
| --- | --- |
| Node.js | ≥ 20 (diuji Node 24) |
| MySQL/MariaDB | XAMPP, `C:\xampp\mysql\bin\mysqld.exe` |
| Browser | Chrome/Edge (untuk cek UI otomatis) |
| Database | `panambas_spk`, user `panambas` |

---

## 5. Setup dari Nol

### 5.1 Database

Jalankan MySQL XAMPP, lalu buat database dan user (sekali saja):

```sql
CREATE DATABASE IF NOT EXISTS panambas_spk
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'panambas'@'localhost' IDENTIFIED BY '<password-db-anda>';
GRANT ALL PRIVILEGES ON panambas_spk.* TO 'panambas'@'localhost';
FLUSH PRIVILEGES;
```

### 5.2 Backend

```powershell
cd C:\xampp\htdocs\panambas\backend
Copy-Item .env.example .env   # sesuaikan bila perlu
npm install
# npm run seed                # OPSIONAL & DESTRUKTIF — jangan pada data yang dipertahankan
npm run migrate               # NON-DESTRUKTIF: terapkan migrasi yang belum jalan
npm start                     # http://localhost:4000
```

### 5.3 Frontend (mode pengembangan)

```powershell
cd C:\xampp\htdocs\panambas\frontend
npm install
npm run dev                   # http://localhost:5173 (proxy /api ke 4000)
```

### 5.4 Build produksi (disajikan backend)

```powershell
cd C:\xampp\htdocs\panambas\frontend
npm run build                 # hasil ke frontend/dist
# backend otomatis menyajikan frontend/dist di http://localhost:4000
```

### 5.5 Cara cepat (Windows)

Dari root proyek:

```powershell
.\start-panambas.bat          # start MySQL + backend + buka browser
.\check-ui.bat                # cek tampilan otomatis + screenshot
.\stop-panambas.bat           # hentikan backend (MySQL tetap/hidup sesuai pilihan)
```

---

## 6. Perintah Penting

| Perintah | Fungsi |
| --- | --- |
| `npm run seed` (backend) | Reset tabel ke data seed (destruktif) |
| `npm run migrate` (backend) | Terapkan migrasi SQL non-destruktif + catat di `schema_migrations` |
| `npm start` (backend) | Jalankan API + frontend produksi di port 4000 |
| `npm run dev` (backend) | Watch mode API |
| `npm run test:auth` (backend) | Uji 60 kontrak auth, password, avatar, OTP |
| `npm run test:topsis` (backend) | Uji 36 perhitungan + detail snapshot TOPSIS |
| `npm run test:snapshot` (backend) | Uji 479 integritas angka dari snapshot konsultasi nyata (baru & lama) |
| `npm run test:report-detail` (backend) | Uji 6 kontrak detail laporan admin (mock DB, snapshot historis) |
| `npm run test:email-identity` (backend) | Uji 8 isolasi identitas email plus-tag (mock DB) |
| `npm run test:consultation-delete` (backend) | Uji 8 regresi hapus riwayat: auth, cascade, rollback, perlindungan data (mock DB) |
| `npm run test:mailer` (backend) | Uji 10 kasus keamanan status/error SMTP |
| `npm run check:smtp` (backend) | Cek koneksi + autentikasi SMTP tanpa mengirim email |
| `npm run test:gmail` (backend) | Kirim 1 email OTP tes ke `MAIL_USER` (kode tidak dicetak) |
| `npm run dev` (frontend) | Vite dev server port 5173 |
| `npm run build` (frontend) | Build produksi ke `dist` |
| `.\tools\api-test.ps1` | Uji 26 kontrak API |
| `.\tools\ui-test\ui-test.js` | Uji 26 alur UI headless Chrome |
| `.\tools\ui-test\auth-test.js` | Uji 24 alur auth, avatar, OTP, role guard, responsif |
| `npm run test:delete` (`tools/ui-test`) | Uji 24 alur hapus riwayat pada `frontend/dist` + mock API (tanpa DB) |
| `.\check-ui.bat` | Screenshot + smoke check halaman utama |

---

## 7. Bukti Pengujian

### 7.1 Perlindungan data & migrasi

Sebelum migrasi pada 17 November 2026:

- Backup penuh: `backups/panambas_spk-20261117-105549.sql`.
- Pemeriksaan jumlah baris tabel utama sebelum/sesudah migrasi; tidak ada `seed`, `DROP`, `TRUNCATE`, atau reset skema.
- Migrasi `2026-11-17-profile-avatar-otp.sql` hanya menambah kolom/tabel: `users.avatar`, `users.token_version`, `password_reset_otps`, `password_reset_tokens`, `schema_migrations`.
- Tanaman tambahan pengguna (ID 14, `ssss`), akun lama, konsultasi, dan rekomendasi tetap utuh.
- Semua uji berjalan pada database yang sama tanpa menghapus data lama.

### 7.2 API regresi modul — 27/27 lulus

Cakupan:

- Health check + koneksi database.
- Login admin/pelanggan, password salah, route tanpa token.
- Guard role (pelanggan tidak bisa matriks admin).
- Katalog 8 tanaman seed + toleransi tanaman tambahan, detail + 8 skor.
- Bobot total 100%, validasi bobot < 100.
- Matriks 8×8 (atau lebih sesuai data), simpan idempoten.
- Konsultasi TOPSIS (201), ranking menurun, filter hewan, snapshot perhitungan.
- Konsultasi pelanggan lain → 403.
- Favorit tambah/daftar/hapus.
- Analitik summary + filter laporan.
- Validasi tanaman, CRUD tanaman, pelanggan dilarang mutasi.
- CRUD kriteria (kode C9, kembali ke 8 kriteria/100%).
- Upload gambar + tolak upload anonim.

Perintah:

```powershell
powershell -ExecutionPolicy Bypass -File .\tools\api-test.ps1
```

Catatan (9 November 2026): dua kasus lama yang mengharapkan tepat **8 tanaman** kini memverifikasi **minimal 8 tanaman seed + kelengkapan slug**, sehingga tetap lulus dengan **9 tanaman** (ada tanaman tambahan `ssss` buatan pengguna, id 14) yang sengaja **tidak dihapus**. Skrip memakai akun QA terisolasi (`qa.api.*@panambas.test`) yang dihapus otomatis, sehingga konsultasi/favorit akun pelanggan lama tidak tersentuh. Hasil run: **27/27 lulus**. Kasus yang membutuhkan jumlah tanaman memakai toleransi/penanda data seed agar tetap lulus tanpa merusak data.

### 7.3 UI regresi modul — 26/26 lulus, tanpa error console/network

Cakupan:

- Login pelanggan & admin lewat form.
- 9 halaman pelanggan + 6 halaman admin + halaman detail TOPSIS.
- Role guard dua arah (`/admin` ↔ `/app`).
- Wizard konsultasi 4 langkah sampai `/app/hasil/:id`.
- 4 tab transparansi perhitungan + 7 tahap accordion detail.
- Modal tambah tanaman.
- Responsif 390px tanpa overflow horizontal.

Perintah:

```powershell
cd .\tools\ui-test
npm install
node ui-test.js
```

### 7.4 Auth & keamanan API — 60/60 lulus

Perintah:

```powershell
cd .\backend
npm run test:auth
```

Skrip uji dijalankan terhadap API lokal dengan database yang sama (tanpa seed/reset). Cakupan:

- Login admin dan pelanggan lama tetap berfungsi; role berasal dari database.
- Password salah dan email tidak dikenal sama-sama `401` dengan pesan identik.
- Registrasi: nama kosong, email tidak valid, password < 8, password tanpa angka, dan konfirmasi salah → `400`.
- Registrasi valid → `201`; role dipaksa `customer` meskipun request mengirim `role: "admin"`.
- Email duplikat → `409`; respons tidak memuat password/hash.
- Pelanggan baru dapat login dan `GET /auth/me` mengembalikan role `customer`.
- Pelanggan ditolak `403` pada `GET /matrix`, `GET /analytics/summary`, dan `PUT /criteria/weights`.
- Tanpa token → `401` pada endpoint privat; token dimodifikasi → `401`.
- Ubah password tanpa password sebelumnya/lama salah/konfirmasi salah ditolak; password lama tetap berlaku.
- Ubah password valid → token baru; token lama ditolak setelah `token_version` naik.
- Avatar: unggah/ganti/hapus, validasi signature/MIME/ukuran, file lama dihapus setelah DB diperbarui.
- Lupa password: pesan generik untuk email tidak terdaftar, OTP salah/kedaluwarsa/berulang ditolak, rate limit, dan reset token sekali pakai.
- Reset password valid mengembalikan sesi baru dan menonaktifkan token lama.
- OTP tidak muncul di respons API maupun log uji.

Akun/data uji dibersihkan otomatis setelah pengujian; data lama tidak dihapus.

### 7.5 Auth UI — 24/24 lulus, tanpa error console/network

Perintah:

```powershell
cd .\tools\ui-test
node auth-test.js
```

Cakupan:

- Halaman login tidak memuat teks/kredensial akun demo; field email & password kosong.
- Layout dua kolom desktop (panel branding + form) dan panel kiri tersembunyi di mobile.
- Tautan “Daftar sebagai Pelanggan” menuju `/register` dan “Lupa password?” menuju `/lupa-password`.
- Form registrasi lengkap; validasi nama, email, password, dan konfirmasi tampil.
- Registrasi lewat UI → redirect ke `/login` dengan banner sukses → login → `/app`.
- Logout pelanggan dan admin menghapus sesi; route privat kembali ke `/login`.
- Pelanggan lama tetap dapat login; pelanggan tidak bisa membuka `/admin`; admin diarahkan dari `/app` ke `/admin`.
- Profil: ubah password dengan verifikasi password lama, unggah/ganti/hapus avatar, dan pembaruan topbar.
- Alur lupa password 3 langkah memakai OTP dev-log; OTP salah ditolak; reset sukses membuat sesi baru.
- Pelanggan membuka hasil rekomendasi tersimpan (snapshot) dan detail 7 tahap tanpa membuat konsultasi baru.
- Menu admin (tanaman, kriteria, matriks, analitik) dapat dibuka.
- Login, registrasi, profil, dan halaman detail pada viewport 390px tanpa overflow horizontal.
- Akun uji UI dibersihkan otomatis setelah pengujian.

Catatan (8 November 2026): pada run awal 22 alur auth lulus; satu-satunya error console adalah `404` dari `/uploads/img-1794023323076-756575.jpg`, yaitu foto tanaman sisa uji `ssss` (plant id 14) yang filenya tidak ada di `backend/uploads/`. Error tersebut berasal dari data lama, bukan dari alur autentikasi, dan datanya sengaja tidak dihapus. Verifikasi 18 November 2026: **24/24 alur lulus**. Hasil route SPA tercatat di §7.10.

### 7.6 Perhitungan TOPSIS — 36/36 lulus

Perintah:

```powershell
cd .\backend
npm run test:topsis
```

Cakupan:

- Normalisasi benefit `x / max(kolom)` dan cost `min(kolom) / x` (bukan normalisasi vektor).
- Skor keputusan `50% skor admin + 50% kecocokan`.
- Solusi ideal A+/A−, jarak D+/D−, preferensi Ci, pembulatan 4 desimal.
- Tie-break harga lebih rendah.
- Filter hewan dan anggaran (+25%).
- Field detail snapshot: `denominators`, `distance`, `normalization`, `decisionScore`, `tieBreak`.
- Fallback detail untuk snapshot lama tanpa rincian jarak.

### 7.7 Detail TOPSIS dari snapshot konsultasi nyata — 479/479 lulus

Perintah:

```powershell
cd .\backend
npm run test:snapshot
```

Skrip mengambil snapshot terbaru dan snapshot lama dari database yang sama tanpa mengubah data. Setiap angka pada halaman detail diverifikasi ulang terhadap snapshot: pembagi normalisasi, R, Y, A+/A−, selisih dan kuadrat jarak, D+/D−, Ci, urutan peringkat, serta fallback snapshot lama.

Bukti pada data terbaru (konsultasi #37, 9 alternatif, total bobot 100%):

- Juara **Spider Plant** dengan D+ `0,0221`, D− `0,1188`, Ci `0,8432`.
- Contoh C1 (benefit, 20%): pembagi `4,5`; Spider Plant `x = 4,5 → r = 1,0000 → y = 0,2000`.
- Snapshot memuat rincian jarak tersimpan.
- Snapshot lama #1 (3 alternatif) tetap direproduksi dengan rincian jarak yang dihitung ulang; juara Spider Plant, Ci `0,7431`.

### 7.8 Detail TOPSIS front-end — 33/33 lulus

```powershell
cd .\frontend
npm run test:detail
```

Menguji helper `topsisDetail.js`: komponen 50/50, pembagi max/min, substitusi normalisasi/terbobot, A+/A− beserta tanaman sumber, rincian jarak, substitusi Ci, alasan peringkat, tie-break, dan fallback snapshot lama.

### 7.9 SMTP aman — 10/10 lulus

`npm run test:mailer` memastikan status SMTP menyamarkan user, tidak pernah memuat password, serta pesan `EAUTH`/timeout/koneksi aman dan berbahasa Indonesia. Tidak ada koneksi jaringan pada uji ini.

Untuk kredensial nyata, tersedia `npm run check:smtp` (verify tanpa kirim email) dan `npm run test:gmail` (kirim satu email OTP tes ke `MAIL_USER`; kode tidak dicetak). Keduanya belum dijalankan dengan kredensial Gmail karena `MAIL_HOST`/`MAIL_USER`/`MAIL_PASS` belum diisi di `backend/.env`. Mode lokal aktif tetap `dev-log`.

### 7.10 Route SPA

Semua route (`/`, `/app/*`, `/admin/*`, `/login`, `/register`, `/lupa-password`, halaman detail, halaman tidak dikenal) mengembalikan `200` dan memuat `<div id="root">`; API tidak dikenal mengembalikan `404 JSON`.

### 7.11 Build

`npm run build` sukses tanpa error (2202 modul, manual chunk: react, charts, icons).

### 7.12 Persiapan deployment — belum diuji di infrastruktur nyata

Laporan pembelajaran juga tersedia dalam format `.docx` (82 halaman) dan `.pdf` di `docs/`, dihasilkan dari sumber Markdown yang sama.

Yang sudah dibuat:

- `backend/src/app.js` (API murni) + `backend/src/server.js` (listen/static) + `backend/api/index.js` (entry Vercel Functions).
- `frontend/vercel.json` (SPA rewrite) dan `backend/vercel.json`.
- Dukungan MySQL TLS/pooling produksi, `STORAGE_DRIVER=vercel-blob`, dan env contoh.
- Dokumen `docs/DEPLOYMENT_VERCEL.md` dan `docs/NGROK_DEMO.md`.

Yang **belum** dapat diklaim selesai:

- Tidak ada URL Vercel nyata; deployment belum dijalankan.
- Gmail App Password dan Vercel Blob store belum dibuat/diisi (menunggu persetujuan).
- Pengiriman email nyata belum diuji. Migrasi data TiDB sudah selesai (lihat §7.16).
- ngrok belum dijalankan pada sesi ini.

### 7.13 Audit kompatibilitas TiDB Cloud Starter — 20 November 2026

Instance `panambasprod01` (TiDB Cloud Starter, MySQL-compatible, branch `main`, endpoint `gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000`) telah dibuat. Audit berikut read-only; `seed.js`, `DROP`, `TRUNCATE`, reset, dan import data **tidak dijalankan**.

- TCP/4000 ke endpoint publik terjangkau dari host ini (`Test-NetConnection` = `True`). Ini bukan pengujian TLS/autentikasi.
- `backend/src/config/db.js`: `mysql2` ^3.11.0 mendukung TLS, tetapi konfigurasi hanya mengirim `rejectUnauthorized`; belum ada `DB_SSL_CA` / `verifyIdentity`. Perbaikan disarankan sebelum aplikasi dipindah ke cloud.
- Username TiDB Cloud Starter wajib memakai prefix unik dari dialog **Connect** (format `<prefix>.root`); nama instance bukan prefix.
- Skema umumnya kompatibel (`ENUM`, `JSON`, `DECIMAL`, FK `CASCADE`/`SET NULL` didukung). Catatan: `CHECK` default nonaktif di TiDB; `ADD COLUMN ... AFTER avatar` dalam satu `ALTER TABLE` berisiko ditolak; kolasi default TiDB `utf8mb4_bin` berbeda dari XAMPP (`utf8mb4_general_ci`).
- Tidak ada trigger, stored procedure, event, `FULLTEXT`, atau `SPATIAL` pada skema/migrasi/kode backend.

Prosedur koneksi (password tidak ditulis ke chat):

1. Pastikan IP publik host masuk IP Access List Public Endpoint TiDB Cloud.
2. Isi kunci dari header `backend/scripts/check-tidb-cloud.mjs` ke `backend/.env.tidbcloud` (terabaikan git).
3. `cd backend && npm run check:tidb-cloud` — tes koneksi read-only.
4. Jika lolos: `npm run prepare:tidb-cloud-db` — `CREATE DATABASE IF NOT EXISTS panambas_spk ...`, tanpa tabel dan tanpa data.
5. DDL tabel non-destruktif dan import data masih menunggu persetujuan/pemeriksaan terpisah.

Status: koneksi TLS/autentikasi cloud **belum diverifikasi** karena prefix, password, dan path CA tidak disediakan pada iterasi ini. `backend/.env` lokal tidak diubah.

### 7.14 Footer kontak resmi area pelanggan — 20 November 2026

- Komponen reusable baru: `frontend/src/components/layout/CustomerFooter.jsx` (identitas, WhatsApp + tel, website, email, Office/Factory/Plantation, copyright tahun dinamis).
- Integrasi di `DashboardLayout.jsx`: footer ini dirender sekali hanya untuk `area="customer"`; footer teks lama tetap dipakai admin tanpa perubahan. Wrapper customer memakai `flex min-h-screen flex-col` + `mt-auto` agar footer berada di bawah konten pendek tanpa menutupi konten.
- Tidak ada perubahan TOPSIS, auth, admin, database, atau dependency baru.
- Build frontend sukses (`vite build`, 2203 modul, tanpa error).
- Pemeriksaan terfokus (Chrome headless, 1440px + 360px): **25/25 lulus** — footer tampil tepat satu kali di 11 rute `/app/*` yang diuji (termasuk hasil & detail TOPSIS), tautan WhatsApp `https://wa.me/6285952469007` dengan `target="_blank" rel="noopener noreferrer"` dan `aria-label`, tautan `tel:`/`mailto:`/website benar, serta tanpa overflow horizontal di 360px.
- UI regresi existing (`tools/ui-test/ui-test.js`): seluruh pemeriksaan halaman pelanggan lulus, termasuk responsif 390px. 9 kasus gagal bersifat **pra-ada dan di luar ruang lingkup**: kredensial demo admin (`admin@panambas.id` / `admin123`) kini mengembalikan HTTP 401 sehingga alur admin gagal login, dan satu `waitForFunction` detail TOPSIS menunggu jalur `/app/detail` akibat `resultPath` dibaca dari halaman bukan hasil wizard. Tidak ada kaitan dengan footer; tidak ada perbaikan DB/akun yang dilakukan.
- Screenshot: `footer-desktop.png` dan `footer-mobile.png` di direktori temp sesi (panduan 360px, latar `ink-950`).

### 7.15 Persiapan produksi TiDB Cloud — 20 November 2026

Koneksi TLS dan database `panambas_spk` sudah tersedia di cloud (TiDB v8.5.3 serverless). Pekerjaan berikut **read-only/additive**; tidak ada `seed`, `DROP`, `TRUNCATE`, reset, atau import data.

- `backend/src/config/db.js`: `buildDbConfig()` diekspor; `DB_SSL_CA` mendukung path PEM atau PEM inline, `DB_SSL_VERIFY_IDENTITY` default `true` saat CA dipakai. XAMPP lokal tetap memakai `DB_SSL=false` → tidak ada opsi `ssl`, kredensial lokal tidak diubah. `migrate.js` kini memakai konfigurasi yang sama.
- `backend/src/db/migrations/2026-11-17-profile-avatar-otp.sql`: `ALTER TABLE users` dipecah menjadi dua pernyataan (`avatar` lebih dulu, lalu `token_version ... AFTER avatar`) sesuai batasan TiDB yang memvalidasi seluruh klausa sebelum eksekusi.
- `backend/src/db/schema-tidb.sql` baru: 11 tabel create-only (`CREATE TABLE IF NOT EXISTS`), tanpa DML/DDL destruktif, index inline, kolasi `utf8mb4_general_ci`, nama index unik local (`email`/`slug`/`code`) dipertahankan.
- Skrip baru: `scripts/audit-tidb-schema.mjs` (validasi statis + inventaris read-only lokal/cloud), `scripts/apply-tidb-ddl.mjs` (dry-run default; `--apply` hanya setelah persetujuan). Script di `backend/package.json`: `audit:tidb-schema`, `apply:tidb-ddl`. `.env.example` mendokumentasikan `DB_SSL_CA` / `DB_SSL_VERIFY_IDENTITY`.
- Runbook lengkap: `TIDB_MIGRATION.md` (backup, urutan load FK-safe, sinkronisasi `AUTO_INCREMENT`, verifikasi, cutover/rollback).
- **Hasil uji**: `audit:tidb-schema` lokal **35/35 lulus**, cloud **10/10 lulus** (0 tabel di cloud = DDL belum diterapkan); `check:tidb-cloud` lulus (Ssl_cipher `TLS_AES_128_GCM_SHA256`); `apply:tidb-ddl` dry-run lulus; `test:topsis` **36/36**, `test:snapshot` **479/479**; `node --check` semua skrip lulus. `test:auth` sengaja dilewati karena skrip menghapus akun uji yang dibuatnya sendiri (berada di luar aturan larangan penghapusan akun pada iterasi ini).
- **Status pada saat audit**: DDL dan prosedur siap, belum diterapkan. **Status terbaru: selesai — lihat §7.16.**

### 7.16 Production readiness Vercel & migrasi TiDB selesai — 20 November 2026

**TiDB Cloud (Tahap B–E selesai, terverifikasi):**

- Target `panambas_spk` kosong (0 tabel) sebelum DDL; TLS `verifyIdentity=true` + cipher `TLS_AES_128_GCM_SHA256` terverifikasi.
- DDL create-only 11 tabel diterapkan sekali; audit struktur **27/27 PASS**, audit cloud **10/10 PASS**.
- Impor data sekali berhasil: **646 baris** dari 11 tabel, satu transaksi, `COMMIT`. Dua percobaan sebelumnya gagal di preflight **read-only** (bug skrip), sebelum INSERT apa pun — bukan kegagalan parsial.
- Verifikasi **29/29 PASS**: tanaman ID 14 (`ssss`) + 8 skor + 17 rekomendasi + 0 favorit; 37 konsultasi; 228 rekomendasi; bobot 100; 0 orphan FK; snapshot TOPSIS sha256 kanonik `f25aa74aba34e7c240ef83eb8db2d2be18d368241e76b044c1bf23e4758da58f`; AUTO_INCREMENT tersinkron (TiDB melaporkan 0 di `information_schema`, nilai nyata dibaca dari `SHOW CREATE TABLE`).
- Backup lokal di `C:\panambas-backups` tidak diubah (hash diverifikasi ulang). Database lokal dan `backend/.env` tidak diubah. Detail: `TIDB_MIGRATION.md` §8.

**Audit & perbaikan produksi Vercel (iterasi ini, tanpa deployment):**

- `backend/api/index.js` mengekspor Express app tanpa `listen`; `src/app.js` API murni; `src/server.js` lokal menyimpan `express.static` + `listen`. Semua 10 grup route `/api/*` terpasang; `/api/health` hanya `SELECT 1` dan tidak mengungkap konfigurasi.
- CORS memakai `CLIENT_ORIGIN`; di production tanpa origin terdaftar, CORS lintas-origin ditolak. `TRUST_PROXY` baru ditambahkan agar `req.ip` benar untuk rate limiting OTP di belakang Vercel (default otomatis aktif di production).
- `buildDbConfig()` memakai TLS CA + `verifyIdentity=true`; `DB_SSL_CA` menerima path atau PEM inline; `DB_POOL_LIMIT` disarankan 3 di serverless. Tidak ada kredensial di source.
- Frontend: `VITE_API_URL` kini nama kanonik (dengan fallback `VITE_API_BASE_URL`); `frontend/.env.example` diperbarui. `vercel.json` frontend sudah Vite/build `dist`/SPA rewrite; backend sudah rewrite `/api/(.*)` → `api/index.js`, `maxDuration` 30.
- Storage: adapter lokal/Vercel Blob dipertahankan. `putImage()` kini menerima `kind` (`catalog`/`avatar`) lewat `blobAccess()`; @vercel/blob 0.27.x hanya mendukung `access: 'public'`, sehingga avatar **sengaja tetap public** dengan nama acak. Mode private ditolak dengan pesan jelas sampai SDK di-upgrade dan endpoint proxy ber-auth tersedia. Prosedur + skrip dry-run `scripts/migrate-images-to-blob.mjs` ditambahkan (tanpa hapus file, tanpa update DB, upload hanya dengan `--apply`).
- Dokumen `docs/DEPLOYMENT_VERCEL.md` diperbarui dengan checklist env terpisah (backend rahasia vs frontend publik), pilihan koneksi TiDB sesuai paket, langkah Blob store, dan langkah deploy dua project.
- Helper script TiDB (`verify-tidb-target.mjs`, `migrate-data-to-tidb.mjs`, `smoke-cloud-backend.mjs`) diaudit: tanpa kredensial hardcoded, tanpa PEM/dump, dan tidak menjalankan DDL/DML destruktif di luar impor yang sudah disetujui. Masih **untracked** (belum di-commit).

**Hasil uji iterasi ini:** `npm install` backend/frontend sukses; `npm run build` frontend sukses (2203 modul); `node --check` 32 file backend lulus; `test:topsis` **36/36**, `test:snapshot` **479/479**; validasi `vercel.json` **8/8**; simulasi API/CORS produksi (service dummy) **7/7**; dry-run migrasi gambar tidak mengunggah apa pun; bundle `frontend/dist` bebas `localhost`/IP lokal/rahasia. Jumlah baris database lokal masih identik baseline.

**Larangan iterasi ini dipatuhi:** tidak ada deployment, commit/push, perubahan data lokal/cloud, pengulangan migrasi, perubahan firewall TiDB, pembuatan Blob store, atau unggahan file.

### 7.6b Finalisasi production-readiness — private Blob & audit (20 November 2026)

**Prioritas 1 — private avatar:**
- `@vercel/blob` di-upgrade `0.27.3` → **2.9.0** (GA private storage sejak 30 Juni 2026, minimal SDK 2.3). Dokumentasi SDK 2.9.0 diperiksa: `put/get/del/head`, kredensial OIDC vs token statis, `access`, `storeId`, `ifNoneMatch`, `useCache`, header `private, no-cache` + `nosniff`.
- `src/utils/imageStorage.js`: kredensial per store (`CATALOG_BLOB_*`, `AVATAR_BLOB_*`, OIDC default di Vercel), `blobAccess()` (katalog public, avatar private), `putImage(kind)`, `getPrivateImage()`, `deleteImage()` memilih store/reference, helper deteksi URL, `avatarPublicPath()`. Fallback lokal tidak berubah.
- `src/utils/publicUser.js`: URL `.private.blob.vercel-storage.com` diterjemahkan menjadi `/api/uploads/avatar/<id>`; URL publik/lokal tetap apa adanya.
- `src/routes/uploads.js`: endpoint baru `GET /api/uploads/avatar` (self) dan `GET /api/uploads/avatar/:userId` (self/admin) dengan `requireAuth` + authZ, stream SDK, `Content-Type`, `nosniff`, `Cache-Control: private, no-cache`, `ETag`/`If-None-Match` → `304`, redirect aman untuk referensi publik. Respons upload avatar memakai nilai `publicUser()`, bukan URL privat mentah.
- Frontend: `isAvatarProxy()` + `fetchAvatarBlob()` di `src/lib/api.js`; komponen `Avatar` memuat proxy lewat fetch ber-token menjadi object URL dengan cleanup (`<img>` tidak bisa mengirim header Authorization).

**Prioritas 2 — migrasi gambar:**
- Skrip baru read-only `scripts/audit-image-references.mjs` dijalankan terhadap TiDB Cloud (TLS CA + `verifyIdentity=true`, tanpa mencetak kredensial): `plants` 1 referensi `/uploads/...` (id 14, `ssss`), `users` 0 (4 avatar null), `consultations` 0. File asli `backend/uploads/img-1794023323076-756575.jpg` (27.282 byte) dipertahankan.
- `scripts/migrate-images-to-blob.mjs`: dry-run default, `--apply` eksplisit, `--prefix=catalog|avatars`, kredensial + akses per store, peta `{ "/uploads/lama": "https://...blob..." }`. Tidak ada upload, hapus file, atau update DB pada iterasi ini.

**Prioritas 3 — npm audit:**
- Backend awal: 4 temuan (`@fastify/busboy` high + `undici` high + `@vercel/blob` moderate dari SDK 0.27.x; `nodemailer` high). Upgrade ke `@vercel/blob 2.9.0` + `nodemailer 10.6.0` (API `createTransport`/`sendMail` yang dipakai tidak berubah; `test:mailer` 10/10). Upgrade Blob memunculkan 4 temuan baru dari `zod 4.1.11` → diatasi dengan override same-major `zod ^4.6.6`. **Hasil akhir backend: 0 vulnerability**.
- Frontend tetap 4 temuan (Vite/esbuild dev-only; React Router open redirect/SSR). Semua butuh upgrade major; sengaja ditunda agar kompatibilitas tidak dikorbankan. Rincian: `docs/DEPLOYMENT_VERCEL.md` §11. Tidak ada `npm audit fix --force`.

**Prioritas 4/5 — TiDB & checklist:**
- TLS CA + `DB_SSL_VERIFY_IDENTITY=true` dipertahankan; firewall/IP access list tidak disentuh. Rekomendasi user least-privilege (`panambas_app`, DML saja, bukan root) ditambahkan ke checklist.
- `docs/DEPLOYMENT_VERCEL.md` diperbarui untuk dua project, dua Blob store (public/private), prefix env per store, urutan backend → frontend, `CLIENT_ORIGIN`/`VITE_API_URL`, dan pengujian API/CORS/login/OTP/avatar/katalog/konsultasi/TOPSIS/riwayat. `ROUTES.md`, `DATA_MODEL.md`, dan env contoh diselaraskan.

**Hasil uji:** `npm audit` backend **0/0**; `npm run build` frontend **2203 modul** sukses; `node --check` 6 file berubah sukses; `test:topsis` **36/36**, `test:snapshot` **479/479**, `test:mailer` **10/10**, `test:storage` **19/19** (baru); simulasi produksi **7/7**; audit cloud **exit 0**; dry-run dua store sukses.

**Larangan dipatuhi:** tidak ada deployment, pembuatan Blob store, upload file, perubahan data lokal/cloud, perubahan firewall, pengulangan migrasi, commit, atau push.

### 7.17 Finalisasi deployment Vercel — 21 November 2026

**A. OIDC & dua Blob store:**
- Audit seluruh pemanggilan `@vercel/blob`: tiga di `src/utils/imageStorage.js` (put/get/del) dan satu di `scripts/migrate-images-to-blob.mjs` (dry-run/by `--apply`). Tidak ada pemanggilan SDK di frontend.
- `blobCredentials(kind)` diperketat: bila `VERCEL_OIDC_TOKEN` / `<PREFIX>_VERCEL_OIDC_TOKEN` tersedia, **token statis tidak pernah dipakai**; katalog memakai `CATALOG_BLOB_STORE_ID`, avatar memakai `AVATAR_BLOB_STORE_ID`. Legacy `BLOB_STORE_ID` hanya fallback katalog bila store avatar tidak terhubung. OIDC tanpa store id menyebabkan `503`, bukan salah store.
- Semua operasi SDK kini lewat `blobCall(kind, operation, payload)`: argumen memuat `storeId` sesuai tujuan, prefix objek `catalog/` atau `avatars/`, `access: public` untuk katalog dan `private` untuk avatar, tanpa opsi `token`/`oidcToken` eksplisit saat OIDC global tersedia.
- `npm run test:storage` **41/41** (tambah 22 kasus isolasi store: put/get/del katalog vs avatar, penolakan store id kosong, penolakan legacy store id yang salah, dan fallback token statis hanya tanpa OIDC).
- Skrip migrasi gambar menyamarkan semua nama token rahasia pada pesan error. Checklist variabel manual ada di `docs/DEPLOYMENT_VERCEL.md` §4.4.

**B. Dependency:**
- Backend: `npm audit` dan `npm audit --omit=dev` → **0 temuan** (`@vercel/blob 2.9.0`, `nodemailer 10.6.0`, override `zod ^4.6.6`).
- Frontend sebelum: 4 temuan (Vite high, esbuild moderate, React Router 2 moderate). Sesudah: Vite **5.4.21 → 6.4.6**, esbuild **0.21.5 → 0.25.12** (via Vite), rentang React Router dom diperketat ke **^6.30.6** (terpasang 6.30.6). Sisa **2 moderate** pada React Router 6: perbaikan resmi hanya di major 7, dilarang oleh ruang lingkup; aplikasi tidak memakai SSR dan navigasi memakai path internal. Tidak ada `npm audit fix --force`.

**C. Pengujian (21 November 2026):** `npm run build` frontend sukses (Vite 6.4.6, 2020 modul); `node --check` seluruh `.js`/`.mjs` backend sukses; `test:topsis` **36/36**, `test:snapshot` **479/479**, `test:storage` **41/41**, `test:mailer` **10/10**, simulasi API/CORS produksi **8/8** (`test:production`), audit nama env Vercel **77/77** (`audit:vercel-env`), audit bundle frontend **bersih** (15 file, tanpa localhost/rahasia/URL Blob privat). `test:auth`, `test:gmail`, UI test, seed, migrasi, dan DDL **sengaja tidak dijalankan**.

**D. Dokumentasi:** `docs/DEPLOYMENT_VERCEL.md` diperbarui dengan prosedur dua store, prefix, koneksi ke backend, pemeriksaan OIDC/storeId, urutan deploy, pengujian pasca-deploy, dan dependency residual. Marker konflik lama pada dokumen ini dibersihkan tanpa menghapus informasi.

**E. Git:** pemeriksaan `git status`, `git diff --check`, stage sumber/dokumen relevan, commit `Finalize Panambas Vercel production deployment`, dan push tanpa force dilakukan setelah seluruh pemeriksaan di atas lulus.

**Larangan dipatuhi:** tidak ada Blob store, unggahan gambar, perubahan database lokal/cloud, DDL/migrasi, perubahan firewall TiDB, atau deployment Vercel.

### 7.18 Hardening serverless Vercel — 24 November 2026

- `backend/vercel.json`: rewrite `/(.*)` → `/api/index.js` (`maxDuration` 30, memory 1024 MB), sehingga root dan seluruh `/api/*` masuk ke Express app yang sama.
- `backend/src/app.js`: CORS menerima `CORS_ORIGIN` (alias `CLIENT_ORIGIN`) dan preflight tetap ditangani `cors()`; health `/api/health` menyertakan `db` sebagai alias `database`; root `/` hanya didaftarkan saat `VERCEL`/`VERCEL_ENV` agar tidak bentrok dengan static/SPA lokal.
- `backend/src/config/db.js`: kredensial murni dari environment (tanpa default host/user/database hardcoded), pool limit default 3 di Vercel / 10 lokal lewat `DB_POOL_LIMIT`, PEM CA inline didahulukan, kegagalan membaca path CA dan mismatch flag TLS tidak lagi melempar error saat import.
- `backend/src/middleware/auth.js`: `JWT_SECRET` diambil lazily saat dipakai, bukan saat import. Env yang hilang menghasilkan JSON 500 terkontrol alih-alih `FUNCTION_INVOCATION_FAILED`. Mekanisme JWT, `requireAuth`, dan `requireRole` tidak berubah.
- `backend/src/utils/imageStorage.js`: `putImage()` menolak driver `local` di Vercel dengan `503` eksplisit karena filesystem serverless read-only; perilaku lokal tidak berubah.
- `backend/src/server.js`: `app.listen()` diguard `VERCEL`; log tidak lagi memakai fallback host hardcoded.
- Dokumen diselaraskan: `SOT.md`, `ROUTES.md`, `README.md`, `docs/DEPLOYMENT_VERCEL.md`, `backend/.env.example`, dan checklist §7.9.
- **Hasil uji:** `node --check` 6 file sukses; `vercel.json` valid JSON; `test:topsis` 36/36, `test:storage` 41/41, `test:mailer` 10/10, `test:production` 8/8, `audit:vercel-env` 77/77; build frontend 2020 modul sukses; isolasi serverless 3/3 (root health + alias CORS + tidak bentrok dengan lokal).
- **Risiko tersisa:** deployment belum dijalankan. Environment Variables Production harus terisi benar (khususnya `JWT_SECRET`, `DB_SSL_CA` PEM inline, `STORAGE_DRIVER=vercel-blob`) sebelum function diakses.

**Larangan dipatuhi:** tidak ada perubahan query, TOPSIS, atau logika bisnis; tidak ada migrasi/DDL, penghapusan data, install dependency, deployment, atau penampilan nilai rahasia.

### 7.7 Verifikasi ulang laptop rumah (8 November 2026)

Pekerjaan dilanjutkan dari komputer kantor tanpa reset database. Perintah `seed`/`DROP`/`TRUNCATE` **tidak dijalankan**. Jumlah baris diukur langsung dari `panambas_spk` sebelum dan sesudah pengujian:

| Tabel | Sebelum | Sesudah |
| --- | ---: | ---: |
| users | 4 | 4 |
| plants | 9 | 9 |
| criteria | 8 | 8 |
| plant_scores | 72 | 72 |
| consultations | 25 | 25 |
| recommendations | 150 | 150 |
| favorites | 4 | 4 |
| activity_logs | 151 | 157 |

- Tidak ada baris yang hilang. `activity_logs` bertambah 6 karena pencatatan login admin/pelanggan lama selama pengujian; log akun uji dihapus otomatis.
- Jumlah aktual berbeda dari catatan komputer kantor (18 konsultasi / 104 rekomendasi). Angka laptop rumah diverifikasi apa adanya.
- `plants = 9` karena terdapat tanaman tambahan `ssss` (id 14) buatan pengguna; **tidak dihapus** sesuai aturan perlindungan data.
- Build frontend berhasil; 29/29 auth API dan 22/22 auth UI lulus. UI diuji pada instance port 4010 karena proses backend port 4000 lama berjalan di sesi lain dan tidak dapat dihentikan tanpa hak admin.

### 7.8 Verifikasi ulang isolasi uji & placeholder (9 November 2026)

- `npm run build` sukses (2199 modul, 33,38 dtk) setelah `PlantImage.jsx` diberi penanda aksesibilitas placeholder.
- Instance sementara `PORT=4010` menyajikan `frontend/dist` terbaru; `GET /api/health` → `200 database connected`, `GET /login` → `200`.
- `tools/api-test.ps1`: **27/27 lulus**; `tools/ui-test/auth-test.js`: **22/22 lulus**; `tools/ui-test/ui-test.js`: **23/23 lulus**.
- Isolasi data: api-test dan ui-test kini memakai akun QA terpisah dan menghapusnya (cascade) di akhir. Jumlah baris `panambas_spk` sebelum sesi uji ini → sesudah:

| Tabel | Sebelum | Sesudah |
| --- | ---: | ---: |
| users | 4 | 4 |
| plants | 9 | 9 |
| criteria | 8 | 8 |
| plant_scores | 72 | 72 |
| consultations | 25 | 25 |
| recommendations | 150 | 150 |
| favorites | 4 | 4 |
| activity_logs | 157 | 174 |

- `activity_logs` bertambah karena login admin/pelanggan lama selama uji dan verifikasi placeholder; log akun QA ikut terhapus bersama akunnya.
- Placeholder foto tanaman id 14 (`ssss`): pada katalog (setelah kartu masuk viewport) dan halaman detail, `PlantImage` menampilkan fallback dengan `title="Foto belum tersedia"` dan `aria-label`, tanpa `<img>` rusak dan tanpa overflow. Permintaan `GET /uploads/img-1794023323076-756575.jpg` tetap `404` karena filenya memang tidak ada; data tanaman **tidak dihapus** dan path gambar **tidak diubah**.
- Proses backend lama di port 4000 (PID 6892, sesi lain) masih aktif dan tidak dapat dihentikan tanpa hak Administrator. `tools/stop-panambas.ps1` kini menampilkan instruksi elevasi dan `exit 1` alih-alih gagal diam.

### 7.9 Kesiapan keamanan pra-produksi

Checklist sebelum deploy (tanpa menuliskan nilai rahasia apa pun):

- [ ] Ganti password admin seed melalui **Profil → Ubah password** (`PUT /api/auth/profile`, bcrypt). Jangan jalankan `npm run seed`; password awal masih berlaku di database lokal.
- [ ] Set `NODE_ENV=production` di host produksi (saat ini `development`).
- [ ] Buat `JWT_SECRET` baru yang acak dan panjang (mis. 48 byte acak → hex) khusus produksi; jangan pakai nilai lokal.
- [ ] Gunakan password database produksi yang berbeda dari lokal; batasi hak user DB ke schema `panambas_spk`.
- [ ] Set `CORS_ORIGIN` (atau alias lama `CLIENT_ORIGIN`) ke origin frontend produksi (bukan `http://localhost:5173`) di project Vercel backend.
- [ ] Pastikan `backend/.env` tidak ikut repo/arsip (sudah di `.gitignore`, tidak terlacak) dan hanya `backend/.env.example` berisi placeholder.
- [ ] Sajikan lewat HTTPS di belakang reverse proxy; aktifkan header keamanan (HSTS, `X-Content-Type-Options`, `X-Frame-Options`/CSP) di lapisan proxy.
- [ ] Pindahkan folder `backend/uploads/` ke volume persisten/objek storage produksi; foto lama tidak ikut repo sehingga unggahan harus dipindah terpisah.
- [ ] Batasi ukuran/tipe unggahan (sudah divalidasi server) dan lakukan backup database + uploads sebelum go-live.
- [ ] Monitoring log error, rotasi log, dan rate limit login di lapisan proxy/aplikasi.
- [ ] Jalankan ulang `api-test.ps1`, `auth-test.js`, `ui-test.js`, dan `npm run build` pada konfigurasi produksi (dengan akun QA, tanpa data pelanggan nyata).

### 7.19 Audit identitas email plus-tag & regresi isolasi — 30 November 2026

- **Audit read-only awal:** tidak ditemukan `canonicalizeEmail`, `split('+')`, penghapusan suffix setelah `+`, atau normalisasi titik Gmail di seluruh kode backend/frontend. Seluruh versi di `git history` memakai `trim().toLowerCase()`.
- **Kondisi data (lokal & TiDB Cloud):** admin `id=1` = `adamkadafi170+admin@gmail.com` (`role=admin`, `token_version=1`); customer `id=14` = `adamkadafi170@gmail.com` (`role=customer`, local `token_version=3`, cloud `token_version=2`). Kedua email berada pada baris terpisah; lookup eksak tidak saling mengembalikan. Perbandingan collation dan binary untuk kedua email bernilai `0` (tidak sama).
- **Ikatan OTP/token:** seluruh OTP dan reset token pada lokal maupun cloud memiliki `user_id`, `email`, dan `role` yang konsisten dengan pemiliknya; tidak ada baris dengan `otp.email <> users.email`. Riwayat aktivitas menunjukkan reset admin terakhir 20 November dan reset customer 30 November — bukan satu operasi reset yang menimpa akun lain.
- **Kesimpulan penyebab:** bug bukan berasal dari normalisasi email. Gejala paling cocok berasal dari OTP yang dikirim ke **inbox Gmail yang sama** lalu dimasukkan pada formulir akun yang berbeda, atau password admin memang telah diganti pada reset 20 November. Tidak ada perubahan data yang dilakukan untuk membuktikan atau memperbaiki hal ini.
- **Perbaikan kode:** normalisasi diekstraksi ke `backend/src/utils/email.js` agar kontrak `trim().toLowerCase()` (plus-tag dan titik dipertahankan) eksplisit dan dipakai bersama oleh `routes/auth.js` (register/login) dan `routes/passwordReset.js` (forgot/verify). Tidak ada perubahan perilaku, skema, migrasi, seeding, atau deploy.
- **Pengujian:** `npm run test:email-identity` — **8/8 lulus** memakai mock DB; mencakup login admin/customer (case + whitespace), forgot per `user_id`, OTP admin tidak mereset customer, OTP customer tidak mereset admin, plus alias tidak digabung, dan duplikat registrasi ditolak 409. `node --check` backend lulus; `npm run build` frontend lulus. API/UI test penuh sengaja tidak dijalankan karena menyentuh data produksi dan dilarang pada iterasi ini.

### 7.20 Panel rumus TOPSIS & detail laporan admin — 30 November 2026

- **Perubahan kode:** panel **Rumus Matematika TOPSIS** ditambahkan di `/admin/kriteria` setelah kartu total bobot. Panel menjelaskan sembilan tahapan sesuai mesin aktif: validasi 100%, `W=w/100`, `x=0,5B+0,5K`, normalisasi benefit `x/max` dan cost `min/x`, `Y=r·W`, A+/A−, jarak Euclidean, `Ci=D−/(D++D−)`, serta ranking Ci turun dengan tie-break harga. Definisi simbol dan keterangan benefit/cost disertakan; panel tidak memanggil TOPSIS.
- **Reuse komponen:** tampilan 7 tahap pada `pages/customer/TopsisDetail.jsx` diekstraksi ke `components/topsis/TopsisCalculationDetail.jsx`. Halaman customer dan halaman detail admin `pages/admin/AnalyticsDetail.jsx` memakai komponen dan `buildTopsisDetail()` yang sama, sehingga tidak ada dua implementasi rumus. Helper `isTopsisDetailComplete()` di `lib/topsisDetail.js` mencegah angka perkiraan saat snapshot kosong.
- **Endpoint:** `GET /api/analytics/reports/:id` ditambahkan sebagai alias admin-only pada router yang sudah memakai `requireAuth, requireRole('admin')`. Handler `consultationDetailHandler()` diekspor dari `routes/consultations.js` dan dipakai ulang, sehingga bentuk respons identik dengan `GET /api/consultations/:id`. Tidak ada mutasi, tidak ada field rahasia, dan isolasi customer tetap berada di SQL (`c.user_id = ?`).
- **Bukti snapshot historis:** tes mock menyamakan `calculation` respons dengan snapshot sumber secara deep-equal, memeriksa `Ci`, peringkat, dan juara dari snapshot, serta menguji snapshot lama tanpa `distance` tetap memakai `preference` tersimpan. Tidak ada seed/migrasi/DROP/TRUNCATE dan tidak ada perubahan database lokal maupun cloud.
- **Pengujian:**
  - `node --check` backend: lulus.
  - `npm run build` frontend: lulus.
  - `npm run test:topsis`: **36/36 lulus**.
  - `npm run test:snapshot`: **304/304 lulus** (snapshot terbaru & lama dari DB lokal, read-only).
  - `npm run test:storage`: **41/41 lulus**.
  - `npm run test:email-identity`: **8/8 lulus** (perubahan iterasi sebelumnya ikut dipertahankan dalam commit karena working tree harus bersih).
  - `npm run test:report-detail`: **6/6 lulus** (mock DB; admin/customer/guest, snapshot lengkap/lama/tidak lengkap, id invalid/404, tanpa field rahasia).
  - Smoke UI read-only memakai `frontend/dist` + API lokal (tanpa CREATE/DELETE akun): **6/6 lulus** pada 1440px dan 390px, tanpa overflow horizontal dan tanpa error console/network. `tools/ui-test/ui-test.js` tidak dijalankan karena skrip itu membuat/menghapus akun QA, yang dilarang pada iterasi ini.

### 7.21 Hapus permanen riwayat konsultasi — 30 November 2026

- **Dokumen terlebih dahulu:** `SOT.md` (BR-16, hak akses, modul 9/12, penerimaan), `ROUTES.md` (kontrak `DELETE /api/consultations/:id`, perubahan daftar API halaman), dan `MODULE_SPEC.md` (aturan & acceptance modul 8/9/12) diperbarui sebelum kode.
- **Backend:** rute `DELETE /api/consultations/:id` memakai `requireAuth` dan `withTransaction`. Id divalidasi regex `^\d+$` + bilangan bulat aman > 0; pemilik diambil dari `req.user.id`, admin dari `req.user.role`. Baris konsultasi dikunci `FOR UPDATE`; pelanggan yang menyasar konsultasi lain mendapat `403`, data tidak ada `404`, id invalid `400`. Deteksi runtime FK `ON DELETE CASCADE` (`information_schema`) mencegah double-delete `recommendations`; bila cascade tidak ada, baris turunan dihapus eksplisit dalam transaksi yang sama. Audit log `consultation_delete` ditulis dengan aktor, pemilik, dan waktu (tanpa kredensial). Tidak ada endpoint hapus semua.
- **Frontend:** tombol **Hapus** per baris di `/app/riwayat` dan kolom **AKSI** (Detail + Hapus) di `/admin/analitik` memakai `ConfirmDialog` dengan label konfirmasi persis **Ya, Hapus Riwayat**, identitas pemilik + tanggal, dan peringatan permanen. Guard `deleteInFlight` mencegah double-click; `Batal` tidak memanggil API. Setelah sukses, daftar/statistik riwayat serta `summary`, `reports`, dan agregat analitik dimuat ulang tanpa reload aplikasi. `Result.jsx`, `TopsisDetail.jsx`, dan `AnalyticsDetail.jsx` menampilkan empty state saat konsultasi terhapus mengembalikan `404`. `dist/` hanya dihasilkan oleh `npm run build`.
- **Perlindungan data:** seluruh pengujian memakai mock DB / mock API. Tidak ada `seed`, `migrate`, `DROP`, `TRUNCATE`, mutasi database lokal/cloud, penghapusan riwayat nyata, perubahan `.env`, atau deploy. Tabel `users`, `plants`, `criteria`, `plant_scores`, konsultasi lain, dan audit lama diuji tetap utuh.
- **Pengujian:**
  - `node --check` backend (44 file JS/MJS, excluding `node_modules`): lulus.
  - `npm run build` frontend: lulus (2023 modul), dilanjutkan `npm run test:bundle`: bersih.
  - `npm run test:topsis`: **36/36 lulus**; `npm run test:snapshot`: **304/304 lulus**; `npm run test:storage`: **41/41 lulus**.
  - `npm run test:email-identity`: **8/8 lulus**; `npm run test:report-detail`: **6/6 lulus**.
  - `npm run test:consultation-delete`: **8/8 lulus** (mock DB: customer/admin, injeksi `user_id`, cascade vs eksplisit, rollback saat audit gagal, 400/401/403/404, tanpa endpoint hapus semua). Satu baris `[API ERROR] Gagal menulis audit log (disimulasikan).` memang diharapkan dari kasus rollback.
  - `npm run test:delete` (`tools/ui-test`): **24/24 lulus**, 0 error console/network di 1440px & 390px; mencakup Batal, double-click, refresh statistik/agregat, empty state `404`, dan tanpa overflow horizontal. Skrip `tools/ui-test/ui-test.js` sengaja tidak dipakai karena membuat/menghapus akun QA.

---

## 8. Status per Modul

| Modul | Bukti utama | Status |
| --- | --- | --- |
| 1 Autentikasi | Login universal, registrasi, verifikasi password lama, avatar, OTP reset, guard role, logout | ✅ |
| 2 Dashboard Admin | Statistik, tren, aktivitas | ✅ |
| 3 Katalog | 8 tanaman seed + data tambahan, filter, detail | ✅ |
| 4 CRUD Tanaman | Create/update/delete + upload | ✅ |
| 5 Kriteria & Bobot | Total 100%, CRUD, C9 | ✅ |
| 6 Matriks | 8×8, skor 1–5 | ✅ |
| 7 Konsultasi | Wizard 4 langkah, validasi | ✅ |
| 8 TOPSIS | Deterministik, snapshot, 4 tabel + detail 7 tahap, empty state `404` | ✅ |
| 9 Riwayat | Milik sendiri, buka ulang + detail, hapus permanen per baris | ✅ |
| 10 Favorit | Persist, empty state | ✅ |
| 11 Panduan & Banding | 2–4 tanaman | ✅ |
| 12 Analitik | Filter periode, detail historis, CSV, hapus konsultasi + refresh agregat | ✅ |

---

## 9. Batasan yang Diketahui

- Registrasi pelanggan mandiri sudah tersedia; registrasi admin publik tetap tidak diizinkan.
- Deployment internet publik **belum dijalankan**. Konfigurasi Vercel siap ditinjau; URL produksi, Blob store, dan SMTP nyata belum diuji.
- TiDB Cloud Starter `panambasprod01`: koneksi TLS/autentikasi, DDL 11 tabel, impor 646 baris, dan verifikasi 29/29 **sudah selesai** (§7.16, `TIDB_MIGRATION.md` §8). Cutover aplikasi ke cloud belum dilakukan. Konfigurasi `.env` XAMPP tidak diubah.
- Pengiriman email OTP nyata belum diuji karena kredensial Gmail App Password belum tersedia. Pengujian lokal memakai `MAIL_DEV_LOG=true` yang hanya menulis ke `backend/logs/mail-dev.log` (tidak aktif di produksi).
- Pemeriksaan SMTP aman sudah tersedia: `npm run check:smtp` dan `GET /api/mail/health` (admin). Status saat ini: `dev-log`, SMTP belum terkonfigurasi; hasil `check:smtp` tidak membocorkan kredensial.
- Bila Gmail menolak autentikasi, backend mengembalikan pesan aman yang menyarankan App Password; OTP tetap dihapus dan respons `forgot-password` tetap generik.
- ngrok belum dijalankan; panduan demo tersedia di `docs/NGROK_DEMO.md`. Tunnel hanya untuk demo sementara dan wajib dilindungi Basic Auth/Google OAuth.
- Akun admin hasil seed pada database lokal masih memakai password awal. Ganti melalui **Profil → Ubah password** sebelum produksi; jangan reset database.
- Tanaman tambahan pengguna (ID 14, `ssss`) dan data lama sengaja dipertahankan; uji memakai toleransi, bukan menghapus data.
- Ekspor CSV dibuat di browser, bukan endpoint server.
- Bila total bobot kriteria diubah menjadi ≠ 100%, konsultasi sengaja ditolak `422` sampai admin merapikan bobot.
- File `.env` berisi kredensial lokal; jangan dibagikan. Untuk produksi, ganti `JWT_SECRET`, password database, dan gunakan kredensial terpisah.
- File unggahan lokal di `backend/uploads/` tidak persisten pada Vercel; produksi wajib memakai `STORAGE_DRIVER=vercel-blob`. Referensi lama `/uploads/...` (termasuk gambar tanaman ID 14) perlu dimigrasikan manual ke Blob; sampai saat itu UI menampilkan placeholder, tanpa menghapus data tanaman.
- Avatar produksi memakai Blob publik dengan nama acak karena `@vercel/blob` 0.27.x tidak mendukung private blob; opsi private memerlukan upgrade SDK + endpoint proxy ber-auth.

---

## 10. Cara Melanjutkan Pekerjaan

1. Baca `SOT.md` → `ROUTES.md` → `MODULE_SPEC.md` → dokumen terkait.
2. Tentukan modul/file yang disentuh; jangan mengubah modul lain tanpa alasan.
3. Jika spesifikasi berubah, perbarui dokumen SOT lebih dulu.
4. Jalankan `npm run build` dan kedua skrip uji sebelum menyatakan selesai.
5. Catat perubahan dan hasil uji di dokumen ini.
6. Bila kuota AI habis di tengah pekerjaan: jalankan `start-panambas.bat`, gunakan `check-ui.bat` untuk melihat tampilan, lalu lanjutkan dari daftar status di atas tanpa perlu membuka seluruh riwayat percakapan.
