# SOT — Source of Truth Panambas

> Dokumen ini adalah rujukan utama (single source of truth) untuk ruang lingkup, aturan bisnis, data, dan definisi selesai proyek **Panambas**. Jika ada dokumen lain yang bertentangan, dokumen ini menang; perubahan harus disinkronkan ke seluruh dokumen SOT lain.

| Atribut | Nilai |
| --- | --- |
| Nama produk | **Panambas** |
| Judul akademik | Sistem Pendukung Keputusan Pemilihan Jenis Tanaman Hias Indoor Menggunakan Metode TOPSIS Berbasis Website |
| Versi | 1.0.0 |
| Tanggal rilis | 6 November 2026 |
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
| **Admin** | Pengelola data master dan laporan | Dashboard admin, CRUD tanaman, unggah foto, kelola kriteria & bobot, isi matriks 1–5, analitik & ekspor CSV, profil |
| **Pelanggan** | Pengguna yang mencari rekomendasi | Dashboard pelanggan, katalog, detail tanaman, konsultasi, hasil TOPSIS, riwayat, favorit, panduan, perbandingan, profil |
| **Tamu** | Belum login | Hanya halaman login dan registrasi pelanggan; seluruh route privat dialihkan ke `/login` |

Aturan penting:

- Role disimpan di tabel `users` (`admin` / `customer`) dan ditanam pada JWT.
- Frontend memakai `ProtectedRoute`; backend memakai `requireAuth` + `requireRole('admin')`.
- Pelanggan tidak boleh membaca konsultasi pelanggan lain (403).
- Pelanggan tidak boleh mengubah tanaman, kriteria, matriks, atau analitik (403).
- Admin dan pelanggan memakai shell navigasi berbeda (`/admin/*` dan `/app/*`).

Registrasi pelanggan:

- Tamu dapat membuat akun melalui `/register` dengan nama lengkap, email, password, dan konfirmasi password.
- Role akun baru selalu `customer`; pilihan atau injeksi role `admin` dari request diabaikan.
- Email harus unik. Password minimal 8 karakter, mengandung huruf dan angka, serta disimpan sebagai hash bcrypt.
- Akun admin tidak dibuat melalui registrasi publik. Kredensial admin tidak ditampilkan di antarmuka maupun dokumentasi; password admin wajib diganti sebelum produksi melalui halaman profil.

---

## 3. 12 Modul Wajib

| # | Modul | Aktor | Route utama | Ringkasan |
| --- | --- | --- | --- | --- |
| 1 | Autentikasi & Otorisasi | Semua | `/login`, `/register` | Login JWT universal, registrasi pelanggan, sesi 7 hari, guard role, profil |
| 2 | Dashboard Admin | Admin | `/admin` | Statistik, tren 6 bulan, aktivitas, tanaman teratas |
| 3 | Katalog Tanaman | Pelanggan | `/app/katalog` | Pencarian, filter, sort, kartu tanaman |
| 4 | CRUD Tanaman | Admin | `/admin/tanaman` | Tambah/ubah/hapus, unggah foto, validasi |
| 5 | Kriteria & Bobot | Admin | `/admin/kriteria` | 8 kriteria, bobot total 100%, CRUD kriteria |
| 6 | Matriks Keputusan | Admin | `/admin/matriks` | Skor 1–5 setiap tanaman × kriteria |
| 7 | Konsultasi | Pelanggan | `/app/konsultasi` | Wizard 4 langkah, filter hewan & anggaran |
| 8 | Hasil TOPSIS | Pelanggan | `/app/hasil/:id` | Ranking + 4 tabel transparansi |
| 9 | Riwayat | Pelanggan | `/app/riwayat` | Daftar konsultasi, dibuka ulang dari snapshot |
| 10 | Favorit | Pelanggan | `/app/favorit` | Simpan/hapus tanaman favorit |
| 11 | Panduan & Perbandingan | Pelanggan | `/app/panduan`, `/app/perbandingan` | Panduan perawatan, bandingkan 2–4 tanaman |
| 12 | Analitik & Laporan | Admin | `/admin/analitik` | Agregat, filter periode, ekspor CSV |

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
- Halaman hasil membaca snapshot tersebut sehingga riwayat tetap dapat diaudit meskipun data master berubah.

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
| BR-11 | Upload hanya gambar JPG/PNG/WebP, maksimal 2 MB | API 400 |
| BR-12 | Foto tanaman/ruangan disimpan di server lokal | URL `/uploads/...` |

---

## 8. Kebutuhan Non-Fungsional

- **Responsif:** 360px–1920px; sidebar menjadi drawer di mobile; tanpa overflow horizontal.
- **Kinerja:** build produksi tanpa peringatan >500 kB setelah code splitting; API query terindeks; halaman data master < 1 detik pada data seed.
- **Keamanan:** bcrypt (10 salt rounds), JWT 7 hari dengan secret dari `JWT_SECRET`, guard role di dua lapis, validasi input server-side, SQL parameterized, dan CORS dibatasi melalui `CLIENT_ORIGIN` (fallback terbuka hanya untuk pengembangan lokal).
- **Aksesibilitas:** label form, `aria-label` ikon tombol, fokus terlihat, kontras teks utama, modal dapat ditutup Escape.
- **Bahasa:** antarmuka Bahasa Indonesia; format Rupiah `id-ID`; tanggal `id-ID`.
- **Keandalan:** transaksi database untuk konsultasi dan penyimpanan matriks; error handler JSON konsisten.
- **Pemeliharaan:** struktur route/service terpisah, konstanta label terpusat, komponen UI reusable.

---

## 9. Definisi Selesai (Acceptance)

- [x] 12 modul berfungsi dan saling terhubung.
- [x] Login universal dan registrasi pelanggan berjalan; role akun baru selalu `customer`.
- [x] 8 kriteria dengan bobot 20/10/10/15/15/10/15/5 = 100%.
- [x] 8 alternatif konsisten di semua halaman.
- [x] Konsultasi menghasilkan ranking TOPSIS deterministik dan snapshot tersimpan.
- [x] Filter hewan dan anggaran bekerja serta menampilkan pengecualian.
- [x] Riwayat hanya berisi konsultasi milik pengguna; detail memuat perhitungan.
- [x] Favorit dapat ditambah/dihapus dan bertahan setelah refresh.
- [x] Admin dapat CRUD tanaman, mengatur bobot, mengisi matriks, dan mengekspor laporan.
- [x] Build produksi disajikan Express di `http://localhost:4000`.
- [x] Regresi API modul + auth API lulus (rincian & catatan data ada di `IMPLEMENTATION_PLAN.md`).
- [x] UI test headless Chrome (regresi modul + auth) lulus tanpa error console/jaringan.
- [x] Tidak ada tombol tanpa aksi pada alur utama.
- [x] Delapan dokumen SOT, README, skrip start/stop, dan alat cek tampilan tersedia.

Bukti pengujian dan perintahnya ada di `IMPLEMENTATION_PLAN.md`.

---

## 10. Di Luar Ruang Lingkup

- Registrasi akun admin publik (registrasi hanya untuk role `customer`).
- Pembayaran, checkout, pengiriman, dan manajemen pesanan.
- Notifikasi email/WhatsApp dan reset password via email.
- Multi-tenant, multi-cabang, atau sinkronisasi cloud.
- Rekomendasi berbasis machine learning.
- Aplikasi mobile native.
- Deployment internet publik (fokus hosting lokal XAMPP).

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
7. `AGENTS.md` — aturan kerja agen/developer.
8. `EXECUTION_PROMPT.md` — prompt pembangunan ulang.
