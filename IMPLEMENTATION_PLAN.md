# Implementation Plan & Status — Panambas

Dokumen ini mencatat **urutan implementasi, status aktual, bukti pengujian, dan cara menjalankan ulang** proyek. Sumber kebenaran produk tetap `SOT.md`.

| Atribut | Nilai |
| --- | --- |
| Versi implementasi | 1.2.0 |
| Mulai | 3 November 2026 |
| Selesai fitur inti | 6 November 2026 |
| Finalisasi keamanan & deployment | 17 November 2026 |
| Lokasi | `C:\xampp\htdocs\panambas` |
<<<<<<< HEAD
| Status | **Selesai & teruji** (12/12 modul; auth 29/29 API + 22/22 UI; regresi UI 23/23; regresi API 27/27) |
| Pembaruan terakhir | 9 November 2026 — isolasi akun uji, verifikasi placeholder foto, audit keamanan pra-produksi (tanpa reset database) |
=======
| Status | **Fitur inti & finalisasi selesai** (12/12 modul; auth 60/60, TOPSIS 36/36, API 26/26, UI 26/26, auth UI 24/24) |
| Pembaruan terakhir | 18 November 2026 — verifikasi angka snapshot TOPSIS nyata, regressi penuh, perbaikan konsistensi dokumen |
>>>>>>> 2780454 (Finalize Panambas TOPSIS and production features)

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

Frontend produksi dan API berjalan di **satu origin** `http://localhost:4000` saat lokal. Pada Vercel, frontend statis dan `/api` berada pada domain yang sama; `VITE_API_BASE_URL` hanya diperlukan bila API dipisah.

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
| `npm run test:mailer` (backend) | Uji 10 kasus keamanan status/error SMTP |
| `npm run check:smtp` (backend) | Cek koneksi + autentikasi SMTP tanpa mengirim email |
| `npm run test:gmail` (backend) | Kirim 1 email OTP tes ke `MAIL_USER` (kode tidak dicetak) |
| `npm run dev` (frontend) | Vite dev server port 5173 |
| `npm run build` (frontend) | Build produksi ke `dist` |
| `.\tools\api-test.ps1` | Uji 26 kontrak API |
| `.\tools\ui-test\ui-test.js` | Uji 26 alur UI headless Chrome |
| `.\tools\ui-test\auth-test.js` | Uji 24 alur auth, avatar, OTP, role guard, responsif |
| `.\check-ui.bat` | Screenshot + smoke check halaman utama |

---

## 7. Bukti Pengujian

<<<<<<< HEAD
### 7.1 API regresi modul — 27/27 lulus
=======
### 7.1 Perlindungan data & migrasi

Sebelum migrasi pada 17 November 2026:

- Backup penuh: `backups/panambas_spk-20261117-105549.sql`.
- Pemeriksaan jumlah baris tabel utama sebelum/sesudah migrasi; tidak ada `seed`, `DROP`, `TRUNCATE`, atau reset skema.
- Migrasi `2026-11-17-profile-avatar-otp.sql` hanya menambah kolom/tabel: `users.avatar`, `users.token_version`, `password_reset_otps`, `password_reset_tokens`, `schema_migrations`.
- Tanaman tambahan pengguna (ID 14, `ssss`), akun lama, konsultasi, dan rekomendasi tetap utuh.
- Semua uji berjalan pada database yang sama tanpa menghapus data lama.

### 7.2 API regresi modul — 26/26 lulus
>>>>>>> 2780454 (Finalize Panambas TOPSIS and production features)

Cakupan:

- Health check + koneksi database.
- Login admin/pelanggan, password salah, route tanpa token.
- Guard role (pelanggan tidak bisa matriks admin).
<<<<<<< HEAD
- Katalog minimal 8 tanaman seed + kelengkapan slug, detail + 8 skor.
- Bobot total 100%, validasi bobot < 100.
- Matriks kriteria–tanaman lengkap, simpan idempoten.
=======
- Katalog 8 tanaman seed + toleransi tanaman tambahan, detail + 8 skor.
- Bobot total 100%, validasi bobot < 100.
- Matriks 8×8 (atau lebih sesuai data), simpan idempoten.
>>>>>>> 2780454 (Finalize Panambas TOPSIS and production features)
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

<<<<<<< HEAD
Catatan (9 November 2026): dua kasus lama yang mengharapkan tepat **8 tanaman** kini memverifikasi **minimal 8 tanaman seed + kelengkapan slug**, sehingga tetap lulus dengan **9 tanaman** (ada tanaman tambahan `ssss` buatan pengguna, id 14) yang sengaja **tidak dihapus**. Skrip juga memakai akun QA terisolasi (`qa.api.*@panambas.test`) yang dihapus otomatis, sehingga konsultasi/favorit akun pelanggan lama tidak tersentuh. Hasil run: **27/27 lulus**.
=======
Catatan: uji tidak menghapus tanaman ID 14 (`ssss`) atau data pengguna. Kasus yang membutuhkan jumlah tanaman memakai toleransi/penanda data seed agar tetap lulus tanpa merusak data.
>>>>>>> 2780454 (Finalize Panambas TOPSIS and production features)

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

<<<<<<< HEAD
### 7.4 Auth UI — 22/22 lulus
=======
### 7.5 Auth UI — 24/24 lulus, tanpa error console/network
>>>>>>> 2780454 (Finalize Panambas TOPSIS and production features)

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

<<<<<<< HEAD
Catatan (8 November 2026): seluruh 22 alur auth lulus. Satu-satunya error console adalah `404` dari `/uploads/img-1794023323076-756575.jpg`, yaitu foto tanaman sisa uji `ssss` (plant id 14) yang filenya tidak ada di `backend/uploads/`. Error tersebut berasal dari data lama, bukan dari alur autentikasi, dan datanya sengaja tidak dihapus.

### 7.5 Route SPA
=======
### 7.6 Perhitungan TOPSIS — 36/36 lulus
>>>>>>> 2780454 (Finalize Panambas TOPSIS and production features)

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
- MySQL produksi/TLS, kredensial Gmail App Password, dan Vercel Blob belum tersedia.
- Pengiriman email nyata dan migrasi produksi belum diuji.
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
- **Status**: DDL dan prosedur siap, tetapi DDL **belum** diterapkan ke cloud dan **tidak ada data yang dipindahkan**. Menunggu persetujuan sebelum `apply --apply` dan migrasi data.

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
- [ ] Set `CLIENT_ORIGIN` ke origin frontend produksi (saat ini `http://localhost:5173`).
- [ ] Pastikan `backend/.env` tidak ikut repo/arsip (sudah di `.gitignore`, tidak terlacak) dan hanya `backend/.env.example` berisi placeholder.
- [ ] Sajikan lewat HTTPS di belakang reverse proxy; aktifkan header keamanan (HSTS, `X-Content-Type-Options`, `X-Frame-Options`/CSP) di lapisan proxy.
- [ ] Pindahkan folder `backend/uploads/` ke volume persisten/objek storage produksi; foto lama tidak ikut repo sehingga unggahan harus dipindah terpisah.
- [ ] Batasi ukuran/tipe unggahan (sudah divalidasi server) dan lakukan backup database + uploads sebelum go-live.
- [ ] Monitoring log error, rotasi log, dan rate limit login di lapisan proxy/aplikasi.
- [ ] Jalankan ulang `api-test.ps1`, `auth-test.js`, `ui-test.js`, dan `npm run build` pada konfigurasi produksi (dengan akun QA, tanpa data pelanggan nyata).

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
| 8 TOPSIS | Deterministik, snapshot, 4 tabel + detail 7 tahap | ✅ |
| 9 Riwayat | Milik sendiri, buka ulang + detail | ✅ |
| 10 Favorit | Persist, empty state | ✅ |
| 11 Panduan & Banding | 2–4 tanaman | ✅ |
| 12 Analitik | Filter periode, CSV | ✅ |

---

## 9. Batasan yang Diketahui

- Registrasi pelanggan mandiri sudah tersedia; registrasi admin publik tetap tidak diizinkan.
- Deployment internet publik **belum dijalankan**. Konfigurasi Vercel disiapkan, tetapi URL produksi, MySQL produksi/TLS, Vercel Blob, dan migrasi produksi belum diuji.
- TiDB Cloud Starter `panambasprod01`: koneksi TLS/autentikasi dan `CREATE DATABASE IF NOT EXISTS panambas_spk` **sudah berhasil**. DDL create-only dan prosedur backup/migrasi sudah disiapkan (§7.15, `TIDB_MIGRATION.md`), tetapi DDL belum diterapkan dan data belum dipindahkan — menunggu persetujuan. Konfigurasi `.env` XAMPP tidak diubah.
- Pengiriman email OTP nyata belum diuji karena kredensial Gmail App Password belum tersedia. Pengujian lokal memakai `MAIL_DEV_LOG=true` yang hanya menulis ke `backend/logs/mail-dev.log` (tidak aktif di produksi).
- Pemeriksaan SMTP aman sudah tersedia: `npm run check:smtp` dan `GET /api/mail/health` (admin). Status saat ini: `dev-log`, SMTP belum terkonfigurasi; hasil `check:smtp` tidak membocorkan kredensial.
- Bila Gmail menolak autentikasi, backend mengembalikan pesan aman yang menyarankan App Password; OTP tetap dihapus dan respons `forgot-password` tetap generik.
- ngrok belum dijalankan; panduan demo tersedia di `docs/NGROK_DEMO.md`. Tunnel hanya untuk demo sementara dan wajib dilindungi Basic Auth/Google OAuth.
- Akun admin hasil seed pada database lokal masih memakai password awal. Ganti melalui **Profil → Ubah password** sebelum produksi; jangan reset database.
- Tanaman tambahan pengguna (ID 14, `ssss`) dan data lama sengaja dipertahankan; uji memakai toleransi, bukan menghapus data.
- Ekspor CSV dibuat di browser, bukan endpoint server.
- Bila total bobot kriteria diubah menjadi ≠ 100%, konsultasi sengaja ditolak `422` sampai admin merapikan bobot.
- File `.env` berisi kredensial lokal; jangan dibagikan. Untuk produksi, ganti `JWT_SECRET`, password database, dan gunakan kredensial terpisah.
- File unggahan lokal di `backend/uploads/` tidak persisten pada Vercel; produksi harus memakai `STORAGE_DRIVER=vercel-blob` atau penyimpanan objek lain.
- Gambar tanaman tambahan yang berada di `backend/uploads/` perlu dipindahkan manual ke penyimpanan produksi bila tanaman tersebut dipakai.

---

## 10. Cara Melanjutkan Pekerjaan

1. Baca `SOT.md` → `ROUTES.md` → `MODULE_SPEC.md` → dokumen terkait.
2. Tentukan modul/file yang disentuh; jangan mengubah modul lain tanpa alasan.
3. Jika spesifikasi berubah, perbarui dokumen SOT lebih dulu.
4. Jalankan `npm run build` dan kedua skrip uji sebelum menyatakan selesai.
5. Catat perubahan dan hasil uji di dokumen ini.
6. Bila kuota AI habis di tengah pekerjaan: jalankan `start-panambas.bat`, gunakan `check-ui.bat` untuk melihat tampilan, lalu lanjutkan dari daftar status di atas tanpa perlu membuka seluruh riwayat percakapan.
