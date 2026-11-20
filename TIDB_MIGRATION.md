# Prosedur Backup & Migrasi Data — XAMPP MySQL/MariaDB ke TiDB Cloud Starter

Dokumen ini adalah **runbook yang disiapkan, belum dijalankan**. Migrasi data aktual menunggu persetujuan eksplisit. Tidak ada `seed.js`, `DROP`, `TRUNCATE`, reset, atau penghapusan data yang boleh dilakukan.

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

## 3. Terapkan DDL ke cloud (butuh persetujuan)

```powershell
cd backend
npm run apply:tidb-ddl                     # dry run, aman
npm run apply:tidb-ddl -- --apply          # HANYA setelah disetujui
```

Skrip hanya menerapkan `CREATE TABLE IF NOT EXISTS`, tidak mengimpor data, dan mencetak jumlah tabel hasil verifikasi (`11`).

## 4. Muat data dengan urutan aman FK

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

## 5. Sinkronkan AUTO_INCREMENT (wajib setelah import explicit ID)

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

## 8. Status saat ini

- ✅ DDL, skrip audit, dan skrip apply sudah disiapkan dan diuji (tanpa perubahan data).
- ⏳ DDL **belum** diterapkan ke cloud (mode dry-run saja).
- ⏳ Backup, load data, sinkronisasi auto-increment, verifikasi, dan cutover **belum** dijalankan — menunggu persetujuan Anda.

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
