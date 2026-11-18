# Demo Panambas dengan ngrok

ngrok dipakai **hanya** untuk demo sementara agar penguji dapat membuka aplikasi dari
internet tanpa deployment produksi. Ini bukan solusi hosting dan tidak boleh dipakai untuk
data nyata.

---

## 1. Peringatan keamanan

- Tunnel hanya port aplikasi Panambas (`4000`). **Jangan** membuat tunnel untuk MySQL
  (`3306`), phpMyAdmin, Redis, atau folder `.env`.
- Jangan pernah commit authtoken ngrok. File `ngrok.yml` sudah di-gitignore.
- Lindungi URL demo dengan Basic Auth atau Google OAuth. URL ngrok bersifat publik dan dapat
  dipindai bot.
- Gunakan akun demo khusus dengan password berbeda dari akun admin/pelanggan asli.
- Matikan tunnel setelah demo selesai.
- Jangan mengunggah data pribadi, foto asli, atau database produksi ke lingkungan demo.

---

## 2. Prasyarat

1. Backend dan frontend sudah berjalan lokal di `http://localhost:4000`
   (jalankan `.\start-panambas.bat` dari root proyek).
2. Frontend sudah di-build (`cd frontend; npm run build`) karena server lokal menyajikan
   `frontend/dist`.
3. Akun ngrok gratis dan authtoken dari dashboard ngrok.
4. ngrok agent terpasang (mis. `winget install ngrok.ngrok` atau unduh dari ngrok.com).

---

## 3. Menyiapkan authtoken (sekali saja)

```powershell
ngrok config add-authtoken <AUTHTOKEN_ANDA>
```

Perintah ini menyimpan token di konfigurasi global ngrok, bukan di repository. Jangan
menempelkan token ke dokumen, screenshot, atau commit.

Alternatif: salin `ngrok.example.yml` menjadi `ngrok.yml` lalu isi authtoken secara lokal.

```powershell
Copy-Item ngrok.example.yml ngrok.yml
# edit ngrok.yml, isi agent.authtoken
```

---

## 4. Menjalankan demo

Terminal 1 — aplikasi Panambas:

```powershell
cd C:\xampp\htdocs\panambas
.\start-panambas.bat
```

Pastikan `http://localhost:4000` dapat dibuka dan login berhasil.

Terminal 2 — tunnel dengan Basic Auth:

```powershell
ngrok http 4000 --basic-auth "demo:PasswordDemoYangKuat"
```

atau memakai file konfigurasi:

```powershell
ngrok start panambas --config ngrok.yml
```

Jika memakai `ngrok.yml` tanpa Basic Auth, tambahkan proteksi melalui dashboard ngrok
(**Traffic Policy**) sebelum membagikan URL. Contoh kebijakan basic auth:

```yaml
on_http_request:
  - actions:
      - type: basic-auth
        config:
          username: demo
          password: PasswordDemoYangKuat
```

Sesuaikan sintaks dengan dokumentasi ngrok terbaru; dashboard ngrok menyediakan editor
Traffic Policy yang memvalidasi konfigurasi.

Salin URL `https://xxxx-xxx.ngrok-free.app` yang muncul, lalu bagikan bersama username dan
password demo. Frontend dan API berada pada origin yang sama, sehingga `CLIENT_ORIGIN` tidak
perlu diubah untuk mode ini.

---

## 5. Akun demo

Buat akun pelanggan khusus demo melalui halaman **Daftar** dengan email dan password yang
berbeda dari akun asli, misalnya:

- Nama: `Demo Panambas`
- Email: `demo.panambas@example.com`
- Password: password unik yang hanya dipakai untuk demo

Jika demo memerlukan akses admin, buat akun admin sementara melalui database dengan hash
bcrypt baru, lalu nonaktifkan/hapus setelah demo. Jangan membagikan kredensial
`admin@panambas.id` milik lingkungan pengembangan.

---

## 6. Batasan saat demo

- OTP lupa password membutuhkan SMTP Gmail yang aktif. Tanpa konfigurasi email, jangan
  mengklaim fitur OTP berfungsi; gunakan `MAIL_DEV_LOG=true` hanya di lokal dan jangan
  menampilkan isi log kepada penguji.
- Foto profil disimpan di `backend/uploads` pada mode lokal. Data ini tidak persisten jika
  server lokal direset.
- Jangan menjalankan `npm run seed` saat demo berlangsung.
- Koneksi lambat atau sleep pada laptop akan memutus tunnel.

---

## 7. Menghentikan demo

1. Tekan `Ctrl+C` pada terminal ngrok.
2. Tekan `Ctrl+C` pada terminal Panambas, atau hentikan proses Node port 4000.
3. Pastikan URL ngrok tidak lagi dapat diakses.
4. Hapus akun demo dan data uji jika diperlukan, setelah memastikan bukan data pengguna
   sebenarnya.

---

## 8. Status

Konfigurasi contoh dan prosedur sudah disiapkan. Tunnel nyata belum dijalankan pada iterasi
ini, sehingga belum ada URL demo yang dapat diklaim.
