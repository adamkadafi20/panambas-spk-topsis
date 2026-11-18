# LAPORAN PEMBELAJARAN PENGEMBANGAN SISTEM PENDUKUNG KEPUTUSAN PANAMBAS

**Sistem Pendukung Keputusan Pemilihan Tanaman Hias Indoor Menggunakan Metode TOPSIS Berbasis Website**

| Atribut | Keterangan |
| --- | --- |
| Nama sistem | Panambas — Plant Decision Lab |
| Metode | Technique for Order Preference by Similarity to Ideal Solution (TOPSIS) |
| Stack | React 18, Vite, Tailwind CSS, Node.js, Express, MySQL/MariaDB |
| Lingkungan | `C:\xampp\htdocs\panambas` |
| Tanggal penyusunan | 17 November 2026 |
| Versi dokumen | 1.0 |

> Laporan ini disusun berdasarkan kode, basis data, snapshot perhitungan, dan hasil pengujian yang benar-benar ada di proyek. Fitur yang belum diuji pada lingkungan produksi—terutama pengiriman email Gmail, deployment Vercel, dan koneksi MySQL produksi—dinyatakan secara jujur sebagai belum diverifikasi, bukan diklaim selesai.

---

## BAB I PENDAHULUAN

### 1.1 Latar Belakang

Tanaman hias indoor bukan sekadar elemen dekorasi. Setiap tanaman memiliki kebutuhan cahaya, suhu, kelembapan, luas area, frekuensi penyiraman, tingkat perawatan, harga, dan tingkat keamanan bagi hewan peliharaan yang berbeda. Kesalahan memilih tanaman dapat menyebabkan tanaman cepat mati, pertumbuhan tidak optimal, atau risiko keracunan pada kucing dan anjing.

Dalam praktiknya, pemilihan tanaman sering dilakukan secara subjektif: mengikuti tren, rekomendasi media sosial, atau tampilan visual semata. Cara ini tidak mempertimbangkan kondisi nyata ruangan dan rutinitas pemiliknya. Akibatnya, keputusan menjadi tidak konsisten dan sulit dipertanggungjawabkan.

Panambas dikembangkan sebagai sistem pendukung keputusan berbasis website yang membantu pelanggan memilih tanaman hias indoor secara sistematis. Sistem mengumpulkan preferensi pengguna melalui konsultasi empat langkah, menilai alternatif tanaman terhadap delapan kriteria berbobot, menjalankan metode TOPSIS secara deterministik, lalu menyajikan ranking beserta alasan dan rincian perhitungan yang dapat ditelusuri.

Proyek ini juga menjadi sarana pembelajaran rekayasa perangkat lunak secara menyeluruh: analisis kebutuhan, perancangan basis data, implementasi API dan antarmuka, pengamanan autentikasi, penanganan unggahan berkas, pengujian otomatis, hingga persiapan deployment.

### 1.2 Rumusan Masalah

Berdasarkan latar belakang di atas, rumusan masalah laporan ini adalah:

1. Bagaimana merancang sistem pendukung keputusan pemilihan tanaman hias indoor yang mempertimbangkan kondisi ruangan dan preferensi pengguna?
2. Bagaimana menerapkan metode TOPSIS dengan delapan kriteria berbobot dan delapan alternatif tanaman secara konsisten?
3. Bagaimana menyimpan dan menampilkan kembali perhitungan TOPSIS agar hasil lama tetap dapat diaudit?
4. Bagaimana merancang keamanan autentikasi, perubahan password, reset password melalui OTP email, dan unggahan foto profil?
5. Bagaimana menguji kebenaran perhitungan, kontrak API, alur antarmuka, serta kesiapan deployment?

### 1.3 Tujuan Pembelajaran

Tujuan yang ingin dicapai melalui proyek dan laporan ini adalah:

1. Memahami tahapan pembangunan aplikasi web full-stack dari analisis hingga pengujian.
2. Memahami dan mengimplementasikan metode TOPSIS sesuai rumus, bukan sekadar menampilkan ranking.
3. Melatih perancangan basis data relasional yang konsisten dan aman.
4. Melatih penerapan autentikasi JWT, hashing password, pembatasan percobaan OTP, dan validasi unggahan berkas.
5. Melatih penulisan pengujian otomatis untuk API, mesin perhitungan, dan antarmuka.
6. Memahami perbedaan lingkungan lokal, demonstrasi melalui tunnel, dan deployment produksi.

### 1.4 Manfaat

**Bagi pengguna:** memperoleh rekomendasi tanaman yang sesuai dengan kondisi ruangan, anggaran, pengalaman, dan keberadaan hewan peliharaan.

**Bagi admin:** memperoleh alat untuk mengelola data tanaman, kriteria, bobot, matriks keputusan, serta memantau penggunaan sistem.

**Bagi penulis:** memperoleh pengalaman langsung membangun sistem informasi berbasis website yang lengkap, teruji, dan dapat dipertanggungjawabkan secara teknis.

**Bagi pembaca:** laporan ini dapat menjadi contoh bagaimana teori TOPSIS diterjemahkan menjadi kode, data, dan antarmuka yang nyata.

### 1.5 Batasan

1. Dataset resmi berisi **8 tanaman** dan **8 kriteria** dengan total bobot **100%**.
2. Seluruh kriteria resmi bertipe **benefit**, yaitu semakin tinggi skor semakin baik.
3. Skor dasar pakar berada pada rentang **1–5** dan diisi admin melalui halaman matriks.
4. Perhitungan memakai snapshot saat konsultasi dibuat; perubahan data master tidak mengubah hasil lama.
5. Login dan registrasi pelanggan tersedia; registrasi admin publik tidak diizinkan.
6. Reset password memakai OTP email enam digit. Pengiriman email nyata memerlukan kredensial SMTP Gmail yang tidak tersedia pada lingkungan pengembangan ini.
7. Deployment Vercel dan tunnel ngrok telah disiapkan konfigurasinya, tetapi **belum dijalankan pada akun/lingkungan nyata**.
8. Pembayaran, aplikasi mobile native, notifikasi WhatsApp, dan machine learning berada di luar ruang lingkup.

### 1.6 Metode Penulisan

Laporan disusun dengan pendekatan dokumentasi teknis:

1. **Studi kode:** membaca langsung implementasi backend, frontend, dan basis data.
2. **Verifikasi data:** memeriksa isi tabel dan snapshot konsultasi nyata di database lokal.
3. **Pengujian:** menjalankan build, uji API, uji mesin TOPSIS, uji autentikasi, dan uji antarmuka.
4. **Refleksi:** mencatat keputusan desain, alasan, keterbatasan, dan pelajaran yang diperoleh.

---

## BAB II LANDASAN TEORI

### 2.1 Sistem Pendukung Keputusan

Sistem Pendukung Keputusan (SPK) adalah sistem informasi yang membantu pengambil keputusan memilih alternatif terbaik dari beberapa pilihan berdasarkan kriteria tertentu. SPK tidak menggantikan keputusan manusia, tetapi menyediakan perhitungan, data, dan tampilan yang membuat keputusan lebih terukur.

Unsur utama SPK dalam Panambas:

| Unsur | Wujud dalam Panambas |
| --- | --- |
| Alternatif | Delapan tanaman hias indoor |
| Kriteria | Delapan dimensi penilaian C1–C8 |
| Bobot | Persentase kepentingan setiap kriteria, total 100% |
| Nilai | Skor dasar admin dan skor kecocokan preferensi |
| Metode | TOPSIS |
| Keluaran | Ranking tanaman dan nilai preferensi |

### 2.2 Metode TOPSIS

TOPSIS diperkenalkan oleh Hwang dan Yoon. Prinsip utamanya adalah memilih alternatif yang **paling dekat dengan solusi ideal positif** dan **paling jauh dari solusi ideal negatif**. Solusi ideal positif adalah kombinasi nilai terbaik setiap kriteria; solusi ideal negatif adalah kombinasi nilai terburuk.

Tahapan umum TOPSIS:

1. Membentuk matriks keputusan.
2. Menormalisasi matriks keputusan.
3. Mengalikan matriks ternormalisasi dengan bobot kriteria.
4. Menentukan solusi ideal positif (A+) dan solusi ideal negatif (A−).
5. Menghitung jarak setiap alternatif terhadap A+ dan A−.
6. Menghitung nilai preferensi.
7. Mengurutkan alternatif berdasarkan nilai preferensi.

### 2.3 Normalisasi yang Dipakai Panambas

Banyak buku TOPSIS memakai normalisasi vektor:

```
r[i][j] = x[i][j] / sqrt(Σ x[k][j]²)
```

Panambas **tidak memakai normalisasi vektor** pada tahap normalisasi. Implementasi di `backend/src/utils/topsis.js` memakai normalisasi berbasis nilai ekstrem kolom:

```
Benefit: r[i][j] = x[i][j] / max(x[:,j])
Cost   : r[i][j] = min(x[:,j]) / x[i][j]
```

Karena seluruh kriteria Panambas bertipe benefit, rumus yang berjalan adalah `x / max(kolom)`. Pilihan ini membuat skala setiap kolom berada pada rentang 0–1 tanpa mengubah urutan, serta konsisten dengan data skor 1–5 yang sudah homogen. Perbedaan ini penting agar pembaca tidak menganggap perhitungan Panambas memakai normalisasi vektor. Halaman detail TOPSIS bahkan menampilkan catatan tersebut secara eksplisit.

### 2.4 Nilai Keputusan Gabungan

Panambas tidak hanya memakai skor pakar. Setiap nilai matriks keputusan adalah gabungan:

```
X[i][j] = 0,5 × SkorDasarAdmin[i][j] + 0,5 × SkorKecocokanPreferensi[i][j]
```

- **SkorDasarAdmin** berasal dari tabel `plant_scores`, diisi admin.
- **SkorKecocokanPreferensi** dihitung dari jawaban konsultasi.
- Bobot 50:50 menjaga keseimbangan antara penilaian pakar dan preferensi pengguna.

### 2.5 Skor Kecocokan Preferensi

Skor kecocokan dihitung per kriteria:

| Kode | Cara Menghitung |
| --- | --- |
| C1 Cahaya | Selisih level cahaya tanaman dan ruangan dipetakan ke `[5, 4, 2.5, 1]` |
| C2 Suhu | 5 jika suhu ruangan di rentang ideal; 4 jika selisih ≤3°C; 2 jika ≤6°C; 1 jika lebih |
| C3 Kelembapan | Selisih level kelembapan dipetakan seperti C1 |
| C4 Ukuran | Selisih ukuran tanaman dan area, dikali 0,8 lalu ditambah 1 |
| C5 Penyiraman | Selisih frekuensi siram dipetakan seperti C1 |
| C6 Perawatan | Tabel silang tingkat perawatan tanaman × pengalaman pengguna |
| C7 Harga | Rasio harga/anggaran: ≤0,6 → 5; ≤0,85 → 4,5; ≤1 → 4; ≤1,25 → 2,5; lainnya 1 |
| C8 Hewan | Pemilik hewan: aman → 5, tidak aman → 1; bukan pemilik: aman → 5, tidak aman → 3,5 |

### 2.6 Teknologi Web yang Digunakan

| Lapisan | Teknologi | Peran |
| --- | --- | --- |
| Antarmuka | React 18, React Router 6, Tailwind CSS 3 | Halaman, navigasi, desain responsif |
| Build | Vite 5 | Dev server dan bundel produksi |
| Ikon & grafik | Lucide React, Recharts | Ikon dan visualisasi data |
| API | Node.js, Express 4 | Endpoint JSON dan middleware |
| Autentikasi | JSON Web Token, bcryptjs | Sesi dan hashing password |
| Unggah | multer | Menerima `multipart/form-data` di memori |
| Email | Nodemailer | Pengiriman OTP melalui SMTP |
| Basis data | MySQL/MariaDB, mysql2 | Penyimpanan relasional dan JSON snapshot |
| Penyimpanan gambar | Disk lokal atau Vercel Blob | Foto tanaman, ruangan, dan avatar |

### 2.7 Keamanan Dasar

**Hashing password.** Password tidak disimpan sebagai teks biasa. Panambas memakai bcrypt dengan 10 salt rounds. bcrypt bersifat lambat secara sengaja sehingga serangan brute force menjadi mahal.

**JWT.** Setelah login, server menandatangani token berisi `id`, `role`, dan `tokenVersion`. Token berlaku tujuh hari. Middleware `requireAuth` memverifikasi tanda tangan, memuat ulang pengguna dari database, dan membandingkan versi token.

**OTP.** Kode reset password dibuat dengan `crypto.randomInt`, disimpan sebagai hash bcrypt, memiliki masa berlaku, batas percobaan, batas kirim per email dan per IP, serta hanya dapat dipakai sekali.

**Validasi unggahan.** Jenis gambar dideteksi dari signature byte file, bukan dari nama file atau `Content-Type` yang dikirim klien. Nama file dibuat acak oleh server.

### 2.8 Pengujian Perangkat Lunak

Panambas memakai beberapa lapis pengujian:

| Lapis | Tujuan | Alat |
| --- | --- | --- |
| Unit mesin TOPSIS | Memastikan rumus, filter, jarak, dan ranking benar | Node.js `assert` |
| Kontrak API | Memastikan status, bentuk respons, guard role, dan validasi | PowerShell + Invoke-RestMethod |
| API autentikasi | Memastikan password, token, OTP, dan avatar aman | Node.js `fetch` |
| UI end-to-end | Memastikan halaman, navigasi, dan alur pengguna berjalan | Puppeteer + Chrome headless |
| Build | Memastikan bundel produksi dapat dibuat | Vite |

Pengujian tidak hanya memeriksa “tidak error”, tetapi juga memeriksa nilai numerik, status HTTP, isi pesan, dan ada/tidaknya error console.

---

## BAB III ANALISIS KEBUTUHAN

### 3.1 Gambaran Sistem

Panambas memiliki dua area utama:

1. **Area pelanggan** (`/app/*`): beranda, katalog, detail tanaman, konsultasi, hasil TOPSIS, riwayat, favorit, panduan, perbandingan, dan profil.
2. **Area admin** (`/admin/*`): dashboard, data tanaman, kriteria dan bobot, matriks keputusan, analitik dan laporan, serta profil.

Tamu hanya dapat membuka login, registrasi, dan halaman lupa password. Setelah login, pengguna diarahkan sesuai peran.

Alur inti pelanggan:

```
Registrasi/Login
   → Isi konsultasi 4 langkah
   → Backend memvalidasi bobot 100%
   → Filter kelayakan (hewan & anggaran)
   → Perhitungan TOPSIS
   → Simpan konsultasi + snapshot + rekomendasi
   → Halaman hasil
   → Halaman detail 7 tahap
   → Riwayat/Favorit
```

Alur inti admin:

```
Login admin
   → Kelola tanaman & foto
   → Atur kriteria & bobot (total 100%)
   → Isi matriks skor 1–5
   → Pantau dashboard/analitik
   → Ekspor CSV
```

### 3.2 Kebutuhan Fungsional

#### 3.2.1 Dua Belas Modul Wajib

| No | Modul | Kebutuhan utama |
| --- | --- | --- |
| 1 | Autentikasi & Otorisasi | Login, registrasi pelanggan, sesi JWT, guard role, profil, logout |
| 2 | Dashboard Admin | Statistik, tren enam bulan, aktivitas, tanaman teratas |
| 3 | Katalog Tanaman | Pencarian, filter, sort, kartu, detail tanaman |
| 4 | CRUD Tanaman | Tambah/ubah/hapus, unggah foto, validasi |
| 5 | Kriteria & Bobot | Delapan kriteria, CRUD, validasi total 100% |
| 6 | Matriks Keputusan | Skor 1–5 setiap tanaman × kriteria |
| 7 | Konsultasi | Wizard empat langkah, filter hewan dan anggaran |
| 8 | Hasil TOPSIS | Ranking, alasan, tabel transparansi, detail tujuh tahap |
| 9 | Riwayat | Daftar konsultasi sendiri, buka ulang dari snapshot |
| 10 | Favorit | Simpan/hapus tanaman favorit |
| 11 | Panduan & Perbandingan | Panduan perawatan, bandingkan 2–4 tanaman |
| 12 | Analitik & Laporan | Agregat, filter periode, ekspor CSV |

#### 3.2.2 Kebutuhan Tambahan yang Diimplementasikan

**Verifikasi password lama saat mengganti password.**

- Form profil wajib meminta “Password sebelumnya” jika pengguna mengisi password baru.
- Server membandingkan password lama memakai `bcrypt.compare`.
- Password baru harus berbeda dari password lama.
- Password baru minimal 8 karakter, maksimal 72 karakter, serta mengandung huruf dan angka.
- Perubahan password menaikkan `token_version`, sehingga token lama tidak berlaku.
- Server mengembalikan token baru agar perangkat yang sedang dipakai tetap login.

**Foto profil.**

- Pengguna dapat melihat avatar saat ini atau inisial default.
- Unggah, pratinjau, ganti, dan hapus avatar.
- Format JPEG, PNG, atau WebP; maksimal 2 MB.
- Jenis file diverifikasi dari signature, bukan nama file.
- Nama file dibuat acak dan aman.
- Avatar lama dihapus hanya setelah referensi database diperbarui.
- Avatar tampil langsung di navbar, sidebar, dan halaman profil.

**Lupa password melalui OTP email.**

- Pengguna memasukkan email pada halaman `/lupa-password`.
- Server mengirim kode OTP enam digit jika email terdaftar.
- Respons selalu generik agar keberadaan akun tidak bocor.
- OTP disimpan sebagai hash, berlaku 10 menit (dapat dikonfigurasi 5–10 menit), maksimal 5 percobaan.
- Jeda kirim ulang 60 detik; batas 5 permintaan per email per 15 menit; batas 20 permintaan per IP per 15 menit.
- Setelah OTP benar, server menerbitkan reset token 64 karakter heksadesimal yang berlaku 15 menit dan hanya dapat dipakai sekali.
- Setelah reset berhasil, pengguna langsung login dan token lama tidak berlaku.

**Detail perhitungan TOPSIS.**

- Halaman `/app/hasil/:id/detail` dan `/app/riwayat/:id/detail`.
- Delapan tahap berbentuk akordeon.
- Setiap tahap memuat tabel, rumus, dan penjelasan Bahasa Indonesia.
- Rekomendasi teratas disorot.
- Tabel dapat digulir pada layar kecil.
- Snapshot lama yang belum memiliki rincian jarak tetap dapat ditampilkan melalui perhitungan ulang dari angka yang tersimpan.

### 3.3 Kebutuhan Non-Fungsional

| Aspek | Target | Wujud implementasi |
| --- | --- | --- |
| Responsif | 360px–1920px, tanpa overflow horizontal | Sidebar drawer, grid adaptif, tabel `overflow-x-auto` |
| Kinerja | Halaman data master < 1 detik pada data seed | Query terindeks, pool koneksi, code splitting |
| Keamanan | Password hash, guard dua lapis, SQL parameterized | bcrypt, JWT, `requireAuth`, `requireRole`, `execute` |
| Validasi | Klien dan server | Validasi form + validasi endpoint |
| Aksesibilitas | Label, fokus, Escape, `aria-label` | Komponen form dan modal |
| Konsistensi | Data dan label sama di semua halaman | Seed tunggal, konstanta label terpusat |
| Keandalan | Transaksi untuk operasi multi-tabel | `beginTransaction`, `commit`, `rollback` |
| Pemeliharaan | Struktur terpisah dan komponen reusable | `routes/`, `utils/`, `components/`, `pages/` |
| Bahasa | Bahasa Indonesia, Rupiah dan tanggal `id-ID` | `Intl.NumberFormat`, format tanggal |

### 3.4 Aktor dan Hak Akses

| Aktor | Boleh | Tidak boleh |
| --- | --- | --- |
| Tamu | Login, registrasi pelanggan, lupa password | Membuka route privat |
| Pelanggan | Konsultasi, melihat hasil miliknya, favorit, profil, avatar | Membuka area admin, melihat konsultasi pengguna lain |
| Admin | Seluruh data master, matriks, analitik, profil, avatar | Registrasi admin publik, mengakses data pelanggan di luar endpoint yang diizinkan |

Pembatasan diterapkan di dua lapis:

- **Frontend:** `ProtectedRoute` memeriksa keberadaan token dan peran.
- **Backend:** `requireAuth` memverifikasi JWT dan `requireRole('admin')` membatasi endpoint.

### 3.5 Kebutuhan Data

Data minimum yang harus tersedia:

1. Delapan tanaman dengan atribut lengkap.
2. Delapan kriteria dengan bobot total 100%.
3. Matriks 8 × 8 berisi skor 1–5.
4. Akun admin dan pelanggan.
5. Konsultasi beserta snapshot perhitungan.
6. Rekomendasi per konsultasi.
7. Favorit dan activity log.

Data tambahan yang dibutuhkan fitur baru:

8. Kolom `avatar` dan `token_version` pada `users`.
9. Tabel `password_reset_otps`.
10. Tabel `password_reset_tokens`.
11. Tabel `schema_migrations` untuk mencatat migrasi yang sudah dijalankan.

### 3.6 Skenario Penggunaan Utama

**Skenario A — Pelanggan berkonsultasi.**

1. Pelanggan login.
2. Membuka `/app/konsultasi`.
3. Mengisi kondisi ruangan: cahaya terang tidak langsung, suhu 27°C, kelembapan tinggi, area luas.
4. Mengisi rutinitas: penyiraman mingguan, pengalaman pemula, anggaran Rp250.000.
5. Menandai memiliki hewan peliharaan dan menulis catatan.
6. Meninjau ringkasan dan menyetujui pemrosesan.
7. Sistem menampilkan hasil, tanaman terbaik, alasan, dan tanaman yang tersaring.
8. Pelanggan membuka detail tujuh tahap untuk melihat rumus dan angka.

**Skenario B — Admin mengubah bobot.**

1. Admin membuka `/admin/kriteria`.
2. Mengubah bobot satu kriteria.
3. Sistem menampilkan total secara langsung.
4. Jika total bukan 100%, penyimpanan massal ditolak.
5. Setelah total 100%, perubahan disimpan dan konsultasi baru memakai bobot terbaru.
6. Konsultasi lama tetap memakai snapshot masing-masing.

**Skenario C — Pengguna lupa password.**

1. Pengguna membuka `/lupa-password`.
2. Memasukkan email.
3. Server mengirim OTP jika email terdaftar; respons tetap generik.
4. Pengguna memasukkan OTP enam digit.
5. Server memverifikasi dan memberi reset token.
6. Pengguna memasukkan password baru dan konfirmasi.
7. Server menyimpan hash baru, menaikkan `token_version`, dan memberi token sesi baru.

**Skenario D — Pengguna mengganti foto profil.**

1. Pengguna membuka profil.
2. Memilih file gambar.
3. Pratinjau tampil sebelum disimpan.
4. Server memeriksa ukuran, MIME, dan signature.
5. Server menyimpan file dengan nama acak, memperbarui database, lalu menghapus file lama.
6. Avatar baru tampil di navbar/sidebar tanpa perlu logout.

---

## BAB IV PERANCANGAN SISTEM

### 4.1 Arsitektur Aplikasi

Panambas memakai arsitektur tiga lapis:

```
Browser (React SPA)
        │  JSON / multipart
        ▼
Express API (Node.js)
        │  SQL parameterized
        ▼
MySQL/MariaDB
```

Pada lingkungan lokal, Express juga menyajikan hasil build frontend sehingga frontend dan API berada di origin yang sama (`http://localhost:4000`). Pemisahan file sengaja dilakukan:

| File | Tanggung jawab |
| --- | --- |
| `backend/src/app.js` | Membuat aplikasi Express, memasang middleware, route API, 404 API, error handler |
| `backend/src/server.js` | Memanggil `app.listen`, menyajikan frontend `dist`, SPA fallback, dan file upload |
| `backend/api/index.js` | Entry point serverless untuk Vercel |

Dengan pemisahan ini, `app.js` tidak memanggil `listen()` dan tidak bergantung pada penyajian frontend, sehingga dapat dipakai ulang oleh fungsi serverless.

### 4.2 Entity Relationship Diagram

```
users 1 ──── * consultations 1 ──── * recommendations * ──── 1 plants
  │                 │                                          │
  │                 └── calculation (JSON snapshot)            │
  ├──── * favorites * ────────────────────────────────────────┤
  ├──── * activity_logs                                      │
  ├──── * password_reset_otps                                │
  ├──── * password_reset_tokens                              │
  │                                                          │
criteria 1 ──── * plant_scores * ──── 1 plants ──────────────┘
```

Relasi penting:

- Satu pengguna memiliki banyak konsultasi, favorit, log, OTP, dan reset token.
- Satu konsultasi memiliki banyak rekomendasi.
- Satu tanaman memiliki banyak skor kriteria.
- Menghapus pengguna menghapus data turunannya melalui `ON DELETE CASCADE`.
- `activity_logs.user_id` memakai `ON DELETE SET NULL` agar riwayat aktivitas tidak hilang.

### 4.3 Rancangan Tabel

#### 4.3.1 `users`

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | INT UNSIGNED PK AI | ID pengguna |
| `name` | VARCHAR(100) | Nama tampilan |
| `email` | VARCHAR(150) UNIQUE | Login |
| `password` | VARCHAR(255) | Hash bcrypt |
| `role` | ENUM('admin','customer') | Peran |
| `phone` | VARCHAR(30) NULL | Profil |
| `address` | VARCHAR(255) NULL | Profil |
| `avatar` | VARCHAR(255) NULL | URL avatar lokal atau Vercel Blob |
| `token_version` | INT UNSIGNED DEFAULT 0 | Versi sesi untuk invalidasi token |
| `created_at` | TIMESTAMP | Waktu dibuat |

#### 4.3.2 `plants`

Menyimpan alternatif tanaman: `slug`, `name`, `latin_name`, `category`, `price`, `size`, `light`, `water`, `humidity`, `temp_min`, `temp_max`, `care`, `pet_safe`, `stock`, `description`, `tips`, `warning`, `image`, dan timestamps.

#### 4.3.3 `criteria`

Menyimpan `code` (C1–C8), `name`, `description`, `weight` (DECIMAL 5,2), `attribute` (`benefit`/`cost`), dan `sort_order`.

#### 4.3.4 `plant_scores`

Primary key komposit `(plant_id, criteria_id)`, kolom `score` DECIMAL(4,2) dengan constraint 1–5.

#### 4.3.5 `consultations`

Menyimpan preferensi pelanggan, jumlah layak/tersaring, dan `calculation` bertipe JSON yang berisi snapshot TOPSIS.

#### 4.3.6 `recommendations`

Menyimpan `consultation_id`, `plant_id`, `score`, `rank_no`, dan `reason`.

#### 4.3.7 `favorites`

Primary key komposit `(user_id, plant_id)`.

#### 4.3.8 `activity_logs`

Menyimpan `user_id`, `type`, `message`, dan `created_at` untuk dashboard dan audit.

#### 4.3.9 `password_reset_otps`

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | INT UNSIGNED PK AI | ID |
| `user_id` | INT UNSIGNED | FK ke users, cascade |
| `email` | VARCHAR(150) | Email tujuan |
| `otp_hash` | VARCHAR(255) | Hash bcrypt OTP |
| `expires_at` | DATETIME | Masa berlaku |
| `attempts` | INT UNSIGNED | Jumlah percobaan |
| `max_attempts` | INT UNSIGNED | Batas percobaan |
| `consumed_at` | DATETIME NULL | Waktu dipakai/dibatalkan |
| `request_ip` | VARCHAR(64) NULL | Untuk rate limit IP |
| `created_at` | TIMESTAMP | Waktu dibuat |

Indeks: `(user_id, created_at)`, `(email, created_at)`, `(request_ip, created_at)`.

#### 4.3.10 `password_reset_tokens`

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | INT UNSIGNED PK AI | ID |
| `user_id` | INT UNSIGNED | FK ke users, cascade |
| `token_hash` | CHAR(64) UNIQUE | SHA-256 dari token mentah |
| `expires_at` | DATETIME | Berlaku 15 menit |
| `used_at` | DATETIME NULL | Ditandai setelah dipakai |
| `created_at` | TIMESTAMP | Waktu dibuat |

#### 4.3.11 `schema_migrations`

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | VARCHAR(120) PK | Nama file migrasi |
| `applied_at` | TIMESTAMP | Waktu diterapkan |

### 4.4 Rancangan API

| Grup | Prefix | Akses |
| --- | --- | --- |
| Auth | `/api/auth` | Publik/login |
| Reset password | `/api/auth` | Publik |
| Tanaman | `/api/plants` | Publik baca, admin mutasi |
| Kriteria | `/api/criteria` | Publik baca, admin mutasi |
| Matriks | `/api/matrix` | Admin |
| Konsultasi | `/api/consultations` | Login, pemilik/admin |
| Favorit | `/api/favorites` | Login |
| Analitik | `/api/analytics` | Admin |
| Unggah | `/api/uploads` | Login |

Format respons sukses:

```json
{ "message": "Opsional.", "data_key": "..." }
```

Format error:

```json
{ "message": "Pesan aman untuk pengguna.", "errors": ["Opsional"] }
```

Status yang dipakai: `200`, `201`, `400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`, dan `503`.

Contoh endpoint baru:

| Method | Path | Akses | Fungsi |
| --- | --- | --- | --- |
| `POST` | `/api/auth/forgot-password` | Publik | Meminta OTP |
| `POST` | `/api/auth/verify-otp` | Publik | Memverifikasi OTP, menerbitkan reset token |
| `POST` | `/api/auth/reset-password` | Publik | Menyimpan password baru |
| `POST` | `/api/uploads/avatar` | Login | Unggah/ganti avatar |
| `DELETE` | `/api/uploads/avatar` | Login | Hapus avatar |

### 4.5 Rancangan Route Frontend

**Publik**

| Path | Komponen |
| --- | --- |
| `/login` | Login |
| `/register` | Register |
| `/lupa-password` | ForgotPassword |
| `*` | NotFound |

**Pelanggan**

| Path | Komponen |
| --- | --- |
| `/app` | Home |
| `/app/katalog` | Catalog |
| `/app/katalog/:slug` | PlantDetail |
| `/app/konsultasi` | Consultation |
| `/app/hasil/:id` | Result |
| `/app/hasil/:id/detail` | TopsisDetail |
| `/app/riwayat` | History |
| `/app/riwayat/:id` | Result |
| `/app/riwayat/:id/detail` | TopsisDetail |
| `/app/favorit` | Favorites |
| `/app/panduan` | Guide |
| `/app/perbandingan` | Compare |
| `/app/profil` | Profile |

**Admin**

| Path | Komponen |
| --- | --- |
| `/admin` | Dashboard |
| `/admin/tanaman` | Plants |
| `/admin/kriteria` | Criteria |
| `/admin/matriks` | Matrix |
| `/admin/analitik` | Analytics |
| `/admin/profil` | Profile |

### 4.6 Rancangan Antarmuka

Prinsip desain yang dipakai:

1. **Klaritas:** ranking dan skor langsung terbaca.
2. **Konsistensi:** warna, label, dan format angka sama di semua halaman.
3. **Keterjelasan:** hasil TOPSIS disertai tabel dan rumus, bukan hanya ranking.
4. **Responsif:** mobile-first, tanpa horizontal overflow.
5. **Aksesibilitas:** label, fokus terlihat, `aria-label`, modal dapat ditutup Escape.

Komponen reusable utama:

| Komponen | Fungsi |
| --- | --- |
| `PageHeader` | Judul halaman dan deskripsi |
| `Card`, `StatCard` | Permukaan dan kartu statistik |
| `Button`, `Badge` | Aksi dan label status |
| `Modal` | Dialog tambah/ubah dan konfirmasi |
| `EmptyState`, `Loading` | State kosong dan loading |
| `PlantCard`, `PlantImage` | Kartu dan gambar tanaman dengan fallback |
| `Avatar` | Foto profil dengan fallback inisial |
| `ProtectedRoute` | Guard route berdasarkan sesi dan peran |
| `DashboardLayout` | Shell sidebar/topbar untuk pelanggan dan admin |

Palet utama: hijau daun (`leaf`), charcoal (`ink`), permukaan `surface`, aksen `lime`, serta warna semantik amber untuk peringatan dan rose untuk bahaya. Font display Sora dan body Plus Jakarta Sans.

### 4.7 Rancangan Keamanan

#### 4.7.1 Autentikasi dan Invalidasi Sesi

```
Login → server membuat JWT { id, role, tokenVersion }
      → klien menyimpan token
      → setiap request: requireAuth
          - verifikasi tanda tangan
          - muat user dari database
          - bandingkan tokenVersion
      → jika berbeda: 401
```

Saat password diubah atau direset:

```
UPDATE users SET password = ?, token_version = token_version + 1
```

Token lama menjadi tidak valid. Server mengembalikan token baru agar sesi perangkat saat ini tetap berjalan.

#### 4.7.2 Reset Password

```
email → OTP 6 digit (crypto.randomInt)
      → hash bcrypt disimpan
      → kirim via SMTP / dev-log
      → verifikasi: bcrypt.compare
      → reset token 32 byte acak
      → hash SHA-256 disimpan
      → reset password: token dicek dengan FOR UPDATE
      → password baru di-hash, token_version naik
      → token ditandai used
```

Perlindungan tambahan:

- Respons permintaan OTP selalu sama, baik email terdaftar maupun tidak.
- OTP tidak pernah dikembalikan dalam respons API.
- OTP lama ditandai `consumed_at` saat OTP baru dibuat.
- Batas percobaan mencegah brute force.
- Cooldown dan rate limit membatasi spam.
- Arsip OTP/token lebih dari 30 hari dibersihkan.

#### 4.7.3 Unggah Gambar

```
multer (memory, 2 MB)
  → cek MIME awal
  → cek signature byte
  → tentukan ekstensi dari signature
  → nama acak: prefix-timestamp-random.ext
  → simpan ke disk atau Vercel Blob
  → update database
  → hapus file lama
```

Path traversal dicegah dengan `path.basename`, resolusi path absolut, dan pemeriksaan bahwa hasil resolusi berada di dalam folder `backend/uploads`.

### 4.8 Rancangan Detail TOPSIS

Halaman detail disusun dalam tujuh tahap:

1. Matriks keputusan X (skor dasar/kecocokan 50/50, kriteria, bobot, dan atribut).
2. Normalisasi R.
3. Matriks terbobot Y.
4. Solusi ideal A+ dan A−.
5. Jarak D+ dan D−.
6. Nilai preferensi Ci.
7. Peringkat dan tie-break.

Alternatif dan kriteria ditampilkan di dalam Tahap 1. Normalisasi vektor `x / √Σx²` tidak dipakai; Panambas memakai `x / max` (benefit) dan `min / x` (cost), dan penjelasan ini ditampilkan eksplisit pada Tahap 2.

Setiap tahap memuat:

- Penjelasan singkat.
- Rumus.
- Tabel nilai.
- Sorotan pada tanaman terbaik.
- Catatan pembulatan.

Sumber data adalah `calculation` snapshot. Jika snapshot lama belum memiliki `denominators` atau rincian jarak, helper `buildTopsisDetail` menghitungnya ulang dari `values`, `weighted`, `idealPositive`, dan `idealNegative` yang tersimpan. Rumus dan hasil akhir tidak diubah.

### 4.9 Rancangan Deployment

**Lokal:** Express menyajikan API dan frontend pada port 4000.

**Vercel:** dua proyek terpisah.

| Proyek | Root | Build | Output |
| --- | --- | --- | --- |
| Frontend | `frontend` | `npm run build` | `dist` |
| Backend | `backend` | Fungsi serverless | `api/index.js` |

Frontend memakai rewrite SPA ke `index.html`. Backend memakai rewrite `/api/(.*)` ke `/api/index.js`. Database berada di luar Vercel (MySQL dengan TLS). Gambar memakai Vercel Blob agar persisten.

**ngrok:** hanya untuk demonstrasi sementara. Backend lokal diekspos melalui `ngrok http 4000`, dilindungi Basic Auth atau Google OAuth, dan tidak pernah mengekspos port MySQL 3306, file `.env`, atau debug.

---

## BAB V IMPLEMENTASI

### 5.1 Lingkungan Pengembangan

| Kebutuhan | Versi/Letak |
| --- | --- |
| Node.js | 24.20.0 (diuji) |
| npm | Mengikuti Node.js |
| MySQL/MariaDB | MariaDB 10.4.32 melalui XAMPP |
| Browser uji | Chrome/Edge headless |
| Sistem operasi | Windows |
| Lokasi proyek | `C:\xampp\htdocs\panambas` |

Dependensi backend utama:

| Paket | Versi | Fungsi |
| --- | --- | --- |
| `express` | ^4.19.2 | Framework HTTP |
| `mysql2` | ^3.11.0 | Driver MySQL dan connection pool |
| `bcryptjs` | ^2.4.3 | Hash password dan OTP |
| `jsonwebtoken` | ^9.0.2 | JWT |
| `multer` | ^1.4.5-lts.1 | Unggah multipart |
| `nodemailer` | ^6.10.1 | SMTP email |
| `@vercel/blob` | ^0.27.3 | Penyimpanan gambar produksi |
| `dotenv` | ^16.4.5 | Environment variable |
| `cors` | ^2.8.5 | Pengaturan origin |

Dependensi frontend utama: React 18.3, React Router 6.26, Tailwind CSS 3.4, Vite 5.4, Lucide React, dan Recharts.

### 5.2 Struktur Proyek

```
panambas/
├─ backend/
│  ├─ api/index.js                 # entry serverless Vercel
│  ├─ src/
│  │  ├─ app.js                    # aplikasi Express (API saja)
│  │  ├─ server.js                 # listen + static frontend lokal
│  │  ├─ config/db.js              # pool MySQL
│  │  ├─ middleware/auth.js        # JWT + role guard
│  │  ├─ middleware/error.js       # 404 + error handler
│  │  ├─ routes/                    # auth, passwordReset, plants, criteria,
│  │  │                             # matrix, consultations, favorites,
│  │  │                             # analytics, uploads
│  │  ├─ utils/                     # topsis, imageStorage, mailer,
│  │  │                             # publicUser, asyncHandler
│  │  └─ db/
│  │     ├─ schema.sql
│  │     ├─ seed.js
│  │     ├─ migrate.js
│  │     └─ migrations/
│  ├─ test/                         # auth-smoke.mjs, topsis.mjs
│  ├─ uploads/                      # gambar lokal
│  └─ logs/                         # log runtime dan mail-dev.log
├─ frontend/
│  ├─ src/
│  │  ├─ pages/                     # customer, admin, Login, Register,
│  │  │                             # ForgotPassword, Profile
│  │  ├─ components/                # layout, UI, PlantCard, Avatar
│  │  ├─ context/                   # AuthContext, ToastContext
│  │  ├─ hooks/                     # useFavorites
│  │  └─ lib/                       # api, constants, format, topsisDetail
│  ├─ public/plants/                # 8 gambar seed
│  └─ dist/                         # build produksi
├─ tools/                           # api-test.ps1, ui-test, screenshots
├─ docs/                            # laporan, deployment, ngrok
└─ *.md                             # dokumen SOT
```

### 5.3 Implementasi Backend

#### 5.3.1 Pemisahan Aplikasi dan Server

`backend/src/app.js` membuat aplikasi Express tanpa `listen()`:

```js
const app = express();

app.disable('x-powered-by');
app.use(cors({ origin: allowedOrigins.length ? allowedOrigins : false }));
app.use(express.json({ limit: '6mb' }));

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected', time: new Date().toISOString() });
  } catch (error) {
    res.status(500).json({ status: 'error', database: 'disconnected' });
  }
});

app.use('/api/auth', passwordResetRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/plants', plantRoutes);
// ...
app.use('/api', notFound);
app.use(errorHandler);

export default app;
```

`backend/src/server.js` bertanggung jawab atas:

- `app.listen(PORT)`.
- Penyajian `/uploads` dari folder lokal.
- Penyajian aset frontend dari `frontend/dist`.
- SPA fallback ke `index.html`.

Dengan demikian, fungsi serverless dapat memakai `app` tanpa membawa logika penyajian frontend.

#### 5.3.2 Connection Pool

`backend/src/config/db.js` mendukung TLS dan pembatasan koneksi:

```js
const connectionLimit = Number(process.env.DB_POOL_LIMIT || 10);

export const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'panambas',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'panambas_spk',
  waitForConnections: true,
  connectionLimit,
  maxIdle: connectionLimit,
  idleTimeout: 60000,
  dateStrings: true,
  decimalNumbers: true,
  ...(String(process.env.DB_SSL || '').toLowerCase() === 'true'
    ? { ssl: { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' } }
    : {}),
});
```

Semua query memakai placeholder `?` melalui `pool.execute`, bukan interpolasi string.

#### 5.3.3 Middleware Autentikasi

`backend/src/middleware/auth.js`:

```js
export function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      tokenVersion: Number(user.token_version ?? user.tokenVersion ?? 0),
    },
    secret,
    { expiresIn: '7d' }
  );
}

export const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Sesi tidak ditemukan. Silakan login kembali.' });

  try {
    const payload = jwt.verify(token, secret);
    const users = await query(
      'SELECT id, name, email, role, phone, address, avatar, token_version, created_at FROM users WHERE id = ?',
      [payload.id]
    );
    if (!users.length) return res.status(401).json({ message: 'Akun tidak ditemukan.' });

    const user = users[0];
    if (Number(payload.tokenVersion ?? 0) !== Number(user.token_version)) {
      return res.status(401).json({
        message: 'Sesi telah berakhir karena perubahan keamanan akun. Silakan login kembali.',
      });
    }
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: 'Sesi kedaluwarsa. Silakan login kembali.' });
  }
});
```

#### 5.3.4 Error Handler

Semua error dikembalikan sebagai JSON. Pesan internal tidak dibocorkan ke pengguna pada status 500. Endpoint API yang tidak dikenal mengembalikan 404 JSON, bukan halaman HTML.

### 5.4 Implementasi Basis Data dan Migrasi

#### 5.4.1 Skema

`schema.sql` bersifat destruktif dan hanya dipakai untuk instalasi baru melalui `npm run seed`. Skema memuat tabel bisnis dan tabel keamanan baru. `users` memiliki `avatar` dan `token_version`.

#### 5.4.2 Migrasi Additive

Untuk database yang sudah berisi data, proyek menyediakan `npm run migrate`. Runner:

```js
await connection.query(`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    id VARCHAR(120) PRIMARY KEY,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
`);

const [appliedRows] = await connection.query('SELECT id FROM schema_migrations');
const applied = new Set(appliedRows.map((row) => row.id));
const files = fs.readdirSync(migrationsDir).filter((file) => file.endsWith('.sql')).sort();

for (const file of files) {
  if (applied.has(file)) continue;
  const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
  await connection.query(sql);
  await connection.query('INSERT INTO schema_migrations (id) VALUES (?)', [file]);
}
```

File migrasi `2026-11-17-profile-avatar-otp.sql` hanya berisi operasi additive:

```sql
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS avatar VARCHAR(255) NULL AFTER address,
  ADD COLUMN IF NOT EXISTS token_version INT UNSIGNED NOT NULL DEFAULT 0 AFTER avatar;

CREATE TABLE IF NOT EXISTS password_reset_otps ( ... );
CREATE TABLE IF NOT EXISTS password_reset_tokens ( ... );
```

Tidak ada `DROP TABLE`, `TRUNCATE`, atau `DELETE` data bisnis. Sebelum migrasi dibuat backup SQL. Setelah migrasi, jumlah baris tabel utama diverifikasi tetap sama.

#### 5.4.3 Data Aktual

Pada 17 November 2026 pukul 04.17 UTC, database lokal berisi:

| Tabel | Jumlah |
| --- | ---: |
| `users` | 4 |
| `plants` | 9 |
| `criteria` | 8 |
| `plant_scores` | 72 |
| `consultations` | 28 |
| `recommendations` | 172 |
| `favorites` | 4 |
| `activity_logs` | 180 |
| `password_reset_otps` | 0 |
| `password_reset_tokens` | 0 |
| `schema_migrations` | 1 |

Delapan tanaman berasal dari seed. Satu tanaman tambahan, yaitu ID 14 dengan nama `ssss`, merupakan data uji buatan pengguna yang **sengaja dipertahankan** sesuai aturan perlindungan data. Karena itu, beberapa pengujian yang mengharapkan tepat delapan tanaman harus menyesuaikan jumlah aktual.

#### 5.4.4 Seed

Seeder membuat:

- Delapan tanaman.
- Delapan kriteria dengan bobot 20/10/10/15/15/10/15/5.
- Matriks 8 × 8.
- Akun admin dan dua pelanggan.
- Tujuh konsultasi contoh dalam enam bulan terakhir.
- Favorit contoh.

`npm run seed` **destruktif** dan tidak boleh dijalankan pada data yang ingin dipertahankan.

### 5.5 Implementasi Autentikasi dan Profil

#### 5.5.1 Registrasi

Registrasi selalu menyimpan role `customer`. Nilai `role` dari body diabaikan. Email dinormalisasi menjadi huruf kecil dan dicek keunikannya. Password di-hash bcrypt dengan 10 rounds.

```js
result = await query(
  "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'customer')",
  [name, email, hash]
);
```

#### 5.5.2 Login

Login memakai pesan generik yang sama untuk email tidak dikenal dan password salah. Untuk mengurangi perbedaan waktu respons, dipakai hash dummy saat pengguna tidak ditemukan.

```js
const users = await query('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
const user = users[0];
const passwordMatches = await bcrypt.compare(String(password), user ? user.password : DUMMY_HASH);
if (!user || !passwordMatches) {
  return res.status(401).json({ message: 'Email atau password salah.' });
}
```

#### 5.5.3 Perubahan Password dengan Verifikasi Password Lama

Endpoint `PUT /api/auth/profile` menerima `currentPassword`, `password`, dan `confirmPassword`. Jika `password` diisi, server:

1. Menolak jika `currentPassword` kosong.
2. Memvalidasi kebijakan password baru.
3. Memeriksa konfirmasi.
4. Membandingkan password lama dengan hash di database.
5. Menolak jika password baru sama dengan password lama.
6. Menyimpan hash baru dan menaikkan `token_version`.
7. Mengembalikan token baru.

```js
if (password) {
  if (!currentPassword) {
    return res.status(400).json({
      message: 'Password sebelumnya wajib diisi untuk mengubah password.',
    });
  }
  const passwordError = passwordPolicyError(password);
  if (passwordError) return res.status(400).json({ message: passwordError });
  if (!confirmPassword) { /* ... */ }
  if (password !== confirmPassword) { /* ... */ }

  const rows = await query('SELECT password, token_version FROM users WHERE id = ? LIMIT 1', [req.user.id]);
  const matches = await bcrypt.compare(currentPassword, rows[0].password);
  if (!matches) {
    return res.status(400).json({ message: 'Password sebelumnya salah. Password tidak diubah.' });
  }
  const sameAsOld = await bcrypt.compare(password, rows[0].password);
  if (sameAsOld) {
    return res.status(400).json({ message: 'Password baru harus berbeda dari password sebelumnya.' });
  }

  const hash = await bcrypt.hash(password, 10);
  await query(
    `UPDATE users SET name = ?, phone = ?, address = ?, password = ?,
     token_version = token_version + 1 WHERE id = ?`,
    [name, phone || null, address || null, hash, req.user.id]
  );

  const updatedRows = await query('SELECT token_version FROM users WHERE id = ? LIMIT 1', [req.user.id]);
  newToken = signToken({ id: req.user.id, role: req.user.role, token_version: updatedRows[0].token_version });
}
```

Kebijakan password:

```js
export function passwordPolicyError(password) {
  const value = String(password || '');
  if (value.length < 8) return 'Password minimal 8 karakter.';
  if (value.length > 72) return 'Password maksimal 72 karakter.';
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    return 'Password harus mengandung huruf dan angka.';
  }
  return '';
}
```

#### 5.5.4 Profil Frontend

Halaman `frontend/src/pages/Profile.jsx`:

- Memuat data pengguna dari `AuthContext`.
- Menampilkan avatar atau inisial.
- Menyediakan input “Password sebelumnya”.
- Menyediakan toggle tampil/sembunyikan password.
- Memvalidasi konfirmasi di klien.
- Menampilkan pesan sukses/gagal yang jelas.
- Memperbarui state pengguna dan token melalui `updateUser`/`applySession`.
- Mengosongkan input password setelah berhasil.

### 5.6 Implementasi Avatar

#### 5.6.1 Validasi dari Signature

```js
export function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((byte, index) => buffer[index] === byte)) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}
```

Ekstensi file yang disimpan ditentukan dari signature, bukan dari nama file klien. Nama file dibuat acak:

```js
function randomName(prefix, ext) {
  const safePrefix = String(prefix || 'img').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'img';
  return `${safePrefix}-${Date.now()}-${crypto.randomBytes(10).toString('hex')}.${ext}`;
}
```

#### 5.6.2 Penyimpanan

Driver penyimpanan dipilih dari environment:

```js
export function storageDriver() {
  const configured = String(process.env.STORAGE_DRIVER || '').toLowerCase();
  if (configured) return configured;
  return process.env.BLOB_READ_WRITE_TOKEN ? 'vercel-blob' : 'local';
}
```

- Lokal: file ditulis ke `backend/uploads`, URL `/uploads/<nama>`.
- Vercel: file diunggah ke Vercel Blob, URL HTTPS publik.

#### 5.6.3 Alur Ganti Avatar

```js
const previous = await query('SELECT avatar FROM users WHERE id = ? LIMIT 1', [req.user.id]);
const oldAvatar = previous[0]?.avatar || null;

const stored = await putImage(req.file.buffer, { ...detected, prefix: `avatar-${req.user.id}` });

await query('UPDATE users SET avatar = ? WHERE id = ?', [stored.url, req.user.id]);

if (oldAvatar && oldAvatar !== stored.url) {
  try {
    await deleteImage(oldAvatar);
  } catch (error) {
    console.warn('[STORAGE] Gagal menghapus foto profil lama:', error.message);
  }
}
```

Urutan ini penting: file lama hanya dihapus setelah database menunjuk ke file baru. Jika penghapusan gagal, avatar baru tetap aman dan hanya muncul peringatan di log server.

#### 5.6.4 Penghapusan Avatar

`DELETE /api/uploads/avatar` mengubah kolom `avatar` menjadi `NULL`, lalu menghapus file lama. Jika file lama gagal dihapus, database tetap konsisten.

#### 5.6.5 Tampilan Avatar

Komponen `Avatar` menerima `src`, nama, dan ukuran. Jika `src` kosong atau gagal dimuat, komponen menampilkan inisial nama. Avatar dipakai di navbar, sidebar, dan halaman profil. Setelah unggah, `AuthContext` diperbarui sehingga avatar berubah tanpa refresh.

### 5.7 Implementasi OTP Lupa Password

#### 5.7.1 Struktur Tiga Langkah

Halaman `frontend/src/pages/ForgotPassword.jsx` memiliki tiga langkah:

1. **Email** — pengguna memasukkan email.
2. **OTP** — pengguna memasukkan enam digit, dengan hitung mundur kirim ulang.
3. **Password baru** — password dan konfirmasi.

Setelah reset berhasil, server mengembalikan token dan data pengguna, lalu frontend menyimpan sesi dan mengarahkan pengguna ke beranda sesuai peran.

#### 5.7.2 Pembuatan OTP

```js
function newOtpCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}

function otpHash(code) {
  return bcrypt.hash(code, 10);
}
```

Kode tidak disimpan mentah. Verifikasi memakai `bcrypt.compare`.

#### 5.7.3 Masa Berlaku dan Batas

| Parameter | Nilai | Sumber |
| --- | --- | --- |
| Masa berlaku OTP | 10 menit, dibatasi 5–10 menit | `OTP_TTL_MINUTES` |
| Maksimal percobaan | 5, dibatasi 3–10 | `OTP_MAX_ATTEMPTS` |
| Cooldown kirim ulang | 60 detik | konstanta |
| Batas per email | 5 permintaan / 15 menit | konstanta |
| Batas per IP | 20 permintaan / 15 menit | konstanta |
| Masa berlaku reset token | 15 menit | konstanta |
| Panjang reset token | 64 karakter heksadesimal | 32 byte acak |

#### 5.7.4 Respons Generik

Permintaan OTP untuk email tidak terdaftar tetap mengembalikan pesan yang sama:

```js
const GENERIC_SENT =
  'Jika email tersebut terdaftar, kode OTP telah dikirim. Periksa kotak masuk dan folder spam Anda.';
```

Dengan begitu, penyerang tidak dapat memakai endpoint ini untuk memastikan apakah suatu email terdaftar.

#### 5.7.5 Reset Token

Setelah OTP benar:

- OTP ditandai `consumed_at`.
- Reset token lama milik pengguna ditandai `used_at`.
- Token mentah 32 byte dibuat.
- Yang disimpan hanya hash SHA-256.
- Verifikasi memakai `SELECT ... FOR UPDATE` dalam transaksi.
- Token ditandai `used_at` setelah password berhasil diubah.
- `token_version` dinaikkan.

#### 5.7.6 Pengiriman Email

`backend/src/utils/mailer.js` memakai Nodemailer:

```js
transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST,
  port: Number(process.env.MAIL_PORT || 587),
  secure: String(process.env.MAIL_SECURE || '').toLowerCase() === 'true',
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
});
```

Template email berupa HTML profesional dengan nama Panambas, kode OTP besar, masa berlaku, dan peringatan agar kode tidak dibagikan.

Pada pengembangan, jika SMTP belum diisi dan `MAIL_DEV_LOG=true`, email ditulis ke `backend/logs/mail-dev.log`. Mode ini tidak aktif di produksi. **Pengiriman email nyata ke Gmail belum diuji karena kredensial SMTP tidak tersedia.**

### 5.8 Implementasi Mesin TOPSIS

Mesin berada di `backend/src/utils/topsis.js`. Fungsi utamanya:

```js
export function calculateTopsis(plants, criteria, scoresMap, consultationInput) { ... }
```

#### 5.8.1 Filter Kelayakan

```js
for (const plant of plants) {
  if (petOwner && !plant.pet_safe) {
    excluded.push({ plantId: plant.id, name: plant.name, reason: 'Tidak aman untuk hewan peliharaan' });
    continue;
  }
  if (budget && Number(plant.price) > budget * 1.25) {
    excluded.push({ plantId: plant.id, name: plant.name, reason: 'Harga melebihi batas anggaran (+25%)' });
    continue;
  }
  eligible.push(plant);
}
```

#### 5.8.2 Matriks Keputusan

```js
values[criterion.code] = round(baseScore * 0.5 + compatScore * 0.5, 2);
```

#### 5.8.3 Normalisasi

```js
for (const criterion of criteria) {
  const column = matrix.map((row) => row.values[criterion.code]);
  denominators[criterion.code] =
    criterion.attribute === 'cost' ? Math.min(...column) : Math.max(...column);
}

values[criterion.code] =
  criterion.attribute === 'cost'
    ? round(denom / (row.values[criterion.code] || denom), 4)
    : round(row.values[criterion.code] / denom, 4);
```

#### 5.8.4 Matriks Terbobot

```js
values[criterion.code] = round(row.normalized[criterion.code] * (Number(criterion.weight) / 100), 4);
```

#### 5.8.5 Solusi Ideal

```js
idealPositive[criterion.code] = round(Math.max(...column), 4);
idealNegative[criterion.code] = round(Math.min(...column), 4);
```

#### 5.8.6 Jarak dan Nilai Preferensi

```js
for (const criterion of criteria) {
  const value = row.weighted[criterion.code];
  dPlus += (value - idealPositive[criterion.code]) ** 2;
  dMinus += (value - idealNegative[criterion.code]) ** 2;
}
dPlus = round(Math.sqrt(dPlus), 4);
dMinus = round(Math.sqrt(dMinus), 4);
const preference = dPlus + dMinus === 0 ? 0 : round(dMinus / (dPlus + dMinus), 4);
```

#### 5.8.7 Pengurutan

```js
rows.sort((a, b) => b.preference - a.preference || a.plant.price - b.plant.price);
rows.forEach((row, index) => {
  row.rank = index + 1;
});
```

Jika nilai preferensi sama, harga lebih rendah menang.

#### 5.8.8 Rincian untuk Transparansi

Selain hasil akhir, mesin menyimpan:

- `denominators` — nilai pembagi normalisasi.
- `normalization` — rumus dan catatan bahwa normalisasi vektor tidak dipakai.
- `decisionScore` — formula 50:50.
- `tieBreak` — aturan pengurutan.
- `distance` per baris — `dPlusTerms`, `dMinusTerms`, `dPlusSum`, `dMinusSum`.

Penambahan ini tidak mengubah hasil; hanya menambah bahan audit.

### 5.9 Implementasi Halaman Detail TOPSIS

`frontend/src/lib/topsisDetail.js` mengubah snapshot menjadi struktur tujuh tahap:

```js
const denominators = calculation?.denominators || computeDenominators(rows, criteria);
const idealPositive = calculation?.idealPositive || {};
const idealNegative = calculation?.idealNegative || {};

const detailedRows = rows.map((row) => {
  const distance = computeDistance(row, criteria, idealPositive, idealNegative);
  const ciDenominator = round(row.dPlus + row.dMinus, 4);
  const computedPreference = ciDenominator === 0 ? 0 : round(row.dMinus / ciDenominator, 4);
  return { ...row, ...distance, ciNumerator: row.dMinus, ciDenominator, computedPreference };
});
```

Untuk snapshot lama, `computeDistance` menghitung ulang selisih dan kuadrat dari `weighted` serta solusi ideal yang tersimpan. Ini memungkinkan konsultasi lama tetap dapat diaudit tanpa mengubah data historis.

Halaman `frontend/src/pages/customer/TopsisDetail.jsx`:

- Menampilkan tujuh akordeon.
- Menyorot rekomendasi teratas.
- Menampilkan tabel yang dapat digulir di mobile.
- Menampilkan rumus dan penjelasan.
- Menampilkan pengecualian filter.
- Menampilkan catatan pembulatan.
- Menampilkan disclaimer normalisasi vektor.

### 5.10 Implementasi Frontend

#### 5.10.1 Struktur State

| Context/Hook | Tanggung jawab |
| --- | --- |
| `AuthContext` | Token, pengguna, login, logout, `applySession`, `refreshUser` |
| `ToastContext` | Notifikasi sukses/error/info |
| `useFavorites` | Status favorit dan operasi tambah/hapus |

#### 5.10.2 Lapisan API

Semua request melewati `frontend/src/lib/api.js`:

- Menambahkan header `Authorization` otomatis.
- Menggunakan `VITE_API_BASE_URL` bila diisi.
- Menyediakan `assetUrl()` untuk mengubah `/uploads/...` menjadi URL absolut bila frontend dan API berbeda origin.
- Menangani 401 dengan menghapus sesi, kecuali pada halaman reset password publik.

#### 5.10.3 Navigasi Sesuai Peran

- Layout pelanggan dan admin terpisah.
- Menu admin tidak muncul di area pelanggan.
- `ProtectedRoute` mengarahkan tamu ke login dan peran salah ke beranda perannya.
- Root `/` memilih tujuan setelah sesi selesai dimuat.

#### 5.10.4 State Halaman

Setiap halaman utama memiliki:

- Loading.
- Empty.
- Error.
- Success.

Contoh: katalog menampilkan empty state saat filter tidak menemukan hasil; profil menampilkan pesan validasi; detail TOPSIS menampilkan pesan jika konsultasi tidak ditemukan atau bukan milik pengguna.

### 5.11 Implementasi Konfigurasi Deployment

#### 5.11.1 Frontend Vercel

`frontend/vercel.json`:

```json
{
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

#### 5.11.2 Backend Vercel

`backend/vercel.json`:

```json
{
  "functions": {
    "api/index.js": { "maxDuration": 30, "memory": 1024 }
  },
  "rewrites": [{ "source": "/api/(.*)", "destination": "/api/index.js" }]
}
```

#### 5.11.3 Environment Variable Produksi

| Variabel | Fungsi |
| --- | --- |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Koneksi MySQL produksi |
| `DB_SSL`, `DB_SSL_REJECT_UNAUTHORIZED` | TLS database |
| `DB_POOL_LIMIT` | Batas koneksi serverless |
| `JWT_SECRET` | Secret JWT produksi |
| `CLIENT_ORIGIN` | Origin frontend yang diizinkan |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_SECURE`, `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM` | SMTP Gmail |
| `STORAGE_DRIVER`, `BLOB_READ_WRITE_TOKEN` | Penyimpanan gambar |
| `VITE_API_BASE_URL` | URL API dari frontend |

Tidak ada secret yang boleh memakai prefix `VITE_`, karena variabel `VITE_*` ikut masuk ke bundel klien.

---

## BAB VI PEMBAHASAN PERHITUNGAN TOPSIS

Bab ini membahas perhitungan nyata dari snapshot konsultasi **ID 1** milik pelanggan seed. Data diambil dari tabel `consultations` dan kolom `calculation`. Angka yang ditampilkan adalah angka yang tersimpan, bukan simulasi.

### 6.1 Data Konsultasi

| Atribut | Nilai |
| --- | --- |
| ID konsultasi | 1 |
| Waktu | 1 November 2026 |
| Cahaya ruangan | `bright` (terang tidak langsung) |
| Suhu ruangan | 27°C |
| Kelembapan | `high` (tinggi) |
| Area | `large` (luas) |
| Frekuensi siram | `weekly` (mingguan) |
| Pengalaman | `beginner` (pemula) |
| Anggaran | Rp250.000 |
| Pemilik hewan | Ya |
| Jumlah layak | 3 |
| Jumlah tersaring | 5 |

### 6.2 Kriteria dan Bobot

| Kode | Kriteria | Bobot | Atribut |
| --- | --- | ---: | --- |
| C1 | Kecocokan Intensitas Cahaya | 20% | Benefit |
| C2 | Kecocokan Suhu Ruangan | 10% | Benefit |
| C3 | Kecocokan Kelembapan | 10% | Benefit |
| C4 | Kesesuaian Ukuran Tanaman | 15% | Benefit |
| C5 | Kecocokan Frekuensi Penyiraman | 15% | Benefit |
| C6 | Kemudahan Perawatan | 10% | Benefit |
| C7 | Kesesuaian Harga dengan Anggaran | 15% | Benefit |
| C8 | Keamanan untuk Hewan Peliharaan | 5% | Benefit |
|  | **Total** | **100%** |  |

### 6.3 Tahap 1 — Filter Kelayakan

Sebelum TOPSIS, sistem menyaring alternatif.

**Filter hewan:** karena pelanggan memiliki hewan, tanaman dengan `pet_safe = 0` dikeluarkan.

| Tanaman | Alasan |
| --- | --- |
| Monstera Deliciosa | Tidak aman untuk hewan peliharaan |
| Peace Lily | Tidak aman untuk hewan peliharaan |
| Golden Pothos | Tidak aman untuk hewan peliharaan |
| ZZ Plant | Tidak aman untuk hewan peliharaan |
| Aloe Vera | Tidak aman untuk hewan peliharaan |

**Filter anggaran:** batas adalah `1,25 × Rp250.000 = Rp312.500`. Tidak ada tanaman yang melebihi batas pada kasus ini.

Alternatif yang lolos:

| No | Tanaman | Harga |
| --- | --- | ---: |
| 1 | Spider Plant | Rp75.000 |
| 2 | Snake Plant | Rp95.000 |
| 3 | Calathea Orbifolia | Rp165.000 |

### 6.4 Tahap 2 — Matriks Keputusan X

Nilai dihitung dengan:

```
x[i][j] = 0,5 × skor admin + 0,5 × skor kecocokan
```

Contoh Spider Plant:

- C1: admin 4, kecocokan 5 → `0,5×4 + 0,5×5 = 4,5`
- C3: admin 3, kecocokan 4 → `0,5×3 + 0,5×4 = 3,5`
- C4: admin 4, kecocokan 3 → `0,5×4 + 0,5×3 = 3,5`

Matriks lengkap:

| Tanaman | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Spider Plant | 4,5 | 4,5 | 3,5 | 3,5 | 4,5 | 5 | 5 | 5 |
| Snake Plant | 3,75 | 4,5 | 2,75 | 4,1 | 4,5 | 5 | 4,5 | 5 |
| Calathea Orbifolia | 3,5 | 3,5 | 5 | 4,1 | 3 | 1,5 | 3,75 | 4,5 |

Penjelasan beberapa skor:

- **Spider Plant C2 = 4,5**: suhu ideal 16–27°C dan ruangan 27°C, sehingga kecocokan 5; skor admin 4.
- **Snake Plant C1 = 3,75**: tanaman cocok cahaya rendah, ruangan terang; kecocokan 2,5; skor admin 5.
- **Calathea C6 = 1,5**: perawatan sulit untuk pemula; kecocokan 1; skor admin 2.

### 6.5 Tahap 3 — Normalisasi R

Karena semua kriteria benefit:

```
r[i][j] = x[i][j] / max(x[:,j])
```

Nilai pembagi:

| Kriteria | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `max` kolom | 4,5 | 4,5 | 5 | 4,1 | 4,5 | 5 | 5 | 5 |

Contoh:

- Spider C1: `4,5 / 4,5 = 1`
- Spider C4: `3,5 / 4,1 = 0,853658... → 0,8537`
- Snake C1: `3,75 / 4,5 = 0,833333... → 0,8333`
- Calathea C6: `1,5 / 5 = 0,3`

Matriks normalisasi:

| Tanaman | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Spider Plant | 1 | 1 | 0,7 | 0,8537 | 1 | 1 | 1 | 1 |
| Snake Plant | 0,8333 | 1 | 0,55 | 1 | 1 | 1 | 0,9 | 1 |
| Calathea Orbifolia | 0,7778 | 0,7778 | 1 | 1 | 0,6667 | 0,3 | 0,75 | 0,9 |

### 6.6 Tahap 4 — Matriks Terbobot Y

Bobot desimal: C1 0,20; C2 0,10; C3 0,10; C4 0,15; C5 0,15; C6 0,10; C7 0,15; C8 0,05.

```
y[i][j] = r[i][j] × w[j]
```

Contoh:

- Spider C1: `1 × 0,20 = 0,20`
- Spider C3: `0,7 × 0,10 = 0,07`
- Spider C4: `0,8537 × 0,15 = 0,128055 → 0,1281`
- Calathea C6: `0,3 × 0,10 = 0,03`

Matriks terbobot:

| Tanaman | C1 | C2 | C3 | C4 | C5 | C6 | C7 | C8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Spider Plant | 0,2000 | 0,1000 | 0,0700 | 0,1281 | 0,1500 | 0,1000 | 0,1500 | 0,0500 |
| Snake Plant | 0,1667 | 0,1000 | 0,0550 | 0,1500 | 0,1500 | 0,1000 | 0,1350 | 0,0500 |
| Calathea Orbifolia | 0,1556 | 0,0778 | 0,1000 | 0,1500 | 0,1000 | 0,0300 | 0,1125 | 0,0450 |

### 6.7 Tahap 5 — Solusi Ideal A+ dan A−

A+ adalah nilai maksimum setiap kolom; A− adalah nilai minimum.

| Kriteria | A+ | A− |
| --- | ---: | ---: |
| C1 | 0,2000 | 0,1556 |
| C2 | 0,1000 | 0,0778 |
| C3 | 0,1000 | 0,0550 |
| C4 | 0,1500 | 0,1281 |
| C5 | 0,1500 | 0,1000 |
| C6 | 0,1000 | 0,0300 |
| C7 | 0,1500 | 0,1125 |
| C8 | 0,0500 | 0,0450 |

### 6.8 Tahap 6 — Jarak D+ dan D−

```
D+ = sqrt(Σ (y[i][j] − A+[j])²)
D− = sqrt(Σ (y[i][j] − A−[j])²)
```

Contoh rinci untuk **Spider Plant**:

| Kriteria | y | A+ | Selisih ke A+ | Kuadrat | A− | Selisih ke A− | Kuadrat |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| C1 | 0,2000 | 0,2000 | 0,0000 | 0,000000 | 0,1556 | 0,0444 | 0,001971 |
| C2 | 0,1000 | 0,1000 | 0,0000 | 0,000000 | 0,0778 | 0,0222 | 0,000493 |
| C3 | 0,0700 | 0,1000 | −0,0300 | 0,000900 | 0,0550 | 0,0150 | 0,000225 |
| C4 | 0,1281 | 0,1500 | −0,0219 | 0,000480 | 0,1281 | 0,0000 | 0,000000 |
| C5 | 0,1500 | 0,1500 | 0,0000 | 0,000000 | 0,1000 | 0,0500 | 0,002500 |
| C6 | 0,1000 | 0,1000 | 0,0000 | 0,000000 | 0,0300 | 0,0700 | 0,004900 |
| C7 | 0,1500 | 0,1500 | 0,0000 | 0,000000 | 0,1125 | 0,0375 | 0,001406 |
| C8 | 0,0500 | 0,0500 | 0,0000 | 0,000000 | 0,0450 | 0,0050 | 0,000025 |
| **Jumlah** |  |  |  | **0,001380** |  |  | **0,011520** |

Perhitungan:

```
D+ = sqrt(0,00137961) = 0,0371426... → 0,0371
D− = sqrt(0,01152045) = 0,1073275... → 0,1073
```

Nilai pembulatan pada tabel ditampilkan enam desimal; mesin menyimpan jumlah kuadrat enam desimal dan hasil jarak empat desimal.

### 6.9 Tahap 7 — Nilai Preferensi Ci

```
Ci = D− / (D+ + D−)
```

Spider Plant:

```
Ci = 0,1073 / (0,0371 + 0,1073)
   = 0,1073 / 0,1444
   = 0,743074... → 0,7431
```

Ringkasan seluruh alternatif:

| Tanaman | D+ | D− | D+ + D− | Ci |
| --- | ---: | ---: | ---: | ---: |
| Spider Plant | 0,0371 | 0,1073 | 0,1444 | 0,7431 |
| Snake Plant | 0,0580 | 0,0950 | 0,1530 | 0,6209 |
| Calathea Orbifolia | 0,1063 | 0,0500 | 0,1563 | 0,3199 |

### 6.10 Tahap 8 — Peringkat dan Tie-Break

| Peringkat | Tanaman | Ci | Harga |
| ---: | --- | ---: | ---: |
| 1 | Spider Plant | 0,7431 | Rp75.000 |
| 2 | Snake Plant | 0,6209 | Rp95.000 |
| 3 | Calathea Orbifolia | 0,3199 | Rp165.000 |

Aturan tie-break: jika dua tanaman memiliki Ci sama, harga lebih rendah diprioritaskan. Pada kasus ini tidak terjadi seri.

### 6.11 Interpretasi

Spider Plant menang karena:

- Cahaya terang tidak langsung sesuai.
- Suhu ruangan 27°C berada dalam rentang ideal 16–27°C.
- Rutinitas penyiraman mingguan sesuai.
- Aman untuk hewan peliharaan.
- Harga jauh di bawah anggaran.

Calathea memiliki keunggulan pada kelembapan dan ukuran, tetapi perawatannya sulit untuk pemula sehingga skor C6 rendah. Ini menunjukkan bahwa TOPSIS tidak memilih tanaman yang “paling bagus secara umum”, melainkan yang paling dekat dengan kebutuhan pengguna.

### 6.12 Mengapa Hasil Dapat Direproduksi

1. Tidak ada `Math.random()` dalam perhitungan.
2. Input dan bobot tersimpan.
3. Snapshot menyimpan seluruh baris perhitungan.
4. Pembulatan dilakukan pada titik yang sama setiap kali.
5. Riwayat membaca snapshot, bukan data master terbaru.

Jika konsultasi yang sama dijalankan lagi dengan data master yang sama, ranking akan sama. Jika bobot atau skor admin berubah, konsultasi baru dapat menghasilkan ranking berbeda, tetapi konsultasi lama tetap konsisten.

### 6.13 Catatan Pembulatan

Mesin membulatkan nilai keputusan dua desimal, normalisasi dan matriks terbobot empat desimal, jumlah kuadrat enam desimal, jarak empat desimal, dan Ci empat desimal. Karena pembulatan dilakukan bertahap, hasil hitung manual dengan kalkulator yang menyimpan banyak digit dapat berbeda pada digit terakhir. Perbedaan ini bukan bug, melainkan konsekuensi dari aturan pembulatan yang konsisten dan dapat diaudit.

---

## BAB VII PENGUJIAN DAN HASIL

### 7.1 Strategi Pengujian

Pengujian dilakukan berlapis agar kesalahan dapat ditemukan sedini mungkin:

| Lapis | Yang diuji | Bukti |
| --- | --- | --- |
| Build | Kompilasi React, Tailwind, dan bundel Vite | `npm run build` |
| Unit | Rumus TOPSIS, filter, jarak, ranking, tie-break | `backend/test/topsis.mjs` |
| Kontrak API | Status HTTP, bentuk respons, guard role, validasi | `tools/api-test.ps1` |
| API auth | Password, token, OTP, upload avatar | `backend/test/auth-smoke.mjs` |
| UI modul | Navigasi, wizard, tabel, detail, mobile | `tools/ui-test/ui-test.js` |
| UI auth | Login, registrasi, profil, lupa password, guard | `tools/ui-test/auth-test.js` |
| Manual | Tampilan desktop/mobile, alur kritis | Chrome |

Prinsip pengujian: **jangan mengklaim lulus tanpa menjalankan perintahnya**. Semua angka di bawah berasal dari eksekusi nyata pada 17 November 2026.

### 7.2 Build Frontend

Perintah:

```powershell
cd C:\xampp\htdocs\panambas\frontend
npm run build
```

Hasil:

- Status: **sukses**.
- Jumlah modul yang ditransformasi: **2202**.
- Output: `frontend/dist`.
- Code splitting manual: `react`, `charts`, `icons`.
- Tidak ada error build.

Build produksi kemudian disajikan Express pada `http://localhost:4000`.

### 7.3 Uji Unit TOPSIS — 36/36 Lulus

Perintah:

```powershell
cd C:\xampp\htdocs\panambas\backend
npm run test:topsis
```

Hasil:

```
=== TOPSIS UNIT RESULT: 36 passed, 0 failed ===
```

Cakupan:

- Nilai keputusan `X = 50% base + 50% compat`.
- Normalisasi benefit dan cost.
- Matriks terbobot.
- A+ sebagai maksimum kolom.
- A− sebagai minimum kolom.
- Rincian selisih dan kuadrat setiap kriteria.
- `D+ = sqrt(sum)`.
- `D− = sqrt(sum)`.
- `Ci = D− / (D+ + D−)`.
- Ranking menurun.
- Rank berurutan.
- Tie-break nilai sama.
- Tie-break harga lebih murah.
- Filter pemilik hewan.
- Alasan pengecualian informatif.
- Input tanaman tidak dimutasi.

Uji ini penting karena memeriksa **angka**, bukan hanya “fungsi mengembalikan objek”.

### 7.3a Uji Integritas Snapshot TOPSIS Nyata — 479/479 Lulus

Perintah:

```powershell
cd C:\xampp\htdocs\panambas\backend
npm run test:snapshot
```

Skrip ini mengambil snapshot terbaru dan snapshot lama dari database yang sama, lalu memeriksa ulang seluruh angka yang ditampilkan halaman detail: pembagi normalisasi, R, Y, A+/A−, selisih dan kuadrat jarak, D+/D−, Ci, serta peringkat. Tidak ada seed, reset, atau penghapusan data.

Hasil pada data terbaru (konsultasi #37, 9 alternatif, total bobot 100%):

```
Juara: Spider Plant · D+ 0,0221 · D− 0,1188 · Ci 0,8432
Contoh C1: pembagi 4,5 · x=4,5 → r=1 → y=0,2
=== SNAPSHOT TOPSIS RESULT: 479 passed, 0 failed ===
```

Snapshot lama #1 juga lulus dengan rincian jarak yang dihitung ulang oleh helper frontend.

### 7.4 Uji Kontrak API — 26/26 Lulus

Perintah:

```powershell
cd C:\xampp\htdocs\panambas
powershell -ExecutionPolicy Bypass -File .\tools\api-test.ps1
```

Hasil:

```
=== Result: 26 passed, 0 failed ===
```

Cakupan:

1. Health check dan koneksi database.
2. Login admin mengembalikan JWT dan role.
3. Login pelanggan mengembalikan JWT dan role.
4. Password salah ditolak 401.
5. Route privat tanpa token ditolak 401.
6. Pelanggan tidak dapat mengakses matriks admin (403).
7. Katalog memuat delapan alternatif seed.
8. Detail tanaman berdasarkan slug memuat skor.
9. Total bobot tepat 100%.
10. Matriks mencakup semua tanaman dan kriteria.
11. Bobot di bawah 100 ditolak 400.
12. Riwayat pelanggan hanya berisi miliknya.
13. Konsultasi diproses TOPSIS (201).
14. Filter hewan mengecualikan tanaman tidak aman.
15. Detail konsultasi menyimpan snapshot yang dapat ditelusuri.
16. Pelanggan lain tidak dapat membaca konsultasi (403).
17. Favorit tambah/daftar/hapus.
18. Analitik mengembalikan statistik, tren, distribusi.
19. Laporan mendukung filter periode.
20. Validasi tanaman menolak payload tidak valid.
21. Admin dapat membuat, mengubah, menghapus tanaman.
22. Pelanggan diblokir dari mutasi tanaman.
23. Siklus kriteria create/update/delete.
24. Simpan matriks idempoten.
25. Unggah gambar terautentikasi berhasil.
26. Unggah anonim ditolak.

Uji ini juga memverifikasi field detail snapshot, termasuk `denominators`, `normalization`, `decisionScore`, `tieBreak`, dan rincian jarak.

### 7.5 Uji API Autentikasi dan Profil — 60/60 Lulus

Perintah:

```powershell
cd C:\xampp\htdocs\panambas\backend
npm run test:auth
```

Hasil:

```
=== AUTH API RESULT: 60 passed, 0 failed ===
Cleanup: akun uji dibersihkan
```

Cakupan utama:

**Autentikasi dasar**

- Login admin dan pelanggan lama.
- Password salah 401.
- Email tidak dikenal 401 dengan pesan sama.
- Registrasi valid 201.
- Role injection `admin` tetap menghasilkan `customer`.
- Email duplikat 409.
- Respons tidak memuat hash password.
- Token tanpa izin/token diubah 401.
- Guard role pelanggan pada endpoint admin.

**Perubahan password**

- Password baru tanpa password lama ditolak.
- Password lama salah ditolak.
- Password baru sama dengan lama ditolak.
- Password lemah ditolak.
- Konfirmasi tidak sama ditolak.
- Perubahan valid 200.
- Token lama menjadi 401.
- Token baru tetap dapat dipakai.
- Login dengan password baru berhasil.

**OTP**

- Permintaan email terdaftar mengembalikan 200 generik.
- Permintaan email tidak terdaftar mengembalikan pesan yang sama.
- Respons tidak memuat OTP.
- Log pengembangan memuat OTP enam digit.
- OTP salah ditolak.
- OTP benar mengembalikan reset token sekali pakai.
- OTP tidak dapat dipakai ulang.
- Reset token tidak dapat dipakai ulang.
- Password baru wajib memenuhi kebijakan.
- Reset valid 200.
- Sesi sebelum reset menjadi 401.
- Sesi baru dapat dipakai.
- Login dengan password hasil reset berhasil.

**Avatar**

- Unggah JPEG 201.
- Avatar muncul di `/auth/me`.
- MIME/signature palsu ditolak.
- MIME bukan gambar ditolak.
- File lebih dari 2 MB ditolak.
- Hapus avatar 200 dan nilai menjadi `null`.
- Avatar hilang dari `/auth/me`.

### 7.6 Uji UI Modul — 26/26 Lulus

Perintah:

```powershell
cd C:\xampp\htdocs\panambas\tools\ui-test
node ui-test.js
```

Hasil:

```
=== UI RESULT: 26 passed, 0 failed ===
Browser console/network errors: none
```

Cakupan:

- Login pelanggan dan redirect ke `/app`.
- Dashboard pelanggan.
- Katalog.
- Detail tanaman.
- Konsultasi.
- Riwayat.
- Favorit.
- Panduan.
- Perbandingan.
- Profil pelanggan.
- Halaman lupa password.
- Guard pelanggan tidak dapat membuka `/admin`.
- Wizard konsultasi empat langkah sampai hasil.
- Empat tab transparansi perhitungan.
- Halaman detail TOPSIS tujuh tahap.
- Snapshot lama tetap dapat dihitung ulang.
- Responsif mobile 390px tanpa overflow.
- Login admin dan redirect ke `/admin`.
- Dashboard admin.
- Data tanaman.
- Kriteria dan bobot.
- Matriks keputusan.
- Analitik dan laporan.
- Profil admin.
- Guard admin diarahkan dari `/app`.
- Modal tambah tanaman.

Tidak ada error console atau network selama pengujian.

### 7.7 Uji UI Autentikasi — 24/24 Lulus

Perintah:

```powershell
cd C:\xampp\htdocs\panambas\tools\ui-test
node auth-test.js
```

Hasil:

```
=== AUTH UI RESULT: 24 passed, 0 failed ===
```

Cakupan:

- Halaman login tidak memuat kredensial demo.
- Field email/password kosong saat dibuka.
- Layout desktop dua kolom dan mobile satu kolom.
- Tautan registrasi.
- Validasi form registrasi.
- Registrasi lewat UI berhasil.
- Login setelah registrasi.
- Logout pelanggan dan admin.
- Guard role dua arah.
- Halaman lupa password.
- Validasi password lama pada profil.
- Halaman detail TOPSIS.
- Mobile tanpa overflow horizontal.
- Pembersihan akun uji.

### 7.8 Pemeriksaan Manual

Selain pengujian otomatis, dilakukan pemeriksaan manual:

1. **Desktop 1440px:** sidebar, tabel, kartu, dan grafik tampil baik.
2. **Mobile 390px:** sidebar menjadi drawer, tabel dapat digulir, tombol tidak terpotong.
3. **Avatar:** unggah, pratinjau, ganti, hapus, dan tampil di navbar.
4. **Password:** pesan kesalahan spesifik untuk password lama salah, konfirmasi salah, dan password lemah.
5. **Lupa password:** hitung mundur kirim ulang, pesan generik, dan alur tiga langkah.
6. **Detail TOPSIS:** akordeon dapat dibuka, tabel terbaca, rekomendasi teratas tersorot.
7. **Snapshot lama:** konsultasi lama tanpa rincian jarak tetap menampilkan tujuh tahap.

### 7.9 Perlindungan Data Saat Pengujian

Aturan yang dipatuhi:

- Tidak menjalankan `npm run seed`.
- Tidak menjalankan `DROP DATABASE`, `DROP TABLE`, atau `TRUNCATE`.
- Tidak menghapus tanaman ID 14 (`ssss`), akun lama, konsultasi, atau rekomendasi.
- Backup dibuat sebelum migrasi.
- Jumlah baris tabel dibandingkan sebelum dan sesudah migrasi.

Backup:

```
backups/panambas_spk-20261117-105549.sql
```

Ukuran sekitar 453,8 KB.

Jumlah data sebelum dan sesudah migrasi tetap. Pengujian otomatis menambah beberapa konsultasi baru (ID 26–28 pada iterasi sebelumnya, lalu ID 36–37 pada verifikasi lanjutan 18 November 2026) dan activity log, tetapi tidak menghapus data lama. Tanaman uji ID 14 (`ssss`) dan seluruh data lama tetap utuh. Ini adalah efek samping pengujian yang wajar dan dicatat, bukan reset data.

### 7.10 Hasil yang Tidak Dapat Diklaim

Beberapa hal **belum diuji** karena keterbatasan lingkungan:

| Hal | Status | Alasan |
| --- | --- | --- |
| Pengiriman OTP ke Gmail nyata | Belum diuji | Kredensial SMTP Gmail tidak tersedia |
| Deployment frontend Vercel | Belum diuji | Tidak ada akun/URL deployment pada sesi ini |
| Deployment backend Vercel | Belum diuji | Tidak ada URL fungsi dan database produksi |
| Vercel Blob | Belum diuji | Token Blob tidak tersedia |
| Koneksi MySQL produksi dengan TLS | Belum diuji | Database produksi belum tersedia |
| Migrasi pada database produksi | Belum diuji | Hanya diuji pada database lokal |
| ngrok tunnel nyata | Belum diuji | Tunnel tidak dijalankan pada sesi ini |

Konfigurasi dan prosedur sudah ditulis di `docs/DEPLOYMENT_VERCEL.md` dan `docs/NGROK_DEMO.md`, tetapi dokumentasi bukan bukti deployment. Klaim “sudah online” hanya boleh dibuat setelah ada URL nyata dan pengujian ulang.

### 7.11 Kesimpulan Pengujian

Berdasarkan hasil di atas:

- Mesin TOPSIS terbukti sesuai rumus yang dipakai.
- Kontrak API stabil.
- Autentikasi, perubahan password, OTP, dan avatar terbukti bekerja pada lingkungan lokal.
- Antarmuka berjalan tanpa error console/network.
- Build produksi berhasil.
- Data lama terlindungi.

Yang belum terbukti adalah integrasi eksternal: SMTP nyata, database produksi, Vercel, dan ngrok.

---

## BAB VIII KEAMANAN, PRIVASI, DAN PENANGANAN KESALAHAN

### 8.1 Password

| Aspek | Implementasi |
| --- | --- |
| Penyimpanan | Hash bcrypt, 10 rounds |
| Panjang | Minimal 8, maksimal 72 karakter |
| Komposisi | Wajib huruf dan angka |
| Perubahan | Wajib verifikasi password lama |
| Password baru | Tidak boleh sama dengan password lama |
| Konfirmasi | Wajib sama |
| Respons | Tidak pernah memuat hash |

Batas 72 karakter penting karena bcrypt hanya memproses 72 byte pertama. Dengan membatasi input, tidak ada karakter yang diam-diam diabaikan.

### 8.2 Sesi dan Token

- JWT ditandatangani HS256 dengan `JWT_SECRET`.
- Masa berlaku tujuh hari.
- Token berisi `id`, `role`, dan `tokenVersion`.
- `requireAuth` memuat ulang pengguna dari database.
- Perubahan password/reset menaikkan `tokenVersion`.
- Token lama otomatis ditolak.
- Token baru diberikan agar perangkat saat ini tetap login.
- Logout menghapus token dari `localStorage`.

Konsekuensi: pengguna yang login di beberapa perangkat akan logout dari perangkat lain setelah mengganti password. Ini adalah perilaku keamanan yang disengaja.

### 8.3 OTP dan Reset Password

| Risiko | Mitigasi |
| --- | --- |
| OTP ditebak | Enam digit acak kriptografis, maksimal 5 percobaan |
| OTP bocor dari database | Disimpan sebagai hash bcrypt |
| OTP bocor dari API | Tidak pernah dikembalikan dalam respons |
| OTP dipakai ulang | Ditandai `consumed_at` |
| Spam email | Cooldown 60 detik, batas per email dan IP |
| Akun enumeration | Respons generik untuk email terdaftar/tidak |
| Reset token dipakai ulang | Ditandai `used_at`, dicek dengan transaksi |
| Reset token bocor | Hanya hash SHA-256 yang disimpan |
| Sesi lama tetap aktif | `token_version` dinaikkan |
| OTP di log produksi | Mode dev-log hanya aktif di luar produksi |

Catatan penting: OTP dikirim melalui email. Jika email pengguna sudah compromis, penyerang dapat mereset password. Karena itu, pengguna diingatkan agar tidak membagikan OTP dan mengabaikan email yang tidak diminta.

### 8.4 Unggahan Berkas

| Risiko | Mitigasi |
| --- | --- |
| File berbahaya menyamar sebagai gambar | Signature byte diperiksa |
| Nama file berisi path traversal | Nama file dibuat ulang oleh server |
| File terlalu besar | Batas 2 MB di multer dan validasi |
| Tipe file tidak didukung | Hanya JPEG, PNG, WebP |
| File lama menumpuk | File lama dihapus setelah database diperbarui |
| Hapus file di luar folder | Path diresolusi dan dicek berada di `backend/uploads` |
| Penyimpanan hilang di serverless | Vercel Blob untuk produksi |

File yang diunggah tidak pernah dieksekusi sebagai skrip. Server hanya menyajikan file dari folder upload dan aset frontend.

### 8.5 Validasi Input dan SQL

- Semua query memakai placeholder `?`.
- Input dinormalisasi sebelum validasi.
- Enum diperiksa terhadap daftar nilai.
- Angka diperiksa rentangnya.
- Body dibatasi ukurannya (`express.json` 6 MB).
- Endpoint mengembalikan 400 untuk input tidak valid.
- Konsultasi memeriksa total bobot 100% sebelum menghitung.
- Skor matriks diperiksa 1–5.
- ID tanaman/kriteria diperiksa keberadaannya.

### 8.6 Penanganan Error

- Error tak terduga menjadi 500 dengan pesan generik.
- Error validasi menjadi 400 dengan pesan spesifik yang aman.
- Error otorisasi menjadi 401/403.
- Error konflik email menjadi 409.
- Error aturan bisnis menjadi 422.
- Error rate limit menjadi 429.
- Error layanan email belum dikonfigurasi menjadi 503.
- Stack trace tidak dikirim ke klien.
- Endpoint API tidak dikenal mengembalikan JSON 404.

### 8.7 Log dan Kerahasiaan

- Password, hash, OTP, dan JWT tidak ditulis ke log.
- `mail-dev.log` hanya untuk pengembangan dan tidak boleh ada di produksi.
- Pesan error email di log server tidak memuat kode OTP.
- `.env` tidak di-commit.
- File `.env.example` hanya berisi nama variabel, bukan nilai rahasia.
- Konfigurasi ngrok lokal diabaikan oleh Git.
- Tidak ada secret dengan prefix `VITE_`.

### 8.8 Privasi Pengguna

- Pelanggan hanya dapat membaca konsultasinya sendiri.
- Endpoint riwayat memfilter berdasarkan `user_id`.
- Detail konsultasi memeriksa kepemilikan.
- Admin tidak dapat mengakses data pelanggan melalui endpoint yang tidak dirancang untuk itu.
- Respons API tidak memuat password atau hash.
- Avatar disimpan sebagai URL; tidak ada metadata pribadi tambahan di file.

### 8.9 Backup dan Rollback

Sebelum migrasi:

1. Backup database dibuat dengan `mysqldump`.
2. File backup disimpan di folder `backups/`.
3. Jumlah baris tabel utama dicatat.
4. Migrasi dijalankan dengan `npm run migrate`.
5. Jumlah baris dibandingkan setelah migrasi.

Jika migrasi gagal:

- Jangan menjalankan seed.
- Hentikan aplikasi.
- Pulihkan dari backup.
- Periksa file migrasi.
- Ulangi pada database uji terlebih dahulu.

### 8.10 Risiko Residual

| Risiko | Status | Catatan |
| --- | --- | --- |
| SMTP belum diuji | Terbuka | Perlu App Password Gmail dan uji kirim nyata |
| Database produksi belum diuji | Terbuka | Perlu MySQL dengan TLS |
| Penyimpanan Blob belum diuji | Terbuka | Perlu token Vercel Blob |
| ngrok membuka backend lokal | Perlu kehati-hatian | Wajib Basic Auth/Google OAuth, jangan ekspos 3306 |
| Akun admin memakai password awal | Perlu tindakan | Ganti sebelum produksi |
| Gambar tanaman lama di disk lokal | Perlu migrasi manual | Salin ke Blob atau hosting statis |
| Rate limit berbasis database | Cukup untuk skala kecil | Untuk skala besar pertimbangkan Redis |

---

## BAB IX DEPLOYMENT DAN OPERASIONAL

### 9.1 Menjalankan Aplikasi Secara Lokal

Prasyarat:

- Node.js ≥ 20.
- MySQL/MariaDB XAMPP.
- Database `panambas_spk`.
- File `backend/.env`.

Langkah:

```powershell
cd C:\xampp\htdocs\panambas\backend
npm install
npm run migrate       # additive, aman untuk data lama
npm start             # API + frontend produksi di :4000
```

Atau dari root:

```powershell
.\start-panambas.bat
```

Mode pengembangan:

```powershell
# Terminal 1
cd backend
npm run dev

# Terminal 2
cd frontend
npm run dev
```

Vite berjalan di `http://localhost:5173` dan mem-proxy `/api` serta `/uploads` ke `http://localhost:4000`.

### 9.2 Perintah Operasional

| Perintah | Fungsi | Risiko |
| --- | --- | --- |
| `npm run migrate` | Menerapkan migrasi baru | Rendah, additive |
| `npm start` | Menjalankan API + frontend lokal | Aman |
| `npm run dev` | Watch mode backend | Aman |
| `npm run seed` | Reset database + data demo | **Destruktif** |
| `npm run build` (frontend) | Build produksi | Aman |
| `npm run test:auth` | Uji API auth | Menulis data uji lalu membersihkan |
| `npm run test:topsis` | Uji unit TOPSIS | Tidak menyentuh database |
| `tools/api-test.ps1` | Uji kontrak API | Menulis konsultasi uji |
| `tools/ui-test/ui-test.js` | Uji UI | Menulis konsultasi uji |
| `tools/ui-test/auth-test.js` | Uji UI auth | Menulis lalu membersihkan akun uji |

### 9.3 Deployment Vercel — Rencana

Deployment belum dijalankan. Langkah yang didokumentasikan:

**Frontend**

1. Buat proyek Vercel baru.
2. Root directory: `frontend`.
3. Framework: Vite.
4. Build command: `npm run build`.
5. Output directory: `dist`.
6. Tambahkan environment variable `VITE_API_BASE_URL` yang menunjuk ke URL backend.
7. Deploy.
8. Uji refresh pada route dalam (`/app/katalog`) untuk memastikan rewrite SPA bekerja.

**Backend**

1. Buat proyek Vercel terpisah.
2. Root directory: `backend`.
3. Entry: `api/index.js`.
4. Tambahkan environment variable database, JWT, email, dan storage.
5. Pastikan `CLIENT_ORIGIN` berisi origin frontend, tanpa wildcard.
6. Deploy.
7. Uji `/api/health`.
8. Uji login, konsultasi, upload avatar, dan lupa password.

**Database**

1. Siapkan MySQL yang dapat diakses dari internet.
2. Aktifkan TLS.
3. Buat user khusus dengan hak minimum.
4. Set `DB_SSL=true`.
5. Set `DB_POOL_LIMIT` kecil (misalnya 5–10).
6. Jalankan migrasi dari mesin yang memiliki akses.
7. Jangan pernah menjalankan seed pada database produksi.

**Gambar**

1. Aktifkan Vercel Blob.
2. Set `STORAGE_DRIVER=vercel-blob`.
3. Set `BLOB_READ_WRITE_TOKEN`.
4. Salin gambar tanaman lama yang masih berada di disk lokal ke Blob atau hosting statis.
5. Uji unggah dan hapus avatar.

### 9.4 Environment Variable

| Variabel | Lingkungan | Wajib | Keterangan |
| --- | --- | :---: | --- |
| `DB_HOST` | Backend | Ya | Host database |
| `DB_PORT` | Backend | Ya | Port database |
| `DB_USER` | Backend | Ya | User database |
| `DB_PASSWORD` | Backend | Ya | Password database |
| `DB_NAME` | Backend | Ya | Nama database |
| `DB_SSL` | Backend | Produksi | `true` untuk TLS |
| `DB_SSL_REJECT_UNAUTHORIZED` | Backend | Tidak | Default aman |
| `DB_POOL_LIMIT` | Backend | Tidak | Batas koneksi |
| `JWT_SECRET` | Backend | Ya | Secret JWT produksi |
| `CLIENT_ORIGIN` | Backend | Produksi | Origin frontend |
| `MAIL_HOST` | Backend | Produksi | `smtp.gmail.com` |
| `MAIL_PORT` | Backend | Produksi | Biasanya 587 |
| `MAIL_SECURE` | Backend | Tidak | `true` untuk 465 |
| `MAIL_USER` | Backend | Produksi | Alamat Gmail |
| `MAIL_PASS` | Backend | Produksi | App Password, bukan password biasa |
| `MAIL_FROM` | Backend | Tidak | Nama dan alamat pengirim |
| `OTP_TTL_MINUTES` | Backend | Tidak | 5–10 |
| `OTP_MAX_ATTEMPTS` | Backend | Tidak | 3–10 |
| `STORAGE_DRIVER` | Backend | Produksi | `local` atau `vercel-blob` |
| `BLOB_READ_WRITE_TOKEN` | Backend | Produksi | Token Vercel Blob |
| `MAIL_DEV_LOG` | Backend | Lokal | `true` hanya untuk pengembangan |
| `VITE_API_BASE_URL` | Frontend | Produksi | URL API |

Aturan: jangan pernah menaruh password database, JWT secret, App Password, atau token Blob di variabel `VITE_*`.

### 9.5 ngrok untuk Demonstrasi

ngrok hanya untuk demonstrasi sementara, bukan produksi.

Langkah:

1. Jalankan backend lokal di port 4000.
2. Jalankan `ngrok http 4000`.
3. Lindungi tunnel dengan Traffic Policy Basic Auth atau Google OAuth.
4. Bagikan URL ngrok kepada penguji.
5. Hentikan tunnel setelah demonstrasi.

Jangan pernah:

- Mengekspos port MySQL 3306.
- Mengekspos file `.env`.
- Mengaktifkan debug mode ke publik.
- Meng-commit authtoken ngrok.
- Memakai akun admin dengan password produksi.

Contoh konfigurasi tersedia di `ngrok.example.yml`. File konfigurasi lokal dengan authtoken diabaikan oleh Git.

### 9.6 Checklist Sebelum Produksi

- [ ] Ganti password admin awal.
- [ ] Set `JWT_SECRET` acak panjang dan berbeda dari lokal.
- [ ] Set `NODE_ENV=production`.
- [ ] Set `CLIENT_ORIGIN` eksplisit, tanpa wildcard.
- [ ] Gunakan MySQL dengan TLS.
- [ ] Jalankan migrasi, bukan seed.
- [ ] Backup database sebelum migrasi.
- [ ] Konfigurasi Gmail App Password dan uji kirim OTP nyata.
- [ ] Konfigurasi Vercel Blob dan uji unggah.
- [ ] Salin gambar lama ke penyimpanan persisten.
- [ ] Uji login, konsultasi, hasil, detail, avatar, dan lupa password di URL produksi.
- [ ] Pastikan `logs/mail-dev.log` tidak ada di produksi.
- [ ] Pastikan `.env` tidak masuk repositori.
- [ ] Uji refresh route dalam pada frontend Vercel.
- [ ] Uji CORS dari origin frontend ke backend.

### 9.7 Rollback

Jika deployment gagal:

1. Jangan menghapus database.
2. Kembalikan frontend ke deployment sebelumnya melalui dashboard Vercel.
3. Kembalikan backend ke deployment sebelumnya.
4. Jika migrasi bermasalah, pulihkan dari backup.
5. Periksa log fungsi Vercel dan log database.
6. Perbaiki di lingkungan lokal/preview sebelum deploy ulang.

### 9.8 Biaya dan Batasan Layanan

- Vercel memiliki batas durasi fungsi; proyek memakai `maxDuration: 30`.
- Koneksi database serverless harus dibatasi agar tidak menghabiskan kuota.
- Vercel Blob memiliki kuota penyimpanan dan transfer.
- Gmail memiliki batas pengiriman harian.
- ngrok gratis memiliki batas sesi dan URL berubah.
- MySQL gratis biasanya memiliki batas koneksi dan penyimpanan.

---

## BAB X KESIMPULAN DAN SARAN

### 10.1 Kesimpulan

1. **Panambas berhasil dibangun** sebagai sistem pendukung keputusan berbasis website dengan dua area pengguna, dua belas modul utama, dan alur konsultasi yang lengkap.
2. **Metode TOPSIS diterapkan secara nyata**, bukan hanya disebut. Nilai keputusan gabungan 50:50, normalisasi `x/max`, matriks terbobot, solusi ideal, jarak, nilai preferensi, dan tie-break semuanya ada di kode dan diuji.
3. **Perhitungan dapat diaudit.** Snapshot menyimpan kriteria, bobot, nilai, normalisasi, matriks terbobot, solusi ideal, jarak, dan preferensi. Halaman detail menampilkan tujuh tahap dengan rumus dan angka.
4. **Hasil konsultasi konsisten.** Perubahan data master tidak mengubah hasil lama karena riwayat membaca snapshot.
5. **Keamanan autentikasi diperkuat.** Password di-hash, perubahan password memverifikasi password lama, token lama dibatalkan melalui `token_version`, dan reset password memakai OTP dengan batas percobaan serta rate limit.
6. **Avatar dikelola dengan aman.** Format diverifikasi dari signature, ukuran dibatasi, nama file diacak, file lama dihapus setelah database diperbarui, dan penyimpanan produksi dipisahkan melalui driver.
7. **Pengujian berlapis memberikan bukti.** Build sukses; 36 uji unit TOPSIS, 26 uji kontrak API, 60 uji API auth, 26 uji UI modul, dan 24 uji UI auth lulus.
8. **Data lama terlindungi.** Tidak ada seed/reset; migrasi additive; backup dibuat; tanaman ID 14 dan data lama dipertahankan.
9. **Kesiapan deployment sudah dirancang**, tetapi belum dibuktikan pada lingkungan nyata. Klaim produksi menunggu pengujian SMTP, database produksi, Vercel, dan Blob.

### 10.2 Pelajaran yang Diperoleh

**Tentang metode:** implementasi TOPSIS menuntut kedisiplinan pada urutan tahap dan pembulatan. Perbedaan rumus normalisasi harus disadari dan didokumentasikan agar hasil tidak disalahpahami.

**Tentang data:** snapshot adalah keputusan desain penting. Tanpa snapshot, laporan historis bisa berubah ketika admin mengubah bobot, sehingga audit menjadi tidak valid.

**Tentang keamanan:** menyimpan OTP sebagai hash, membatasi percobaan, dan memberi respons generik adalah detail kecil yang berdampak besar. Verifikasi password lama mencegah perubahan password oleh sesi yang dibajak.

**Tentang pengujian:** pengujian yang baik memeriksa angka dan status, bukan hanya “halaman terbuka”. Uji UI headless membantu menemukan error console dan overflow yang tidak terlihat dari build.

**Tentang deployment:** konfigurasi bukan bukti. Ada perbedaan nyata antara “sudah disiapkan” dan “sudah berjalan”. Kejujuran dokumentasi penting agar penguji tidak salah menilai kesiapan sistem.

### 10.3 Keterbatasan

1. Pengiriman OTP Gmail belum diuji secara nyata.
2. Deployment Vercel belum dijalankan.
3. Database produksi dan TLS belum diuji.
4. Vercel Blob belum diuji.
5. ngrok belum dijalankan pada sesi ini.
6. Rate limit disimpan di database; untuk trafik besar perlu penyimpanan khusus seperti Redis.
7. Gambar tanaman lama masih berada di disk lokal dan perlu migrasi manual untuk produksi.
8. Akun admin lokal masih memakai password awal; wajib diganti sebelum produksi.

### 10.4 Saran Pengembangan

1. **Uji SMTP nyata** dengan Gmail App Password dan pantau status pengiriman.
2. **Uji deployment preview** sebelum produksi, termasuk refresh route dalam dan CORS.
3. **Tambahkan pemantauan** (uptime, error tracking, dan log terpusat).
4. **Pindahkan rate limit** ke Redis bila pengguna bertambah banyak.
5. **Tambahkan verifikasi email** saat registrasi agar alamat email valid sejak awal.
6. **Tambahkan audit log admin** yang lebih rinci untuk perubahan bobot dan matriks.
7. **Tambahkan ekspor PDF** untuk hasil konsultasi bila diperlukan.
8. **Tambahkan pengujian aksesibilitas otomatis** (axe) pada pipeline.
9. **Tambahkan pengujian beban** untuk endpoint konsultasi dan login.
10. **Dokumentasikan prosedur pemulihan bencana** secara berkala.

---

## LAMPIRAN

### Lampiran A — Daftar Perintah

```powershell
# Instalasi
cd C:\xampp\htdocs\panambas\backend
npm install
cd C:\xampp\htdocs\panambas\frontend
npm install

# Migrasi aman
cd C:\xampp\htdocs\panambas\backend
npm run migrate

# Menjalankan lokal
cd C:\xampp\htdocs\panambas
.\start-panambas.bat

# Build frontend
cd C:\xampp\htdocs\panambas\frontend
npm run build

# Uji backend
cd C:\xampp\htdocs\panambas\backend
npm run test:topsis
npm run test:auth

# Uji API
cd C:\xampp\htdocs\panambas
powershell -ExecutionPolicy Bypass -File .\tools\api-test.ps1

# Uji UI
cd C:\xampp\htdocs\panambas\tools\ui-test
node ui-test.js
node auth-test.js

# Screenshot dan smoke check
cd C:\xampp\htdocs\panambas
.\check-ui.bat
```

### Lampiran B — Ringkasan Endpoint

**Auth**

| Method | Path |
| --- | --- |
| POST | `/api/auth/register` |
| POST | `/api/auth/login` |
| GET | `/api/auth/me` |
| PUT | `/api/auth/profile` |
| POST | `/api/auth/forgot-password` |
| POST | `/api/auth/verify-otp` |
| POST | `/api/auth/reset-password` |

**Tanaman, kriteria, matriks**

| Method | Path |
| --- | --- |
| GET | `/api/plants` |
| GET | `/api/plants/:identifier` |
| POST/PUT/DELETE | `/api/plants` |
| GET | `/api/criteria` |
| PUT | `/api/criteria/weights` |
| POST/PUT/DELETE | `/api/criteria` |
| GET | `/api/matrix` |
| PUT | `/api/matrix/:plantId` |

**Konsultasi, favorit, analitik, unggah**

| Method | Path |
| --- | --- |
| POST | `/api/consultations` |
| GET | `/api/consultations` |
| GET | `/api/consultations/:id` |
| GET | `/api/favorites` |
| POST/DELETE | `/api/favorites/:plantId` |
| GET | `/api/analytics/summary` |
| GET | `/api/analytics/reports` |
| POST | `/api/uploads` |
| POST | `/api/uploads/avatar` |
| DELETE | `/api/uploads/avatar` |
| GET | `/api/health` |

### Lampiran C — Contoh Snapshot JSON (Diringkas)

Contoh berikut disusun dari snapshot konsultasi ID 1. Nilai dipotong agar mudah dibaca; struktur asli tetap sama.

```json
{
  "criteria": [
    {
      "id": 1,
      "code": "C1",
      "name": "Kecocokan Intensitas Cahaya",
      "weight": 20,
      "attribute": "benefit",
      "sort_order": 1
    }
  ],
  "totalWeight": 100,
  "excluded": [
    {
      "plantId": 1,
      "name": "Monstera Deliciosa",
      "reason": "Tidak aman untuk hewan peliharaan"
    }
  ],
  "idealPositive": { "C1": 0.2, "C2": 0.1, "C3": 0.1, "C4": 0.15 },
  "idealNegative": { "C1": 0.1556, "C2": 0.0778, "C3": 0.055, "C4": 0.1281 },
  "rows": [
    {
      "plantId": 8,
      "plantName": "Spider Plant",
      "price": 75000,
      "base": { "C1": 4, "C2": 4, "C3": 3, "C4": 4 },
      "compat": { "C1": 5, "C2": 5, "C3": 4, "C4": 3 },
      "values": { "C1": 4.5, "C2": 4.5, "C3": 3.5, "C4": 3.5 },
      "normalized": { "C1": 1, "C2": 1, "C3": 0.7, "C4": 0.8537 },
      "weighted": { "C1": 0.2, "C2": 0.1, "C3": 0.07, "C4": 0.1281 },
      "dPlus": 0.0371,
      "dMinus": 0.1073,
      "preference": 0.7431,
      "rank": 1
    }
  ],
  "calculatedAt": "2026-11-01T01:59:03.000Z"
}
```

Snapshot baru juga memuat `denominators`, `normalization`, `decisionScore`, `tieBreak`, dan `distance` per baris. Snapshot lama tetap dapat dibaca karena helper mengisi detail yang belum ada.

### Lampiran D — Struktur Tabel Ringkas

```
users
  id, name, email, password, role, phone, address, avatar,
  token_version, created_at

plants
  id, slug, name, latin_name, category, price, size, light, water,
  humidity, temp_min, temp_max, care, pet_safe, stock,
  description, tips, warning, image, created_at, updated_at

criteria
  id, code, name, description, weight, attribute, sort_order

plant_scores
  plant_id, criteria_id, score

consultations
  id, user_id, light, temperature, humidity, area, water, experience,
  budget, pet_owner, notes, photo, eligible_count, excluded_count,
  calculation, created_at

recommendations
  id, consultation_id, plant_id, score, rank_no, reason

favorites
  user_id, plant_id, created_at

activity_logs
  id, user_id, type, message, created_at

password_reset_otps
  id, user_id, email, otp_hash, expires_at, attempts, max_attempts,
  consumed_at, request_ip, created_at

password_reset_tokens
  id, user_id, token_hash, expires_at, used_at, created_at

schema_migrations
  id, applied_at
```

### Lampiran E — Rekapitulasi Pengujian

| Pengujian | Jumlah | Hasil |
| --- | ---: | --- |
| Build frontend | — | Sukses, 2202 modul |
| Unit TOPSIS | 36 | 36 lulus |
| Integritas snapshot TOPSIS nyata | 479 | 479 lulus |
| Kontrak API | 26 | 26 lulus |
| API auth/profil/OTP/avatar | 60 | 60 lulus |
| UI modul | 26 | 26 lulus |
| UI autentikasi | 24 | 24 lulus |

### Lampiran F — Istilah

| Istilah | Arti |
| --- | --- |
| Alternatif | Tanaman yang dinilai |
| Kriteria | Dimensi penilaian C1–C8 |
| Bobot | Tingkat kepentingan kriteria, total 100% |
| Matriks keputusan | Tabel nilai tanaman × kriteria |
| A+ | Solusi ideal positif, nilai terbaik tiap kolom |
| A− | Solusi ideal negatif, nilai terburuk tiap kolom |
| D+ | Jarak ke solusi ideal positif |
| D− | Jarak ke solusi ideal negatif |
| Ci | Nilai preferensi, kedekatan relatif terhadap A+ |
| Snapshot | Salinan lengkap perhitungan yang disimpan |
| Filter kelayakan | Penyaringan hewan dan anggaran sebelum TOPSIS |
| OTP | One-Time Password, kode sekali pakai |
| JWT | JSON Web Token, token sesi |
| Hash | Sidik digital satu arah untuk password/kode |
| Migrasi additif | Perubahan skema tanpa menghapus data |

### Lampiran G — Pernyataan Keterbatasan

Laporan ini tidak mengklaim:

- Email OTP benar-benar terkirim ke Gmail.
- Aplikasi sudah online di Vercel.
- Database produksi sudah terhubung.
- Vercel Blob sudah menyimpan gambar.
- ngrok sudah dijalankan.
- Seluruh kebutuhan produksi sudah selesai.

Yang dapat diklaim adalah:

- Aplikasi berjalan dan teruji pada lingkungan lokal.
- Perhitungan TOPSIS benar dan dapat diaudit.
- Fitur autentikasi, password, OTP, dan avatar bekerja pada pengujian lokal.
- Build produksi berhasil.
- Data lama terlindungi.
- Konfigurasi dan prosedur deployment telah didokumentasikan untuk dilanjutkan.

---

**Akhir laporan.**

