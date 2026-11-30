# Module Specification — Panambas

Dokumen ini menjelaskan perilaku setiap modul: tujuan, aktor, route, API, fitur, aturan, state, dan kriteria penerimaan. Kontrak teknis lengkap ada di `ROUTES.md`; aturan bisnis di `SOT.md`.

## Matriks Modul × Role

| Modul | Tamu | Pelanggan | Admin |
| --- | :---: | :---: | :---: |
| 1. Autentikasi & Otorisasi | Login, registrasi, lupa password | Profil, avatar, logout | Profil, avatar, logout |
| 2. Dashboard Admin | — | — | ✓ |
| 3. Katalog Tanaman | — | ✓ | Tidak di navigasi |
| 4. CRUD Tanaman | — | Baca saja | ✓ penuh |
| 5. Kriteria & Bobot | — | Baca (via hasil) | ✓ penuh |
| 6. Matriks Keputusan | — | Baca skor di detail | ✓ penuh |
| 7. Konsultasi | — | ✓ | Tidak di navigasi |
| 8. Hasil TOPSIS | — | ✓ milik sendiri | — |
| 9. Riwayat | — | ✓ milik sendiri + hapus | Hapus data mana pun via analitik |
| 10. Favorit | — | ✓ | — |
| 11. Panduan & Perbandingan | — | ✓ | — |
| 12. Analitik & Laporan | — | — | ✓ |

---

## 1. Autentikasi & Otorisasi

**Tujuan:** memberi akses aman sesuai peran dan menjaga sesi pengguna.

**Route:** `/login`, `/register`, `/lupa-password`, `/app/profil`, `/admin/profil`

**API:**

- `POST /api/auth/login`
- `POST /api/auth/register`
- `POST /api/auth/forgot-password`
- `POST /api/auth/verify-otp`
- `POST /api/auth/reset-password`
- `GET /api/auth/me`
- `PUT /api/auth/profile`
- `POST/DELETE /api/uploads/avatar`

**Fitur:**

- Satu form login universal untuk admin dan pelanggan: email, password, toggle lihat password, tombol masuk, dan tautan **Lupa password?**.
- Form registrasi pelanggan: nama lengkap, email, password, konfirmasi password, dengan tautan kembali ke login.
- Redirect otomatis berdasarkan role dari respons backend: admin → `/admin`, pelanggan → `/app`; root `/` memilih tujuan sesuai role.
- JWT disimpan di `localStorage`, berlaku 7 hari; `AuthContext` memulihkan sesi lewat `/auth/me`.
- `ProtectedRoute` mengalihkan tamu ke `/login` dan role salah ke beranda role-nya.
- Interceptor API menghapus sesi dan mengarahkan ke login saat menerima 401.
- Profil: avatar (lihat/ganti/hapus), nama, telepon, alamat, dan password; email/role read-only.
- Avatar langsung diperbarui di navbar/sidebar/profil setelah unggah atau hapus; pratinjau lokal ditampilkan sebelum simpan dan tombol batal mengembalikan avatar lama.
- Ubah password memerlukan **Password Sebelumnya**, password baru, dan konfirmasi; input dikosongkan setelah berhasil/gagal serta pesan sukses/gagal ditampilkan di form.
- Lupa password 3 langkah: masukkan email → verifikasi OTP 6 digit → buat password baru. Sukses memasang sesi baru dan mengarahkan ke beranda role.
- Logout menghapus token dan state.

**Aturan:**

- Password hash bcrypt; tidak pernah dikembalikan API.
- Email unik dan dinormalisasi `trim().toLowerCase()`.
- Registrasi selalu membuat role `customer`; nilai role dari request diabaikan.
- Password minimal 8 karakter, maksimal 72, mengandung huruf dan angka.
- Password baru harus berbeda dari password sebelumnya dan diverifikasi terhadap hash lama dengan `bcrypt.compare()`; berlaku sama untuk admin dan pelanggan, hanya untuk akun sendiri.
- Perubahan/reset password menaikkan `token_version`; token lama menjadi tidak valid dan klien menerima token baru.
- Login salah → 401 dengan pesan generik yang sama untuk email tidak dikenal maupun password salah.
- OTP 6 digit dibuat dengan `crypto.randomInt`, berlaku 5–10 menit (default 10), disimpan sebagai hash, maksimal 5 percobaan, sekali pakai, dan dibatasi cooldown 60 detik + rate limit per email/IP. OTP tidak pernah tampil di API, UI, atau log produksi.
- Email tidak terdaftar tetap menerima pesan generik yang sama (tidak membocorkan keberadaan akun).
- Reset token berupa nilai acak 32 byte, disimpan sebagai hash SHA-256, berlaku 15 menit dan sekali pakai.
- Avatar: JPEG/PNG/WebP, maksimal 2 MB, tipe diverifikasi dari signature file, nama file acak; avatar lama dihapus setelah database diperbarui. Produksi memakai Blob private; klien menerima `/api/uploads/avatar/<id>` dan endpoint backend melakukan autentikasi + otorisasi (self/admin) sebelum mengalirkan gambar.
- Tidak ada akun demo, kredensial pengujian, atau pilihan role pada antarmuka publik.

**State:** loading saat memeriksa sesi, error kredensial/validasi, sukses toast + redirect, form disabled saat submit, cooldown OTP terlihat, dan status unggah avatar (memilih, mengunggah, berhasil, gagal).

**Acceptance:**

- [x] Login admin dan pelanggan berhasil dan mendarat di area yang benar.
- [x] Password salah dan email tidak dikenal ditolak dengan pesan generik.
- [x] Registrasi pelanggan tersimpan dengan role `customer`; email duplikat dan konfirmasi salah ditolak.
- [x] Injeksi role `admin` pada request registrasi tetap menghasilkan akun `customer`.
- [x] Route tanpa token → 401 / redirect login.
- [x] Pelanggan tidak bisa membuka `/admin`; admin tidak bisa membuka `/app`.
- [x] Logout menghapus sesi dan route privat kembali ke `/login`.
- [x] Perubahan profil tersimpan dan tampil di topbar/sidebar.
- [x] Ubah password tanpa password sebelumnya, password lama salah, atau konfirmasi tidak sama ditolak; password lama tidak berubah.
- [x] Ubah password yang valid menghasilkan hash baru, token baru, dan sesi lama tidak berlaku.
- [x] Avatar dapat diunggah, diganti, dan dihapus; file lama tidak lagi dirujuk; tampilan langsung diperbarui.
- [x] File bukan gambar, lebih dari 2 MB, atau nama file mencurigakan ditolak; tidak ada path traversal.
- [x] Alur lupa password mengirim/menyimpan OTP, menolak OTP salah/kedaluwarsa/berulang, dan hanya mengizinkan satu reset token.
- [x] Respons lupa password tidak membocorkan keberadaan email dan tidak memuat OTP.
- [x] Reset password berhasil membuat sesi baru dan menonaktifkan token lama.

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
- Detail tanaman: galeri/foto, deskripsi, tips, warning, spesifikasi lengkap, skor awal 8 kriteria (matriks X), catatan bahwa ini bukan proses TOPSIS lengkap, tanaman serupa, CTA konsultasi.
- Empty state saat filter tidak menemukan hasil + reset filter.

**Aturan:**

- Data harus sama dengan matriks dan hasil TOPSIS.
- Foto fallback memakai placeholder bila URL gagal.
- Tanaman tidak aman hewan tetap tampil di katalog dengan badge peringatan.

**Acceptance:**

- [x] 8 tanaman seed tampil konsisten (data tambahan pengguna tetap tampil tanpa menghapus data lama).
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
- Panel **Rumus Matematika TOPSIS** setelah total bobot: validasi 100%, normalisasi bobot, matriks X (50% skor dasar + 50% kecocokan), normalisasi benefit/cost, matriks Y, A+/A−, jarak, Ci, ranking/tie-break harga, dan definisi simbol. Panel bersifat penjelasan statis; tidak menjalankan TOPSIS baru.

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
- [x] Panel rumus menampilkan algoritma aktif 50:50, benefit/cost, dan tie-break harga tanpa mengubah angka konsultasi.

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

**Route:** `/app/hasil/:id`, `/app/riwayat/:id`, `/app/hasil/:id/detail`, `/app/riwayat/:id/detail`

**API:** `GET /api/consultations/:id` (memakai snapshot)

**Fitur halaman hasil:**

- Kartu pemenang #1: foto, nama, nilai preferensi, alasan utama, harga, CTA detail/favorit.
- Panel ringkasan preferensi konsultasi.
- Peringkat lengkap dengan bar skor, peringkat, harga, badge hewan.
- Tanaman yang disaring beserta alasan (hewan/anggaran).
- 4 tab ringkas perhitungan:
  1. **Matriks Keputusan (X)** — skor gabungan (50% skor admin + 50% kecocokan).
  2. **Normalisasi (R)** — benefit `x / max(kolom)`, cost `min(kolom) / x`.
  3. **Terbobot (Y)** — normalisasi × bobot.
  4. **Jarak & Preferensi** — D+, D−, Ci, rank.
- Tautan **Lihat Detail Perhitungan TOPSIS** menuju halaman detail 7 tahap.
- Daftar bobot kriteria yang dipakai.
- Aksi cetak (print browser).
- State tidak ditemukan (404) dan akses ditolak (403).

**Fitur halaman detail 7 tahap:**

1. **Matriks keputusan (X)** — alternatif, kode/nama/bobot/atribut kriteria, total bobot, pengecualian, skor dasar, skor kecocokan, dan komponen 50% + 50% per sel.
2. **Normalisasi (R)** — nilai pembagi (maks/min kolom), substitusi `x / max` atau `min / x` per sel, dan penjelasan eksplisit bahwa normalisasi vektor tidak dipakai.
3. **Matriks terbobot (Y)** — bobot persen → desimal, substitusi perkalian, dan hasil per sel.
4. **Solusi ideal A+ dan A−** — nilai max/min tiap kolom Y beserta tanaman sumbernya.
5. **Jarak D+ dan D−** — selisih, kuadrat, jumlah kuadrat, akar, serta rincian per kriteria.
6. **Nilai preferensi Ci** — pembilang, penyebut, dan substitusi lengkap 4 desimal.
7. **Peringkat & tie-break** — urutan akhir, alasan tiap posisi, aturan harga lebih rendah bila Ci sama, dan rekomendasi teratas disorot.
- Kriteria dan alternatif ditampilkan di dalam Tahap 1, bukan sebagai tahap terpisah.
- Setiap tahap memakai accordion yang dapat dibuka/tutup, tabel responsif (scroll horizontal di mobile), rumus, dan penjelasan Bahasa Indonesia.
- Peringatan bila snapshot lama tidak memiliki rincian jarak; rincian dihitung dari angka snapshot tanpa mengubah hasil.

**Aturan:**

- Hanya pemilik konsultasi (atau admin melalui data lain) yang boleh membaca detail.
- Hasil dibaca dari `calculation` snapshot, bukan dihitung ulang dari data master.
- Rumus, pembulatan (4 desimal), dan urutan tie-break harus sama dengan `backend/src/utils/topsis.js`; tidak boleh ada angka atau formula yang dikarang.
- Bila snapshot tidak lengkap, gunakan fallback aman dan tampilkan keterangan; JANGAN mengubah nilai preferensi yang tersimpan.

**Acceptance:**

- [x] Ranking menurun berdasarkan nilai preferensi.
- [x] Pemenang dan alasan tampil.
- [x] Empat tab terbuka dan berisi data.
- [x] Daftar pengecualian tampil jika ada.
- [x] Pengguna lain mendapat 403.
- [x] Detail 7 tahap dapat dibuka dari hasil dan riwayat (tombol “Lihat Detail Perhitungan TOPSIS” dan aksi “Hitung” di riwayat).
- [x] Angka detail cocok dengan mesin TOPSIS (36/36 uji perhitungan).
- [x] Accordion, tabel mobile, rumus, dan rekomendasi teratas tampil tanpa overflow.
- [x] Snapshot lama tanpa rincian jarak tetap dapat menampilkan detail dengan fallback yang aman.
- [x] Halaman hasil/detail menampilkan empty state yang jelas saat konsultasi sudah dihapus (`404`).

---

## 9. Riwayat Konsultasi

**Tujuan:** memberi akses ke konsultasi lampau dan hasilnya, serta mengelola penghapusan riwayat.

**Route:** `/app/riwayat`, `/app/riwayat/:id`, `/app/riwayat/:id/detail`

**API:** `GET /api/consultations` (hanya milik sendiri), `GET /api/consultations/:id`, `DELETE /api/consultations/:id`

**Fitur:**

- Daftar konsultasi: tanggal, ringkasan preferensi, jumlah layak/tersaring, tanaman #1, skor.
- Pencarian/filter tanggal dan status (opsional sesuai implementasi).
- Buka detail → halaman hasil memakai snapshot.
- Tombol **Hapus** per baris. Sebelum DELETE, dialog menampilkan ID, pemilik, tanggal, dan peringatan penghapusan permanen riwayat/rekomendasi; konfirmasi bertuliskan **Ya, Hapus Riwayat**.
- Statistik halaman dan daftar diperbarui dari respons GET terbaru tanpa reload seluruh aplikasi; toast sukses/gagal ditampilkan dan tombol diblokir saat proses.
- Empty state dengan CTA konsultasi.

**Aturan:**

- Scoping ketat per `user_id`; tidak ada endpoint daftar atau hapus semua konsultasi untuk pelanggan.
- Pemilik diambil dari JWT; `user_id` dari body tidak dipakai.
- Customer yang mencoba menghapus konsultasi lain mendapat `403`; konsultasi tidak ada mendapat `404`; id invalid mendapat `400`.
- Penghapusan memakai transaksi dan hanya menghapus consultation + rekomendasi terkait, bukan users, plants, criteria, plant_scores, atau konsultasi lain.
- Detail yang sedang terbuka dan menerima `404` menampilkan state kosong yang jelas, bukan error console.

**Acceptance:**

- [x] Hanya konsultasi milik pengguna yang tampil.
- [x] Detail dapat dibuka kembali.
- [x] Snapshot tetap konsisten meski bobot berubah.
- [x] Hapus milik sendiri berhasil; hapus milik orang lain ditolak 403.
- [x] Batal tidak mengirim DELETE; double-click hanya mengirim satu DELETE.
- [x] Tabel dan statistik riwayat diperbarui setelah hapus tanpa reload aplikasi.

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

**API:** `GET /api/analytics/summary`, `GET /api/analytics/reports?from=&to=`, `GET /api/analytics/reports/:id`, `DELETE /api/consultations/:id`

**Fitur:**

- Kartu ringkasan: konsultasi, pelanggan, rata-rata preferensi, rekomendasi.
- Tren konsultasi 6 bulan.
- Distribusi kategori skor (sangat sesuai/sesuai/cukup/kurang).
- Tanaman teratas.
- Tabel laporan konsultasi: tanggal, pengguna, preferensi utama, anggaran, tanaman #1, skor, jumlah layak/tersaring.
- Filter periode (dari–sampai) dan reset.
- Ekspor CSV dengan BOM UTF-8 dan delimiter `;` agar rapi di Excel Indonesia.
- Kolom **AKSI** dengan tombol **Detail** ke `/admin/analitik/:id/detail` dan tombol **Hapus** yang memakai konfirmasi identik dengan riwayat pelanggan.
- Setelah hapus berhasil, baris laporan, statistik periode, `summary`, dan agregat lain dimuat ulang lewat API tanpa reload seluruh aplikasi.
- Detail laporan admin-only: identitas/waktu pelanggan, preferensi, semua alternatif, ranking/Ci, dan seluruh tahapan TOPSIS dari snapshot. Komponen perhitungan yang sama dipakai halaman detail customer.
- Snapshot tidak lengkap menampilkan pesan "Detail perhitungan tidak tersedia"; tidak ada angka perkiraan atau perhitungan ulang historis.

**Aturan:** hanya admin; laporan mengikuti filter inklusif tanggal; detail bersifat baca-saja; tombol Hapus memakai endpoint konsultasi dengan otorisasi admin dari JWT, bukan dari body.

**Acceptance:**

- [x] Summary mengembalikan statistik, tren, distribusi.
- [x] Filter periode mengembalikan baris yang sesuai.
- [x] CSV terunduh dan terbaca di Excel.
- [x] Halaman menangani data kosong dan error.
- [x] Detail laporan memakai snapshot historis dan menolak akses customer/tamu.
- [x] Admin dapat menghapus konsultasi pelanggan mana pun dari tabel laporan.
- [x] Tabel, statistik, jumlah konsultasi, dan agregat diperbarui setelah hapus tanpa reload aplikasi.

---

## Kriteria Penerimaan Lintas Modul

- [x] Semua route terdaftar di `App.jsx` dan dapat diakses.
- [x] Tidak ada tautan mati/tombol tanpa handler pada alur utama.
- [x] Semua fetch memiliki loading, empty, error, dan success state.
- [x] Semua form memvalidasi di klien dan server.
- [x] Format Rupiah/tanggal konsisten.
- [x] Navigasi admin dan pelanggan terpisah.
- [x] Build produksi berjalan dan UI test 26/26 lulus.
