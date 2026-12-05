# Dokumentasi REST API Panambas — SPK TOPSIS

Dokumen ini adalah **paket pengumpulan tugas REST API** untuk Panambas. Seluruh endpoint di bawah diambil dari **kode backend aktual** (`backend/src/app.js`, `backend/src/routes/*.js`, `backend/src/server.js`), bukan dari contoh hipotetis. Audit dilakukan secara read-only pada **30 November 2026**; tidak ada fitur aplikasi, skema, atau data database yang diubah.

| Atribut | Nilai |
| --- | --- |
| Produk | Panambas — Plant Decision Lab |
| Base URL lokal | `http://localhost:4000` |
| Prefix API | `http://localhost:4000/api` |
| Format payload | `application/json` (kecuali unggahan: `multipart/form-data`) |
| Autentikasi | Bearer JWT (HS256, berlaku 7 hari), kecuali endpoint publik |
| Jumlah endpoint REST aktif | **36 endpoint** di bawah `/api/...` |
| Koleksi Postman | `docs/postman/Panambas_REST_API.postman_collection.json` |
| Environment Postman | `docs/postman/Panambas_Local.postman_environment.json` |

---

## 1. Sumber audit dan cakupan

Mount router (`backend/src/app.js:82-91`):

| Prefix | File | Catatan |
| --- | --- | --- |
| `/api/auth` | `backend/src/routes/passwordReset.js`, lalu `backend/src/routes/auth.js` | Reset password didaftarkan lebih dulu |
| `/api/plants` | `backend/src/routes/plants.js` | Publik untuk GET, admin untuk mutasi |
| `/api/criteria` | `backend/src/routes/criteria.js` | Publik untuk GET, admin untuk mutasi |
| `/api/matrix` | `backend/src/routes/matrix.js` | `requireAuth + requireRole('admin')` di level router |
| `/api/consultations` | `backend/src/routes/consultations.js` | `requireAuth` di level router |
| `/api/favorites` | `backend/src/routes/favorites.js` | `requireAuth` di level router |
| `/api/analytics` | `backend/src/routes/analytics.js` | `requireAuth + requireRole('admin')` di level router |
| `/api/uploads` | `backend/src/routes/uploads.js` | Multer memory storage, maks 2 MB |
| `/api/mail` | `backend/src/routes/mail.js` | Admin only |

Endpoint health didefinisikan langsung di `backend/src/app.js:55-80`. Server lokal (`backend/src/server.js`) juga menyajikan `/uploads/*` (statik), `frontend/dist`, dan fallback SPA; ini **bukan** endpoint REST dan tidak dihitung dalam 36 endpoint.

**Peringatan keamanan dokumen:** seluruh nilai pada contoh bersifat dummy/placeholder. Tidak ada password asli, JWT sungguhan, variabel rahasia server, kredensial SMTP, CA PEM, atau token akses yang disertakan. Jangan menjalankan endpoint `DELETE` terhadap akun atau riwayat pelanggan sebenarnya.

---

## 2. Konvensi umum

### 2.1 Autentikasi dan otorisasi

- Header: `Authorization: Bearer <JWT>`. Token diperoleh dari `POST /api/auth/login` atau `POST /api/auth/reset-password`.
- `requireAuth` (`backend/src/middleware/auth.js:32-59`) memuat ulang user dari DB dan menolak token bila `token_version` berubah (misalnya setelah ganti password).
- `requireRole('admin')` mengembalikan `403` untuk pelanggan.
- Endpoint **role-aware** (bukan admin-only): `GET /api/consultations`, `GET /api/consultations/:id`, `DELETE /api/consultations/:id`, `GET /api/uploads/avatar/:userId`. Admin boleh mengakses data siapa pun; pelanggan hanya data miliknya.
- **Tidak ada endpoint logout.** Logout dilakukan klien dengan menghapus `panambas_token` dan `panambas_user` dari `localStorage`.

### 2.2 Objek user publik

Digunakan oleh login, `me`, profil, reset password, dan avatar:

```json
{
  "id": 14,
  "name": "Pelanggan Contoh",
  "email": "pelanggan@example.test",
  "role": "customer",
  "phone": null,
  "address": null,
  "avatar": null,
  "createdAt": "2026-11-03 15:59:03"
}
```

Avatar privat diganti menjadi `/api/uploads/avatar/<userId>` pada payload. `password`, hash, dan `token_version` **tidak pernah** dikembalikan. Pengecualian: `POST /api/auth/register` mengembalikan objek user sederhana tanpa `createdAt`.

### 2.3 Format error

Semua error melalui `backend/src/middleware/error.js`:

```json
{ "message": "Pesan kesalahan dalam Bahasa Indonesia." }
```

Beberapa validasi menambahkan `errors: string[]`, misalnya:

```json
{
  "message": "Nama minimal 2 karakter.",
  "errors": ["Nama minimal 2 karakter.", "Harga harus bilangan bulat positif."]
}
```

Error `500` selalu dimasker menjadi `{ "message": "Terjadi kesalahan pada server." }`.

### 2.4 Ringkasan status HTTP

| Status | Makna umum di Panambas |
| --- | --- |
| `200` | GET sukses, atau update/hapus sukses |
| `201` | Resource baru dibuat (register, konsultasi, tanaman, kriteria, unggah, avatar) |
| `400` | Body/parameter tidak valid |
| `401` | Token hilang, tidak valid, kedaluwarsa, atau kredensial login salah |
| `403` | Role/akses ditolak (bukan admin, atau bukan pemilik data) |
| `404` | Resource tidak ditemukan / endpoint tidak ada |
| `409` | Konflik, misalnya email sudah terdaftar |
| `413` | JSON melebihi batas 6 MB (`express.json({ limit: '6mb' })`) |
| `422` | Konsultasi ditolak: bobot bukan 100%, atau tidak ada tanaman yang lolos filter |
| `429` | Terlalu banyak permintaan OTP dari IP yang sama (20 per 15 menit) |
| `502` | Gagal memuat avatar / verifikasi SMTP gagal |
| `503` | Konfigurasi storage gambar tidak lengkap |

### 2.5 Aturan pengujian aman

1. Gunakan akun **QA terisolasi** untuk POST/PUT/DELETE, bukan akun pelanggan/admin asli.
2. Untuk langkah destruktif, buat resource sementara (tanaman/konsultasi/favorit QA), lalu hapus resource itu sendiri.
3. Jangan menjalankan `DELETE /api/consultations/:id` pada riwayat pelanggan nyata.
4. Simpan JWT hanya di variabel environment Postman saat sesi; jangan commit nilai token.
5. **Panambas tidak memiliki endpoint PATCH.** Untuk update gunakan `PUT`. `PATCH` pada router terproteksi ditolak `401` bila tanpa token, dan `404` dari `notFound` bila memakai token valid.

---

## 3. Daftar ringkas seluruh endpoint

| # | Method | Path | Akses | Grup |
| --- | --- | --- | --- | --- |
| 1 | `GET` | `/api/health` | Publik | Layanan pendukung |
| 2 | `POST` | `/api/auth/register` | Publik | Authentication |
| 3 | `POST` | `/api/auth/login` | Publik | Authentication |
| 4 | `POST` | `/api/auth/forgot-password` | Publik | Authentication |
| 5 | `POST` | `/api/auth/verify-otp` | Publik | Authentication |
| 6 | `POST` | `/api/auth/reset-password` | Publik | Authentication |
| 7 | `GET` | `/api/auth/me` | Login | Profil pengguna |
| 8 | `PUT` | `/api/auth/profile` | Login | Profil pengguna |
| 9 | `GET` | `/api/plants` | Publik | Data tanaman |
| 10 | `GET` | `/api/plants/:identifier` | Publik | Data tanaman |
| 11 | `POST` | `/api/plants` | Admin | Data tanaman |
| 12 | `PUT` | `/api/plants/:id` | Admin | Data tanaman |
| 13 | `DELETE` | `/api/plants/:id` | Admin | Data tanaman |
| 14 | `GET` | `/api/criteria` | Publik | Kriteria dan bobot |
| 15 | `PUT` | `/api/criteria/weights` | Admin | Kriteria dan bobot |
| 16 | `POST` | `/api/criteria` | Admin | Kriteria dan bobot |
| 17 | `PUT` | `/api/criteria/:id` | Admin | Kriteria dan bobot |
| 18 | `DELETE` | `/api/criteria/:id` | Admin | Kriteria dan bobot |
| 19 | `GET` | `/api/matrix` | Admin | Matriks keputusan |
| 20 | `PUT` | `/api/matrix/:plantId` | Admin | Matriks keputusan |
| 21 | `POST` | `/api/consultations` | Login | Konsultasi dan TOPSIS |
| 22 | `GET` | `/api/consultations` | Login (role-aware) | Riwayat rekomendasi |
| 23 | `GET` | `/api/consultations/:id` | Login (role-aware) | Riwayat rekomendasi |
| 24 | `DELETE` | `/api/consultations/:id` | Login (role-aware) | Riwayat rekomendasi |
| 25 | `GET` | `/api/favorites` | Login | Favorit |
| 26 | `POST` | `/api/favorites/:plantId` | Login | Favorit |
| 27 | `DELETE` | `/api/favorites/:plantId` | Login | Favorit |
| 28 | `GET` | `/api/uploads/avatar` | Login | Profil pengguna |
| 29 | `GET` | `/api/uploads/avatar/:userId` | Login (self/admin) | Profil pengguna |
| 30 | `POST` | `/api/uploads/avatar` | Login | Profil pengguna |
| 31 | `DELETE` | `/api/uploads/avatar` | Login | Profil pengguna |
| 32 | `GET` | `/api/analytics/summary` | Admin | Laporan dan analitik |
| 33 | `GET` | `/api/analytics/reports` | Admin | Laporan dan analitik |
| 34 | `GET` | `/api/analytics/reports/:id` | Admin | Laporan dan analitik |
| 35 | `POST` | `/api/uploads` | Login | Layanan pendukung |
| 36 | `GET` | `/api/mail/health` | Admin | Layanan pendukung |

Catatan: `GET /api/uploads/avatar/me` adalah alias self yang juga aktif (`uploads.js:77`) namun merupakan variasi dari endpoint #29, sehingga tidak dihitung terpisah.

---

## 4. Authentication

### 4.1 `POST /api/auth/register`

- **Fungsi:** mendaftarkan akun pelanggan baru. Role dipaksa `customer`; tidak mengirim email dan tidak menghasilkan token.
- **Autorisasi:** publik.
- **Request body:**

```json
{
  "name": "Pelanggan Contoh",
  "email": "pelanggan@example.test",
  "password": "<password-minimal-8-karakter>",
  "confirmPassword": "<password-minimal-8-karakter>"
}
```

`name` 2–100 karakter; email valid maks 150 karakter (dinormalisasi `trim().toLowerCase()`, plus-tag dipertahankan); password 8–72 karakter wajib memuat huruf dan angka; `confirmPassword` harus sama.

- **Contoh response `201`:**

```json
{
  "message": "Registrasi berhasil. Silakan login.",
  "user": {
    "id": 14,
    "name": "Pelanggan Contoh",
    "email": "pelanggan@example.test",
    "role": "customer",
    "phone": null,
    "address": null,
    "avatar": null
  }
}
```

- **Status HTTP:** `201` sukses · `400` validasi (dengan `errors`) · `409` email terdaftar · `500` generik.

### 4.2 `POST /api/auth/login`

- **Fungsi:** login universal admin/pelanggan; mengembalikan JWT 7 hari dan menulis activity log.
- **Autorisasi:** publik.
- **Request body:**

```json
{
  "email": "pelanggan@example.test",
  "password": "<password-anda>"
}
```

- **Contoh response `200`:**

```json
{
  "token": "<JWT_DARI_RESPON_LOGIN>",
  "user": {
    "id": 14,
    "name": "Pelanggan Contoh",
    "email": "pelanggan@example.test",
    "role": "customer",
    "phone": null,
    "address": null,
    "avatar": null,
    "createdAt": "2026-11-03 15:59:03"
  }
}
```

- **Status HTTP:** `200` sukses · `400` email/password kosong · `401` kredensial salah (pesan generik) · `500` generik.

### 4.3 `POST /api/auth/forgot-password`

- **Fungsi:** mengirim OTP 6 digit ke email (atau menulis ke `logs/mail-dev.log` bila `MAIL_DEV_LOG=true`). Selalu memberi respons generik agar keberadaan akun tidak bocor.
- **Autorisasi:** publik.
- **Request body:** `{ "email": "pelanggan@example.test" }`
- **Contoh response `200`:**

```json
{
  "message": "Jika email terdaftar, kode OTP telah dikirim.",
  "cooldownSeconds": 60,
  "expiresInMinutes": 5
}
```

- **Status HTTP:** `200` sel untuk email terdaftar maupun tidak · `400` email tidak valid · `429` batas IP terlampaui.

OTP hashed, 5–10 menit, maksimal 5 percobaan, sekali pakai. Jangan menempelkan kode OTP sungguhan ke dokumen.

### 4.4 `POST /api/auth/verify-otp`

- **Fungsi:** memverifikasi OTP dan menerbitkan `resetToken` sekali pakai (berlaku 15 menit).
- **Autorisasi:** publik.
- **Request body:**

```json
{
  "email": "pelanggan@example.test",
  "otp": "<KODE_OTP_6_DIGIT>"
}
```

- **Contoh response `200`:**

```json
{
  "message": "Kode OTP valid.",
  "resetToken": "<RESET_TOKEN_DARI_RESPON_VERIFY>",
  "expiresInMinutes": 15
}
```

- **Status HTTP:** `200` valid · `400` format salah/OTP salah/kedaluwarsa/attempts habis · `500` generik.

### 4.5 `POST /api/auth/reset-password`

- **Fungsi:** mengganti password memakai `resetToken`, membatalkan token lama lewat `token_version`, dan mengembalikan JWT baru. Memakai transaksi DB.
- **Autorisasi:** publik (token reset sebagai bukti).
- **Request body:**

```json
{
  "resetToken": "<RESET_TOKEN_DARI_RESPON_VERIFY>",
  "password": "<password-baru-8-karakter>",
  "confirmPassword": "<password-baru-8-karakter>"
}
```

- **Contoh response `200`:**

```json
{
  "message": "Password berhasil diubah.",
  "token": "<JWT_BARU>",
  "user": {
    "id": 14,
    "name": "Pelanggan Contoh",
    "email": "pelanggan@example.test",
    "role": "customer",
    "phone": null,
    "address": null,
    "avatar": null,
    "createdAt": "2026-11-03 15:59:03"
  }
}
```

- **Status HTTP:** `200` sukses · `400` token tidak valid/terpakai/kedaluwarsa atau password tidak memenuhi kebijakan · `500` generik.

**Logout:** tidak tersedia sebagai endpoint REST.

---

## 5. Data tanaman

### 5.1 `GET /api/plants`

- **Fungsi:** daftar katalog + daftar kategori; dapat difilter dan diurutkan.
- **Autorisasi:** publik.
- **Query parameter (semua opsional):** `search` (nama/latin/category), `category` (exact), `care` (`easy|medium|hard`), `petSafe` (`true|false|1|0`), `maxPrice` (0–4294967295), `sort` (`name|priceAsc|priceDesc|newest`, default `name`).
- **Contoh request:** `GET /api/plants?search=monstera&care=medium&petSafe=false&maxPrice=200000&sort=priceAsc`
- **Contoh response `200`:**

```json
{
  "plants": [
    {
      "id": 1,
      "slug": "monstera-deliciosa",
      "name": "Monstera Deliciosa",
      "latinName": "Monstera deliciosa",
      "category": "Daun Lebar",
      "price": 185000,
      "size": "large",
      "light": "bright",
      "water": "weekly",
      "humidity": "high",
      "tempMin": 18,
      "tempMax": 30,
      "care": "medium",
      "petSafe": 0,
      "stock": 12,
      "description": "Monstera dengan daun berlubang ikonik.",
      "tips": "Letakkan dekat jendela dengan cahaya terang tidak langsung.",
      "warning": "Daun berpotensi beracun jika tertelan hewan.",
      "image": "/plants/monstera.jpg",
      "createdAt": "2026-11-03 15:59:03"
    }
  ],
  "categories": ["Bunga", "Daun Lebar", "Gantung", "Merambat", "Sukulen"]
}
```

- **Status HTTP:** `200` sukses · `400` nilai `care`/`petSafe`/`maxPrice` tidak valid · `500` generik.

### 5.2 `GET /api/plants/:identifier`

- **Fungsi:** detail satu tanaman beserta 8 skor kriteria.
- **Autorisasi:** publik.
- **Path parameter:** `identifier` — ID numerik **atau** slug.
- **Contoh response `200`** (`/api/plants/monstera-deliciosa`):

```json
{
  "plant": {
    "id": 1,
    "slug": "monstera-deliciosa",
    "name": "Monstera Deliciosa",
    "category": "Daun Lebar",
    "price": 185000,
    "petSafe": 0,
    "image": "/plants/monstera.jpg"
  },
  "scores": [
    { "code": "C1", "score": 4 },
    { "code": "C2", "score": 4 },
    { "code": "C3", "score": 4 },
    { "code": "C4", "score": 2 },
    { "code": "C5", "score": 4 },
    { "code": "C6", "score": 3 },
    { "code": "C7", "score": 3 },
    { "code": "C8", "score": 1 }
  ]
}
```

- **Status HTTP:** `200` sukses · `404` tanaman tidak ditemukan · `500` generik.

### 5.3 `POST /api/plants`

- **Fungsi:** menambah tanaman beserta 8 skor awal (nilai 3) dan log aktivitas; slug dibuat otomatis. Transaksi DB.
- **Autorisasi:** admin (`requireAuth + requireRole('admin')`).
- **Request body:**

```json
{
  "name": "Tanaman QA Sementara",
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
  "description": "Tanaman untuk pengujian.",
  "tips": "Siram dua minggu sekali.",
  "warning": "",
  "image": ""
}
```

Enum: `size=small|medium|large`, `light=low|medium|bright|full`, `water=rare|weekly|frequent|daily`, `humidity=low|medium|high`, `care=easy|medium|hard`. Harga 1–4294967295; `tempMin < tempMax`; `stock >= 0`.

- **Contoh response `201`:**

```json
{
  "message": "Tanaman berhasil ditambahkan.",
  "plant": {
    "id": 20,
    "slug": "tanaman-qa-sementara",
    "name": "Tanaman QA Sementara",
    "price": 50000,
    "category": "Daun Lebar"
  }
}
```

- **Status HTTP:** `201` sukses · `400` validasi (dengan `errors`) · `401` · `403` bukan admin · `500` generik.

### 5.4 `PUT /api/plants/:id`

- **Fungsi:** memperbarui data tanaman (slug tidak diubah) + activity log.
- **Autorisasi:** admin.
- **Path parameter:** `id` bilangan bulat positif. Body sama seperti `POST /api/plants`.
- **Contoh response `200`:**

```json
{
  "message": "Data tanaman berhasil diperbarui.",
  "plant": { "id": 20, "name": "Tanaman QA Diperbarui", "price": 60000 }
}
```

- **Status HTTP:** `200` sukses · `400` id/body tidak valid · `401` · `403` · `404` tanaman tidak ditemukan · `500` generik.

### 5.5 `DELETE /api/plants/:id`

- **Fungsi:** menghapus satu tanaman; `plant_scores`, `favorites`, dan `recommendations` terkait ikut terhapus oleh FK cascade. Transaksi DB + activity log.
- **Autorisasi:** admin.
- **Path parameter:** `id` bilangan bulat positif.
- **Contoh response `200`:**

```json
{ "message": "Tanaman berhasil dihapus." }
```

- **Status HTTP:** `200` sukses · `400` id tidak valid · `401` · `403` · `404` tanaman tidak ditemukan · `500` generik.

---

## 6. Kriteria dan bobot

### 6.1 `GET /api/criteria`

- **Fungsi:** daftar 8 kriteria aktif beserta total bobot.
- **Autorisasi:** publik.
- **Contoh response `200`:**

```json
{
  "criteria": [
    {
      "id": 1,
      "code": "C1",
      "name": "Kecocokan Intensitas Cahaya",
      "description": "Kesesuaian kebutuhan cahaya tanaman dengan ruangan.",
      "weight": 20,
      "attribute": "benefit",
      "sortOrder": 1
    }
  ],
  "totalWeight": 100
}
```

- **Status HTTP:** `200` sukses · `500` generik.

### 6.2 `PUT /api/criteria/weights`

- **Fungsi:** menyimpan bobot banyak kriteria sekaligus; total wajib tepat 100%.
- **Autorisasi:** admin.
- **Request body:**

```json
{
  "weights": [
    { "id": 1, "weight": 20 },
    { "id": 2, "weight": 10 }
  ]
}
```

Setiap `weight` 0–100; array tidak boleh kosong; total harus `100 ± 0,01`.
- **Contoh response `200`:**

```json
{
  "message": "Bobot kriteria berhasil disimpan.",
  "criteria": [{ "id": 1, "code": "C1", "weight": 20 }],
  "totalWeight": 100
}
```

- **Status HTTP:** `200` sukses · `400` data tidak valid / total bukan 100% / bobot di luar rentang · `401` · `403` · `500` generik.

### 6.3 `POST /api/criteria`

- **Fungsi:** menambah kriteria; kode otomatis `C<n>` berikutnya. Total bobot setelah penambahan tidak boleh melebihi 100%.
- **Autorisasi:** admin.
- **Request body:**

```json
{
  "name": "Kriteria QA",
  "description": "Kriteria sementara.",
  "weight": 0,
  "attribute": "benefit"
}
```

- **Contoh response `201`:**

```json
{
  "message": "Kriteria berhasil ditambahkan.",
  "criterion": { "id": 9, "code": "C9", "name": "Kriteria QA", "weight": 0, "attribute": "benefit" }
}
```

- **Status HTTP:** `201` sukses · `400` nama < 3 karakter / atribut salah / bobot salah / total > 100% · `401` · `403` · `500` generik.

### 6.4 `PUT /api/criteria/:id`

- **Fungsi:** mengubah nama, deskripsi, bobot, dan atribut satu kriteria; total tetap harus ≤ 100%.
- **Autorisasi:** admin.
- **Path parameter:** `id`. Body sama seperti `POST /api/criteria` (field diizinkan parsial).
- **Contoh response `200`:**

```json
{
  "message": "Kriteria berhasil diperbarui.",
  "criterion": { "id": 9, "code": "C9", "name": "Kriteria QA Edit", "weight": 0 }
}
```

- **Status HTTP:** `200` sukses · `400` validasi · `401` · `403` · `404` kriteria tidak ditemukan · `500` generik.

### 6.5 `DELETE /api/criteria/:id`

- **Fungsi:** menghapus satu kriteria; minimal satu kriteria harus tersisa.
- **Autorisasi:** admin.
- **Path parameter:** `id`.
- **Contoh response `200`:**

```json
{ "message": "Kriteria berhasil dihapus." }
```

- **Status HTTP:** `200` sukses · `400` tidak boleh menghapus kriteria terakhir · `401` · `403` · `404` kriteria tidak ditemukan · `500` generik.

---

## 7. Matriks keputusan

Kedua endpoint memakai `requireAuth + requireRole('admin')` di level router (`matrix.js:7`).

### 7.1 `GET /api/matrix`

- **Fungsi:** matriks skor lengkap (tanaman × kriteria) untuk pengelolaan admin.
- **Autorisasi:** admin.
- **Contoh response `200`:**

```json
{
  "plants": [{ "id": 1, "name": "Monstera Deliciosa", "slug": "monstera-deliciosa", "price": 185000, "image": "/plants/monstera.jpg" }],
  "criteria": [{ "id": 1, "code": "C1", "name": "Kecocokan Cahaya", "weight": 20, "attribute": "benefit" }],
  "matrix": {
    "1": { "C1": 4, "C2": 4, "C3": 4, "C4": 2, "C5": 4, "C6": 3, "C7": 3, "C8": 1 }
  }
}
```

- **Status HTTP:** `200` sukses · `401` · `403` · `500` generik.

### 7.2 `PUT /api/matrix/:plantId`

- **Fungsi:** menyimpan/memperbarui seluruh skor satu tanaman (`ON DUPLICATE KEY UPDATE`), idempoten, transaksi DB + activity log.
- **Autorisasi:** admin.
- **Path parameter:** `plantId` bilangan bulat positif.
- **Request body:**

```json
{
  "scores": { "C1": 4, "C2": 4, "C3": 4, "C4": 2, "C5": 4, "C6": 3, "C7": 3, "C8": 1 }
}
```

Setiap kode kriteria wajib ada dan bernilai 1–5 (angka atau string numerik).
- **Contoh response `200`:**

```json
{ "message": "Matriks Monstera Deliciosa berhasil disimpan." }
```

- **Status HTTP:** `200` sukses · `400` id tidak valid / skor tidak valid / skor di luar 1–5 · `401` · `403` · `404` tanaman tidak ditemukan · `500` generik.

---

## 8. Konsultasi dan TOPSIS

### 8.1 `POST /api/consultations`

- **Fungsi:** memvalidasi preferensi, menjalankan TOPSIS deterministik, menyimpan konsultasi + snapshot `calculation` + rekomendasi + activity log dalam satu transaksi. Tidak ada perhitungan ulang saat riwayat dibuka.
- **Autorisasi:** login (semua role; data dikaitkan dengan `req.user.id`).
- **Request body:**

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
  "notes": "Ruang tamu terang, ada kucing.",
  "photo": ""
}
```

Enum: `light=low|medium|bright|full`, `humidity=low|medium|high`, `area=small|medium|large`, `water=rare|weekly|frequent|daily`, `experience=beginner|intermediate|expert`. Suhu 10–45; anggaran 10000–4294967295; `notes` maks 1000 karakter; `photo` maks 255 karakter (opsional).
- **Contoh response `201` (field utama; snapshot lengkap memuat seluruh baris perhitungan):**

```json
{
  "message": "Konsultasi berhasil diproses.",
  "consultationId": 101,
  "consultation": {
    "id": 101,
    "userId": 14,
    "light": "bright",
    "temperature": 27,
    "budget": 250000,
    "petOwner": 1,
    "eligibleCount": 6,
    "excludedCount": 2,
    "createdAt": "2026-11-30 10:15:00"
  },
  "result": {
    "rows": [
      {
        "plantId": 1,
        "plant": "Monstera Deliciosa",
        "dPlus": 0.0231,
        "dMinus": 0.1987,
        "preference": 0.8959,
        "rank": 1,
        "reasons": ["Ci tertinggi"]
      }
    ],
    "excluded": [{ "plantId": 7, "name": "Aloe Vera", "reason": "Tidak aman untuk hewan peliharaan" }],
    "criteria": [{ "code": "C1", "weight": 20, "attribute": "benefit" }],
    "totalWeight": 100,
    "denominators": { "C1": 5 },
    "idealPositive": { "C1": 1 },
    "idealNegative": { "C1": 0.4 },
    "normalization": "x/max untuk benefit; min/x untuk cost",
    "decisionScore": "50% skor dasar + 50% kecocokan",
    "tieBreak": "harga lebih murah",
    "calculatedAt": "2026-11-30T10:15:00.000Z"
  }
}
```

- **Status HTTP:** `201` sukses · `400` validasi (dengan `errors`) · `401` · `422` total bobot bukan 100% atau tidak ada tanaman yang lolos filter · `500` generik.

---

## 9. Riwayat rekomendasi

Riwayat tidak memiliki router terpisah: memakai tiga endpoint di bawah `/api/consultations` dengan `requireAuth`. Admin melihat/menghapus data siapa pun; pelanggan hanya miliknya.

### 9.1 `GET /api/consultations`

- **Fungsi:** daftar konsultasi milik sendiri (admin: semua), lengkap dengan tanaman teratas.
- **Autorisasi:** login (role-aware).
- **Query parameter (opsional):** `q` (cari nama pemilik/catatan), `limit` (bilangan bulat > 0, default 100, maks 200).
- **Contoh request:** `GET /api/consultations?q=ruang%20tamu&limit=20`
- **Contoh response `200`:**

```json
{
  "consultations": [
    {
      "id": 101,
      "userId": 14,
      "light": "bright",
      "temperature": 27,
      "humidity": "high",
      "area": "large",
      "water": "weekly",
      "experience": "beginner",
      "budget": 250000,
      "petOwner": 1,
      "notes": "Ruang tamu terang, ada kucing.",
      "photo": "",
      "eligibleCount": 6,
      "excludedCount": 2,
      "createdAt": "2026-11-30 10:15:00",
      "userName": "Pelanggan Contoh",
      "userEmail": "pelanggan@example.test",
      "topPlant": "Monstera Deliciosa",
      "topImage": "/plants/monstera.jpg",
      "topScore": 0.8959
    }
  ]
}
```

- **Status HTTP:** `200` sukses · `400` limit bukan bilangan bulat positif · `401` · `500` generik.

### 9.2 `GET /api/consultations/:id`

- **Fungsi:** membaca satu konsultasi beserta **snapshot** `calculation` dan rekomendasi; hasil historis tidak dihitung ulang.
- **Autorisasi:** login (role-aware).
- **Path parameter:** `id` bilangan bulat positif.
- **Contoh response `200` (field utama; `calculation` memuat snapshot lengkap):**

```json
{
  "consultation": {
    "id": 101,
    "userId": 14,
    "createdAt": "2026-11-30 10:15:00",
    "preferences": {
      "light": "bright",
      "temperature": 27,
      "humidity": "high",
      "area": "large",
      "water": "weekly",
      "experience": "beginner",
      "budget": 250000,
      "petOwner": true,
      "notes": "Ruang tamu terang, ada kucing."
    }
  },
  "calculation": {
    "criteria": [{ "code": "C1", "weight": 20, "attribute": "benefit" }],
    "totalWeight": 100,
    "idealPositive": { "C1": 1 },
    "idealNegative": { "C1": 0.4 },
    "rows": [{ "plantId": 1, "preference": 0.8959, "rank": 1 }],
    "calculatedAt": "2026-11-30T10:15:00.000Z"
  },
  "recommendations": [
    {
      "id": 1,
      "plantId": 1,
      "name": "Monstera Deliciosa",
      "rankNo": 1,
      "score": 0.8959,
      "reason": "Ci tertinggi"
    }
  ]
}
```

- **Status HTTP:** `200` sukses · `400` id tidak valid · `401` · `403` konsultasi orang lain · `404` tidak ditemukan · `500` generik.

### 9.3 `DELETE /api/consultations/:id`

- **Fungsi:** menghapus **satu** konsultasi secara permanen beserta rekomendasi terkait dan menulis audit log `consultation_delete`. Memakai transaksi + `FOR UPDATE`; cascade FK dideteksi runtime agar tidak double-delete. Tidak ada endpoint hapus-semua.
- **Autorisasi:** login (role-aware). Identitas pemilik selalu berasal dari JWT, bukan body.
- **Path parameter:** `id` digits, bilangan bulat positif. Tidak ada request body.
- **Contoh response `200`:**

```json
{
  "message": "Riwayat konsultasi dan rekomendasi terkait berhasil dihapus permanen.",
  "consultation": {
    "id": 101,
    "userId": 14,
    "userName": "Pelanggan Contoh",
    "createdAt": "2026-11-30 10:15:00"
  }
}
```

- **Status HTTP:** `200` sukses · `400` id tidak valid · `401` · `403` bukan milik pelanggan · `404` tidak ditemukan · `500` generik (transaksi di-rollback).

> **Peringatan:** dalam paket tugas ini endpoint ini **hanya didokumentasikan**, tidak dijalankan terhadap data nyata.

---

## 10. Favorit

Semua endpoint memakai `requireAuth` di level router (`favorites.js:7`).

### 10.1 `GET /api/favorites`

- **Fungsi:** daftar tanaman favorit milik pengguna yang sedang login.
- **Autorisasi:** login.
- **Contoh response `200`:**

```json
{
  "favorites": [
    {
      "id": 1,
      "slug": "monstera-deliciosa",
      "name": "Monstera Deliciosa",
      "price": 185000,
      "image": "/plants/monstera.jpg",
      "favoritedAt": "2026-11-30 11:00:00"
    }
  ]
}
```

- **Status HTTP:** `200` sukses · `401` · `500` generik.

### 10.2 `POST /api/favorites/:plantId`

- **Fungsi:** menambahkan tanaman ke favorit; idempoten (`ON DUPLICATE KEY UPDATE`). Setiap pemanggilan menulis activity log.
- **Autorisasi:** login.
- **Path parameter:** `plantId`. Tidak ada body.
- **Contoh response `201`:**

```json
{ "message": "Monstera Deliciosa ditambahkan ke favorit." }
```

- **Status HTTP:** `201` sukses (termasuk saat sudah favorit) · `401` · `404` tanaman tidak ditemukan · `500` generik.

### 10.3 `DELETE /api/favorites/:plantId`

- **Fungsi:** menghapus tanaman dari favorit; idempoten bila memang belum ada.
- **Autorisasi:** login.
- **Path parameter:** `plantId`. Tidak ada body.
- **Contoh response `200`:**

```json
{ "message": "Monstera Deliciosa dihapus dari favorit." }
```

- **Status HTTP:** `200` sukses · `401` · `404` tanaman tidak ditemukan · `500` generik.

---

## 11. Profil pengguna

### 11.1 `GET /api/auth/me`

- **Fungsi:** mengembalikan profil user dari token yang sedang dipakai.
- **Autorisasi:** login.
- **Contoh response `200`:**

```json
{
  "user": {
    "id": 14,
    "name": "Pelanggan Contoh",
    "email": "pelanggan@example.test",
    "role": "customer",
    "phone": "08123456789",
    "address": "Jl. Contoh No. 1",
    "avatar": "/api/uploads/avatar/14",
    "createdAt": "2026-11-03 15:59:03"
  }
}
```

- **Status HTTP:** `200` sukses · `401` · `500` generik.

### 11.2 `PUT /api/auth/profile`

- **Fungsi:** memperbarui nama, telepon, alamat, dan/atau password. Mengganti password menaikkan `token_version` dan mengembalikan JWT baru; token lama menjadi invalid. Email dan role tidak dapat diubah lewat endpoint ini.
- **Autorisasi:** login.
- **Request body:**

```json
{
  "name": "Pelanggan Contoh",
  "phone": "08123456789",
  "address": "Jl. Contoh No. 1",
  "currentPassword": "<password-lama-jika-ganti-password>",
  "password": "<password-baru>",
  "confirmPassword": "<password-baru>"
}
```

`name` wajib 2–100 karakter; `phone` opsional, 8–20 karakter `[0-9+\-\s()]`; `address` opsional maks 255; bila `password` diisi maka `currentPassword` wajib dan kebijakan password berlaku.
- **Contoh response `200`:**

```json
{
  "message": "Profil berhasil diperbarui.",
  "user": {
    "id": 14,
    "name": "Pelanggan Contoh",
    "email": "pelanggan@example.test",
    "role": "customer",
    "phone": "08123456789",
    "address": "Jl. Contoh No. 1",
    "avatar": null,
    "createdAt": "2026-11-03 15:59:03"
  },
  "token": "<JWT_BARU_JIKA_PASSWORD_DIUBAH>"
}
```

- **Status HTTP:** `200` sukses · `400` validasi/password lama salah/konfirmasi beda · `401` · `404` akun tidak ditemukan · `500` generik.

### 11.3 `GET /api/uploads/avatar`

- **Fungsi:** mengambil avatar pengguna yang sedang login (stream gambar, bukan JSON).
- **Autorisasi:** login.
- **Parameter:** header opsional `If-None-Match` untuk `304`.
- **Contoh response sukses:** `200` stream gambar dengan `Content-Type` sesuai file, `Cache-Control: private, no-cache`, `ETag`, `X-Content-Type-Options: nosniff`. **`302`** untuk blob publik/URL http, **`304`** bila ETag cocok.
- **Status HTTP:** `200`/`302`/`304` sukses · `401` · `404` avatar tidak ditemukan · `502` gagal memuat stream.

### 11.4 `GET /api/uploads/avatar/:userId`

- **Fungsi:** mengambil avatar user tertentu; hanya diri sendiri atau admin.
- **Autorisasi:** login + otorisasi manual (self/admin). Alias `userId = me` juga diterima (`GET /api/uploads/avatar/me`).
- **Path parameter:** `userId` bilangan bulat positif atau `me`.
- **Contoh response:** sama seperti endpoint 11.3 (gambar/redirect/`304`, bukan JSON).
- **Status HTTP:** `200`/`302`/`304` sukses · `401` · `403` bukan pemilik dan bukan admin · `404` avatar tidak ditemukan · `502` gagal memuat stream.

### 11.5 `POST /api/uploads/avatar`

- **Fungsi:** mengunggah/mengganti foto profil (JPEG/PNG/WebP maks 2 MB), menyimpan ke storage, memperbarui `users.avatar`, menghapus berkas lama, dan menulis activity log.
- **Autorisasi:** login.
- **Request body:** `multipart/form-data` dengan field `image` (satu file).
- **Contoh response `201`:**

```json
{
  "message": "Foto profil berhasil diunggah.",
  "avatar": "/api/uploads/avatar/14",
  "url": "/api/uploads/avatar/14",
  "driver": "local",
  "user": {
    "id": 14,
    "name": "Pelanggan Contoh",
    "email": "pelanggan@example.test",
    "role": "customer",
    "phone": null,
    "address": null,
    "avatar": "/api/uploads/avatar/14",
    "createdAt": "2026-11-03 15:59:03"
  }
}
```

- **Status HTTP:** `201` sukses · `400` file kosong/format salah/ukuran > 2 MB/field bukan `image` · `401` · `503` storage salah konfigurasi · `500` generik.

### 11.6 `DELETE /api/uploads/avatar`

- **Fungsi:** menghapus foto profil pengguna yang sedang login dan berkas/storage terkait; menulis activity log.
- **Autorisasi:** login. Tidak ada parameter/body.
- **Contoh response `200`:**

```json
{
  "message": "Foto profil berhasil dihapus.",
  "avatar": null,
  "driver": "local",
  "user": {
    "id": 14,
    "name": "Pelanggan Contoh",
    "email": "pelanggan@example.test",
    "role": "customer",
    "phone": null,
    "address": null,
    "avatar": null,
    "createdAt": "2026-11-03 15:59:03"
  }
}
```

- **Status HTTP:** `200` sukses · `401` · `500` generik (kegagalan hapus berkas hanya dicatat sebagai warning).

---

## 12. Laporan dan analitik

Ketiga endpoint memakai `requireAuth + requireRole('admin')` di level router (`analytics.js:8`). Ekspor CSV **dilakukan di browser**, bukan endpoint terpisah.

### 12.1 `GET /api/analytics/summary`

- **Fungsi:** statistik, tren 6 bulan, tanaman teratas, distribusi, kategori skor, aktivitas, dan konsultasi terbaru.
- **Autorisasi:** admin.
- **Contoh response `200` (field utama):**

```json
{
  "stats": {
    "plants": 9,
    "criteria": 8,
    "customers": 4,
    "consultations": 12,
    "recommendations": 36,
    "favorites": 3,
    "avgPreference": 0.82
  },
  "trend": [{ "month": "2026-11", "label": "Nov", "total": 12 }],
  "topPlants": [{ "name": "Monstera Deliciosa", "total": 5 }],
  "distribution": [{ "name": "Daun Lebar", "total": 4 }],
  "scoreBuckets": { "sangatSesuai": 7, "sesuai": 3, "cukup": 2, "kurang": 0 },
  "recentActivity": [{ "id": 10, "type": "consultation", "message": "Konsultasi baru #101", "createdAt": "2026-11-30 10:15:00" }],
  "recentConsultations": [{ "id": 101, "userName": "Pelanggan Contoh", "topPlant": "Monstera Deliciosa" }]
}
```

- **Status HTTP:** `200` sukses · `401` · `403` · `500` generik.

### 12.2 `GET /api/analytics/reports`

- **Fungsi:** daftar laporan konsultasi dengan filter periode inklusif.
- **Autorisasi:** admin.
- **Query parameter (opsional):** `from` dan `to` berformat `YYYY-MM-DD` (digabung menjadi `00:00:00` dan `23:59:59`).
- **Contoh request:** `GET /api/analytics/reports?from=2026-11-01&to=2026-11-30`
- **Contoh response `200`:**

```json
{
  "reports": [
    {
      "id": 101,
      "createdAt": "2026-11-30 10:15:00",
      "userName": "Pelanggan Contoh",
      "userEmail": "pelanggan@example.test",
      "budget": 250000,
      "light": "bright",
      "temperature": 27,
      "humidity": "high",
      "area": "large",
      "water": "weekly",
      "experience": "beginner",
      "petOwner": 1,
      "eligibleCount": 6,
      "excludedCount": 2,
      "topPlant": "Monstera Deliciosa",
      "topScore": 0.8959
    }
  ]
}
```

- **Status HTTP:** `200` sukses · `401` · `403` · `500` generik.

### 12.3 `GET /api/analytics/reports/:id`

- **Fungsi:** alias admin-only untuk detail laporan; memakai handler yang sama dengan `GET /api/consultations/:id`, sehingga bentuk respons identik dan snapshot historis tidak diubah.
- **Autorisasi:** admin.
- **Path parameter:** `id` bilangan bulat positif.
- **Contoh response `200`:** sama dengan contoh pada §9.2 (`{ consultation, calculation, recommendations }`).
- **Status HTTP:** `200` sukses · `400` id tidak valid · `401` · `403` · `404` tidak ditemukan · `500` generik.

---

## 13. Layanan pendukung

### 13.1 `GET /api/health`

- **Fungsi:** health check API + koneksi database (`SELECT 1`). Read-only.
- **Autorisasi:** publik.
- **Contoh response `200`:**

```json
{
  "status": "ok",
  "database": "connected",
  "db": "connected",
  "time": "2026-11-30T08:58:27.766Z"
}
```

- **Status HTTP:** `200` sehat · `500` `{ "status": "error", "database": "disconnected", ... }`.
- Pada Vercel, `GET /` (`app.js:78-80`) mengembalikan payload health yang sama. Di server lokal tanpa `frontend/dist`, `GET /` mengembalikan `{ "message": "API Panambas aktif. Jalankan frontend dengan npm run dev." }` (`server.js:28-30`).

### 13.2 `POST /api/uploads`

- **Fungsi:** mengunggah gambar (katalog/umum) ke `backend/uploads/` atau Vercel Blob public. Tidak menulis database.
- **Autorisasi:** login.
- **Request body:** `multipart/form-data`, field `image`, satu file JPEG/PNG/WebP maks 2 MB; signature file diverifikasi ulang di server.
- **Contoh response `201`:**

```json
{
  "message": "Gambar berhasil diunggah.",
  "url": "/uploads/img-1790000000000-123456.jpg",
  "driver": "local"
}
```

- **Status HTTP:** `201` sukses · `400` file kosong/format salah/ukuran terlalu besar/field salah · `401` · `503` storage salah konfigurasi · `500` generik.

### 13.3 `GET /api/mail/health`

- **Fungsi:** pemeriksaan konfigurasi dan koneksi SMTP **tanpa mengirim email**; user disamarkan, password tidak pernah dikembalikan.
- **Autorisasi:** admin.
- **Contoh response `200` (belum dikonfigurasi):**

```json
{
  "configured": false,
  "mode": "dev-log",
  "host": "",
  "port": 587,
  "secure": false,
  "user": "",
  "fromConfigured": false,
  "devLogEnabled": true,
  "verified": false,
  "message": "SMTP belum dikonfigurasi; mode dev-log aktif."
}
```

- **Status HTTP:** `200` status dikembalikan (termasuk saat belum configured) · `401` · `403` · `502` verifikasi SMTP gagal.

### 13.4 Endpoint non-REST

| Path | Keterangan |
| --- | --- |
| `GET /uploads/*` | File statik dari `backend/uploads/` (server lokal) |
| `GET /*` (non-API) | `index.html` SPA dari `frontend/dist` |
| `/api/*` tidak dikenal | `404 { "message": "Endpoint <METHOD> <path> tidak ditemukan." }` |

---

## 14. Panduan pengujian API

### 14.1 Menyiapkan lingkungan

1. Jalankan aplikasi: `.\start-panambas.bat` dari root proyek. Pastikan `GET http://localhost:4000/api/health` mengembalikan `200`.
2. Impor `docs/postman/Panambas_Local.postman_environment.json` dan `docs/postman/Panambas_REST_API.postman_collection.json` ke Postman.
3. Pilih environment **Panambas Local**. Isi `accessToken` hanya setelah login lewat request **Authentication › Login** (script otomatis menyimpannya ke variabel environment).
4. Untuk alur QA, daftarkan akun sementara lewat `POST /api/auth/register` memakai email `qa.*@panambas.test`, lalu login dengan akun itu. Jangan memakai kredensial admin/pelanggan asli.

### 14.2 GET

- Tanpa token: `GET /api/health`, `GET /api/plants`, `GET /api/plants/monstera-deliciosa`, `GET /api/criteria` → harus `200`.
- Dengan token: `GET /api/auth/me`, `GET /api/consultations?limit=20`, `GET /api/favorites` → `200`; tanpa token → `401`.
- Admin: `GET /api/matrix`, `GET /api/analytics/summary`, `GET /api/analytics/reports?from=2026-11-01&to=2026-11-30`, `GET /api/mail/health` → `200`; token pelanggan → `403`.
- Negatif: `GET /api/plants/slug-tidak-ada` → `404`; `GET /api/consultations/999999` → `404` (atau `403` bila ada milik orang lain).

### 14.3 POST

- `POST /api/auth/login` dengan kredensial QA → `200` + `token`. Simpan token ke `accessToken`.
- `POST /api/consultations` dengan 8 preferensi lengkap (lihat §8.1) → `201`; bobot kriteria bukan 100% → `422`; body cacat → `400`; tanpa token → `401`.
- `POST /api/favorites/:plantId` → `201` (idempoten). Ulangi → tetap `201`.
- `POST /api/uploads` / `POST /api/uploads/avatar` → `201` dengan field `image` (multipart). Tanpa token → `401`, file bukan gambar → `400`.
- Alur lupa password: `POST /api/auth/forgot-password` → `200` generik, lalu `POST /api/auth/verify-otp` → `200` + `resetToken`, lalu `POST /api/auth/reset-password` → `200` + JWT baru. Pakai akun QA; jangan pernah menempelkan OTP/token sungguhan ke laporan.

### 14.4 PUT (tidak ada PATCH)

- `PUT /api/auth/profile` → `200`; sertakan `currentPassword` bila mengganti password, lalu perbarui `accessToken` dengan token baru dari respons.
- `PUT /api/criteria/weights` → `200` hanya bila total tepat 100%; total 99% → `400`.
- `PUT /api/matrix/:plantId` → `200` bila semua kode kriteria dikirim dengan skor 1–5; skor 6 → `400`.
- `PUT /api/plants/:id` → `200` untuk tanaman QA buatan sendiri; id tidak ada → `404`.
- **Tidak ada endpoint PATCH.** `PATCH /api/consultations/101` tanpa token menghasilkan `401` (karena `requireAuth` berada di level router); dengan token valid menghasilkan `404` dari `notFound`.

### 14.5 DELETE (hati-hati)

Lakukan **hanya** pada resource sementara milik akun QA:

1. `DELETE /api/favorites/:plantId` → `200` (menghapus favorit QA).
2. `DELETE /api/uploads/avatar` → `200` (menghapus avatar akun QA).
3. Buat tanaman QA via `POST /api/plants`, simpan `id`-nya, lalu `DELETE /api/plants/:id` → `200`.
4. Buat kriteria QA via `POST /api/criteria`, lalu `DELETE /api/criteria/:id` → `200`. Pastikan total bobot kembali 100% setelahnya.
5. `DELETE /api/consultations/:id` → `200` **hanya** untuk konsultasi yang dibuat akun QA dalam sesi uji ini. Jangan pernah menjalankannya pada riwayat pelanggan asli.

Verifikasi setelah hapus: GET kembali daftar terkait dan pastikan baris QA hilang, sementara data master (8 tanaman seed, 8 kriteria, bobot 100%) dan akun lain tetap utuh.

### 14.6 Status dan troubleshooting cepat

| Gejala | Kemungkinan penyebab |
| --- | --- |
| `401 Sesi tidak ditemukan` | Header `Authorization` belum diisi / variabel `accessToken` kosong |
| `401 Sesi telah berakhir...` | Password diubah sehingga `token_version` naik; login ulang |
| `403 Anda tidak memiliki akses...` | Token pelanggan dipakai untuk endpoint admin, atau bukan pemilik konsultasi/avatar |
| `422 Total bobot...` | Admin mengubah bobot kriteria; konsultasi sengaja ditolak |
| `404 Endpoint ... tidak ditemukan` | Method/path salah (misalnya memakai `PATCH`) |
| `413` | Body JSON > 6 MB |
| `429` | OTP terlalu sering diminta dari IP yang sama |

---

## 15. Hasil pengujian endpoint non-destruktif

Pengujian dijalankan pada **30 November 2026** terhadap server lokal `http://localhost:4000` memakai skrip read-only (Node.js `fetch`, tanpa dependency tambahan). Cakupan: seluruh endpoint publik yang aman, penolakan autentikasi/otorisasi, dan negative case. **Tidak ada DELETE yang dijalankan**, tidak ada akun/resource dibuat, tidak ada baris database yang diubah, dan tidak ada kredensial sungguhan dipakai.

```text
=== Panambas non-destructive API smoke test ===
PASS  GET /health public, database connected (HTTP 200)
PASS  GET /plants public, minimal 8 tanaman (HTTP 200)
PASS  GET /plants/:slug public, menyertakan 8 skor (HTTP 200)
PASS  GET /plants/:slug tidak ditemukan -> 404 (HTTP 404)
PASS  GET /criteria public, total bobot 100% (HTTP 200)
PASS  GET /auth/me tanpa token -> 401 (HTTP 401)
PASS  GET /consultations tanpa token -> 401 (HTTP 401)
PASS  GET /consultations/:id tanpa token -> 401 (HTTP 401)
PASS  GET /favorites tanpa token -> 401 (HTTP 401)
PASS  GET /matrix tanpa token -> 401 (HTTP 401)
PASS  GET /analytics/summary tanpa token -> 401 (HTTP 401)
PASS  GET /analytics/reports tanpa token -> 401 (HTTP 401)
PASS  POST /auth/login kredensial dummy salah -> 401 (HTTP 401)
PASS  POST /consultations tanpa token -> 401 (tidak ada mutasi) (HTTP 401)
PASS  Endpoint tidak ditemukan -> 404 (HTTP 404)

=== HASIL: 15 passed, 0 failed ===
```

**Kesimpulan:** 15/15 pemeriksaan lulus. `GET /health` melaporkan database `connected`; katalog memuat minimal 8 tanaman dengan 8 skor; total bobot kriteria tepat 100%; seluruh endpoint terproteksi menolak request tanpa token dengan `401`; login dengan kredensial dummy ditolak `401` tanpa membuat activity log; tidak ada endpoint yang dimodifikasi oleh pengujian ini.

Pemeriksaan tambahan (juga non-destruktif): `PATCH /api/consultations/1` → `401` tanpa token (mengonfirmasi tidak ada endpoint PATCH), `GET /api/uploads/avatar/me` → `401`, `GET /api/mail/health` → `401`.

Skrip regresi lengkap `tools/api-test.ps1` **sengaja tidak dijalankan** untuk paket ini karena skrip tersebut membuat akun QA, konsultasi, favorit, tanaman/kriteria sementara, dan melakukan cleanup — yaitu mutasi database. Demikian pula `tools/ui-test/ui-test.js` tidak dipakai karena alasan yang sama.

---

## 16. Catatan audit terhadap dokumentasi existing (`ROUTES.md`)

Tidak ditemukan endpoint aktif yang hilang dari `ROUTES.md`, begitu pula sebaliknya. Beberapa detail yang perlu dicatat saat memakai dokumen ini:

1. `GET /api/uploads/avatar/me` adalah alias self yang aktif namun tidak disebut di `ROUTES.md`.
2. `POST /api/auth/register` mengembalikan user tanpa `createdAt`, berbeda dari `publicUser` pada endpoint lain.
3. Field `topPlant`, `topImage`, `topScore` hanya ada di `GET /api/consultations`, bukan di `POST /api/consultations` maupun `GET /api/consultations/:id`.
4. Status `413`, `502`, dan `503` belum tercantum di tabel status `ROUTES.md`, tetapi memang dapat dihasilkan kode (body parser, avatar/SMTP, konfigurasi storage).
5. Tidak ada endpoint logout; logout murni di sisi klien.
6. Endpoint mock di `tools/ui-test/delete-test.js` hanya untuk pengujian UI dan **bukan** endpoint produksi.

---

## 17. Lampiran file paket

| File | Keterangan |
| --- | --- |
| `docs/DOKUMENTASI_REST_API_PANAMBAS.md` | Dokumen ini |
| `docs/postman/Panambas_REST_API.postman_collection.json` | Koleksi Postman v2.1, seluruh endpoint aktif |
| `docs/postman/Panambas_Local.postman_environment.json` | Environment `Panambas Local`, `baseUrl = http://localhost:4000` |

Koleksi memakai variabel `{{baseUrl}}` dan `{{accessToken}}`; nilai token diisi saat runtime oleh script login Postman dan tidak disimpan di dalam file.
