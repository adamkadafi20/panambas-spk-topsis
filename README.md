# Panambas — Plant Decision Lab

Sistem Pendukung Keputusan (SPK) pemilihan tanaman hias indoor menggunakan metode **TOPSIS** berbasis website. Pelanggan mengisi preferensi ruangan, sistem memberi ranking tanaman yang paling sesuai; admin mengelola tanaman, kriteria, bobot, matriks keputusan, dan laporan.

| | |
| --- | --- |
| Frontend | React 18 + Vite + Tailwind CSS + React Router + Lucide |
| Backend | Node.js + Express + JWT + bcrypt + multer |
| Database | MySQL/MariaDB (`panambas_spk`) |
| Hosting lokal | **http://localhost:4000** (frontend produksi + API) |
| Autentikasi | Login universal (admin/pelanggan) + registrasi pelanggan mandiri |
| Data | 8 tanaman · 8 kriteria · bobot 100% · akun admin + pelanggan terdaftar |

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

# UI regresi modul (23 alur)
cd .\tools\ui-test
npm install   # sekali saja
node ui-test.js

# UI autentikasi: login tanpa demo, registrasi, role guard, logout (22 alur)
node auth-test.js

# Opsional: arahkan uji ke instance lain (default http://localhost:4000)
$env:PANAMBAS_BASE_URL='http://localhost:4010'; node auth-test.js
```

Uji API autentikasi (registrasi, role injection, guard, pesan generik) beserta pembersihan akun uji:

```powershell
cd .\backend
npm run test:auth
```

> `tools/api-test.ps1` dan `ui-test.js` kini memakai akun QA terisolasi (`qa.*@panambas.test`) dan menghapusnya otomatis (beserta konsultasi/rekomendasi/log via cascade) sehingga data pelanggan lama tidak tersentuh. `auth-test.js` menguji autentikasi tanpa membuat konsultasi.

> Tips saat kuota AI habis: cukup jalankan `check-ui.bat`, buka screenshot yang relevan, lalu lanjutkan pekerjaan dari status di `IMPLEMENTATION_PLAN.md`. Tidak perlu membuka ulang seluruh percakapan.

Distribusi dokumen + source (tanpa `node_modules`, `.env`, dan screenshot) tersedia sebagai `panambas-source.zip` di root proyek.

---

## Fitur (12 Modul)

**Pelanggan**

1. Login universal, registrasi pelanggan, dan profil.
2. Beranda ringkasan.
3. Katalog + pencarian/filter/detail.
4. Konsultasi wizard 4 langkah.
5. Hasil TOPSIS + 4 tabel transparansi perhitungan.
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
│  ├─ src/routes/           # auth, plants, criteria, matrix, consultations,
│  │                        # favorites, analytics, uploads
│  ├─ src/utils/topsis.js   # mesin TOPSIS deterministik
│  └─ src/db/               # schema.sql, seed.js
├─ frontend/                # React + Vite + Tailwind
│  ├─ src/pages/            # customer/* dan admin/*
│  ├─ src/components/       # layout + UI reusable
│  ├─ src/lib/              # api client, constants, format
│  └─ dist/                 # build produksi (disajikan backend)
├─ tools/
│  ├─ api-test.ps1
│  ├─ ui-test/              # ui-test.js, screenshot.js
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
# npm run seed   # opsional, hanya untuk instalasi lokal baru
```

`npm run seed` bersifat **destruktif**: menghapus tabel lama dan mengisi data awal (8 tanaman, 8 kriteria, akun, konsultasi, favorit). **Jangan jalankan pada database yang datanya ingin dipertahankan.**

### Environment Variable

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `DB_HOST` | Ya | Host MySQL, default `127.0.0.1` |
| `DB_PORT` | Ya | Port MySQL, default `3306` |
| `DB_USER` | Ya | User database |
| `DB_PASSWORD` | Ya | Password database (jangan di-commit) |
| `DB_NAME` | Ya | Nama database, default `panambas_spk` |
| `PORT` | Tidak | Port API, default `4000` |
| `JWT_SECRET` | Ya saat produksi | Secret penandatangan JWT; wajib diisi pada `NODE_ENV=production` |
| `CLIENT_ORIGIN` | Produksi | Origin frontend yang diizinkan, pisahkan dengan koma bila lebih dari satu |
| `NODE_ENV` | Produksi | Set `production` agar `JWT_SECRET` wajib tersedia |

Generate secret yang kuat, misalnya:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Jangan pernah menaruh `.env`, password database, atau `JWT_SECRET` di repositori/frontend.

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

## Dokumentasi SOT

| Dokumen | Isi |
| --- | --- |
| `SOT.md` | Visi, ruang lingkup, aturan bisnis, kriteria, TOPSIS, acceptance |
| `DESIGN_SYSTEM.md` | Warna, tipografi, spacing, komponen, aturan UI |
| `MODULE_SPEC.md` | Spesifikasi rinci 12 modul |
| `DATA_MODEL.md` | Tabel, relasi, snapshot perhitungan |
| `ROUTES.md` | Route frontend & kontrak API |
| `IMPLEMENTATION_PLAN.md` | Urutan, status, bukti uji, troubleshooting |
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
| Halaman login tapi data kosong | Database belum di-seed | `cd backend; npm run seed` |
| Perubahan tidak terlihat | `dist/` belum di-build | `cd frontend; npm run build` |
| Port 4000 dipakai proses lain | Instance lama masih hidup | `.\stop-panambas.bat` lalu start lagi |
| Screenshot gagal | Chrome/Edge tidak ada | Install Chrome atau ubah `BROWSER_CANDIDATES` di `tools/ui-test/screenshot.js` |
| UI test gagal login | Seed belum dijalankan | `npm run seed` di backend |

Log backend: `backend/logs/api.out.log` dan `backend/logs/api.err.log`.

---

## Lisensi

Proyek akademik. Data dan gambar tanaman digunakan untuk keperluan demonstrasi.
