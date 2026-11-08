# Implementation Plan & Status — Panambas

Dokumen ini mencatat **urutan implementasi, status aktual, bukti pengujian, dan cara menjalankan ulang** proyek. Sumber kebenaran produk tetap `SOT.md`.

| Atribut | Nilai |
| --- | --- |
| Versi implementasi | 1.0.0 |
| Mulai | 3 November 2026 |
| Selesai | 6 November 2026 |
| Lokasi | `C:\xampp\htdocs\panambas` |
| Status | **Selesai & teruji** (12/12 modul; auth 29/29 API + 22/22 UI; regresi UI 23/23; regresi API 27/27) |
| Pembaruan terakhir | 9 November 2026 — isolasi akun uji, verifikasi placeholder foto, audit keamanan pra-produksi (tanpa reset database) |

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
| 14 | Pengujian | 26 API test + 23 UI test + cek route + build | ✅ |
| 15 | Dokumentasi & tooling | 8 dokumen SOT, README, skrip start/check, ZIP | ✅ |

---

## 3. Arsitektur yang Dibangun

```
panambas/
├─ backend/
│  ├─ src/
│  │  ├─ server.js            # Express, static frontend, SPA fallback
│  │  ├─ config/db.js         # pool mysql2
│  │  ├─ middleware/auth.js   # JWT + role guard
│  │  ├─ middleware/error.js  # 404 + error handler JSON
│  │  ├─ routes/              # auth, plants, criteria, matrix,
│  │  │                       # consultations, favorites, analytics, uploads
│  │  ├─ utils/topsis.js      # mesin TOPSIS
│  │  └─ db/                  # schema.sql + seed.js
│  ├─ uploads/                # gambar unggahan
│  └─ .env                    # kredensial lokal (jangan di-commit)
├─ frontend/
│  ├─ src/
│  │  ├─ pages/               # customer/*, admin/*, Login, Profile, NotFound
│  │  ├─ components/          # layout, UI reusable, PlantCard, ProtectedRoute
│  │  ├─ context/             # AuthContext, ToastContext
│  │  ├─ hooks/               # useFavorites
│  │  └─ lib/                 # api client, constants label, format
│  ├─ public/plants/          # 8 gambar seed
│  └─ dist/                   # build produksi yang disajikan Express
├─ tools/                     # skrip uji API/UI & screenshot
└─ *.md                       # dokumen SOT
```

Frontend produksi dan API berjalan di **satu origin** `http://localhost:4000`, sehingga tidak ada masalah CORS pada mode produksi.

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
| `npm start` (backend) | Jalankan API + frontend produksi di port 4000 |
| `npm run dev` (backend) | Watch mode API |
| `npm run dev` (frontend) | Vite dev server port 5173 |
| `npm run build` (frontend) | Build produksi ke `dist` |
| `.\tools\api-test.ps1` | Uji 26 kontrak API |
| `.\tools\ui-test\ui-test.js` | Uji 23 alur UI headless Chrome |
| `.\tools\ui-test\auth-test.js` | Uji login universal, registrasi, role guard, logout, responsif |
| `npm run test:auth` (backend) | Uji 29 kontrak API auth + pembersihan akun uji |
| `.\check-ui.bat` | Screenshot + smoke check halaman utama |

---

## 7. Bukti Pengujian

### 7.1 API regresi modul — 27/27 lulus

Cakupan:

- Health check + koneksi database.
- Login admin/pelanggan, password salah, route tanpa token.
- Guard role (pelanggan tidak bisa matriks admin).
- Katalog minimal 8 tanaman seed + kelengkapan slug, detail + 8 skor.
- Bobot total 100%, validasi bobot < 100.
- Matriks kriteria–tanaman lengkap, simpan idempoten.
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

Catatan (9 November 2026): dua kasus lama yang mengharapkan tepat **8 tanaman** kini memverifikasi **minimal 8 tanaman seed + kelengkapan slug**, sehingga tetap lulus dengan **9 tanaman** (ada tanaman tambahan `ssss` buatan pengguna, id 14) yang sengaja **tidak dihapus**. Skrip juga memakai akun QA terisolasi (`qa.api.*@panambas.test`) yang dihapus otomatis, sehingga konsultasi/favorit akun pelanggan lama tidak tersentuh. Hasil run: **27/27 lulus**.

### 7.2 UI regresi modul — 23/23 lulus, tanpa error console/network

Cakupan:

- Login pelanggan & admin lewat form.
- 9 halaman pelanggan + 6 halaman admin.
- Role guard dua arah (`/admin` ↔ `/app`).
- Wizard konsultasi 4 langkah sampai `/app/hasil/:id`.
- 4 tab transparansi perhitungan.
- Modal tambah tanaman.
- Responsif 390px tanpa overflow horizontal.

Perintah:

```powershell
cd .\tools\ui-test
npm install
node ui-test.js
```

### 7.3 Auth API — 29/29 lulus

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
- Admin tetap dapat mengakses matriks dan analitik.
- Katalog publik tetap `200`.

Akun uji dihapus kembali setelah pengujian (dengan backup baris akun + log ke folder temp); data lama tidak berubah.

### 7.4 Auth UI — 22/22 lulus

Perintah:

```powershell
cd .\tools\ui-test
node auth-test.js
```

Cakupan:

- Halaman login tidak memuat teks/kredensial akun demo; field email & password kosong.
- Layout dua kolom desktop (panel branding + form) dan panel kiri tersembunyi di mobile.
- Tautan “Daftar sebagai Pelanggan” menuju `/register`.
- Form registrasi lengkap; validasi nama, email, password, dan konfirmasi tampil.
- Registrasi lewat UI → redirect ke `/login` dengan banner sukses → login → `/app`.
- Logout pelanggan dan admin menghapus sesi; route privat kembali ke `/login`.
- Pelanggan lama tetap dapat login; pelanggan tidak bisa membuka `/admin`; admin diarahkan dari `/app` ke `/admin`.
- Pelanggan membuka hasil rekomendasi tersimpan (snapshot) tanpa membuat konsultasi baru.
- Menu admin (tanaman, kriteria, matriks, analitik) dapat dibuka.
- Login dan registrasi pada viewport 390px tanpa overflow horizontal.
- Akun uji UI dibersihkan otomatis setelah pengujian.

Catatan (8 November 2026): seluruh 22 alur auth lulus. Satu-satunya error console adalah `404` dari `/uploads/img-1794023323076-756575.jpg`, yaitu foto tanaman sisa uji `ssss` (plant id 14) yang filenya tidak ada di `backend/uploads/`. Error tersebut berasal dari data lama, bukan dari alur autentikasi, dan datanya sengaja tidak dihapus.

### 7.5 Route SPA

Semua route (`/`, `/app/*`, `/admin/*`, `/login`, `/register`, halaman tidak dikenal) mengembalikan `200` dan memuat `<div id="root">`; API tidak dikenal mengembalikan `404 JSON`.

### 7.6 Build

`npm run build` sukses tanpa peringatan ukuran chunk (manual chunk: react, charts, icons).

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
| 1 Autentikasi | Login universal, registrasi pelanggan, guard role, profil, logout | ✅ |
| 2 Dashboard Admin | Statistik, tren, aktivitas | ✅ |
| 3 Katalog | 8 tanaman, filter, detail | ✅ |
| 4 CRUD Tanaman | Create/update/delete + upload | ✅ |
| 5 Kriteria & Bobot | Total 100%, CRUD, C9 | ✅ |
| 6 Matriks | 8×8, skor 1–5 | ✅ |
| 7 Konsultasi | Wizard 4 langkah, validasi | ✅ |
| 8 TOPSIS | Deterministik, snapshot, 4 tabel | ✅ |
| 9 Riwayat | Milik sendiri, buka ulang | ✅ |
| 10 Favorit | Persist, empty state | ✅ |
| 11 Panduan & Banding | 2–4 tanaman | ✅ |
| 12 Analitik | Filter periode, CSV | ✅ |

---

## 9. Batasan yang Diketahui

- Registrasi pelanggan mandiri sudah tersedia; registrasi admin publik tetap tidak diizinkan.
- Deployment internet publik belum dikonfigurasi; backend masih berjalan di XAMPP lokal dan membutuhkan database MySQL yang dapat diakses dari host produksi.
- Akun admin hasil seed pada database lokal masih memakai password awal. Ganti melalui **Profil → Ubah password** sebelum produksi; jangan reset database.
- Reset password via email, notifikasi, pembayaran, dan aplikasi mobile di luar ruang lingkup.
- Ekspor CSV dibuat di browser, bukan endpoint server.
- Bila total bobot kriteria diubah menjadi ≠ 100%, konsultasi sengaja ditolak `422` sampai admin merapikan bobot.
- File `.env` berisi kredensial lokal; jangan dibagikan. Untuk produksi, ganti `JWT_SECRET` dan password database.

---

## 10. Cara Melanjutkan Pekerjaan

1. Baca `SOT.md` → `ROUTES.md` → `MODULE_SPEC.md` → dokumen terkait.
2. Tentukan modul/file yang disentuh; jangan mengubah modul lain tanpa alasan.
3. Jika spesifikasi berubah, perbarui dokumen SOT lebih dulu.
4. Jalankan `npm run build` dan kedua skrip uji sebelum menyatakan selesai.
5. Catat perubahan dan hasil uji di dokumen ini.
6. Bila kuota AI habis di tengah pekerjaan: jalankan `start-panambas.bat`, gunakan `check-ui.bat` untuk melihat tampilan, lalu lanjutkan dari daftar status di atas tanpa perlu membuka seluruh riwayat percakapan.
