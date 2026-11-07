# AGENTS.md — Kontrak Kerja AI Coding Agent (Panambas)

Dokumen ini adalah kontrak kerja untuk AI agent/developer yang melanjutkan proyek **Panambas**. Patuhi hierarki dokumen di `SOT.md` dan jangan memperluas ruang lingkup tanpa persetujuan.

---

## 1. Identitas Proyek

| Atribut | Nilai |
| --- | --- |
| Produk | Panambas — Plant Decision Lab |
| Judul | SPK Pemilihan Tanaman Hias Indoor dengan Metode TOPSIS Berbasis Website |
| Lokasi | `C:\xampp\htdocs\panambas` |
| Stack | React 18 + Vite + Tailwind CSS · Node.js + Express · MySQL/MariaDB |
| Hosting lokal | `http://localhost:4000` (frontend produksi + API) |
| Mode dev | Vite `http://localhost:5173`, API `http://localhost:4000` |
| Database | `panambas_spk` (user `panambas`) |

---

## 2. Urutan Membaca Sebelum Bekerja

1. `SOT.md` — ruang lingkup, aturan bisnis, kriteria, TOPSIS, definisi selesai.
2. `ROUTES.md` — route frontend & kontrak API.
3. `MODULE_SPEC.md` — perilaku detail 12 modul.
4. `DATA_MODEL.md` — tabel, relasi, bentuk snapshot.
5. `DESIGN_SYSTEM.md` — warna, tipografi, komponen, pola UI.
6. `IMPLEMENTATION_PLAN.md` — status aktual, perintah, bukti uji.

Jangan menebak kebutuhan yang tidak ada di dokumen. Jika konflik, `SOT.md` menang.

---

## 3. Aturan Wajib

1. **SOT-driven.** Perubahan spesifikasi → perbarui dokumen dulu, baru kode.
2. **Satu modul per iterasi.** Selesaikan, uji, laporkan, baru lanjut.
3. **Jangan memperluas scope.** Registrasi mandiri pelanggan sudah disetujui (finalisasi autentikasi); pembayaran, mobile app, ML, atau deployment cloud tetap memerlukan persetujuan eksplisit.
4. **Jangan mengklaim tanpa bukti.** Modul hanya ditandai selesai setelah build + uji API/UI relevan lulus.
5. **Data konsisten.** 8 tanaman, 8 kriteria, bobot 100%, dan snapshot harus sama di semua halaman.
6. **Reusable component.** Komponen kecil di `frontend/src/components/`; jangan duplikasi markup besar.
7. **Kompatibel mundur.** Jangan mengubah bentuk respons API yang sudah dipakai halaman lain tanpa memperbarui semua pemakai dan dokumen.
8. **Aman.** Jangan menulis kredensial nyata ke kode/dokumen; `.env` tidak di-commit. Validasi input di server, SQL parameterized.
9. **Hemat token.** Baca file yang relevan saja, gunakan pencarian, hindari menjelaskan ulang isi dokumen.
10. **Bahasa.** Antarmuka dan dokumentasi memakai Bahasa Indonesia; format Rupiah/tanggal `id-ID`.

---

## 4. Konvensi Teknis

### Backend

- ES Modules (`import`), Express 4, `mysql2/promise`.
- Route per domain di `backend/src/routes/`; logika TOPSIS di `backend/src/utils/topsis.js`.
- Semua error dikembalikan JSON `{ message, errors? }` melalui `errorHandler`.
- Autentikasi: `requireAuth` + `requireRole('admin')`. Jangan membuat mekanisme auth lain.
- Transaksi database untuk operasi multi-tabel (konsultasi, matriks).
- Query selalu parameterized (`?`), jangan interpolasi input pengguna.
- Setiap mutasi admin menulis `activity_logs` bila relevan.
- Perubahan skema → perbarui `schema.sql`, `seed.js`, dan `DATA_MODEL.md`.

### Frontend

- React function components + hooks; React Router v6.
- Semua request melalui `src/lib/api.js`; jangan memanggil `fetch` mentah di halaman.
- Label enum terpusat di `src/lib/constants.js`; format angka/tanggal di `src/lib/format.js`.
- State auth di `AuthContext`, notifikasi di `ToastContext`.
- Tailwind dengan token di `tailwind.config.js`; ikuti `DESIGN_SYSTEM.md`.
- Setiap halaman wajib punya loading, empty, error, dan success state.
- Navigasi role dipisah: menu pelanggan dan menu admin tidak boleh bercampur.
- Aksesibilitas: label form, `aria-label` untuk ikon, fokus terlihat, modal bisa ditutup Escape.
- Responsif minimal 360px; tidak boleh ada horizontal overflow.
- Animasi tidak boleh mengganggu; utamakan performa.

### Database

- MySQL/MariaDB, InnoDB, `utf8mb4`.
- Nama kolom `snake_case`; alias API `camelCase`.
- FK `ON DELETE CASCADE` untuk data turunan; jangan hapus data master tanpa memahami dampaknya.
- `seed.js` bersifat destruktif (menjalankan ulang `schema.sql`); jangan jalankan pada data yang ingin dipertahankan.

---

## 5. Perintah Standar

```powershell
# Backend
cd C:\xampp\htdocs\panambas\backend
npm install
npm run seed          # DESTRUKTIF: reset database + data demo
npm start             # API + frontend produksi di :4000
npm run dev           # watch mode

# Frontend
cd C:\xampp\htdocs\panambas\frontend
npm install
npm run dev           # Vite :5173
npm run build         # build ke dist/

# Root
.\start-panambas.bat
.\check-ui.bat
```

Jika menambah dependensi, gunakan versi yang kompatibel dengan stack saat ini dan jelaskan alasannya. Hindari dependensi yang tidak perlu.

---

## 6. Gerbang Pengujian (Definition of Done)

Sebelum menyatakan pekerjaan selesai:

1. `npm run build` (frontend) sukses tanpa error.
2. `tools/api-test.ps1` lulus semua (atau test terkait bila menambah kasus).
3. `tools/ui-test/ui-test.js` lulus tanpa error console/network.
4. Cek manual/otomatis halaman yang berubah pada desktop dan mobile.
5. Perbarui `IMPLEMENTATION_PLAN.md` bila status/ruang lingkup berubah.

Jika server belum berjalan:

```powershell
.\start-panambas.bat
```

Bila kuota AI habis di tengah iterasi:

1. Jangan menghapus/menimpa pekerjaan setengah jadi.
2. Jalankan `start-panambas.bat` lalu `check-ui.bat` untuk melihat kondisi terakhir.
3. Lanjutkan dari tabel status di `IMPLEMENTATION_PLAN.md`.

---

## 7. Format Laporan ke Pengguna

Setiap iterasi laporkan singkat:

- Modul/fitur yang dikerjakan.
- File yang diubah/ditambah.
- Hasil pengujian (API/UI/build).
- Risiko atau pekerjaan tersisa.

Jangan menulis laporan panjang yang mengulang isi dokumen SOT.

---

## 8. Larangan

- Menambah modul/fitur di luar 12 modul tanpa persetujuan.
- Menyimpan password plaintext atau mengekspos hash/JWT di UI/log.
- Menonaktifkan guard role demi mempercepat demo.
- Mengubah `dist/` secara manual (selalu lewat `npm run build`).
- Menghapus data pengguna tanpa backup.
- Mengklaim "sudah diuji" tanpa menjalankan pengujian.
