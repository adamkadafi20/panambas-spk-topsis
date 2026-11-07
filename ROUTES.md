# Routes & API Contract — Panambas

Dokumen ini adalah sumber kebenaran untuk **struktur halaman, navigasi, dan kontrak API**. Aturan bisnis ada di `SOT.md`; perilaku modul ada di `MODULE_SPEC.md`.

| Lingkungan | Frontend | API |
| --- | --- | --- |
| Produksi lokal (Express) | `http://localhost:4000` | `http://localhost:4000/api` |
| Pengembangan (Vite) | `http://localhost:5173` | proxy `/api` → `http://localhost:4000/api` |

Semua request/response memakai **JSON** (`Content-Type: application/json`), kecuali unggah gambar memakai `multipart/form-data`.

---

## 1. Route Frontend

### 1.1 Publik

| Path | Komponen | Akses | Keterangan |
| --- | --- | --- | --- |
| `/` | `RootRedirect` | Semua | Menunggu sesi; tamu → `/login`, admin → `/admin`, pelanggan → `/app` |
| `/login` | `Login` | Tamu | Form login universal tanpa akun demo; pengguna yang sudah login dialihkan ke beranda role |
| `/register` | `Register` | Tamu | Registrasi pelanggan (nama, email, password, konfirmasi); pengguna yang sudah login dialihkan ke beranda role |
| `*` | `NotFound` | Semua | Halaman 404 dengan tautan kembali |

### 1.2 Area Pelanggan (`role = customer`)

Layout: `DashboardLayout area="customer"` — sidebar Beranda, Katalog, Konsultasi, Riwayat, Favorit, Panduan, Perbandingan, Profil, Logout.

| Path | Komponen | Data / API | Catatan |
| --- | --- | --- | --- |
| `/app` | `Home` | `/api/plants`, `/api/consultations`, `/api/favorites` | Ringkasan, rekomendasi terbaru, tanaman pilihan |
| `/app/katalog` | `Catalog` | `GET /api/plants` | Query URL: `search`, `category`, `care`, `petSafe=1`, `sort` (`name`, `priceAsc`, `priceDesc`, `newest`) |
| `/app/katalog/:slug` | `PlantDetail` | `GET /api/plants/:slug` | Skor matriks, tips, peringatan, tombol favorit & bandingkan |
| `/app/konsultasi` | `Consultation` | `GET /api/plants`, `GET /api/criteria`, `POST /api/consultations`, `POST /api/uploads` | Wizard 4 langkah: ruangan → rutinitas → hewan/catatan → review |
| `/app/hasil/:id` | `Result` | `GET /api/consultations/:id` | Ranking + tab Matriks X, Normalisasi R, Terbobot Y, Jarak & Preferensi |
| `/app/riwayat` | `History` | `GET /api/consultations` | Daftar konsultasi milik sendiri + pencarian |
| `/app/riwayat/:id` | `Result` | `GET /api/consultations/:id` | Membuka hasil lama dari snapshot |
| `/app/favorit` | `Favorites` | `GET/POST/DELETE /api/favorites` | Empty state bila belum ada favorit |
| `/app/panduan` | `Guide` | `GET /api/plants` | Panduan cahaya, siram, kelembapan, suhu, tips, peringatan |
| `/app/perbandingan` | `Compare` | `GET /api/plants` | Query URL `plants=1,2,3`; maksimal 4 tanaman |
| `/app/profil` | `Profile` | `GET /api/auth/me`, `PUT /api/auth/profile` | Ubah nama, telepon, alamat, password opsional |
| `/app/*` salah | `NotFound` | — | 404 di dalam shell pelanggan |

### 1.3 Area Admin (`role = admin`)

Layout: `DashboardLayout area="admin"` — sidebar Dashboard, Data Tanaman, Kriteria & Bobot, Matriks Keputusan, Analitik & Laporan, Profil, Logout.

| Path | Komponen | Data / API | Catatan |
| --- | --- | --- | --- |
| `/admin` | `AdminDashboard` | `GET /api/analytics/summary` | Statistik, tren 6 bulan, aktivitas, tanaman teratas, distribusi |
| `/admin/tanaman` | `AdminPlants` | `GET/POST/PUT/DELETE /api/plants`, `POST /api/uploads` | Tabel + pencarian/filter, modal tambah/edit, konfirmasi hapus |
| `/admin/kriteria` | `Criteria` | `GET/POST/PUT/DELETE /api/criteria`, `PUT /api/criteria/weights` | Total bobot live, validasi tepat 100% |
| `/admin/matriks` | `Matrix` | `GET /api/matrix`, `PUT /api/matrix/:plantId` | Sel skor 1–5, simpan per baris |
| `/admin/analitik` | `Analytics` | `GET /api/analytics/summary`, `GET /api/analytics/reports` | Filter periode, tabel laporan, ekspor CSV (dibuat di browser) |
| `/admin/profil` | `Profile` | `GET /api/auth/me`, `PUT /api/auth/profile` | Sama dengan profil pelanggan |
| `/admin/*` salah | `NotFound` | — | 404 di dalam shell admin |

### 1.4 Aturan redirect

1. Tamu yang membuka route terproteksi → `/login` (menyimpan `from` di state navigasi bila tersedia).
2. Pelanggan yang membuka `/admin/*` → `/app`.
3. Admin yang membuka `/app/*` → `/admin`.
4. Root `/` selalu mengarah ke beranda sesuai role setelah sesi selesai dimuat.
5. Respons API `401` pada request selain login → hapus token & paksa `/login`.
6. Setelah login sukses → admin `/admin`, pelanggan `/app`.
7. Setelah konsultasi sukses → `/app/hasil/:id`.

---

## 2. Konvensi API

### 2.1 Autentikasi

- Login mengembalikan JWT (`HS256`, berlaku **7 hari**).
- Kirim pada setiap request terproteksi:

```http
Authorization: Bearer <token>
```

- Frontend menyimpan token di `localStorage` dengan kunci `panambas_token` dan user di `panambas_user`.
- Middleware backend: `requireAuth` memverifikasi JWT dan memuat ulang user dari database; `requireRole('admin')` membatasi akses.

### 2.2 Format respons

Sukses:

```json
{ "message": "Opsional.", "data_key": "..." }
```

Error:

```json
{ "message": "Pesan yang aman ditampilkan ke pengguna.", "errors": ["Opsional untuk validasi."] }
```

| Status | Arti |
| --- | --- |
| `200` | OK |
| `201` | Dibuat / diproses |
| `400` | Validasi input gagal |
| `401` | Token tidak ada / kedaluwarsa / kredensial salah |
| `403` | Role atau kepemilikan data tidak sesuai |
| `404` | Resource/endpoint tidak ditemukan |
| `422` | Aturan bisnis mencegah perhitungan (bobot ≠ 100%, tidak ada alternatif layak) |
| `500` | Kesalahan server (pesan generik) |

### 2.3 Health check

`GET /api/health` — publik.

```json
{ "status": "ok", "database": "connected", "time": "2026-11-03T09:00:00.000Z" }
```

Jika database putus: `500` + `{ "status": "error", "database": "disconnected" }`.

---

## 3. Endpoint API

### 3.1 Auth — `/api/auth`

| Method | Path | Akses | Body | Respons |
| --- | --- | --- | --- | --- |
| `POST` | `/register` | Publik | `{ name, email, password, confirmPassword }` | `201 { message, user }` |
| `POST` | `/login` | Publik | `{ email, password }` | `200 { token, user }` |
| `GET` | `/me` | Login | — | `200 { user }` |
| `PUT` | `/profile` | Login | `{ name, phone?, address?, password? }` | `200 { message }` |

Aturan:

- `email` dinormalisasi `trim().toLowerCase()` dan harus unik.
- Registrasi selalu menyimpan role `customer`; nilai `role` dari body diabaikan.
- `name` minimal 2 karakter; password registrasi/perubahan minimal 8 karakter serta mengandung huruf dan angka.
- Password salah / email tidak ada → `401` pesan generik yang sama (tidak membocorkan status email).
- Email dan role tidak dapat diubah dari endpoint profil.
- Registrasi, login, dan perubahan profil dicatat ke `activity_logs`.
- Respons registrasi tidak pernah memuat password atau hash password.

Contoh respons login:

```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 2,
    "name": "Budi Santoso",
    "email": "budi@example.com",
    "role": "customer",
    "phone": "0812...",
    "address": "Bandung",
    "createdAt": "2026-11-03T09:00:00.000Z"
  }
}
```

### 3.2 Tanaman — `/api/plants`

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| `GET` | `/` | Publik | Daftar tanaman + daftar kategori |
| `GET` | `/:identifier` | Publik | Detail berdasarkan **ID atau slug** + 8 skor kriteria |
| `POST` | `/` | Admin | Tambah tanaman, otomatis membuat 8 skor awal `3` |
| `PUT` | `/:id` | Admin | Ubah tanaman |
| `DELETE` | `/:id` | Admin | Hapus tanaman (skor, favorit, rekomendasi ikut terhapus via FK) |

Query `GET /api/plants`:

| Parameter | Nilai | Default |
| --- | --- | --- |
| `search` | teks; mencari nama, nama latin, kategori | kosong |
| `category` | kategori persis | kosong |
| `care` | `easy`, `medium`, `hard` | kosong |
| `petSafe` | `1` untuk hanya tanaman aman hewan | kosong |
| `maxPrice` | angka Rupiah | kosong |
| `sort` | `name`, `priceAsc`, `priceDesc`, `newest` | `name` |

Respons daftar:

```json
{
  "plants": [ { "id": 1, "slug": "monstera-deliciosa", "name": "Monstera Deliciosa", "...": "..." } ],
  "categories": ["Bunga", "Daun Lebar", "Gantung", "Merambat", "Sukulen"]
}
```

Field tanaman yang dikembalikan: `id, slug, name, latinName, category, price, size, light, water, humidity, tempMin, tempMax, care, petSafe, stock, description, tips, warning, image, createdAt`.

Body tambah/ubah:

```json
{
  "name": "Uji Tanaman",
  "latinName": "Testus plantus",
  "category": "Daun Lebar",
  "price": 50000,
  "size": "small",
  "light": "low",
  "water": "rare",
  "humidity": "low",
  "tempMin": 18,
  "tempMax": 28,
  "care": "easy",
  "petSafe": true,
  "stock": 5,
  "description": "Deskripsi.",
  "tips": "Tips.",
  "warning": "Peringatan.",
  "image": "/uploads/img-....jpg"
}
```

Validasi penting: nama ≥ 2 karakter, kategori wajib, harga > 0, stok ≥ 0, suhu minimal < maksimal, enum valid.

Contoh detail:

```json
{
  "plant": { "id": 1, "name": "Monstera Deliciosa", "...": "..." },
  "scores": [ { "code": "C1", "score": 4 }, { "code": "C2", "score": 5 } ]
}
```

### 3.3 Kriteria & Bobot — `/api/criteria`

| Method | Path | Akses | Body | Respons |
| --- | --- | --- | --- | --- |
| `GET` | `/` | Publik | — | `200 { criteria, totalWeight }` |
| `PUT` | `/weights` | Admin | `{ weights: [{ id, weight }] }` | `200 { message, criteria, totalWeight }` |
| `POST` | `/` | Admin | `{ name, description?, weight?, attribute? }` | `201 { message, criterion }` |
| `PUT` | `/:id` | Admin | `{ name, description?, weight?, attribute? }` | `200 { message, criterion }` |
| `DELETE` | `/:id` | Admin | — | `200 { message }` |

Aturan:

- Total bobot seluruh kriteria harus **tepat 100%** (`±0.01`).
- Bobot tunggal `0–100`; create/update tidak boleh membuat total melebihi 100.
- `attribute` hanya `benefit` atau `cost` (dataset resmi memakai `benefit`).
- Kode kriteria baru dihitung dari nomor `C<n>` tertinggi + 1 (contoh setelah C8 → `C9`).
- Minimal satu kriteria harus tersisa.
- Konsultasi ditolak `422` bila total bobot ≠ 100%.

Field respons: `id, code, name, description, weight, attribute, sortOrder`.

### 3.4 Matriks Keputusan — `/api/matrix`

Seluruh endpoint **admin-only**.

| Method | Path | Body | Respons |
| --- | --- | --- | --- |
| `GET` | `/` | — | `200 { plants, criteria, matrix }` |
| `PUT` | `/:plantId` | `{ scores: { C1: 1..5, ..., C8: 1..5 } }` | `200 { message }` |

Bentuk `matrix`: objek dengan kunci `plantId`, lalu kunci kode kriteria:

```json
{
  "plants": [ { "id": 1, "name": "Monstera Deliciosa", "slug": "monstera-deliciosa", "image": "/plants/monstera.jpg", "price": 185000 } ],
  "criteria": [ { "id": 1, "code": "C1", "name": "Kecocokan Intensitas Cahaya", "weight": 20, "attribute": "benefit" } ],
  "matrix": { "1": { "C1": 4, "C2": 5, "C3": 4, "C4": 5, "C5": 4, "C6": 3, "C7": 4, "C8": 3 } }
}
```

- Setiap kode kriteria wajib ada dan bernilai `1–5`.
- Penyimpanan memakai transaksi + `INSERT ... ON DUPLICATE KEY UPDATE`.
- Respons `400` bila ada skor di luar rentang; `404` bila tanaman tidak ada.

### 3.5 Konsultasi — `/api/consultations`

Seluruh endpoint **login**. Pelanggan hanya melihat datanya sendiri; admin dapat melihat semua.

| Method | Path | Akses | Body / Query | Respons |
| --- | --- | --- | --- | --- |
| `POST` | `/` | Login | preferensi (lihat di bawah) | `201 { message, consultationId, consultation, result }` |
| `GET` | `/` | Login | `q?`, `limit?` (maks 200) | `200 { consultations }` |
| `GET` | `/:id` | Login / pemilik / admin | — | `200 { consultation, calculation, recommendations }` |

Body konsultasi:

```json
{
  "light": "bright",
  "temperature": 27,
  "humidity": "high",
  "area": "large",
  "water": "weekly",
  "experience": "beginner",
  "budget": 250000,
  "petOwner": true,
  "notes": "Ruang tamu dekat jendela, ada kucing.",
  "photo": "/uploads/img-....jpg"
}
```

Validasi:

- `light`: `low|medium|bright|full`
- `humidity`: `low|medium|high`
- `area`: `small|medium|large`
- `water`: `rare|weekly|frequent|daily`
- `experience`: `beginner|intermediate|expert`
- `temperature`: 10–45 °C
- `budget`: minimal Rp10.000
- `notes`: maksimal 1000 karakter
- `photo` opsional (URL hasil unggah)

Alur server:

1. Cek total bobot = 100% → jika tidak, `422`.
2. Jalankan filter kelayakan (hewan, anggaran) dan TOPSIS.
3. Bila tidak ada alternatif layak → `422 { message, excluded }`.
4. Simpan `consultations` + snapshot `calculation` + baris `recommendations` dalam satu transaksi.

Respons konsultasi berisi ringkasan preferensi, `eligibleCount`, `excludedCount`, `topPlant`, `topImage`, `topScore`, serta objek `result` lengkap (criteria, ideal positive/negative, rows).

`GET /:id` mengembalikan snapshot `calculation` yang tersimpan, sehingga hasil lama tidak berubah saat data master diperbarui. Pelanggan lain → `403`; data tidak ada → `404`.

### 3.6 Favorit — `/api/favorites`

Seluruh endpoint **login**.

| Method | Path | Respons |
| --- | --- | --- |
| `GET` | `/` | `200 { favorites }` — daftar tanaman favorit milik user |
| `POST` | `/:plantId` | `201 { message }` — idempoten (`ON DUPLICATE KEY`) |
| `DELETE` | `/:plantId` | `200 { message }` — idempoten bila belum ada |

Tanaman tidak ditemukan → `404`.

### 3.7 Analitik — `/api/analytics`

Seluruh endpoint **admin-only**.

| Method | Path | Query | Respons |
| --- | --- | --- | --- |
| `GET` | `/summary` | — | `200 { stats, trend, topPlants, distribution, scoreBuckets, recentActivity, recentConsultations }` |
| `GET` | `/reports` | `from?`, `to?` (`YYYY-MM-DD`) | `200 { reports }` |

`stats`: `plants, criteria, customers, consultations, recommendations, favorites, avgPreference`.
`trend`: 6 bulan terakhir, `{ month, label, total }`.
`scoreBuckets`: `{ sangatSesuai, sesuai, cukup, kurang }` berdasarkan skor peringkat 1.
Ekspor CSV dilakukan di browser dari data `/reports` (tidak ada endpoint CSV terpisah).

### 3.8 Unggah — `/api/uploads`

| Method | Path | Akses | Body | Respons |
| --- | --- | --- | --- | --- |
| `POST` | `/` | Login | `multipart/form-data`, field `image` | `201 { message, url }` |

- MIME harus `image/*`; ekstensi aman `jpg/jpeg/png/webp` (selain itu disimpan `.jpg`).
- Maksimal **2 MB**.
- File disimpan di `backend/uploads/` dan disajikan pada `/uploads/<filename>`.
- Respons `400` bila tidak ada file; `401` bila tanpa token.

### 3.9 Static & fallback

- `GET /uploads/*` → file unggahan.
- `GET /plants/*` (dari `frontend/dist/plants`) → gambar seed.
- `GET /assets/*` → bundle Vite.
- Route non-API/non-uploads → `frontend/dist/index.html` (SPA fallback).
- Endpoint API tidak dikenal → `404 { message: "Endpoint ... tidak ditemukan." }`.
- Bila `frontend/dist` belum ada, `GET /` mengembalikan pesan API aktif.

---

## 4. Contoh Alur Request

### Registrasi → login → konsultasi → hasil

```http
POST /api/auth/register
{ "name": "Nama Pelanggan", "email": "pelanggan@contoh.id",
  "password": "<password-kuat>", "confirmPassword": "<password-kuat>" }
→ 201 { message, user: { id, name, email, role: "customer" } }

POST /api/auth/login
{ "email": "pelanggan@contoh.id", "password": "<password-kuat>" }
→ 200 { token, user }

POST /api/consultations
Authorization: Bearer <token>
{ "light": "bright", "temperature": 27, "humidity": "high", "area": "large",
  "water": "weekly", "experience": "beginner", "budget": 250000, "petOwner": true }
→ 201 { consultationId: 12, result: { rows: [...] } }

GET /api/consultations/12
Authorization: Bearer <token>
→ 200 { consultation, calculation, recommendations }
```

---

## 5. Verifikasi Route

```powershell
# Semua halaman SPA harus 200 dan memuat <div id="root">
$routes = @('/', '/app', '/app/katalog', '/app/konsultasi', '/app/riwayat',
  '/app/favorit', '/app/panduan', '/app/perbandingan', '/app/profil',
  '/admin', '/admin/tanaman', '/admin/kriteria', '/admin/matriks',
  '/admin/analitik', '/login', '/register', '/tidak-ada')
foreach ($r in $routes) {
  $res = Invoke-WebRequest -Uri "http://localhost:4000$r" -UseBasicParsing
  "{0,-24} {1} {2}" -f $r, $res.StatusCode, ($res.Content -match '<div id="root">')
}
```

Bukti pengujian lengkap (route, API, UI, mobile) ada di `IMPLEMENTATION_PLAN.md`.
