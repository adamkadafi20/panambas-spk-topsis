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
| `/login` | `Login` | Tamu | Form login universal tanpa akun demo; pengguna yang sudah login dialihkan ke beranda role; tautan “Lupa password?” |
| `/register` | `Register` | Tamu | Registrasi pelanggan (nama, email, password, konfirmasi); pengguna yang sudah login dialihkan ke beranda role |
| `/lupa-password` | `ForgotPassword` | Tamu | Wizard 3 langkah: email → kode OTP 6 digit → password baru; sukses langsung membuat sesi |
| `*` | `NotFound` | Semua | Halaman 404 dengan tautan kembali |

### 1.2 Area Pelanggan (`role = customer`)

Layout: `DashboardLayout area="customer"` — sidebar Beranda, Katalog, Konsultasi, Riwayat, Favorit, Panduan, Perbandingan, Profil, Logout.

| Path | Komponen | Data / API | Catatan |
| --- | --- | --- | --- |
| `/app` | `Home` | `/api/plants`, `/api/consultations`, `/api/favorites` | Ringkasan, rekomendasi terbaru, tanaman pilihan |
| `/app/katalog` | `Catalog` | `GET /api/plants` | Query URL: `search`, `category`, `care`, `petSafe=1`, `sort` (`name`, `priceAsc`, `priceDesc`, `newest`) |
| `/app/katalog/:slug` | `PlantDetail` | `GET /api/plants/:slug` | Skor matriks, tips, peringatan, tombol favorit & bandingkan |
| `/app/konsultasi` | `Consultation` | `GET /api/plants`, `GET /api/criteria`, `POST /api/consultations`, `POST /api/uploads` | Wizard 4 langkah: ruangan → rutinitas → hewan/catatan → review |
| `/app/hasil/:id` | `Result` | `GET /api/consultations/:id` | Ranking + tab ringkas Matriks X, Normalisasi R, Terbobot Y, Jarak & Preferensi; tautan ke detail lengkap |
| `/app/hasil/:id/detail` | `TopsisDetail` | `GET /api/consultations/:id` | Detail TOPSIS 7 tahap (accordion) dari snapshot, termasuk rumus dan penjelasan |
| `/app/riwayat` | `History` | `GET /api/consultations`, `DELETE /api/consultations/:id` | Daftar konsultasi milik sendiri, pencarian, dan hapus permanen per baris dengan konfirmasi |
| `/app/riwayat/:id` | `Result` | `GET /api/consultations/:id` | Membuka hasil lama dari snapshot |
| `/app/riwayat/:id/detail` | `TopsisDetail` | `GET /api/consultations/:id` | Detail TOPSIS 7 tahap untuk konsultasi lama |
| `/app/favorit` | `Favorites` | `GET/POST/DELETE /api/favorites` | Empty state bila belum ada favorit |
| `/app/panduan` | `Guide` | `GET /api/plants` | Panduan cahaya, siram, kelembapan, suhu, tips, peringatan |
| `/app/perbandingan` | `Compare` | `GET /api/plants` | Query URL `plants=1,2,3`; maksimal 4 tanaman |
| `/app/profil` | `Profile` | `GET /api/auth/me`, `PUT /api/auth/profile`, `POST/DELETE /api/uploads/avatar` | Ubah nama, telepon, alamat, avatar, dan password (wajib password sebelumnya) |
| `/app/*` salah | `NotFound` | — | 404 di dalam shell pelanggan |

### 1.3 Area Admin (`role = admin`)

Layout: `DashboardLayout area="admin"` — sidebar Dashboard, Data Tanaman, Kriteria & Bobot, Matriks Keputusan, Analitik & Laporan, Profil, Logout.

| Path | Komponen | Data / API | Catatan |
| --- | --- | --- | --- |
| `/admin` | `AdminDashboard` | `GET /api/analytics/summary` | Statistik, tren 6 bulan, aktivitas, tanaman teratas, distribusi |
| `/admin/tanaman` | `AdminPlants` | `GET/POST/PUT/DELETE /api/plants`, `POST /api/uploads` | Tabel + pencarian/filter, modal tambah/edit, konfirmasi hapus |
| `/admin/kriteria` | `Criteria` | `GET/POST/PUT/DELETE /api/criteria`, `PUT /api/criteria/weights` | Total bobot live, validasi tepat 100%, panel Rumus Matematika TOPSIS (algoritma aktif 50:50) |
| `/admin/matriks` | `Matrix` | `GET /api/matrix`, `PUT /api/matrix/:plantId` | Sel skor 1–5, simpan per baris |
| `/admin/analitik` | `Analytics` | `GET /api/analytics/summary`, `GET /api/analytics/reports`, `DELETE /api/consultations/:id` | Filter periode, tabel laporan dengan kolom Aksi → Detail/Hapus, ekspor CSV (dibuat di browser), refresh agregat setelah hapus |
| `/admin/analitik/:id/detail` | `AnalyticsDetail` | `GET /api/analytics/reports/:id` | Detail laporan admin-only dari snapshot; memakai komponen perhitungan yang sama dengan customer |
| `/admin/profil` | `Profile` | `GET /api/auth/me`, `PUT /api/auth/profile`, `POST/DELETE /api/uploads/avatar` | Sama dengan profil pelanggan |
| `/admin/*` salah | `NotFound` | — | 404 di dalam shell admin |

### 1.4 Aturan redirect

1. Tamu yang membuka route terproteksi → `/login` (menyimpan `from` di state navigasi bila tersedia).
2. Pelanggan yang membuka `/admin/*` → `/app`.
3. Admin yang membuka `/app/*` → `/admin`.
4. Root `/` selalu mengarah ke beranda sesuai role setelah sesi selesai dimuat.
5. Respons API `401` pada request selain login → hapus token & paksa `/login`.
6. Setelah login sukses → admin `/admin`, pelanggan `/app`.
7. Setelah konsultasi sukses → `/app/hasil/:id`.
8. Setelah reset password via OTP sukses → sesi baru dipasang dan pengguna diarahkan ke beranda role.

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
| `409` | Konflik data (email sudah terdaftar) |
| `422` | Aturan bisnis mencegah perhitungan (bobot ≠ 100%, tidak ada alternatif layak) |
| `429` | Terlalu banyak permintaan OTP (batas per email/IP) |
| `500` | Kesalahan server (pesan generik) |

### 2.3 Health check

`GET /api/health` — publik. Di Vercel, `GET /` mengembalikan payload yang sama.

```json
{ "status": "ok", "database": "connected", "db": "connected", "time": "2026-11-03T09:00:00.000Z" }
```

Field `db` adalah alias `database` untuk alat monitoring. Jika database putus: `500` + `{ "status": "error", "database": "disconnected", "db": "disconnected", "time": "..." }`.

---

## 3. Endpoint API

### 3.1 Auth — `/api/auth`

| Method | Path | Akses | Body | Respons |
| --- | --- | --- | --- | --- |
| `POST` | `/register` | Publik | `{ name, email, password, confirmPassword }` | `201 { message, user }` |
| `POST` | `/login` | Publik | `{ email, password }` | `200 { token, user }` |
| `POST` | `/forgot-password` | Publik | `{ email }` | `200 { message, cooldownSeconds, expiresInMinutes? }` |
| `POST` | `/verify-otp` | Publik | `{ email, otp }` | `200 { message, resetToken, expiresInMinutes }` |
| `POST` | `/reset-password` | Publik | `{ resetToken, password, confirmPassword }` | `200 { message, token, user }` |
| `GET` | `/me` | Login | — | `200 { user }` |
| `PUT` | `/profile` | Login | `{ name, phone?, address?, currentPassword?, password?, confirmPassword? }` | `200 { message, user, token? }` |

Aturan:

- `email` dinormalisasi `trim().toLowerCase()` dan harus unik.
- Registrasi selalu menyimpan role `customer`; nilai `role` dari body diabaikan.
- `name` minimal 2 karakter; password minimal 8 karakter, maksimal 72, serta mengandung huruf dan angka.
- Password salah / email tidak ada → `401` pesan generik yang sama (tidak membocorkan status email).
- Email dan role tidak dapat diubah dari endpoint profil.
- Registrasi, login, perubahan profil, unggah/hapus avatar, dan reset password dicatat ke `activity_logs`.
- Respons registrasi tidak pernah memuat password atau hash password.
- Mengubah password wajib menyertakan `currentPassword`; server memverifikasinya dengan `bcrypt.compare()`. Password baru harus berbeda dari password lama.
- Perubahan password menaikkan `token_version`, sehingga token sesi lama tidak berlaku; respons menyertakan `token` baru.
- Reset password: OTP 6 digit berlaku 5–10 menit (default 10), maksimal 5 percobaan, disimpan sebagai hash bcrypt, dan hanya dapat dipakai sekali. Resend dibatasi cooldown 60 detik, 5 permintaan per email dan 20 per IP dalam 15 menit (`429` untuk batas IP).
- `forgot-password` selalu memberi pesan generik yang sama, baik email terdaftar maupun tidak. OTP **tidak pernah** dikembalikan di respons API atau log produksi.
- `verify-otp` menghasilkan `resetToken` acak 32 byte (hash SHA-256 tersimpan di database), berlaku 15 menit dan sekali pakai. `reset-password` juga menaikkan `token_version` serta mengembalikan sesi baru.
- OTP/token kedaluwarsa dibersihkan otomatis setelah 30 hari; data bisnis tidak tersentuh.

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
    "avatar": "/uploads/avatar-2-....jpg",
    "createdAt": "2026-11-03T09:00:00.000Z"
  }
}
```

Pada produksi dengan avatar privat, nilai `avatar` berubah menjadi `/api/uploads/avatar/2` (jalur proxy ber-auth), bukan URL Blob privat.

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
| `DELETE` | `/:id` | Login / pemilik / admin | — | `200 { message, consultation }` |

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

`DELETE /:id` menghapus satu konsultasi secara permanen. `requireAuth` memastikan identitas berasal dari JWT; pelanggan hanya boleh menghapus baris dengan `user_id` miliknya, admin boleh menghapus baris mana pun. `user_id` dari body tidak pernah dipakai. Id bukan bilangan bulat positif → `400`; bukan milik pelanggan → `403`; tidak ditemukan → `404`. Operasi memakai transaksi: baris konsultasi dihapus dan `activity_logs` ditulis dalam transaksi yang sama; `recommendations` ikut terhapus oleh FK `ON DELETE CASCADE` bila tersedia, atau dihapus eksplisit bila cascade tidak terdeteksi. Audit log menyimpan aktor, ID konsultasi, pemilik, dan waktu tanpa kredensial. Tidak ada endpoint untuk menghapus semua riwayat sekaligus.

Snapshot `calculation` memuat `criteria`, `rows`, `excluded`, `totalWeight`, `denominators`, `idealPositive`, `idealNegative`, `normalization`, `decisionScore`, `tieBreak`, dan `calculatedAt`. Setiap baris memuat `base`, `compat`, `values`, `normalized`, `weighted`, `distance` (`dPlusTerms`, `dMinusTerms`, `dPlusSum`, `dMinusSum`), `dPlus`, `dMinus`, `preference`, `rank`, dan `reasons`. Halaman `/app/hasil/:id/detail` dan `/app/riwayat/:id/detail` membaca snapshot ini; untuk snapshot lama tanpa `denominators`/`distance`, frontend menghitung ulang rincian dari angka tersimpan tanpa mengubah rumus atau hasil. Detail 7 tahap: matriks X (skor dasar/kecocokan 50/50), normalisasi R (pembagi max/min), terbobot Y (w desimal), solusi ideal A+/A− (nilai + tanaman sumber), jarak D+/D− (selisih, kuadrat, jumlah, akar), preferensi Ci (substitusi lengkap), serta peringkat & tie-break. Normalisasi vektor `x / √Σx²` tidak dipakai dan dijelaskan eksplisit pada Tahap 2.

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
| `GET` | `/reports/:id` | — | `200 { consultation, calculation, recommendations }` — detail historis baca-saja dari snapshot; `400` id invalid, `404` tidak ditemukan |

`GET /reports/:id` memakai handler detail yang sama dengan `GET /api/consultations/:id`, sehingga bentuk respons identik. Middleware `requireAuth, requireRole('admin')` menolak tamu (`401`) dan pelanggan (`403`). Respons tidak mengandung password hash, OTP, token, atau rahasia lain. Aksi **Hapus** pada tabel laporan memanggil `DELETE /api/consultations/:id` lalu memuat ulang `/analytics/summary` dan `/analytics/reports` sesuai periode aktif.

`stats`: `plants, criteria, customers, consultations, recommendations, favorites, avgPreference`.
`trend`: 6 bulan terakhir, `{ month, label, total }`.
`scoreBuckets`: `{ sangatSesuai, sesuai, cukup, kurang }` berdasarkan skor peringkat 1.
Ekspor CSV dilakukan di browser dari data `/reports` (tidak ada endpoint CSV terpisah).

### 3.8 Unggah — `/api/uploads`

| Method | Path | Akses | Body | Respons |
| --- | --- | --- | --- | --- |
| `POST` | `/` | Login | `multipart/form-data`, field `image` | `201 { message, url, driver }` |
| `POST` | `/avatar` | Login | `multipart/form-data`, field `image` | `201 { message, avatar, url, driver, user }` |
| `GET` | `/avatar` | Login | — | `200` stream gambar (self) atau `404` |
| `GET` | `/avatar/:userId` | Login + self/admin | — | `200` stream gambar, `401`/`403`/`404` |
| `DELETE` | `/avatar` | Login | — | `200 { message, avatar: null, driver, user }` |

- Hanya JPEG, PNG, dan WebP; tipe **diverifikasi dari signature byte file**, bukan dari nama atau header klien. Ekstensi diturunkan dari tipe hasil deteksi; nama file asli diabaikan.
- Maksimal **2 MB**; field harus bernama `image` dan hanya satu file.
- Nama file dibuat acak dan aman (`img-...` / `avatar-<userId>-...`); path traversal tidak mungkin karena nama pengguna tidak dipakai.
- Driver penyimpanan: `local` (`backend/uploads/`, disajikan pada `/uploads/<filename>`) atau `vercel-blob` bila `STORAGE_DRIVER=vercel-blob`. Katalog memakai store public; avatar memakai store private (`@vercel/blob >= 2.3`).
- Avatar privat **tidak** dikembalikan sebagai URL Blob mentah. `publicUser()` menggantinya dengan `/api/uploads/avatar/<userId>`; endpoint tersebut memeriksa JWT lalu meng-stream blob dengan `get(..., { access: 'private' })`. Header: `Content-Type`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-cache`, `ETag` (`If-None-Match` → `304`).
- Avatar publik/path lokal lama tetap dikembalikan apa adanya atau di-redirect oleh endpoint proxy, sehingga kompatibel mundur.
- Avatar lama dihapus **setelah** referensi database berhasil diperbarui. Kegagalan hapus file lama hanya dicatat sebagai peringatan dan tidak membatalkan perubahan.
- Respons `400` untuk file kosong/format salah/terlalu besar; `401` tanpa token; `403` bila akun non-admin meminta avatar akun lain.

### 3.9 Kesehatan SMTP — `/api/mail`

| Method | Path | Akses | Respons |
| --- | --- | --- | --- |
| `GET` | `/health` | Admin | `200 { configured, mode, host, port, secure, user, fromConfigured, devLogEnabled, verified, message }` |

- Melakukan `transporter.verify()` (koneksi + autentikasi) tanpa mengirim email.
- `user` sudah dimasker; `MAIL_PASS`/App Password **tidak pernah** masuk respons atau log.
- `mode`: `smtp` (terkonfigurasi), `dev-log` (lokal tanpa SMTP), atau `disabled`.
- Gagal autentikasi Gmail menghasilkan pesan `502` yang menyarankan App Password, bukan password Gmail biasa.
- Alternatif CLI: `cd backend; npm run check:smtp`.

### 3.10 Static & fallback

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
  '/app/hasil/1/detail', '/admin', '/admin/tanaman', '/admin/kriteria',
  '/admin/matriks', '/admin/analitik', '/login', '/register',
  '/lupa-password', '/tidak-ada')
foreach ($r in $routes) {
  $res = Invoke-WebRequest -Uri "http://localhost:4000$r" -UseBasicParsing
  "{0,-24} {1} {2}" -f $r, $res.StatusCode, ($res.Content -match '<div id="root">')
}
```

Bukti pengujian lengkap (route, API, UI, mobile) ada di `IMPLEMENTATION_PLAN.md`.
