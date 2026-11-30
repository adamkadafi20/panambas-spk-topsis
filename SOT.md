# SOT — Source of Truth Panambas

> Dokumen ini adalah rujukan utama (single source of truth) untuk ruang lingkup, aturan bisnis, data, dan definisi selesai proyek **Panambas**. Jika ada dokumen lain yang bertentangan, dokumen ini menang; perubahan harus disinkronkan ke seluruh dokumen SOT lain.

| Atribut | Nilai |
| --- | --- |
| Nama produk | **Panambas** |
| Judul akademik | Sistem Pendukung Keputusan Pemilihan Jenis Tanaman Hias Indoor Menggunakan Metode TOPSIS Berbasis Website |
| Versi | 1.1.0 |
| Tanggal rilis | 17 November 2026 |
| Metode | TOPSIS (Technique for Order Preference by Similarity to Ideal Solution) |
| Stack | React 18 + Vite + Tailwind CSS · Node.js + Express · MySQL/MariaDB |
| Lokasi proyek | `C:\xampp\htdocs\panambas` |
| Hosting lokal | `http://localhost:4000` (frontend produksi + API) |
| Mode pengembangan | Vite `http://localhost:5173` + API `http://localhost:4000` |

---

## 1. Latar Belakang & Tujuan

Pemilihan tanaman hias indoor sering dilakukan secara subjektif: hanya mengikuti tren, tanpa mempertimbangkan intensitas cahaya ruangan, suhu, kelembapan, luas area, rutinitas penyiraman, pengalaman merawat, anggaran, dan keamanan bagi hewan peliharaan. Akibatnya tanaman cepat mati atau membahayakan hewan di rumah.

Panambas menyediakan **sistem pendukung keputusan berbasis website** yang:

1. Mengumpulkan preferensi kondisi ruangan dan rutinitas pelanggan melalui konsultasi 4 langkah.
2. Menilai 8 alternatif tanaman terhadap 8 kriteria berbobot yang konsisten.
3. Menjalankan perhitungan TOPSIS secara **deterministik** dan **dapat ditelusuri** (matriks keputusan, normalisasi, pembobotan, solusi ideal, jarak, nilai preferensi).
4. Menampilkan ranking, alasan rekomendasi, tanaman yang tersaring, riwayat, favorit, panduan perawatan, perbandingan, serta analitik bagi admin.

### Tujuan terukur

- Rekomendasi dapat direproduksi: input yang sama + data master yang sama = ranking yang sama.
- Setiap hasil menyimpan snapshot perhitungan lengkap di database.
- Admin dapat mengelola tanaman, kriteria/bobot, dan matriks keputusan tanpa mengubah kode.
- Total bobot kriteria selalu tepat 100% sebelum konsultasi diproses.
- Antarmuka responsif, modern, dan bebas tombol tanpa fungsi.

---

## 2. Aktor & Hak Akses

| Aktor | Deskripsi | Hak akses |
| --- | --- | --- |
| **Admin** | Pengelola data master dan laporan | Dashboard admin, CRUD tanaman, unggah foto, kelola kriteria & bobot, isi matriks 1–5, analitik & ekspor CSV, hapus riwayat konsultasi mana pun, profil |
| **Pelanggan** | Pengguna yang mencari rekomendasi | Dashboard pelanggan, katalog, detail tanaman, konsultasi, hasil TOPSIS, riwayat (termasuk hapus milik sendiri), favorit, panduan, perbandingan, profil |
| **Tamu** | Belum login | Halaman login, registrasi pelanggan, dan lupa password; seluruh route privat dialihkan ke `/login` |

Aturan penting:

- Role disimpan di tabel `users` (`admin` / `customer`) dan ditanam pada JWT.
- Frontend memakai `ProtectedRoute`; backend memakai `requireAuth` + `requireRole('admin')`.
- Pelanggan tidak boleh membaca atau menghapus konsultasi pelanggan lain (403).
- Identitas pemilik konsultasi untuk penghapusan selalu berasal dari JWT, bukan dari body request.
- Pelanggan tidak boleh mengubah tanaman, kriteria, matriks, atau analitik (403).
- Admin dan pelanggan memakai shell navigasi berbeda (`/admin/*` dan `/app/*`).

Registrasi pelanggan:

- Tamu dapat membuat akun melalui `/register` dengan nama lengkap, email, password, dan konfirmasi password.
- Role akun baru selalu `customer`; pilihan atau injeksi role `admin` dari request diabaikan.
- Email harus unik. Password minimal 8 karakter, mengandung huruf dan angka, serta disimpan sebagai hash bcrypt.
- Akun admin tidak dibuat melalui registrasi publik. Kredensial admin tidak ditampilkan di antarmuka maupun dokumentasi; password admin wajib diganti sebelum produksi melalui halaman profil.

Profil, password, dan pemulihan akun:

- Admin dan pelanggan memakai halaman profil yang sama. Pengguna hanya dapat mengubah akunnya sendiri.
- Perubahan password **wajib** menyertakan password sebelumnya. Server memverifikasi dengan `bcrypt.compare` sebelum menyimpan hash baru.
- Password baru minimal 8 karakter, maksimal 72 karakter, mengandung huruf dan angka, serta berbeda dari password lama.
- Perubahan password dan reset password menaikkan `users.token_version`; token lama menjadi tidak valid. Server mengembalikan token baru agar perangkat yang sedang dipakai tetap login.
- Foto profil dapat diunggah, diganti, dan dihapus. Format JPEG/PNG/WebP, maksimal 2 MB, diverifikasi dari signature file. Avatar tampil di navbar, sidebar, dan profil.
- Lupa password memakai OTP enam digit melalui email: berlaku 5–10 menit, maksimal 5 percobaan, jeda kirim ulang 60 detik, batas per email/IP, disimpan sebagai hash, dan hanya dapat dipakai sekali. Setelah OTP benar, reset token sekali pakai berlaku 15 menit.
- Respons permintaan OTP tidak membocorkan apakah email terdaftar. OTP tidak pernah dikembalikan API atau ditulis ke log produksi.
- Pada pengembangan tanpa SMTP, `MAIL_DEV_LOG=true` menulis OTP ke `backend/logs/mail-dev.log`. Mode ini dilarang di produksi.
- Konfigurasi SMTP memakai variabel `MAIL_HOST`, `MAIL_PORT`, `MAIL_SECURE`, `MAIL_USER`, `MAIL_PASS`, dan `MAIL_FROM` dari environment variable. Pemeriksaan aman tersedia lewat `npm run check:smtp` dan `GET /api/mail/health` (admin); keduanya tidak menampilkan password/App Password.
- Kegagalan autentikasi Gmail (misalnya `EAUTH`) diterjemahkan menjadi pesan Indonesian yang menyarankan App Password; OTP gagal kirim dihapus dan respons tetap generik agar status email tidak bocor.

---

## 3. 12 Modul Wajib

| # | Modul | Aktor | Route utama | Ringkasan |
| --- | --- | --- | --- | --- |
| 1 | Autentikasi & Otorisasi | Semua | `/login`, `/register`, `/lupa-password` | Login JWT universal, registrasi pelanggan, OTP lupa password, sesi 7 hari, guard role, profil + avatar |
| 2 | Dashboard Admin | Admin | `/admin` | Statistik, tren 6 bulan, aktivitas, tanaman teratas |
| 3 | Katalog Tanaman | Pelanggan | `/app/katalog` | Pencarian, filter, sort, kartu tanaman |
| 4 | CRUD Tanaman | Admin | `/admin/tanaman` | Tambah/ubah/hapus, unggah foto, validasi |
| 5 | Kriteria & Bobot | Admin | `/admin/kriteria` | 8 kriteria, bobot total 100%, CRUD kriteria |
| 6 | Matriks Keputusan | Admin | `/admin/matriks` | Skor 1–5 setiap tanaman × kriteria |
| 7 | Konsultasi | Pelanggan | `/app/konsultasi` | Wizard 4 langkah, filter hewan & anggaran |
| 8 | Hasil TOPSIS | Pelanggan | `/app/hasil/:id`, `/app/hasil/:id/detail` | Ranking + 4 tabel transparansi + detail 7 tahap |
| 9 | Riwayat | Pelanggan | `/app/riwayat` | Daftar konsultasi, dibuka ulang dari snapshot, hapus permanen milik sendiri |
| 10 | Favorit | Pelanggan | `/app/favorit` | Simpan/hapus tanaman favorit |
| 11 | Panduan & Perbandingan | Pelanggan | `/app/panduan`, `/app/perbandingan` | Panduan perawatan, bandingkan 2–4 tanaman |
| 12 | Analitik & Laporan | Admin | `/admin/analitik` | Agregat, filter periode, detail historis, ekspor CSV, hapus konsultasi |

Detail fitur, aturan, dan kriteria penerimaan ada di `MODULE_SPEC.md`.

---

## 4. Kriteria & Bobot (Fixed Requirement)

Total bobot **wajib 100%**. Semua kriteria bertipe **benefit** (semakin tinggi skor, semakin baik).

| Kode | Kriteria | Bobot | Atribut | Sumber skor dasar | Skor kecocokan |
| --- | --- | --- | --- | --- | --- |
| C1 | Kecocokan Intensitas Cahaya | 20% | benefit | Admin (1–5) | Selisih level cahaya tanaman vs ruangan |
| C2 | Kecocokan Suhu Ruangan | 10% | benefit | Admin (1–5) | Suhu ruangan di dalam rentang ideal |
| C3 | Kecocokan Kelembapan | 10% | benefit | Admin (1–5) | Selisih level kelembapan |
| C4 | Kesesuaian Ukuran Tanaman | 15% | benefit | Admin (1–5) | Selisih ukuran tanaman vs area |
| C5 | Kecocokan Frekuensi Penyiraman | 15% | benefit | Admin (1–5) | Selisih frekuensi siram |
| C6 | Kemudahan Perawatan | 10% | benefit | Admin (1–5) | Tabel care × pengalaman |
| C7 | Kesesuaian Harga dengan Anggaran | 15% | benefit | Admin (1–5) | Rasio harga / anggaran |
| C8 | Keamanan untuk Hewan Peliharaan | 5% | benefit | Admin (1–5) | Status pet-safe + filter pemilik hewan |
|  | **Total** | **100%** |  |  |  |

Catatan: meskipun skema mendukung atribut `cost`, dataset dan bobot resmi Panambas memakai `benefit` untuk seluruh kriteria sesuai ketentuan tugas.

---

## 5. Alternatif Tanaman (8)

| ID | Nama | Kategori | Harga | Ukuran | Cahaya | Siram | Kelembapan | Suhu | Perawatan | Pet-safe | Stok |
| --- | --- | --- | ---: | --- | --- | --- | --- | --- | --- | --- | ---: |
| 1 | Monstera Deliciosa | Daun Lebar | Rp185.000 | large | bright | weekly | high | 18–30°C | medium | Tidak | 12 |
| 2 | Snake Plant | Sukulen | Rp95.000 | medium | low | rare | low | 16–30°C | easy | Ya | 25 |
| 3 | Peace Lily | Bunga | Rp120.000 | medium | medium | weekly | high | 18–27°C | easy | Tidak | 18 |
| 4 | Golden Pothos | Merambat | Rp65.000 | small | low | weekly | medium | 18–29°C | easy | Tidak | 30 |
| 5 | ZZ Plant | Daun Lebar | Rp145.000 | medium | low | rare | low | 18–26°C | easy | Tidak | 14 |
| 6 | Calathea Orbifolia | Daun Lebar | Rp165.000 | medium | medium | frequent | high | 18–25°C | hard | Ya | 9 |
| 7 | Aloe Vera | Sukulen | Rp55.000 | small | full | rare | low | 15–30°C | easy | Tidak | 22 |
| 8 | Spider Plant | Gantung | Rp75.000 | small | bright | weekly | medium | 16–27°C | easy | Ya | 20 |

Data alternatif, skor matriks, kriteria, dan bobot harus konsisten di seluruh halaman (katalog, detail, matriks, konsultasi, hasil, analitik).

---

## 6. Metodologi TOPSIS

### 6.1 Nilai keputusan gabungan

Untuk setiap tanaman `i` dan kriteria `j`:

```
X[i][j] = 0.5 × SkorDasarAdmin[i][j] + 0.5 × SkorKecocokanPreferensi[i][j]
```

- `SkorDasarAdmin` berasal dari tabel `plant_scores` (1–5), diisi admin.
- `SkorKecocokanPreferensi` dihitung dari jawaban konsultasi (1–5).
- Pembobotan 50:50 menjaga penilaian pakar dan preferensi pelanggan sama-sama berpengaruh, serta membuat hasil deterministik.

### 6.2 Filter kelayakan (sebelum TOPSIS)

1. **Filter hewan peliharaan:** jika `petOwner = true`, tanaman `pet_safe = 0` dikeluarkan dengan alasan “Tidak aman untuk hewan peliharaan”.
2. **Filter anggaran:** tanaman dengan `harga > 1.25 × anggaran` dikeluarkan dengan alasan “Harga melebihi batas anggaran (+25%)”.
3. Tanaman yang lolos menjadi himpunan alternatif yang dihitung.

Jika tidak ada alternatif layak, API mengembalikan **422** beserta daftar pengecualian.

### 6.3 Tahapan TOPSIS

1. **Matriks keputusan X** — gabungan skor di atas.
2. **Normalisasi R** — karena semua kriteria benefit:
   `r[i][j] = x[i][j] / max(x[:,j])`
   (implementasi tetap mendukung cost: `min(x[:,j]) / x[i][j]`).
3. **Matriks terbobot Y** — `y[i][j] = r[i][j] × (w[j] / 100)`.
4. **Solusi ideal positif A+** — nilai maksimum setiap kolom Y.
5. **Solusi ideal negatif A−** — nilai minimum setiap kolom Y.
6. **Jarak** — `D+ = √Σ(y[i][j] − A+[j])²`, `D− = √Σ(y[i][j] − A−[j])²`.
7. **Nilai preferensi** — `Ci = D− / (D+ + D−)`; jika `D+ + D− = 0`, maka `Ci = 0`.
8. **Ranking** — urut `Ci` menurun; tie-break harga lebih murah.

### 6.4 Determinisme & traceability

- Tidak ada `Math.random()` dalam perhitungan.
- Input, bobot, matriks, solusi ideal, jarak, dan nilai preferensi dibulatkan maksimal 4 desimal.
- Setiap konsultasi menyimpan `calculation` JSON berisi kriteria, A+, A−, total bobot, pengecualian, seluruh baris perhitungan, dan timestamp.
- Snapshot baru juga menyimpan `denominators`, `normalization`, `decisionScore`, `tieBreak`, serta rincian `distance` per baris (`dPlusTerms`, `dMinusTerms`, `dPlusSum`, `dMinusSum`) untuk halaman detail 7 tahap.
- Normalisasi Panambas memakai `x / max(kolom)` (benefit) atau `min(kolom) / x` (cost), **bukan normalisasi vektor**. Catatan ini ditampilkan pada halaman detail.
- Halaman hasil membaca snapshot tersebut sehingga riwayat tetap dapat diaudit meskipun data master berubah. Snapshot lama tanpa rincian jarak dihitung ulang dari angka yang tersimpan tanpa mengubah rumus.

### 6.5 Alasan rekomendasi

Alasan dibuat dari kriteria dengan skor kecocokan ≥ 4, diurutkan menurun, maksimal 3 alasan per tanaman. Contoh: “Suhu ideal 16–30°C, ruangan Anda 27°C.”

---

## 7. Aturan Bisnis

| ID | Aturan | Konsekuensi jika dilanggar |
| --- | --- | --- |
| BR-01 | Total bobot kriteria harus 100% sebelum konsultasi | API 422 + pesan sisa bobot |
| BR-02 | Bobot tunggal 0–100%; total tidak boleh melebihi 100 saat create/update | API 400 |
| BR-03 | Skor matriks 1–5 | API 400 |
| BR-04 | Pemilik hewan tidak menerima tanaman tidak aman | Tanaman masuk daftar `excluded` |
| BR-05 | Anggaran minimal Rp10.000 | API 400 |
| BR-06 | Harga > 125% anggaran disaring | Tanaman masuk `excluded` |
| BR-07 | Pelanggan hanya bisa melihat konsultasinya sendiri | API 403 |
| BR-08 | Riwayat menampilkan snapshot saat konsultasi dibuat | Data master berubah tidak mengubah hasil lama |
| BR-09 | Admin tidak bisa menghapus kriteria terakhir | API 400 |
| BR-10 | Email unik; password registrasi/perubahan minimal 8 karakter dan mengandung huruf serta angka | API 400/409 |
| BR-11 | Upload hanya gambar JPG/PNG/WebP, maksimal 2 MB, diverifikasi dari signature file | API 400 |
| BR-12 | Foto tanaman/ruangan/avatar disimpan di penyimpanan persisten; lokal memakai `/uploads/...`, produksi memakai Vercel Blob. Katalog memakai store public; avatar memakai store private dan hanya dibaca lewat endpoint backend ber-autentikasi | Referensi tersimpan di database; URL Blob privat tidak pernah dikirim ke klien |
| BR-13 | Perubahan password wajib password sebelumnya yang benar; password baru berbeda dari yang lama | API 400 |
| BR-14 | OTP lupa password 6 digit, hashed, berlaku 5–10 menit, maksimal 5 percobaan, sekali pakai, dan dibatasi per email/IP | API 400/429 |
| BR-15 | Reset password dan perubahan password membatalkan token lama melalui `token_version` | Token lama 401 |
| BR-16 | Penghapusan riwayat bersifat permanen dan per konsultasi: pelanggan hanya milik sendiri, admin boleh semua; identitas berasal dari JWT; rekomendasi terkait ikut dihapus; transaksi rollback bila gagal; tidak ada endpoint hapus semua | API 400/403/404; data lain tetap utuh |

---

## 8. Kebutuhan Non-Fungsional

- **Responsif:** 360px–1920px; sidebar menjadi drawer di mobile; tanpa overflow horizontal.
- **Kinerja:** build produksi tanpa peringatan >500 kB setelah code splitting; API query terindeks; halaman data master < 1 detik pada data seed.
- **Keamanan:** bcrypt (10 salt rounds), JWT 7 hari dengan secret dari `JWT_SECRET` dan `tokenVersion`, guard role di dua lapis, validasi input server-side, SQL parameterized, CORS dibatasi melalui `CORS_ORIGIN` (alias `CLIENT_ORIGIN`; fallback terbuka hanya untuk pengembangan lokal), OTP hashed dengan rate limit, dan validasi signature unggahan.
- **Privasi:** OTP dan reset token tidak pernah dikembalikan ke klien; respons lupa password generik; hash password tidak pernah masuk respons atau log.
- **Aksesibilitas:** label form, `aria-label` ikon tombol, fokus terlihat, kontras teks utama, modal dapat ditutup Escape.
- **Bahasa:** antarmuka Bahasa Indonesia; format Rupiah `id-ID`; tanggal `id-ID`.
- **Keandalan:** transaksi database untuk konsultasi dan penyimpanan matriks; error handler JSON konsisten.
- **Pemeliharaan:** struktur route/service terpisah, konstanta label terpusat, komponen UI reusable.

---

## 9. Definisi Selesai (Acceptance)

- [x] 12 modul berfungsi dan saling terhubung.
- [x] Login universal dan registrasi pelanggan berjalan; role akun baru selalu `customer`.
- [x] Profil meminta password sebelumnya saat mengubah password; password baru di-hash dan token lama dibatalkan.
- [x] Lupa password via OTP email berjalan pada mode pengembangan; pengiriman SMTP nyata belum diuji.
- [x] Avatar dapat diunggah, diganti, dihapus, dan tampil langsung di navbar/sidebar/profil.
- [x] 8 kriteria dengan bobot 20/10/10/15/15/10/15/5 = 100%.
- [x] 8 alternatif konsisten di semua halaman.
- [x] Konsultasi menghasilkan ranking TOPSIS deterministik dan snapshot tersimpan.
- [x] Filter hewan dan anggaran bekerja serta menampilkan pengecualian.
- [x] Riwayat hanya berisi konsultasi milik pengguna; detail memuat perhitungan.
- [x] Riwayat dapat dihapus permanen per konsultasi oleh pemiliknya atau admin lewat konfirmasi; tabel, statistik, dan agregat diperbarui tanpa reload seluruh aplikasi.
- [x] Halaman detail TOPSIS menampilkan 7 tahap dengan rumus, tabel, substitusi angka, dan snapshot lama tetap dapat dihitung ulang.
- [x] Angka detail TOPSIS diverifikasi langsung terhadap snapshot konsultasi nyata lewat `npm run test:snapshot` (tanpa seed/reset data).
- [x] Favorit dapat ditambah/dihapus dan bertahan setelah refresh.
- [x] Admin dapat CRUD tanaman, mengatur bobot, mengisi matriks, dan mengekspor laporan.
- [x] Build produksi disajikan Express di `http://localhost:4000`.
- [x] Regresi API modul + auth API lulus (rincian & catatan data ada di `IMPLEMENTATION_PLAN.md`).
- [x] UI test headless Chrome (regresi modul + auth) lulus tanpa error console/jaringan.
- [x] Migrasi additive tersedia (`npm run migrate`); seed tetap destruktif dan tidak dipakai pada data yang dipertahankan.
- [x] Backup database dibuat sebelum migrasi dan jumlah data utama diverifikasi.
- [x] Konfigurasi Vercel (frontend/backend) dan ngrok didokumentasikan; deployment/tunnel nyata belum diuji.
- [x] Tidak ada tombol tanpa aksi pada alur utama.
- [x] Delapan dokumen SOT, README, skrip start/stop, dan alat cek tampilan tersedia.

Bukti pengujian dan perintahnya ada di `IMPLEMENTATION_PLAN.md`.

---

## 10. Di Luar Ruang Lingkup

- Registrasi akun admin publik (registrasi hanya untuk role `customer`).
- Pembayaran, checkout, pengiriman, dan manajemen pesanan.
- Notifikasi email/WhatsApp selain OTP reset password.
- Multi-tenant, multi-cabang, atau sinkronisasi cloud.
- Rekomendasi berbasis machine learning.
- Aplikasi mobile native.
- Deployment internet publik otomatis (konfigurasi Vercel dan ngrok telah disiapkan, tetapi belum dijalankan/diverifikasi pada lingkungan nyata).

---

## 11. Glosarium

| Istilah | Arti |
| --- | --- |
| Alternatif | Tanaman yang dinilai (8 data seed) |
| Kriteria | Dimensi penilaian (C1–C8) |
| Bobot | Tingkat kepentingan kriteria, total 100% |
| Matriks keputusan | Tabel skor tanaman × kriteria |
| Solusi ideal positif (A+) | Kombinasi nilai terbaik tiap kriteria |
| Solusi ideal negatif (A−) | Kombinasi nilai terburuk tiap kriteria |
| Nilai preferensi (Ci) | Kedekatan relatif terhadap A+, 0–1 |
| Snapshot | Salinan lengkap perhitungan yang disimpan per konsultasi |
| Filter kelayakan | Penyaringan sebelum TOPSIS (hewan, anggaran) |

---

## 12. Hierarki Dokumen

1. `SOT.md` — kebenaran produk & aturan bisnis.
2. `DATA_MODEL.md` — kebenaran struktur data.
3. `ROUTES.md` — kebenaran kontrak route/API.
4. `MODULE_SPEC.md` — kebenaran perilaku tiap modul.
5. `DESIGN_SYSTEM.md` — kebenaran tampilan.
6. `IMPLEMENTATION_PLAN.md` — status & bukti implementasi.
7. `docs/LAPORAN_PEMBELAJARAN_PANAMBAS.md` — laporan pembelajaran lengkap.
8. `docs/DEPLOYMENT_VERCEL.md` — prosedur deployment Vercel.
9. `docs/NGROK_DEMO.md` — prosedur demonstrasi ngrok.
10. `AGENTS.md` — aturan kerja agen/developer.
11. `EXECUTION_PROMPT.md` — prompt pembangunan ulang.
