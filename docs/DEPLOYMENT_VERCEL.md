# Deployment Panambas ke Vercel

Dokumen ini menjelaskan persiapan deployment **frontend** dan **backend** Panambas ke Vercel.
Deployment sebenarnya belum dilakukan pada iterasi ini karena kredensial database produksi,
Vercel Blob, dan SMTP Gmail belum tersedia. Semua langkah di bawah disiapkan agar dapat
dijalankan tanpa mengubah perilaku lokal.

---

## 1. Arsitektur yang disarankan

| Komponen | Project Vercel | Root directory | Output |
| --- | --- | --- | --- |
| Frontend React + Vite | `panambas-web` | `frontend` | `dist` (static) |
| API Express | `panambas-api` | `backend` | Vercel Function `api/index.js` |
| Database | MySQL/MariaDB eksternal | — | TLS wajib |
| Foto pengguna | Vercel Blob | — | URL publik persisten |

Backend lokal tetap memakai `src/server.js` dan menyajikan `frontend/dist` seperti biasa.
Vercel memakai `src/app.js` melalui `api/index.js`, tanpa `app.listen()` dan tanpa
`express.static()` untuk frontend.

```
Browser ──> panambas-web.vercel.app (static)
              │ fetch VITE_API_BASE_URL + /api/...
              ▼
         panambas-api.vercel.app/api/... (Express)
              │
              ├── MySQL eksternal (TLS)
              └── Vercel Blob (foto)
```

---

## 2. Prasyarat

1. Repository sudah di-push ke GitHub/GitLab yang terhubung ke Vercel.
2. Database MySQL/MariaDB produksi dapat diakses dari internet (mis. Aiven, Railway,
   PlanetScale, atau VPS dengan firewall yang benar).
3. Akun Vercel dan akses ke dashboard environment variables.
4. Gmail App Password untuk pengiriman OTP (bukan password Gmail biasa).
5. Salinan cadangan database terbaru.

> Jangan menjalankan `npm run seed` di produksi. Seed bersifat destruktif.

---

## 3. Database produksi

### 3.1 Buat database dan user terbatas

Buat database `panambas_spk` dan user aplikasi yang hanya memiliki hak `SELECT, INSERT,
UPDATE, DELETE` pada database tersebut. Jangan memakai user `root`.

### 3.2 Pulihkan data yang ada

Pulihkan cadangan dari lingkungan lokal/Staging:

```powershell
mysql -h HOST_PRODUKSI -u USER -p panambas_spk < backups\panambas_spk-YYYYMMDD-HHMMSS.sql
```

Jika memulai database kosong, jalankan `schema.sql` **hanya** pada database baru, lalu isi
data master melalui aplikasi/admin. Jangan menjalankan `seed.js` pada data yang ingin
dipertahankan.

### 3.3 Jalankan migrasi aditif

Dari folder `backend`, arahkan environment ke database produksi lalu:

```powershell
npm run migrate
```

Runner `src/db/migrate.js` hanya menerapkan file `.sql` yang belum tercatat di
`schema_migrations`, tidak pernah menurunkan skema, dan tidak menghapus data.

### 3.4 Verifikasi jumlah data

Sebelum dan sesudah migrasi, catat jumlah baris tabel utama:

```sql
SELECT 'plants' AS tabel, COUNT(*) FROM plants
UNION ALL SELECT 'criteria', COUNT(*) FROM criteria
UNION ALL SELECT 'plant_scores', COUNT(*) FROM plant_scores
UNION ALL SELECT 'consultations', COUNT(*) FROM consultations
UNION ALL SELECT 'recommendations', COUNT(*) FROM recommendations
UNION ALL SELECT 'users', COUNT(*) FROM users;
```

Angka harus sama sebelum dan sesudah migrasi. Perbedaan hanya boleh terjadi pada tabel baru
`password_reset_otps` dan `password_reset_tokens` yang mulai kosong.

---

## 4. Deploy backend (Vercel Function)

1. **Add New Project** → pilih repository → **Root Directory** `backend`.
2. Framework preset: **Other**. Build command boleh kosong; Vercel mendeteksi
   `api/index.js` sebagai function.
3. File `backend/vercel.json` sudah mengarahkan `/api/*` ke `api/index.js` dan memberi
   batas durasi 30 detik.
4. Tambahkan environment variables berikut pada **Production** (dan Preview bila perlu):

| Variabel | Contoh | Catatan |
| --- | --- | --- |
| `NODE_ENV` | `production` | Wajib |
| `JWT_SECRET` | string acak ≥ 32 karakter | Jangan pernah di frontend |
| `DB_HOST` | `mysql.example.com` | Host database eksternal |
| `DB_PORT` | `3306` | Sesuaikan penyedia |
| `DB_USER` | `panambas_app` | User terbatas |
| `DB_PASSWORD` | rahasia | Simpan hanya di Vercel |
| `DB_NAME` | `panambas_spk` | |
| `DB_SSL` | `true` | Wajib untuk database publik |
| `DB_SSL_REJECT_UNAUTHORIZED` | `true` | Jangan dimatikan di produksi |
| `DB_POOL_LIMIT` | `3` | Serverless: jaga kuota koneksi |
| `CLIENT_ORIGIN` | `https://panambas-web.vercel.app` | Pisahkan koma untuk beberapa origin |
| `STORAGE_DRIVER` | `vercel-blob` | Foto pengguna |
| `BLOB_READ_WRITE_TOKEN` | token Vercel Blob | Dibuat dari dashboard Storage |
| `MAIL_HOST` | `smtp.gmail.com` | |
| `MAIL_PORT` | `587` | |
| `MAIL_SECURE` | `false` | `true` untuk port 465 |
| `MAIL_USER` | `akun@gmail.com` | |
| `MAIL_PASS` | App Password 16 karakter | Bukan password Gmail |
| `MAIL_FROM` | `Panambas <akun@gmail.com>` | Harus sesuai kebijakan Gmail |
| `MAIL_DEV_LOG` | `false` | Jangan `true` di produksi |
| `OTP_TTL_MINUTES` | `10` | 5–10 menit |
| `OTP_MAX_ATTEMPTS` | `5` | |

5. Deploy, lalu uji `https://<api>.vercel.app/api/health`. Respons harus
   `{"status":"ok","database":"connected"}`.

### Catatan serverless

- `src/config/db.js` memakai connection pool dengan `DB_POOL_LIMIT`. Jangan mengisi 50–100
  pada Vercel karena setiap instance function dapat membuka pool sendiri.
- `src/app.js` tidak memanggil `app.listen()`.
- Frontend **tidak** disajikan oleh function API di Vercel.

---

## 5. Deploy frontend

1. **Add New Project** → repository yang sama → **Root Directory** `frontend`.
2. Framework preset: **Vite**; build `npm run build`; output `dist`.
3. Tambahkan environment variable **Production**:

| Variabel | Nilai |
| --- | --- |
| `VITE_API_BASE_URL` | `https://<api>.vercel.app` (tanpa `/` di akhir) |

4. Deploy. `frontend/vercel.json` menangani rewrite SPA agar `/app/...` tidak 404.
5. Buka aplikasi, login, lalu pastikan request menuju `https://<api>.vercel.app/api/...`.
6. Perbarui `CLIENT_ORIGIN` di backend dengan URL frontend produksi, lalu redeploy backend.

`VITE_*` tertanam di bundle dan **tidak boleh** berisi rahasia apa pun.

### Preview deployment

URL preview memiliki origin berbeda. Pilihan aman:

- tambahkan URL preview yang dipakai ke `CLIENT_ORIGIN` (dipisah koma), atau
- lakukan pengujian preview dengan `CLIENT_ORIGIN` sementara yang eksplisit.

Jangan memakai `*` pada CORS produksi.

---

## 6. Foto profil dan unggahan

- `STORAGE_DRIVER=local` hanya untuk lokal. Filesystem Vercel tidak persisten.
- Produksi wajib `STORAGE_DRIVER=vercel-blob` + `BLOB_READ_WRITE_TOKEN`.
- Foto lama dihapus **setelah** referensi database berhasil diperbarui.
- URL Blob bersifat absolut sehingga tetap dapat dimuat setelah logout/login dan lintas
  domain.
- Foto lama yang tersimpan di `backend/uploads` harus dimigrasikan manual ke Blob atau
  object storage lain sebelum produksi; database hanya menyimpan referensi
  `/uploads/...` untuk data lama.

Validasi unggahan: JPEG/PNG/WebP berdasarkan signature file, maksimal 2 MB, nama file acak,
dan penolakan path traversal.

---

## 7. Email OTP

- Atur `MAIL_HOST`, `MAIL_PORT`, `MAIL_SECURE`, `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM`.
- Gunakan **Gmail App Password**, bukan password akun.
- OTP 6 digit dibuat dengan `crypto.randomInt`, disimpan sebagai hash bcrypt, berlaku
  5–10 menit, sekali pakai, dengan batas percobaan dan cooldown.
- Respons API tidak pernah memuat OTP. Log produksi tidak menulis OTP.
- `MAIL_DEV_LOG=true` hanya untuk lokal dan menulis ke `backend/logs/mail-dev.log`.
- Pengiriman email nyata **belum diuji** pada iterasi ini karena kredensial SMTP belum
  tersedia. Uji manual setelah environment diisi.

---

## 8. Checklist verifikasi setelah deploy

- [ ] `GET /api/health` → database connected.
- [ ] Login admin dan pelanggan berhasil.
- [ ] Ganti password dengan password sebelumnya yang benar → berhasil; sesi lain 401.
- [ ] Unggah foto profil → URL Blob tampil di navbar, dashboard, dan profil.
- [ ] Ganti foto → foto lama terhapus; hapus foto → avatar kembali ke inisial.
- [ ] Logout lalu login kembali → foto tetap tampil.
- [ ] Lupa password → email OTP benar-benar diterima.
- [ ] OTP salah/kedaluwarsa/dipakai dua kali ditolak.
- [ ] Reset password → login dengan password baru berhasil.
- [ ] Konsultasi baru → halaman detail TOPSIS menampilkan 7 tahap dan angka konsisten.
- [ ] Riwayat konsultasi lama tetap dapat membuka detail (fallback snapshot).
- [ ] Tidak ada error CORS/console di browser.
- [ ] Tidak ada rahasia pada bundle frontend atau log.

---

## 9. Rollback

1. Gunakan **Instant Rollback** Vercel ke deployment sebelumnya.
2. Kembalikan database dari cadangan bila migrasi bermasalah. Migrasi yang disediakan
   bersifat aditif sehingga rollback aplikasi biasanya cukup.
3. Jangan menghapus tabel/kolom baru sebelum memastikan tidak ada data yang dibutuhkan.

---

## 10. Status iterasi

- Konfigurasi Vercel, pemisahan `app.js`/`server.js`, entry point serverless, dan dokumentasi
  environment sudah disiapkan.
- **Belum ada deployment nyata** dan belum ada URL produksi yang dapat diklaim.
- SMTP Gmail dan Vercel Blob belum diuji dengan kredensial nyata.
