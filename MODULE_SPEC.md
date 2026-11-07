# Module Specification — Panambas

Dokumen ini menjelaskan perilaku setiap modul: tujuan, aktor, route, API, fitur, aturan, state, dan kriteria penerimaan. Kontrak teknis lengkap ada di `ROUTES.md`; aturan bisnis di `SOT.md`.

## Matriks Modul × Role

| Modul | Tamu | Pelanggan | Admin |
| --- | :---: | :---: | :---: |
| 1. Autentikasi & Otorisasi | Login, registrasi pelanggan | Profil, logout | Profil, logout |
| 2. Dashboard Admin | — | — | ✓ |
| 3. Katalog Tanaman | — | ✓ | Tidak di navigasi |
| 4. CRUD Tanaman | — | Baca saja | ✓ penuh |
| 5. Kriteria & Bobot | — | Baca (via hasil) | ✓ penuh |
| 6. Matriks Keputusan | — | Baca skor di detail | ✓ penuh |
| 7. Konsultasi | — | ✓ | Tidak di navigasi |
| 8. Hasil TOPSIS | — | ✓ milik sendiri | — |
| 9. Riwayat | — | ✓ milik sendiri | Data via analitik |
| 10. Favorit | — | ✓ | — |
| 11. Panduan & Perbandingan | — | ✓ | — |
| 12. Analitik & Laporan | — | — | ✓ |

---

## 1. Autentikasi & Otorisasi

**Tujuan:** memberi akses aman sesuai peran dan menjaga sesi pengguna.

**Route:** `/login`, `/register`, `/app/profil`, `/admin/profil`

**API:**

- `POST /api/auth/login`
- `POST /api/auth/register`
- `GET /api/auth/me`
- `PUT /api/auth/profile`

**Fitur:**

- Satu form login universal untuk admin dan pelanggan: email, password, toggle lihat password, tombol masuk.
- Form registrasi pelanggan: nama lengkap, email, password, konfirmasi password, dengan tautan kembali ke login.
- Redirect otomatis berdasarkan role dari respons backend: admin → `/admin`, pelanggan → `/app`; root `/` memilih tujuan sesuai role.
- JWT disimpan di `localStorage`, berlaku 7 hari; `AuthContext` memulihkan sesi lewat `/auth/me`.
- `ProtectedRoute` mengalihkan tamu ke `/login` dan role salah ke beranda role-nya.
- Interceptor API menghapus sesi dan mengarahkan ke login saat menerima 401.
- Profil: ubah nama, telepon, alamat, dan password; email/role read-only.
- Logout menghapus token dan state.

**Aturan:**

- Password hash bcrypt; tidak pernah dikembalikan API.
- Email unik dan dinormalisasi `trim().toLowerCase()`.
- Registrasi selalu membuat role `customer`; nilai role dari request diabaikan.
- Password registrasi/perubahan minimal 8 karakter serta mengandung huruf dan angka.
- Login salah → 401 dengan pesan generik yang sama untuk email tidak dikenal maupun password salah.
- Tidak ada akun demo, kredensial pengujian, atau pilihan role pada antarmuka publik.

**State:** loading saat memeriksa sesi, error kredensial/validasi, sukses toast + redirect, form disabled saat submit.

**Acceptance:**

- [x] Login admin dan pelanggan berhasil dan mendarat di area yang benar.
- [x] Password salah dan email tidak dikenal ditolak dengan pesan generik.
- [x] Registrasi pelanggan tersimpan dengan role `customer`; email duplikat dan konfirmasi salah ditolak.
- [x] Injeksi role `admin` pada request registrasi tetap menghasilkan akun `customer`.
- [x] Route tanpa token → 401 / redirect login.
- [x] Pelanggan tidak bisa membuka `/admin`; admin tidak bisa membuka `/app`.
- [x] Logout menghapus sesi dan route privat kembali ke `/login`.
- [x] Perubahan profil tersimpan dan tampil di topbar/sidebar.

---

## 2. Dashboard Admin

**Tujuan:** memberi ringkasan operasional dan kesehatan data.

**Route:** `/admin`

**API:** `GET /api/analytics/summary`

**Fitur:**

- 4 kartu statistik: data tanaman, kriteria & total bobot, pelanggan, konsultasi.
- Indikator bobot valid (100%) atau peringatan.
- Area chart tren konsultasi 6 bulan.
- Bar chart tanaman paling direkomendasikan.
- Donut distribusi juara #1.
- Daftar aktivitas terbaru dan konsultasi terbaru.
- Pintasan aksi: tambah tanaman, atur bobot, lihat analitik.
- Loading, error, dan empty state.

**Aturan:** hanya admin; data agregat read-only.

**Acceptance:**

- [x] Statistik sesuai isi database.
- [x] Grafik merender tanpa error.
- [x] Bobot ≠100 memunculkan peringatan amber.
- [x] Semua pintasan mengarah ke halaman fungsional.

---

## 3. Katalog Tanaman

**Tujuan:** memungkinkan pelanggan menjelajah seluruh alternatif tanaman.

**Route:** `/app/katalog`, `/app/katalog/:slug`

**API:** `GET /api/plants`, `GET /api/plants/:slug`

**Fitur:**

- Pencarian nama/latin/kategori.
- Filter kategori, ukuran, cahaya, keamanan hewan, dan rentang harga.
- Sort: nama, harga termurah/termahal, perawatan.
- Kartu tanaman: foto, kategori, nama, latin, harga, badge pet-safe, ringkasan kebutuhan.
- Aksi favorit dan bandingkan langsung dari kartu.
- Detail tanaman: galeri/foto, deskripsi, tips, warning, spesifikasi lengkap, skor matriks 8 kriteria, tanaman serupa, CTA konsultasi.
- Empty state saat filter tidak menemukan hasil + reset filter.

**Aturan:**

- Data harus sama dengan matriks dan hasil TOPSIS.
- Foto fallback memakai placeholder bila URL gagal.
- Tanaman tidak aman hewan tetap tampil di katalog dengan badge peringatan.

**Acceptance:**

- [x] 8 tanaman tampil konsisten.
- [x] Pencarian/filter/sort bekerja dan dapat direset.
- [x] Detail menampilkan 8 skor kriteria.
- [x] Favorit dan bandingkan berfungsi dari kartu/detail.

---

## 4. CRUD Tanaman (Admin)

**Tujuan:** mengelola data alternatif dan atributnya.

**Route:** `/admin/tanaman`

**API:** `POST/PUT/DELETE /api/plants`, `POST /api/uploads`

**Fitur:**

- Tabel tanaman dengan foto, kategori, harga, stok, status hewan, aksi ubah/hapus.
- Modal tambah/ubah: nama, nama latin, kategori, harga, ukuran, cahaya, penyiraman, kelembapan, suhu min/max, perawatan, pet-safe, stok, deskripsi, tips, warning, foto.
- Unggah foto (maks 2 MB, JPG/PNG/WebP) atau tempel URL.
- Slug dibuat otomatis dan unik.
- Konfirmasi hapus; penghapusan skor/favorit/rekomendasi mengikuti cascade.
- Validasi server-side: nama ≥3 karakter, harga ≥0, suhu min < max, stok ≥0, enum valid.
- Pencarian dan filter tabel.

**Aturan:**

- Hanya admin.
- Tanaman baru belum punya skor matriks; admin harus mengisi matriks.
- Menghapus tanaman tidak menghapus konsultasi lama (snapshot tetap), tetapi rekomendasi tanaman tersebut ikut terhapus karena FK cascade.

**Acceptance:**

- [x] Create/update/delete berhasil dan tabel langsung berubah.
- [x] Payload tidak valid ditolak 400.
- [x] Pelanggan mendapat 403 saat mencoba mutasi.
- [x] Foto terunggah dan dapat diakses via `/uploads/...`.

---

## 5. Kriteria & Bobot

**Tujuan:** mengatur dimensi penilaian dan tingkat kepentingannya.

**Route:** `/admin/kriteria`

**API:** `GET /api/criteria`, `PUT /api/criteria/weights`, `POST/PUT/DELETE /api/criteria/:id`

**Fitur:**

- Daftar 8 kriteria: kode, nama, deskripsi, atribut, bobot, urutan.
- Edit bobot inline/slider dengan total real-time.
- Tombol normalisasi otomatis dan validasi total tepat 100%.
- Tambah/ubah/hapus kriteria (minimal satu tersisa).
- Kode kriteria baru diturunkan dari nomor tertinggi agar tidak bentrok.
- Peringatan jika total ≠100%; konsultasi diblokir 422.

**Aturan:**

- Bobot 0–100%; total create/update tidak boleh >100.
- Bulk update wajib total 100 (toleransi 0,01).
- Semua kriteria resmi bertipe benefit.
- Perubahan bobot memengaruhi konsultasi baru; snapshot lama tidak berubah.

**Acceptance:**

- [x] Total awal 100%.
- [x] Total <100 ditolak pada bulk update (400).
- [x] Bobot tersimpan dan dashboard menampilkan status valid.
- [x] CRUD kriteria berfungsi; kode baru tidak bentrok.
- [x] Konsultasi menolak 422 saat total ≠100.

---

## 6. Matriks Keputusan

**Tujuan:** menyediakan skor pakar 1–5 untuk setiap tanaman × kriteria.

**Route:** `/admin/matriks`

**API:** `GET /api/matrix`, `PUT /api/matrix/:plantId`

**Fitur:**

- Tabel 8 tanaman × 8 kriteria dengan input angka 1–5.
- Header menampilkan kode, nama singkat, dan bobot.
- Simpan per baris tanaman; validasi seluruh kriteria terisi 1–5.
- Indikator perubahan belum tersimpan.
- Legenda skor (1 sangat kurang – 5 sangat baik).
- Tautan ke kriteria untuk menyesuaikan bobot.

**Aturan:**

- Hanya admin.
- Skor disimpan dengan upsert dalam transaksi.
- Perubahan dicatat di `activity_logs`.

**Acceptance:**

- [x] Matriks awal 8×8 lengkap.
- [x] Simpan idempoten berhasil (200).
- [x] Skor di luar 1–5 ditolak 400.
- [x] Perubahan tampil di detail tanaman dan memengaruhi konsultasi baru.

---

## 7. Konsultasi

**Tujuan:** mengumpulkan preferensi pelanggan dan menjalankan TOPSIS.

**Route:** `/app/konsultasi`

**API:** `POST /api/consultations`, `POST /api/uploads`

**Fitur wizard 4 langkah:**

1. **Kondisi ruangan** — cahaya, suhu (10–45°C), kelembapan, area.
2. **Rutinitas** — frekuensi siram, pengalaman, anggaran (min Rp10.000), preset anggaran.
3. **Hewan & catatan** — toggle pemilik hewan + peringatan filter, catatan (maks 1000 karakter), unggah foto ruangan opsional.
4. **Review** — ringkasan 8 preferensi, penjelasan cara sistem memproses, checkbox persetujuan, tombol proses.

**Perilaku:**

- Stepper dapat diklik mundur; validasi per langkah.
- Progress bar dan ringkasan sticky di panel samping.
- Submit mengirim preferensi; backend memvalidasi bobot 100%, menjalankan filter + TOPSIS, menyimpan konsultasi, rekomendasi, snapshot, dan activity log.
- Sukses → redirect `/app/hasil/:id` + toast.
- Gagal → pesan server (mis. bobot belum 100%, tidak ada tanaman layak).
- Tombol proses menampilkan “Menghitung TOPSIS...” dan disabled saat submit.

**Aturan:** lihat `SOT.md` §6–7.

**Acceptance:**

- [x] Wizard dapat diselesaikan dan menghasilkan 201.
- [x] Filter hewan mengecualikan tanaman tidak aman.
- [x] Filter anggaran mengecualikan harga >125%.
- [x] Snapshot perhitungan tersimpan.
- [x] Validasi input dan persetujuan bekerja.

---

## 8. Hasil TOPSIS

**Tujuan:** menyajikan rekomendasi terbaik dan transparansi perhitungan.

**Route:** `/app/hasil/:id`, `/app/riwayat/:id`

**API:** `GET /api/consultations/:id` (memakai snapshot)

**Fitur:**

- Kartu pemenang #1: foto, nama, nilai preferensi, alasan utama, harga, CTA detail/favorit.
- Panel ringkasan preferensi konsultasi.
- Peringkat lengkap dengan bar skor, peringkat, harga, badge hewan.
- Tanaman yang disaring beserta alasan (hewan/anggaran).
- 4 tab perhitungan:
  1. **Matriks Keputusan (X)** — skor gabungan.
  2. **Normalisasi (R)** — nilai / maksimum kolom.
  3. **Terbobot (Y)** — normalisasi × bobot.
  4. **Jarak & Preferensi** — D+, D−, Ci, rank.
- Daftar bobot kriteria yang dipakai.
- Aksi cetak dan unduh? (cetak via print browser; ekspor CSV ada di analitik admin).
- State tidak ditemukan (404) dan akses ditolak (403).

**Aturan:**

- Hanya pemilik konsultasi (atau admin melalui data lain) yang boleh membaca detail.
- Hasil dibaca dari `calculation` snapshot, bukan dihitung ulang.

**Acceptance:**

- [x] Ranking menurun berdasarkan nilai preferensi.
- [x] Pemenang dan alasan tampil.
- [x] Empat tab terbuka dan berisi data.
- [x] Daftar pengecualian tampil jika ada.
- [x] Pengguna lain mendapat 403.

---

## 9. Riwayat Konsultasi

**Tujuan:** memberi akses ke konsultasi lampau dan hasilnya.

**Route:** `/app/riwayat`, `/app/riwayat/:id`

**API:** `GET /api/consultations` (hanya milik sendiri)

**Fitur:**

- Daftar konsultasi: tanggal, ringkasan preferensi, jumlah layak/tersaring, tanaman #1, skor.
- Pencarian/filter tanggal dan status (opsional sesuai implementasi).
- Buka detail → halaman hasil memakai snapshot.
- Empty state dengan CTA konsultasi.

**Aturan:** scoping ketat per `user_id`; tidak ada endpoint daftar semua konsultasi untuk pelanggan.

**Acceptance:**

- [x] Hanya konsultasi milik pengguna yang tampil.
- [x] Detail dapat dibuka kembali.
- [x] Snapshot tetap konsisten meski bobot berubah.

---

## 10. Favorit

**Tujuan:** menyimpan tanaman yang diminati.

**Route:** `/app/favorit`

**API:** `GET /api/favorites`, `POST /api/favorites/:plantId`, `DELETE /api/favorites/:plantId`

**Fitur:**

- Grid kartu tanaman favorit.
- Toggle hati di katalog, detail, hasil, dan favorit.
- Hapus langsung dengan optimisme UI + rollback saat gagal.
- Empty state + CTA katalog.
- Jumlah favorit ditampilkan di sidebar/topbar.

**Aturan:** unik per `(user_id, plant_id)`; favorit ikut terhapus saat tanaman dihapus.

**Acceptance:**

- [x] Tambah → tampil di daftar; hapus → hilang.
- [x] Tidak ada duplikasi.
- [x] Status favorit konsisten setelah refresh.

---

## 11. Panduan Perawatan & Perbandingan

**Tujuan:** membantu pelanggan merawat dan memilih di antara beberapa tanaman.

**Route:** `/app/panduan`, `/app/perbandingan`

**API:** `GET /api/plants`, `GET /api/plants/:slug`

**Fitur panduan:**

- Panduan umum: cahaya, penyiraman, kelembapan, suhu, pupuk, pot, hama.
- Tips berdasarkan tingkat perawatan dan kategori.
- Peringatan tanaman toksik untuk hewan.
- Tautan ke tanaman terkait.

**Fitur perbandingan:**

- Pilih 2–4 tanaman dari katalog (modal/pemilih).
- Tabel berdampingan: harga, kategori, ukuran, cahaya, penyiraman, kelembapan, suhu, perawatan, pet-safe, stok.
- Sorotan nilai terbaik per baris (harga terendah, perawatan termudah, pet-safe).
- Hapus tanaman dari perbandingan; simpan pilihan di URL/state.
- Empty state bila belum ada pilihan.

**Acceptance:**

- [x] Panduan memuat konten perawatan yang dapat dibaca.
- [x] Perbandingan menerima hingga 4 tanaman.
- [x] Nilai dan badge konsisten dengan katalog.
- [x] Empty state dan hapus pilihan bekerja.

---

## 12. Analitik & Laporan

**Tujuan:** memberi admin wawasan penggunaan dan ekspor laporan.

**Route:** `/admin/analitik`

**API:** `GET /api/analytics/summary`, `GET /api/analytics/reports?from=&to=`

**Fitur:**

- Kartu ringkasan: konsultasi, pelanggan, rata-rata preferensi, rekomendasi.
- Tren konsultasi 6 bulan.
- Distribusi kategori skor (sangat sesuai/sesuai/cukup/kurang).
- Tanaman teratas.
- Tabel laporan konsultasi: tanggal, pengguna, preferensi utama, anggaran, tanaman #1, skor, jumlah layak/tersaring.
- Filter periode (dari–sampai) dan reset.
- Ekspor CSV dengan BOM UTF-8 dan delimiter `;` agar rapi di Excel Indonesia.
- Print-friendly.

**Aturan:** hanya admin; laporan mengikuti filter inklusif tanggal.

**Acceptance:**

- [x] Summary mengembalikan statistik, tren, distribusi.
- [x] Filter periode mengembalikan baris yang sesuai.
- [x] CSV terunduh dan terbaca di Excel.
- [x] Halaman menangani data kosong dan error.

---

## Kriteria Penerimaan Lintas Modul

- [x] Semua route terdaftar di `App.jsx` dan dapat diakses.
- [x] Tidak ada tautan mati/tombol tanpa handler pada alur utama.
- [x] Semua fetch memiliki loading, empty, error, dan success state.
- [x] Semua form memvalidasi di klien dan server.
- [x] Format Rupiah/tanggal konsisten.
- [x] Navigasi admin dan pelanggan terpisah.
- [x] Build produksi berjalan dan UI test 23/23 lulus.
