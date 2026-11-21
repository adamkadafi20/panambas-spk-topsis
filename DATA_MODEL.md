# Data Model — Panambas

Database: **MySQL/MariaDB** · Nama: `panambas_spk` · Charset: `utf8mb4` · Engine: **InnoDB**

Skema lengkap: `backend/src/db/schema.sql` · Seeder: `backend/src/db/seed.js`.

---

## 1. Diagram Relasi (ERD Ringkas)

```
users 1 ──── * consultations 1 ──── * recommendations * ──── 1 plants
  │                 │                                          │
  │                 └── (calculation JSON snapshot)            │
  ├──── * favorites * ────────────────────────────────────────┤
  └──── * activity_logs                                      │
                                                             │
criteria 1 ──── * plant_scores * ──── 1 plants ──────────────┘
```

Relasi utama:

- Satu **user** memiliki banyak **consultations**, **favorites**, dan **activity_logs**.
- Satu **consultation** memiliki banyak **recommendations** (satu per tanaman layak, berurutan rank).
- Satu **plant** memiliki banyak **plant_scores** (satu per kriteria) dan banyak **recommendations/favorites**.
- Satu **criteria** memiliki banyak **plant_scores**.

---

## 2. Tabel

### 2.1 `users`

Menyimpan akun admin dan pelanggan.

| Kolom | Tipe | Null | Default | Keterangan |
| --- | --- | :---: | --- | --- |
| `id` | INT UNSIGNED PK AI | tidak | — | ID pengguna |
| `name` | VARCHAR(100) | tidak | — | Nama tampilan |
| `email` | VARCHAR(150) UNIQUE | tidak | — | Login |
| `password` | VARCHAR(255) | tidak | — | Hash bcrypt |
| `role` | ENUM('admin','customer') | tidak | `customer` | Peran |
| `phone` | VARCHAR(30) | ya | NULL | Profil |
| `address` | VARCHAR(255) | ya | NULL | Profil |
| `avatar` | VARCHAR(255) | ya | NULL | Referensi internal foto profil (`/uploads/...`, URL Blob public, atau URL Blob **private**). URL privat tidak diekspos; API mengirim `/api/uploads/avatar/<id>` |
| `token_version` | INT UNSIGNED | tidak | 0 | Versi sesi; dinaikkan saat password berubah/direset |
| `created_at` | TIMESTAMP | tidak | CURRENT_TIMESTAMP | Waktu dibuat |

Indeks: PK `id`, UNIQUE `email`.

### 2.2 `plants`

Data alternatif tanaman (8 seed).

| Kolom | Tipe | Null | Keterangan |
| --- | --- | :---: | --- |
| `id` | INT UNSIGNED PK AI | tidak | ID |
| `slug` | VARCHAR(120) UNIQUE | tidak | URL detail |
| `name` | VARCHAR(100) | tidak | Nama umum |
| `latin_name` | VARCHAR(120) | ya | Nama latin |
| `category` | VARCHAR(60) | tidak | Daun Lebar, Sukulen, Bunga, Merambat, Gantung |
| `price` | INT UNSIGNED | tidak | Rupiah |
| `size` | ENUM('small','medium','large') | tidak | Ukuran |
| `light` | ENUM('low','medium','bright','full') | tidak | Kebutuhan cahaya |
| `water` | ENUM('rare','weekly','frequent','daily') | tidak | Frekuensi siram |
| `humidity` | ENUM('low','medium','high') | tidak | Kelembapan |
| `temp_min`,`temp_max` | TINYINT | tidak | Rentang suhu °C |
| `care` | ENUM('easy','medium','hard') | tidak | Tingkat perawatan |
| `pet_safe` | TINYINT(1) | tidak | 1 aman, 0 tidak |
| `stock` | INT | tidak | Stok unit |
| `description` | TEXT | ya | Deskripsi |
| `tips` | TEXT | ya | Tips perawatan |
| `warning` | TEXT | ya | Peringatan |
| `image` | VARCHAR(255) | ya | `/plants/*.jpg` atau `/uploads/*` |
| `created_at`,`updated_at` | TIMESTAMP | tidak | Audit waktu |

Indeks: PK `id`, UNIQUE `slug`.

### 2.3 `criteria`

Dimensi penilaian dan bobot.

| Kolom | Tipe | Null | Keterangan |
| --- | --- | :---: | --- |
| `id` | INT UNSIGNED PK AI | tidak | ID |
| `code` | VARCHAR(5) UNIQUE | tidak | `C1`–`C8` (baru: nomor tertinggi + 1) |
| `name` | VARCHAR(120) | tidak | Nama kriteria |
| `description` | TEXT | ya | Penjelasan |
| `weight` | DECIMAL(5,2) | tidak | Persen, total harus 100 |
| `attribute` | ENUM('benefit','cost') | tidak | Default `benefit` |
| `sort_order` | INT | tidak | Urutan tampil |

Indeks: PK `id`, UNIQUE `code`.

### 2.4 `plant_scores`

Matriks keputusan pakar.

| Kolom | Tipe | Null | Keterangan |
| --- | --- | :---: | --- |
| `plant_id` | INT UNSIGNED PK (komposit) | tidak | FK → plants, cascade |
| `criteria_id` | INT UNSIGNED PK (komposit) | tidak | FK → criteria, cascade |
| `score` | DECIMAL(4,2) | tidak | 1–5 (CHECK) |

Indeks tambahan: `idx_plant_scores_criteria(criteria_id)`.
Constraint: `chk_score_range` (1 ≤ score ≤ 5).

### 2.5 `consultations`

Sesi konsultasi + snapshot perhitungan.

| Kolom | Tipe | Null | Keterangan |
| --- | --- | :---: | --- |
| `id` | INT UNSIGNED PK AI | tidak | ID |
| `user_id` | INT UNSIGNED | tidak | FK → users, cascade |
| `light` | ENUM(...) | tidak | Preferensi |
| `temperature` | TINYINT | tidak | °C |
| `humidity` | ENUM(...) | tidak | Preferensi |
| `area` | ENUM('small','medium','large') | tidak | Preferensi |
| `water` | ENUM(...) | tidak | Preferensi |
| `experience` | ENUM('beginner','intermediate','expert') | tidak | Pengalaman |
| `budget` | INT UNSIGNED | tidak | Rupiah |
| `pet_owner` | TINYINT(1) | tidak | Filter hewan |
| `notes` | TEXT | ya | Catatan |
| `photo` | VARCHAR(255) | ya | Foto ruangan |
| `eligible_count` | INT | tidak | Jumlah lolos filter |
| `excluded_count` | INT | tidak | Jumlah tersaring |
| `calculation` | JSON | ya | Snapshot lengkap TOPSIS |
| `created_at` | TIMESTAMP | tidak | Waktu konsultasi |

Indeks: `idx_consult_user(user_id)`, `idx_consult_created(created_at)`.

### 2.6 `recommendations`

Hasil ranking per konsultasi.

| Kolom | Tipe | Null | Keterangan |
| --- | --- | :---: | --- |
| `id` | INT UNSIGNED PK AI | tidak | ID |
| `consultation_id` | INT UNSIGNED | tidak | FK → consultations, cascade |
| `plant_id` | INT UNSIGNED | tidak | FK → plants, cascade |
| `score` | DECIMAL(7,5) | tidak | Nilai preferensi Ci |
| `rank_no` | INT | tidak | Peringkat 1..n |
| `reason` | TEXT | ya | Alasan gabungan |

Indeks: `idx_rec_consult(consultation_id)`.

### 2.7 `favorites`

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `user_id` | INT UNSIGNED PK komposit | FK → users, cascade |
| `plant_id` | INT UNSIGNED PK komposit | FK → plants, cascade |
| `created_at` | TIMESTAMP | Waktu favorit |

Indeks: `idx_fav_plant(plant_id)`.

### 2.8 `activity_logs`

Jejak aktivitas untuk dashboard/audit.

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | INT UNSIGNED PK AI | ID |
| `user_id` | INT UNSIGNED NULL | FK → users, SET NULL |
| `type` | VARCHAR(40) | `consultation`, `criteria`, `matrix`, `profile`, `auth`, dll. |
| `message` | VARCHAR(255) | Deskripsi aktivitas |
| `created_at` | TIMESTAMP | Waktu |

Indeks: `idx_log_created(created_at)`.

### 2.9 `password_reset_otps`

Menyimpan OTP lupa password dalam bentuk hash.

| Kolom | Tipe | Null | Default | Keterangan |
| --- | --- | :---: | --- | --- |
| `id` | INT UNSIGNED PK AI | tidak | — | ID |
| `user_id` | INT UNSIGNED | tidak | — | FK → users, cascade |
| `email` | VARCHAR(150) | tidak | — | Email tujuan |
| `otp_hash` | VARCHAR(255) | tidak | — | Hash bcrypt OTP 6 digit |
| `expires_at` | DATETIME | tidak | — | Masa berlaku |
| `attempts` | INT UNSIGNED | tidak | 0 | Percobaan salah |
| `max_attempts` | INT UNSIGNED | tidak | 5 | Batas percobaan |
| `consumed_at` | DATETIME | ya | NULL | Dipakai/dibatalkan |
| `request_ip` | VARCHAR(64) | ya | NULL | Untuk rate limit IP |
| `created_at` | TIMESTAMP | tidak | CURRENT_TIMESTAMP | Waktu dibuat |

Indeks: `(user_id, created_at)`, `(email, created_at)`, `(request_ip, created_at)`.

### 2.10 `password_reset_tokens`

Token sekali pakai setelah OTP terverifikasi.

| Kolom | Tipe | Null | Default | Keterangan |
| --- | --- | :---: | --- | --- |
| `id` | INT UNSIGNED PK AI | tidak | — | ID |
| `user_id` | INT UNSIGNED | tidak | — | FK → users, cascade |
| `token_hash` | CHAR(64) UNIQUE | tidak | — | SHA-256 token mentah |
| `expires_at` | DATETIME | tidak | — | Berlaku 15 menit |
| `used_at` | DATETIME | ya | NULL | Ditandai setelah dipakai |
| `created_at` | TIMESTAMP | tidak | CURRENT_TIMESTAMP | Waktu dibuat |

Indeks: `(user_id)`, `(expires_at)`.

### 2.11 `schema_migrations`

Mencatat migrasi additive yang sudah diterapkan.

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | VARCHAR(120) PK | Nama file migrasi |
| `applied_at` | TIMESTAMP | Waktu diterapkan |

---

## 3. Snapshot `calculation` (JSON)

Disimpan saat konsultasi dibuat; dibaca ulang apa adanya oleh halaman hasil/riwayat.

```json
{
  "criteria": [
    { "id": 1, "code": "C1", "name": "Kecocokan Intensitas Cahaya", "weight": "20.00", "attribute": "benefit", "sortOrder": 1 }
  ],
  "idealPositive": { "C1": 0.1842, "C2": 0.0919 },
  "idealNegative": { "C1": 0.0641, "C2": 0.0381 },
  "totalWeight": 100,
  "denominators": { "C1": 4.5, "C2": 4.5 },
  "normalization": {
    "benefit": "x / max(kolom)",
    "cost": "min(kolom) / x",
    "note": "Panambas tidak memakai normalisasi vektor (akar jumlah kuadrat) pada tahap normalisasi."
  },
  "decisionScore": {
    "formula": "x = 50% skor dasar admin + 50% skor kecocokan preferensi",
    "baseWeight": 0.5,
    "compatibilityWeight": 0.5
  },
  "tieBreak": "Nilai preferensi lebih tinggi; bila sama, harga lebih rendah.",
  "excluded": [
    { "plantId": 1, "name": "Monstera Deliciosa", "reason": "Tidak aman untuk hewan peliharaan" }
  ],
  "rows": [
    {
      "plantId": 8,
      "plantName": "Spider Plant",
      "price": 75000,
      "base": { "C1": 4, "C2": 4 },
      "compat": { "C1": 5, "C2": 5 },
      "values": { "C1": 4.5, "C2": 4.5 },
      "normalized": { "C1": 1, "C2": 1 },
      "weighted": { "C1": 0.2, "C2": 0.1 },
      "distance": {
        "dPlusTerms": { "C1": { "difference": 0, "squared": 0 }, "C2": { "difference": 0, "squared": 0 } },
        "dMinusTerms": { "C1": { "difference": 0.0444, "squared": 0.001971 }, "C2": { "difference": 0.0222, "squared": 0.000493 } },
        "dPlusSum": 0.000000,
        "dMinusSum": 0.002464
      },
      "dPlus": 0.0421,
      "dMinus": 0.1987,
      "preference": 0.8251,
      "rank": 1,
      "reasons": ["Kebutuhan cahaya terang tidak langsung sesuai dengan kondisi ruangan."]
    }
  ],
  "calculatedAt": "2026-11-03T08:15:00.000Z"
}
```

Catatan:

- `base`/`compat`/`values`/`normalized`/`weighted` adalah objek berkunci kode kriteria.
- `preference` = Ci; `rank` dimulai dari 1.
- `denominators`, `normalization`, `decisionScore`, `tieBreak`, dan `distance` ditambahkan agar halaman detail 7 tahap dapat menampilkan rumus dan angka.
- Snapshot lama yang belum memiliki field tersebut tetap dapat dibaca; frontend menghitung ulang dari angka yang tersimpan tanpa mengubah hasil.
- Snapshot bersifat immutable secara bisnis: perubahan master setelahnya tidak mengubah hasil lama.
- API detail menambahkan objek `consultation.preferences` yang merangkum input pelanggan, serta `recommendations` dari tabel untuk kebutuhan tampilan.

---

## 4. Data Seed

### 4.1 Users

| Name | Email | Role | Sumber akun |
| --- | --- | --- | --- |
| Administrator Panambas | `admin@panambas.id` | admin | Seed lokal / dibuat admin |
| Budi Santoso | `budi@example.com` | customer | Seed lokal |
| Siti Rahmawati | `siti@example.com` | customer | Seed lokal |

Password **tidak pernah disimpan sebagai teks biasa**. Kolom `users.password` berisi hash bcrypt (60 karakter, cost 10). Password awal seed hanya berasal dari `SEED_ADMIN_PASSWORD` / `SEED_CUSTOMER_PASSWORD` atau dibuat acak oleh seeder dan ditampilkan sekali di konsol; kredensial tidak dicantumkan di dokumentasi maupun repositori. Akun pelanggan baru dari `/register` selalu memiliki role `customer`.

### 4.2 Criteria

| Code | Name | Weight |
| --- | --- | ---: |
| C1 | Kecocokan Intensitas Cahaya | 20 |
| C2 | Kecocokan Suhu Ruangan | 10 |
| C3 | Kecocokan Kelembapan | 10 |
| C4 | Kesesuaian Ukuran Tanaman | 15 |
| C5 | Kecocokan Frekuensi Penyiraman | 15 |
| C6 | Kemudahan Perawatan | 10 |
| C7 | Kesesuaian Harga dengan Anggaran | 15 |
| C8 | Keamanan untuk Hewan Peliharaan | 5 |

### 4.3 Plants

Lihat tabel lengkap di `SOT.md` §5. Ringkas: Monstera, Snake Plant, Peace Lily, Golden Pothos, ZZ Plant, Calathea, Aloe Vera, Spider Plant.

> Database lokal saat ini juga berisi satu tanaman tambahan buatan pengguna, yaitu ID 14 dengan nama `ssss`. Data tersebut sengaja dipertahankan dan tidak termasuk dataset akademik 8 alternatif. Pengujian yang mengharapkan tepat 8 tanaman harus menyesuaikan jumlah aktual atau memfilter data seed.

### 4.4 Sample consultations

Seeder membuat 7 konsultasi contoh tersebar dalam 6 bulan terakhir, lengkap dengan rekomendasi dan snapshot, untuk mengisi dashboard/analitik/riwayat. Favorit contoh juga dibuat untuk satu pelanggan.

---

## 5. Integritas & Transaksi

- **FK cascade:** hapus user → konsultasi/favorit/log ikut; hapus plant → skor/favorit/rekomendasi ikut; hapus criteria → skor ikut.
- **Activity log user:** `ON DELETE SET NULL` agar log tidak hilang.
- **Transaksi** dipakai saat:
  - menyimpan konsultasi + rekomendasi + log (rollback jika gagal);
  - menyimpan matriks satu tanaman (upsert semua kriteria + log).
- **Validasi bobot** dilakukan di level API, bukan trigger database.
- **JSON** hanya didukung MySQL 5.7+/MariaDB 10.2+; environment memakai MariaDB 10.4.32.

---

## 6. Query Penting

```sql
-- Total bobot (harus 100)
SELECT COALESCE(SUM(weight), 0) AS total FROM criteria;

-- Matriks 8×8
SELECT plant_id, criteria_id, score FROM plant_scores;

-- Riwayat milik user
SELECT * FROM consultations WHERE user_id = ? ORDER BY created_at DESC;

-- Top plant per konsultasi
SELECT p.name, r.score
FROM recommendations r JOIN plants p ON p.id = r.plant_id
WHERE r.consultation_id = ? ORDER BY r.rank_no LIMIT 1;

-- Tren 6 bulan
SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS total
FROM consultations GROUP BY month ORDER BY month;
```

---

## 7. Operasional Database

```powershell
# Jalankan MySQL XAMPP terlebih dahulu, lalu:
cd C:\xampp\htdocs\panambas\backend
npm run migrate   # additive, aman untuk data yang sudah ada
```

`npm run migrate` hanya menerapkan file `.sql` baru di `src/db/migrations/` dan mencatatnya di `schema_migrations`. Perintah ini tidak menjalankan seed, tidak menghapus tabel, dan tidak mereset data.

Untuk instalasi baru saja:

```powershell
npm run seed
```

Seed bersifat **destruktif**: menjalankan `schema.sql` (DROP + CREATE) lalu mengisi ulang seluruh data. Jangan jalankan pada data produksi.

> **Backup wajib:** sebelum migrasi pada database berisi data, buat dump SQL (mis. `mysqldump`) dan verifikasi jumlah baris tabel utama sebelum/sesudah migrasi.

Membuat database/user awal (sekali):

```sql
CREATE DATABASE panambas_spk CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'panambas'@'localhost' IDENTIFIED BY '<password-db-anda>';
GRANT ALL PRIVILEGES ON panambas_spk.* TO 'panambas'@'localhost';
FLUSH PRIVILEGES;
```

Konfigurasi `.env` backend:

```ini
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=panambas
DB_PASSWORD="<password-db-anda>"
DB_NAME=panambas_spk
PORT=4000
JWT_SECRET=<secret-acak-panjang>
CLIENT_ORIGIN=http://localhost:5173

# Produksi (opsional di lokal)
DB_SSL=false
DB_SSL_REJECT_UNAUTHORIZED=true
DB_POOL_LIMIT=10
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_SECURE=false
MAIL_USER=<alamat-gmail>
MAIL_PASS=<app-password-gmail>
MAIL_FROM="Panambas <no-reply@panambas.id>"
MAIL_DEV_LOG=false
STORAGE_DRIVER=local
BLOB_READ_WRITE_TOKEN=
OTP_TTL_MINUTES=10
OTP_MAX_ATTEMPTS=5
```

> **Penting:** nilai yang mengandung karakter khusus seperti `#` harus dikutip agar tidak dianggap komentar oleh dotenv. Gunakan password database dan `JWT_SECRET` yang unik untuk setiap lingkungan; jangan memakai nilai contoh di produksi.

---

## 8. Aturan Perubahan Data

1. Jangan mengubah `schema.sql` tanpa memperbarui dokumen ini dan seeder.
2. Setiap kolom baru harus punya default atau nullable agar seed lama tetap jalan.
3. Untuk database berisi data, gunakan migrasi additive di `src/db/migrations/`; jangan mengedit data manual.
4. Jangan menyimpan password plaintext atau OTP mentah.
5. Jangan mengubah snapshot historis; buat konsultasi baru bila perlu.
6. Perubahan bobot/kriteria wajib menjaga total 100% sebelum rilis.
7. Hapus data hanya melalui UI/endpoint agar log dan cascade konsisten.
