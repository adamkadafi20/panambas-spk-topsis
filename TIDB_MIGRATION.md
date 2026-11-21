# Prosedur Backup & Migrasi Data — XAMPP MySQL/MariaDB ke TiDB Cloud Starter

Status: **migrasi selesai dan terverifikasi pada 20 November 2026**. Dokumen ini tetap dipertahankan sebagai runbook; **jangan menjalankan ulang** DDL, impor, atau sinkronisasi `AUTO_INCREMENT` pada target yang sudah berisi data. Tidak ada `seed.js`, `DROP`, `TRUNCATE`, reset, atau penghapusan data yang dilakukan.

## 0. Prinsip

| Aturan | Detail |
| --- | --- |
| DDL dulu, data kemudian | DDL create-only lolos audit sebelum satu baris pun dipindah. |
| Additive only | Tidak ada `DROP`/`TRUNCATE`/`DELETE` pada tabel mana pun. |
| Data wajib utuh | `users`, `plants` (termasuk **ID 14**), `consultations`, `recommendations`, beserta tabel turunan harus sama jumlahnya sebelum dan sesudah. |
| Kredensial rahasia | Jangan tulis password ke dokumen/kode. Pakai `--defaults-extra-file` (file lokal, gitignored) atau input interaktif. |
| Lokal tetap development | `backend/.env` dan konfigurasi XAMPP tidak diubah. Cloud memakai `backend/.env.tidbcloud`. |

## 1. Pra-syarat (sudah dilakukan pada iterasi ini)

1. Koneksi TLS cloud lolos: `cd backend && npm run check:tidb-cloud`.
2. Database ada: `npm run prepare:tidb-cloud-db` hanya menjalankan `CREATE DATABASE IF NOT EXISTS`.
3. DDL create-only siap: `backend/src/db/schema-tidb.sql` (11 tabel, tanpa pernyataan destruktif/DML).
4. Audit lolos: `npm run audit:tidb-schema` (lokal, 35/35) dan `npm run audit:tidb-schema -- --cloud` (10/10).
5. Dry-run aman: `npm run apply:tidb-ddl` → tidak ada DDL yang dijalankan.

## 2. Backup lokal (jalankan sebelum apa pun)

Dari folder `backend`, dengan file opsi kredensial lokal yang hanya ada di mesin Anda:

```powershell
mysqldump --defaults-extra-file=.<file-opsi-lokal> `
  --single-transaction --quick --hex-blob --skip-add-locks `
  --default-character-set=utf8mb4 `
  panambas_spk users plants criteria plant_scores consultations `
  recommendations favorites password_reset_otps password_reset_tokens `
  activity_logs schema_migrations > backup-panambas-data.sql
```

Simpan juga salinan struktur lengkap sebagai cadangan darurat:

```powershell
mysqldump --defaults-extra-file=.<file-opsi-lokal> `
  --single-transaction --skip-triggers --default-character-set=utf8mb4 `
  panambas_spk > backup-panambas-full.sql
```

**Verifikasi backup** — pastikan file data-only tidak mengandung pernyataan berbahaya:

```powershell
Select-String -Path backup-panambas-data.sql -Pattern 'DROP|TRUNCATE|ALTER|DELETE FROM'
```

Hasil harus kosong. Lalu catat angka baseline dari database lokal (contoh):

```sql
SELECT
  (SELECT COUNT(*) FROM users) AS users,
  (SELECT COUNT(*) FROM plants) AS plants,
  (SELECT COUNT(*) FROM plants WHERE id = 14) AS plant_14,
  (SELECT COUNT(*) FROM consultations) AS consultations,
  (SELECT COUNT(*) FROM recommendations) AS recommendations;
```

Simpan hasilnya; ini dipakai sebagai acceptance criteria pasca-migrasi.

## 3. Terapkan DDL ke cloud ✅ SUDAH DIJALANKAN (20 Nov 2026)

```powershell
cd backend
npm run apply:tidb-ddl                     # dry run, aman
npm run apply:tidb-ddl -- --apply          # HANYA setelah disetujui
```

Skrip hanya menerapkan `CREATE TABLE IF NOT EXISTS`, tidak mengimpor data, dan mencetak jumlah tabel hasil verifikasi (`11`).

## 4. Muat data dengan urutan aman FK ✅ SUDAH DIJALANKAN (20 Nov 2026)

Lakukan pada jendela maintenance (write freeze) agar tidak ada selisih data saat transfer. Muat **parent lebih dulu**, gunakan file dump per tabel atau sesuaikan urutan baris:

1. `schema_migrations`
2. `users`
3. `plants`
4. `criteria`
5. `plant_scores`
6. `consultations`
7. `recommendations`
8. `favorites`
9. `password_reset_otps`
10. `password_reset_tokens`
11. `activity_logs`

```powershell
mysql --defaults-extra-file=.<file-opsi-cloud> panambas_spk < backup-panambas-data.sql
```

Jika dump dibuat sebagai satu file dalam urutan di atas, `FOREIGN_KEY_CHECKS` tidak perlu dimatikan. Hindari `SET FOREIGN_KEY_CHECKS=0` kecuali ada orphan yang sudah diverifikasi dan disetujui.

## 5. Sinkronkan AUTO_INCREMENT (wajib setelah import explicit ID) ✅ SUDAH DIJALANKAN

TiDB menyimpan nilai eksplisit saat import, tetapi allocator auto-increment perlu disetel ulang agar INSERT berikutnya tidak bentrok. Untuk 8 tabel berikut, jalankan dengan nilai `MAX(id)+1` aktual di cloud:

```sql
ALTER TABLE users                 AUTO_INCREMENT = <max_users_plus_1>;
ALTER TABLE plants                AUTO_INCREMENT = <max_plants_plus_1>;
ALTER TABLE criteria              AUTO_INCREMENT = <max_criteria_plus_1>;
ALTER TABLE consultations         AUTO_INCREMENT = <max_consultations_plus_1>;
ALTER TABLE recommendations       AUTO_INCREMENT = <max_recommendations_plus_1>;
ALTER TABLE password_reset_otps   AUTO_INCREMENT = <max_otps_plus_1>;
ALTER TABLE password_reset_tokens AUTO_INCREMENT = <max_tokens_plus_1>;
ALTER TABLE activity_logs         AUTO_INCREMENT = <max_logs_plus_1>;
```

Ambil nilainya dengan `SELECT MAX(id) + 1 FROM <tabel>;`. **Jangan** menetapkan nilai lebih kecil daripada `MAX(id)` (TiDB memerlukan `FORCE` dan berisiko duplikat).

Catatan hasil aktual: TiDB Cloud Starter melaporkan `information_schema.TABLES.AUTO_INCREMENT = 0` untuk semua tabel, tetapi `SHOW CREATE TABLE` menampilkan nilai allocator yang benar (mis. `AUTO_INCREMENT=30002`). Gunakan `SHOW CREATE TABLE`, bukan `information_schema`, saat memverifikasi sinkronisasi.

## 6. Verifikasi pasca-migrasi

Ulangi query baseline pada langkah 2 di cloud; semua angka harus identik, termasuk `plant_14 = 1`. Tambahkan:

```sql
SELECT TABLE_NAME, TABLE_ROWS FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'panambas_spk' ORDER BY TABLE_NAME;
```

Juga jalankan ulang:

```powershell
npm run test:topsis
npm run test:snapshot
npm run audit:tidb-schema -- --cloud
```

Lakukan uji endpoint baca (katalog, detail tanaman ID 14, riwayat, detail TOPSIS) dengan koneksi cloud sebelum cutover.

## 7. Cutover & rollback

- **Cutover**: arahkan environment produksi ke endpoint cloud memakai variabel `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL=true`, `DB_SSL_CA`, `DB_SSL_VERIFY_IDENTITY=true` (isi di hosting, jangan commit). `backend/.env` lokal tetap dipertahankan untuk development.
- **Rollback**: arahkan kembali ke database lokal/XAMPP. Tidak perlu menghapus data di cloud — biarkan sebagai cadangan sampai migrasi dinyatakan stabil.

## 8. Status saat ini — SELESAI (20 November 2026)

| Item | Hasil |
| --- | --- |
| Backup lokal | `C:\panambas-backups\panambas_spk_20261120080401_tables.sql` sha256 `049f3bf28a715947e0ddee70afa89874e0ee8717c64e13b42d0236bcc15301df`; `..._full.sql` sha256 `4117572f1a98014b8bab04830561f0962354291b96466906b0089469f7d6ae0d`. Keduanya tidak diubah. |
| Target sebelum DDL | `panambas_spk` kosong (0 tabel), TLS `verifyIdentity=true`, cipher `TLS_AES_128_GCM_SHA256`. |
| DDL | Dry-run lulus, lalu `--apply` → **11 tabel**. Audit struktur **27/27 PASS**, audit cloud **10/10 PASS**. |
| Impor data | Satu eksekusi sukses, **646 baris**, 11 tabel, satu transaksi, `COMMIT`. Dua kegagalan sebelumnya terjadi di preflight **read-only** sebelum INSERT pertama, sehingga bukan kegagalan parsial. |
| Jumlah baris | `schema_migrations` 1, `users` 4, `plants` 9, `criteria` 8, `plant_scores` 72, `consultations` 37, `recommendations` 228, `favorites` 4, `password_reset_otps` 5, `password_reset_tokens` 3, `activity_logs` 275 — identik sumber/target. |
| Fokus verifikasi | Tanaman ID 14 ada (`ssss`, Merambat) + 8 skor + 17 rekomendasi + 0 favorit; 37 konsultasi; 228 rekomendasi; 0 orphan FK; bobot kriteria total 100. |
| Snapshot TOPSIS | SHA-256 kanonik identik: `f25aa74aba34e7c240ef83eb8db2d2be18d368241e76b044c1bf23e4758da58f`. |
| AUTO_INCREMENT | 8 tabel tersinkron; nilai allocator TiDB > `MAX(id)` (mis. users `30002 > 14`, activity_logs `30002 > 356`). |
| Regresi | `test:topsis` **36/36**, `test:snapshot` **479/479**, smoke backend-cloud berhasil membaca tabel, ID 14, dan snapshot JSON. |
| Skrip helper | `backend/scripts/verify-tidb-target.mjs`, `migrate-data-to-tidb.mjs`, `smoke-cloud-backend.mjs` — belum di-commit, tanpa kredensial, tidak menjalankan DDL/DML destruktif. |

**Larangan tetap berlaku:** jangan menjalankan ulang impor, `apply:tidb-ddl -- --apply`, `seed`, `DROP`, `TRUNCATE`, `DELETE`, atau mengubah firewall TiDB. Cutover aplikasi ke cloud belum dilakukan dan memerlukan tinjauan terpisah.

**Catatan 20 November 2026 (read-only):** `node scripts/audit-image-references.mjs` dijalankan terhadap cloud dengan CA PEM + `verifyIdentity=true`; hasil: `plants` 1 referensi `/uploads/...` (id 14, `ssss`), `users` 0 (`avatar` null pada 4 akun), `consultations` 0. Tidak ada DDL/DML, tidak ada perubahan kredensial/firewall. Untuk Vercel, siapkan user aplikasi least-privilege (`SELECT, INSERT, UPDATE, DELETE` pada `panambas_spk.*`) melalui TiDB Cloud SQL Console/CLI; jangan memakai user root di environment produksi. Detail: `docs/DEPLOYMENT_VERCEL.md` §3.1.

## 9. Catatan kompatibilitas TiDB

| Aspek | Hasil audit |
| --- | --- |
| Tabel & kolom | 11 tabel, jumlah kolom identik dengan lokal. |
| Foreign key | 10 FK; `CASCADE` / `SET NULL` didukung TiDB. Urutan load parent → child wajib. |
| Index | Semua index lokal dipertahankan. Nama unik lokal (`email`, `slug`, `code`) sengaja dipakai agar paritas. |
| JSON | `consultations.calculation` memakai tipe `JSON` di TiDB; MariaDB lokal menyimpannya sebagai `LONGTEXT` + CHECK. Serialisasi aplikasi tetap sama. |
| AUTO_INCREMENT | 8 tabel PK tunggal. TiDB tidak mendukung penambahan atribut ini lewat `ALTER TABLE ... ADD COLUMN`, sehingga didefinisikan di `CREATE TABLE`. |
| CHECK | `chk_score_range` dipertahankan. TiDB v8.5.3 melaporkan `tidb_enable_check_constraint = 0` (default), sehingga constraint tidak dieksekusi; validasi rentang nilai tetap ada di aplikasi. |
| Kolasi | `utf8mb4_general_ci` eksplisit di semua tabel (default TiDB `utf8mb4_bin`). |
| Migration lama | `ALTER TABLE users ADD COLUMN avatar ..., ADD COLUMN token_version ... AFTER avatar` dipecah menjadi dua pernyataan karena TiDB memvalidasi seluruh klausa terhadap skema sebelum eksekusi. |
