# Deployment Panambas ke Vercel — Production Readiness

Dokumen ini adalah **checklist finalisasi produksi**. Pada iterasi ini belum ada deployment, Blob store, unggahan file, pengisian nilai environment produksi, atau perubahan data lokal/cloud. Commit finalisasi menyertai hasil pemeriksaan di bawah.

Database TiDB Cloud `panambas_spk` sudah termigrasi dan terverifikasi (11 tabel, 646 baris, 37 konsultasi, 228 rekomendasi, snapshot TOPSIS identik). Detail: `TIDB_MIGRATION.md` §8.

---

## 1. Arsitektur dua project Vercel

| Komponen | Project Vercel | Root directory | Build | Output |
| --- | --- | --- | --- | --- |
| Frontend React + Vite | `panambas-web` | `frontend` | `npm run build` | `dist` |
| API Express | `panambas-api` | `backend` | (kosong / Other) | Function `api/index.js` |
| Database | TiDB Cloud `panambas_spk` | — | — | MySQL-compatible, TLS wajib |
| Gambar katalog | Vercel Blob **public** | — | — | URL publik persisten |
| Avatar pengguna | Vercel Blob **private** | — | — | Dibaca lewat endpoint backend ber-auth |

```
Browser ──> https://<web>.vercel.app
              │  fetch VITE_API_URL + /api/...
              ▼
          https://<api>.vercel.app/api/...  (Express, /api/* → api/index.js)
              │
              ├── TiDB Cloud (DB_SSL=true, CA + verifyIdentity)
              └── Vercel Blob PUBLIC (katalog) + PRIVATE (avatar via /api/uploads/avatar/:id)
```

Server lokal XAMPP tetap memakai `src/server.js` (listen + `express.static` + `/uploads`). `src/app.js` adalah API murni; `api/index.js` mengekspor app tanpa `app.listen()`.

---

## 2. Prasyarat sebelum deployment

1. Repository sudah terhubung ke akun Vercel (dua import dari repo yang sama).
2. TiDB Cloud sudah siap; **jangan** menjalankan ulang DDL/impor dan **jangan** mengubah firewall tanpa persetujuan.
3. Gmail App Password untuk OTP (bukan password akun Gmail biasa).
4. Dua Vercel Blob store sudah dibuat dan dihubungkan ke project **backend**: satu **public** untuk katalog, satu **private** untuk avatar (lihat §5).
5. `JWT_SECRET` produksi baru, acak, dan berbeda dari lokal.
6. Backup lokal tetap di `C:\panambas-backups` dan tidak diubah.

> Jangan pernah menjalankan `npm run seed`, `DROP`, `TRUNCATE`, `DELETE`, atau test yang membuat/menghapus akun pada database cloud.

---

## 3. Koneksi Vercel → TiDB Cloud (pilih sesuai paket)

### 3.1 Paket Starter (kondisi saat ini)

Endpoint yang sudah diverifikasi: `gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000`, database `panambas_spk`, user dengan prefix TiDB Cloud, CA PEM.

- Isi `DB_HOST`, `DB_PORT=4000`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=panambas_spk` di project **backend**.
- `DB_SSL=true`, `DB_SSL_REJECT_UNAUTHORIZED=true`, `DB_SSL_VERIFY_IDENTITY=true`.
- `DB_SSL_CA`: **isi dengan isi PEM CA** (bukan path) karena filesystem Vercel tidak persisten. `buildDbConfig()` mendeteksi string yang mengandung `BEGIN CERTIFICATE` sebagai PEM inline.
- `DB_POOL_LIMIT=3` (jangan 50–100; setiap instance serverless punya pool sendiri).
- Jangan menonaktifkan validasi sertifikat (`rejectUnauthorized=false` atau `verifyIdentity=false`) — kode akan menolak kombinasi `verifyIdentity=true` + `rejectUnauthorized=false`.

**Rekomendasi least-privilege (tidak diubah pada iterasi ini):** bila akun TiDB Starter Anda mengizinkan pembuatan user SQL, buat user khusus aplikasi (mis. `panambas_app`) dengan hak `SELECT, INSERT, UPDATE, DELETE` pada `panambas_spk.*` dan **tanpa** `DROP`, `ALTER`, `CREATE USER`, atau `GRANT`. Pakai user itu di `DB_USER` produksi, bukan user root. Pembuatan user/GRANT dilakukan oleh Anda lewat TiDB Cloud CLI/SQL Console setelah tinjauan; jangan menaruh perintah atau kredensialnya di source. `ti db create-db-sql-users` juga menyediakan profil `read-write`/`read-only` bila tersedia di akun Anda.

**Catatan IP allowlist:** Vercel serverless pada paket standar tidak menjamin IP egress statis. Jika TiDB Cloud mewajibkan IP allowlist, pilih salah satu opsi yang tersedia untuk paket Anda — **tanpa mengubah firewall sekarang**:

- TiDB Cloud Serverless/public endpoint dengan TLS + kebijakan akses yang sesuai (paket saat ini memakai jalur ini).
- Integrasi Marketplace TiDB ↔ Vercel bila tersedia di akun Anda.
- Private Endpoint / VPC peering (biasanya paket Dedicated) bila menggunakan Vercel dengan dukungan private networking.

### 3.2 Paket Dedicated / private networking

Gunakan private endpoint atau VPC peering sesuai region Vercel; tetap isi `DB_SSL_CA` + `verifyIdentity=true`. Jangan mencampur kredensial lokal `backend/.env` dengan environment Vercel.

### 3.3 Verifikasi koneksi (lokal, read-only)

```powershell
cd backend
npm run check:tidb-cloud                      # TLS + identitas + autentikasi
node scripts/verify-tidb-target.mjs schema    # struktur
node scripts/verify-tidb-target.mjs data      # 29/29, tidak menulis data
node scripts/smoke-cloud-backend.mjs          # baca data via src/config/db.js
```

Skrip di atas membaca `.env.tidbcloud` (gitignored), tidak mengubah `backend/.env`, dan tidak menjalankan DML.

---

## 4. Environment variable — checklist lengkap

### 4.1 Backend (Vercel project `panambas-api`) — RAHASIA

Isi di **Vercel → Project → Settings → Environment Variables → Production**. Jangan taruh di `frontend`, jangan commit, jangan kirim ke chat.

| Variabel | Wajib | Nilai/format | Catatan |
| --- | --- | --- | --- |
| `NODE_ENV` | Ya | `production` | Mengaktifkan CORS ketat + trust proxy default |
| `JWT_SECRET` | Ya | string acak ≥ 32 karakter | Buat khusus produksi; jangan pakai lokal |
| `CLIENT_ORIGIN` | Ya | `https://<web>.vercel.app` | Bisa beberapa origin, dipisah koma; tanpanya CORS lintas-origin ditolak |
| `CORS_ORIGIN` | Tidak | `https://<web>.vercel.app` | Alias `CLIENT_ORIGIN`; cukup isi salah satu, prioritas `CORS_ORIGIN` |
| `TRUST_PROXY` | Tidak | `1` / `true` / `false` | Kosong = otomatis aktif (`1`) di production; untuk `req.ip` rate limit OTP |
| `DB_HOST` | Ya | host TiDB Cloud | |
| `DB_PORT` | Ya | `4000` | |
| `DB_USER` | Ya | user TiDB Cloud | |
| `DB_PASSWORD` | Ya | rahasia | Hanya di Vercel |
| `DB_NAME` | Ya | `panambas_spk` | |
| `DB_SSL` | Ya | `true` | |
| `DB_SSL_REJECT_UNAUTHORIZED` | Ya | `true` | Jangan `false` |
| `DB_SSL_CA` | Ya | isi PEM CA | String inline; jangan path file di Vercel |
| `DB_SSL_VERIFY_IDENTITY` | Ya | `true` | Verifikasi hostname |
| `DB_POOL_LIMIT` | Disarankan | `3` | Batasi koneksi per instance |
| `STORAGE_DRIVER` | Ya | `vercel-blob` | Local tidak persisten di Vercel |
| `CATALOG_BLOB_STORE_ID` | Ya* | id store public | Dibuat Vercel saat store di-connect; dipakai SDK bersama OIDC |
| `AVATAR_BLOB_STORE_ID` | Ya* | id store privat | Dibuat Vercel saat store di-connect; dipakai SDK bersama OIDC |
| `VERCEL_OIDC_TOKEN` | Ya* | otomatis | Dikelola Vercel; **jangan** disalin atau dikirim eksplisit ke SDK |
| `CATALOG_BLOB_READ_WRITE_TOKEN` | Alternatif | token store public | Hanya bila tidak memakai OIDC (mis. lokal/CI) |
| `AVATAR_BLOB_READ_WRITE_TOKEN` | Alternatif | token store privat | Wajib berbeda dari token katalog |
| `BLOB_READ_WRITE_TOKEN` | Kompatibilitas | token store lama | Fallback katalog saja; jangan dipakai untuk avatar |
| `BLOB_CATALOG_ACCESS` | Tidak | `public` | Katalog wajib public; nilai lain ditolak (`503`) |
| `BLOB_AVATAR_ACCESS` | Tidak | `private` | Default `private`; `public` hanya untuk store lama |

\* OIDC adalah cara utama di Vercel. Bila kedua store memakai prefix berbeda, Vercel menyuntikkan `<PREFIX>_STORE_ID` untuk masing-masing dan satu `VERCEL_OIDC_TOKEN` project-level. SDK menerima `storeId` per panggilan sehingga store tidak tertukar. Jangan mengisi token statis saat OIDC tersedia — token eksplisit menang atas OIDC dan tidak punya auto-refresh.
| `MAIL_HOST` | Ya | `smtp.gmail.com` | |
| `MAIL_PORT` | Ya | `587` | `465` bila `MAIL_SECURE=true` |
| `MAIL_SECURE` | Ya | `false` | |
| `MAIL_USER` | Ya | alamat Gmail | |
| `MAIL_PASS` | Ya | App Password 16 karakter | Bukan password Gmail biasa |
| `MAIL_FROM` | Ya | `Panambas <alamat@gmail.com>` | Sesuaikan kebijakan Gmail |
| `MAIL_DEV_LOG` | Ya | `false` | Jangan aktif di produksi |
| `MAIL_DEV_DIR` | Tidak | path | Hanya dipakai dev-log; tidak perlu di Vercel |
| `OTP_TTL_MINUTES` | Tidak | `10` | Kode membatasi 5–10 menit |
| `OTP_MAX_ATTEMPTS` | Tidak | `5` | Kode membatasi 3–10 |
| `PORT` | Jangan diisi | — | Diabaikan Vercel; hanya lokal |

Rate limit OTP lain sudah tetap di kode: cooldown 60 detik/user, maks 5 email/15 menit, maks 20 IP/15 menit (mengandalkan `req.ip` dari trust proxy).

### 4.2 Frontend (Vercel project `panambas-web`) — PUBLIK

| Variabel | Nilai | Catatan |
| --- | --- | --- |
| `VITE_API_URL` | `https://<api>.vercel.app` | Tanpa `/` di akhir; nama kanonik |
| `VITE_API_BASE_URL` | (kosong) | Nama lama, masih didukung untuk kompatibilitas mundur |

Semua `VITE_*` tertanam di bundle browser. **Dilarang** memasukkan DB password, `JWT_SECRET`, `BLOB_READ_WRITE_TOKEN`, atau `MAIL_PASS` di sini. Kosongkan `VITE_API_URL` hanya bila frontend dan API benar-benar satu origin.

### 4.3 Vercel Blob store

Tidak ada variabel frontend untuk Blob. Kedua store dihubungkan **hanya** ke project backend. Vercel menyuntikkan id store/token ke environment backend; backend memilih kredensial per jenis gambar lewat `blobCredentials(kind)`. Frontend tidak pernah menerima URL Blob privat — ia hanya menerima jalur `/api/uploads/avatar/<userId>` dan memuatnya dengan `fetch` ber-bearer token di komponen `Avatar`.

### 4.4 Checklist variabel manual setelah dua store terhubung

Centang setelah kedua store dibuat dan dihubungkan, lalu isi nilai yang belum otomatis:

- [ ] `STORAGE_DRIVER=vercel-blob` di project **backend** (Production, dan Preview bila dipakai).
- [ ] `CATALOG_BLOB_STORE_ID` terisi otomatis dari store **public** dengan prefix `CATALOG_BLOB_`.
- [ ] `AVATAR_BLOB_STORE_ID` terisi otomatis dari store **private** dengan prefix `AVATAR_BLOB_`, dan **berbeda** dari `CATALOG_BLOB_STORE_ID`.
- [ ] `VERCEL_OIDC_TOKEN` tersedia otomatis (jangan dibuat manual, jangan disalin, jangan dikirim ke SDK sebagai opsi).
- [ ] `BLOB_CATALOG_ACCESS=public` dan `BLOB_AVATAR_ACCESS=private` (boleh dikosongkan karena sudah menjadi default).
- [ ] **Jangan** mengisi `CATALOG_BLOB_READ_WRITE_TOKEN` / `AVATAR_BLOB_READ_WRITE_TOKEN` / `BLOB_READ_WRITE_TOKEN` di Vercel selama OIDC aktif; token statis hanya untuk lokal/CI tanpa OIDC.
- [ ] `NODE_ENV=production`, `JWT_SECRET` baru, `CLIENT_ORIGIN` = origin frontend produksi.
- [ ] `DB_*` (termasuk `DB_SSL_CA` sebagai PEM inline) dan `MAIL_*` (App Password, `MAIL_DEV_LOG=false`).
- [ ] Frontend: `VITE_API_URL=https://<api>.vercel.app`; **tidak ada** variabel `VITE_*` yang memuat rahasia.

Jalankan `npm run audit:vercel-env` di backend untuk memverifikasi **nama** variabel tanpa menampilkan nilainya.

---

## 5. Membuat dua Blob store (belum dilakukan)

> Bagian ini adalah **prosedur untuk dieksekusi oleh Anda di dashboard**. Belum ada store yang dibuat pada iterasi ini.

### 5.1 Store PUBLIC — katalog tanaman

1. Vercel Dashboard → **Storage** → **Create Database/Store** → **Blob**.
2. Nama: mis. `panambas-catalog`. Pilih **Access: Public**, region terdekat, lalu **Create**.
3. Pada langkah koneksi, pilih project **backend** (`panambas-api`), environment **Production** (dan Preview bila diperlukan).
4. Isi **Custom Environment Variable Prefix** dengan `CATALOG_BLOB_`. Vercel menyuntikkan `CATALOG_BLOB_STORE_ID` (dan `CATALOG_BLOB_READ_WRITE_TOKEN` hanya bila opsi token dicentang).
5. **Jangan** mencentang opsi token read-write di Vercel untuk koneksi ini saat OIDC aktif. Kode backend membaca `CATALOG_BLOB_STORE_ID` + `VERCEL_OIDC_TOKEN` dan mengirim hanya `storeId` ke SDK.
6. Setelah terhubung, cek di Settings → Environment Variables project backend bahwa `CATALOG_BLOB_STORE_ID` muncul dengan prefix tersebut.

### 5.2 Store PRIVATE — avatar pengguna

1. Ulangi pembuatan Blob store, nama mis. `panambas-avatars`, **Access: Private**.
2. Hubungkan ke project **backend yang sama** (`panambas-api`) dengan prefix `AVATAR_BLOB_`.
3. Vercel menyuntikkan `AVATAR_BLOB_STORE_ID`. Pastikan nilainya **berbeda** dari `CATALOG_BLOB_STORE_ID` dan token statis tidak diisi saat OIDC aktif.
4. Akses store (public/private) **tidak bisa diubah setelah dibuat** — periksa kembali sebelum **Create**.
5. Avatar privat tidak pernah disajikan langsung: backend membaca lewat `get(..., { access: 'private', storeId })` dan endpoint `/api/uploads/avatar[/:userId]` melakukan authZ.

### 5.2b Ringkasan prefix yang dibaca kode

| Store | Akses | Prefix env Vercel | Variabel yang dipakai backend |
| --- | --- | --- | --- |
| Katalog | Public | `CATALOG_BLOB_` | `CATALOG_BLOB_STORE_ID` (+ OIDC); fallback lokal/CI: `CATALOG_BLOB_READ_WRITE_TOKEN` atau `BLOB_READ_WRITE_TOKEN` |
| Avatar | Private | `AVATAR_BLOB_` | `AVATAR_BLOB_STORE_ID` (+ OIDC); fallback lokal/CI: `AVATAR_BLOB_READ_WRITE_TOKEN` |

`BLOB_STORE_ID` (tanpa prefix) hanya kompatibilitas untuk katalog pada store lama tunggal dan **diabaikan** bila store avatar terhubung. Prefix `<STORE>_VERCEL_OIDC_TOKEN` bukan mekanisme utama; SDK otomatis memakai `VERCEL_OIDC_TOKEN` project-level.

### 5.3 Keputusan akses dan endpoint avatar

`@vercel/blob` sudah di-upgrade ke **2.9.0** (minimal 2.3 untuk private storage), jadi `access: 'private'` didukung.

- `POST /api/uploads/avatar` menyimpan ke store privat dengan pathname `avatars/<nama-acak>`.
- Database menyimpan URL privat sebagai referensi internal. `publicUser()` menerjemahkannya menjadi `/api/uploads/avatar/<userId>`; **URL privat tidak pernah dikembalikan ke browser**.
- `GET /api/uploads/avatar` (self) dan `GET /api/uploads/avatar/:userId` (self atau admin) memeriksa JWT + otorisasi, lalu `get(..., { access: 'private' })` dan mengalirkan bytes dengan header `Content-Type`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-cache`, serta `ETag` (mendukung `If-None-Match` → 304).
- Komponen `Avatar` memuat jalur proxy tersebut lewat `fetch` dengan header `Authorization`, lalu membuat object URL. `<img>` tidak dapat mengirim bearer token, sehingga pendekatan ini diperlukan.
- Upload/ganti/hapus avatar tetap memakai endpoint lama; file lama dihapus dari store yang sesuai setelah database diperbarui.
- Fallback lokal (`STORAGE_DRIVER=local`) tidak berubah dan masih memakai `/uploads/...`.

### 5.3b Cara memeriksa OIDC dan storeId

Tanpa membuka/menyalin nilai rahasia:

1. Vercel → project **backend** → **Settings → Environment Variables** → Production. Pastikan `CATALOG_BLOB_STORE_ID` dan `AVATAR_BLOB_STORE_ID` ada, keduanya berbeda, dan `VERCEL_OIDC_TOKEN` tidak ditambahkan manual (nilainya dikelola Vercel). Pastikan tidak ada token read-write statis aktif.
2. Vercel → **Storage** → masing-masing store → **Connected Projects**: katalog dan avatar harus terhubung ke `panambas-api`, bukan ke frontend.
3. Di mesin dengan env backend yang sama (nilai disuntikkan CI, tidak dicetak), jalankan:
   ```powershell
   cd backend
   npm run test:storage        # 41/41: storeId katalog/avatar, tanpa token eksplisit saat OIDC
   npm run audit:vercel-env    # 77/77: nama variabel sesuai kontrak, rahasia tidak ke frontend
   ```
4. Bila ragu, gunakan Vercel CLI `vercel env ls` hanya untuk melihat **nama** variabel; jangan menjalankan `vercel env pull` di mesin bersama karena akan menulis nilai rahasia ke `.env`.
5. Kode tidak menyediakan endpoint yang menampilkan `storeId`/token. Jangan menambah endpoint debug produksi untuk keperluan ini.

### 5.4 Verifikasi tanpa membuat store

```powershell
cd backend
npm run test:storage          # 41/41: storeId per store, tanpa token OIDC eksplisit, masking URL privat
node scripts/migrate-images-to-blob.mjs                  # DRY RUN katalog
node scripts/migrate-images-to-blob.mjs --prefix=avatars # DRY RUN avatar privat
```

### 5.5 Prosedur migrasi gambar lokal (manual, tanpa hapus file)

Audit cloud read-only (sudah dijalankan, tanpa perubahan data):

```powershell
cd backend
node scripts/audit-image-references.mjs
```

Hasil audit: `plants` 1 referensi `/uploads/...` (id 14, `ssss`), `users` 0 referensi `/uploads/...` (4 avatar null), `consultations` 0 referensi. File asli masih ada di `backend/uploads/img-1794023323076-756575.jpg` (27.282 byte) dan sengaja dipertahankan.

Referensi lama di database berbentuk `/uploads/...` tidak akan tersedia di Vercel. UI sudah memiliki fallback placeholder, jadi data tanaman tidak perlu diubah sekarang.

```powershell
cd backend
node scripts/migrate-images-to-blob.mjs                          # DRY RUN: katalog/public
node scripts/migrate-images-to-blob.mjs --prefix=avatars          # DRY RUN: avatar/private
node scripts/migrate-images-to-blob.mjs --file=nama.jpg            # periksa satu berkas
node scripts/migrate-images-to-blob.mjs --apply --prefix=catalog   # HANYA setelah disetujui
```

- Default selalu **DRY RUN**; `--apply` eksplisit dan memerlukan kredensial store sesuai `kind`.
- `--apply` mengunggah file satu per satu lalu mencetak peta `{ "/uploads/nama-lama": "https://...blob..." }`. Untuk avatar, URL privat ini adalah referensi database internal dan **jangan** dikirim ke browser.
- Skrip **tidak** menghapus file lokal, **tidak** menulis database, dan **tidak** mengubah path tanaman yang sudah ada.
- Setelah peta ditinjau, admin memperbarui referensi secara manual (mis. `UPDATE plants SET image = ... WHERE id = 14`) pada jendela yang disetujui, lalu memverifikasi tampilan. Jangan menjalankan pembaruan ini pada iterasi produksi-readiness ini.

---

## 6. Langkah deployment (dua project)

### 6.1 Backend

1. Vercel → **Add New... → Project** → pilih repository → **Root Directory: `backend`**.
2. Framework preset **Other**; build command kosong; output directory kosong.
3. `backend/vercel.json` mengarahkan `/(.*)` ke `api/index.js` (`maxDuration` 30, memory 1024 MB), sehingga `GET /` dan seluruh `/api/*` masuk ke Express app yang sama.
4. Isi semua variabel §4.1 pada **Production** (dan Preview bila diperlukan).
5. Deploy. Uji `GET https://<api>.vercel.app/api/health` → `{"status":"ok","database":"connected","db":"connected",...}`; `GET https://<api>.vercel.app/` mengembalikan payload yang sama.
6. Uji `GET /api/plants` dan `GET /api/criteria` (baca saja) sebelum mengarahkan frontend.

### 6.2 Frontend

1. Vercel → **Add New... → Project** → repository sama → **Root Directory: `frontend`**.
2. Framework **Vite** terdeteksi; build `npm run build`; output `dist` (sudah ada di `frontend/vercel.json`).
3. Isi `VITE_API_URL=https://<api>.vercel.app` pada **Production**.
4. Deploy. `frontend/vercel.json` melakukan rewrite `/(.*)` → `/index.html` sehingga refresh rute `/app/...` tidak 404.
5. Kembali ke backend, perbarui `CLIENT_ORIGIN` dengan URL frontend produksi (dan URL preview bila dipakai), lalu **redeploy backend**.
6. Uji login admin & pelanggan, registrasi pelanggan, lupa password/OTP, upload–ganti–hapus avatar, katalog tanaman (public), konsultasi + detail TOPSIS, riwayat, dan cek Console browser tanpa error CORS/network.
7. Khusus avatar privat: buka halaman profil, pastikan foto tampil setelah login; logout lalu cek bahwa `GET /api/uploads/avatar/<id>` tanpa token menghasilkan `401`, dan akun biasa yang meminta avatar akun lain mendapat `403`. Pastikan response API tidak mengandung string `.private.blob.vercel-storage.com`.

### 6.3 Catatan penting

- Jangan pakai `*` untuk `CORS_ORIGIN` / `CLIENT_ORIGIN`.
- Unggahan gambar wajib memakai `STORAGE_DRIVER=vercel-blob`. Bila tidak dikonfigurasi di Vercel, `POST /api/uploads` ditolak dengan `503` dan pesan eksplisit (filesystem serverless bersifat read-only).
- Build frontend tidak memuat kredensial backend; audit bundle dengan mencari `localhost`, `127.0.0.1`, dan nama variabel rahasia.
- `maxDuration` 30 detik cukup untuk OTP/SMTP; bila SMTP lambat, pertimbangkan penyesuaian terpisah.

### 6.4 Pengujian setelah deployment

**Urutan wajib:** backend terlebih dahulu, lalu frontend, lalu perbarui `CLIENT_ORIGIN` dan redeploy backend (§6.1–6.2). Jangan deploy frontend sebelum `/api/health` backend lulus.

1. Backend: `GET https://<api>.vercel.app/api/health` → `200` dengan `database: "connected"` dan `db: "connected"`; `GET /` → payload health yang sama; `GET /api/plants` dan `/api/criteria` → `200` dengan 8 kriteria/100%.
2. CORS: dari origin frontend produksi, request `/api/health` harus memiliki header `Access-Control-Allow-Origin` yang sesuai; origin asing tidak boleh memilikinya (lihat `npm run test:production` untuk simulasi lokal).
3. Frontend: buka `https://<web>.vercel.app`, login admin & pelanggan, refresh `/app/katalog`, `/app/hasil/:id`, dan `/admin/analitik` — SPA rewrite harus menahan refresh tanpa 404.
4. Katalog: kartu tanaman menampil foto public store (yang sudah dimigrasikan). Referensi `/uploads/...` yang belum dimigrasikan sengaja menampilkan placeholder.
5. Avatar: unggah/ganti/hapus foto profil lalu refresh. Periksa `GET /api/uploads/avatar/<id>` tanpa token → `401`; akun biasa yang meminta avatar akun lain → `403`. Response API tidak boleh mengandung `.private.blob.vercel-storage.com`.
6. OTP: lupa password dengan Gmail App Password nyata; `MAIL_DEV_LOG` harus `false`. Jangan menjalankan tes yang menghapus akun produksi.
7. Konsultasi + detail TOPSIS: jalankan satu alur uji pada akun QA khusus, cococokkan angka ranking/snapshot, lalu hapus akun QA sesuai prosedur yang disetujui (jangan menyentuh akun pelanggan nyata).
8. Console browser: tidak ada error CORS/network. Jalankan ulang `npm run audit:vercel-env` dan `npm run test:bundle` pada commit yang di-deploy.
9. Catat URL deployment, tanggal, dan hasil pemeriksaan di `IMPLEMENTATION_PLAN.md`. Rollback memakai §9 bila ada kegagalan.

---

## 7. Email, autentikasi, dan rate limiting

- Buat `JWT_SECRET` produksi baru (mis. 32 byte acak → hex). Simpan hanya di Vercel.
- Gmail: aktifkan 2FA → App Password → isi `MAIL_PASS`. Jangan pernah memakai password akun.
- `GET /api/mail/health` (admin) dan `npm run check:smtp` menampilkan status tanpa membocorkan kredensial; jalankan setelah environment terisi.
- OTP: 6 digit via `crypto.randomInt`, hash bcrypt, sekali pakai, TTL 5–10 menit, batas percobaan, cooldown, batas email/IP. Respons `forgot-password` sengaja generik.
- Registrasi pelanggan mandiri aktif; registrasi admin publik tidak diizinkan. Guard role tidak dinonaktifkan.
- Login admin/customer memakai endpoint yang sama (`/api/auth/login`); token JWT memuat `tokenVersion` sehingga perubahan password mencabut sesi lama.

---

## 8. Testing yang sudah dijalankan (tanpa deployment)

- Backend: `npm audit` dan `npm audit --omit=dev` → **0 temuan** (`@vercel/blob 2.9.0`, `nodemailer 10.6.0`, override `zod ^4.6.6`).
- Frontend: `npm audit` sebelum patch 4 temuan (Vite high, esbuild moderate, React Router 2 moderate); sesudah patch **2 moderate** (React Router saja, lihat §11). `npm audit --omit=dev` juga 2 moderate.
- Versi terpasang setelah patch: Vite **6.4.6**, esbuild **0.25.12**, `@vitejs/plugin-react` **4.7.0**, `react-router-dom` **6.30.6**.
- `npm run build` frontend sukses: **2020 modul** (Vite 6.4.6). `node --check` seluruh file `.js`/`.mjs` backend sukses.
- `npm run test:topsis` **36/36**, `npm run test:snapshot` **479/479**, `npm run test:mailer` **10/10**, `npm run test:storage` **41/41** (termasuk 22 kasus isolasi dua store).
- `npm run test:production` simulasi API/CORS produksi **8/8** (x-powered-by, trust proxy, ACAO allow/deny, preflight 204, 404 JSON, tanpa kebocoran rahasia).
- `npm run audit:vercel-env` **77/77** (nama env sesuai kontrak; rahasia tidak dikirim ke frontend). `npm run test:bundle` **bersih** (15 file `dist`, tanpa localhost/rahasia/URL Blob privat).
- Audit cloud read-only `node scripts/audit-image-references.mjs` **exit 0**: 1 referensi `/uploads/...` di `plants` (id 14), 0 di `users`, 0 di `consultations`, 4 avatar null.
- Dry-run migrasi gambar untuk `catalog` dan `avatars` sukses; tidak ada unggahan/perubahan database.
- Tidak ada test yang membuat/menghapus akun atau menulis data cloud (`test:auth`, `test:gmail`, UI test dilewati). `test:mailer` hanya menguji template/status tanpa SMTP nyata.

---

## 9. Rollback

1. Vercel → **Deployments** → **Instant Rollback** ke deployment sebelumnya.
2. Jangan menghapus tabel/kolom atau data cloud. Database cloud sudah termigrasi dan dibiarkan sebagai cadangan.
3. Bila perlu kembali ke XAMPP, arahkan env backend ke database lokal; tidak ada penghapusan data cloud.

---

## 10. Status iterasi

- ✅ `@vercel/blob` 2.9.0 + private avatar: dua store terpisah lewat prefix, OIDC otomatis, endpoint proxy ber-auth, masking URL privat, fallback lokal tetap ada.
- ✅ Audit OIDC/storeId: `test:storage` **41/41** membuktikan operasi katalog tidak masuk store avatar dan sebaliknya; token statis tidak dikirim saat OIDC tersedia.
- ✅ Dependency: backend 0 temuan; frontend Vite 6.4.6 + esbuild 0.25.12, sisa 2 moderate React Router (§11).
- ✅ Env checklist, cara membuat/menghubungkan dua store, pemeriksaan OIDC/storeId, urutan deploy backend → frontend, dan pengujian pasca-deploy terdokumentasi.
- ✅ Regressi: build, `node --check`, TOPSIS, snapshot, storage, mailer, simulasi produksi, audit env, audit bundle — seluruhnya lulus.
- ✅ Migrasi TiDB selesai dan terverifikasi (lihat `TIDB_MIGRATION.md`); **tidak dijalankan ulang**.
- ⏳ **Belum dilakukan:** deployment, pembuatan dua Blob store, unggahan gambar, perubahan data database, perubahan firewall TiDB, pengisian nilai environment produksi, dan pengujian email nyata. Semua memerlukan eksekusi manual di dashboard Vercel/TiDB.

---

## 11. Temuan `npm audit` frontend yang sengaja tidak di-upgrade

Setelah patch, `npm audit` frontend exit 1 dengan **2 temuan moderat**, keduanya pada React Router 6. Advisori Vite/esbuild November 2026 sudah tertutup oleh Vite 6.4.6.

| Package | Severity | Direct | Produksi/dev | Status | Alasan residual |
| --- | --- | --- | --- | --- | --- |
| `vite` | high | ya | dev-only | **Teratasi**: `5.4.21 → 6.4.6` | 6.4.6 di atas batas terdampak `<=6.4.3`; plugin React 4.7.0 mendeklarasikan peer `^6.0.0`. Tidak lompat ke Vite 7/8. |
| `esbuild` | moderate | tidak | dev-only | **Teratasi**: `0.21.5 → 0.25.12` | Datang dari Vite 6 (`^0.25.0`), di atas batas `<=0.24.2`. |
| `react-router-dom` | moderate | ya | runtime browser | **Residual** di 6.30.6 | Perbaikan resmi hanya `7.18.6` (major 7, dilarang ruang lingkup). Aplikasi tidak memakai SSR; seluruh navigasi memakai path internal tetap (`/login`, `/app`, `/admin`, id numerik), sehingga vektor open redirect/SSR tidak dapat dipicu input pengguna. |
| `react-router` | moderate | tidak | runtime browser | **Residual** (transitif) | Sama seperti di atas; akan hilang bila `react-router-dom` 7 diizinkan. |

Tidak ada `npm audit fix --force` yang dijalankan dan tidak ada dependency lain yang diubah. Pekerjaan lanjutan yang memerlukan persetujuan terpisah: upgrade React Router 7 dengan regression test UI penuh.
