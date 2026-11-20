# Design System — Panambas

Arah visual: **Modern Futuristic SaaS Dashboard** yang tetap hangat dan ramah untuk domain tanaman. Perpaduan hijau daun, charcoal gelap, dan permukaan netral; aksen lime tipis; tipografi geometris; kartu lembut; dan visualisasi data yang bersih.

---

## 1. Prinsip Desain

1. **Clarity first** — ranking, skor, dan status harus langsung terbaca; angka penting memakai `font-display`.
2. **Grounded futurism** — gradien gelap, glow halus, dan grid titik dipakai sebagai aksen, bukan dekorasi berlebih.
3. **Consistent truth** — warna, label, dan format angka selalu sama di seluruh modul.
4. **Explainable** — hasil TOPSIS disertai tabel perhitungan, bukan sekadar ranking.
5. **Calm density** — tabel padat namun bernapas; aksi utama selalu hijau, aksi destruktif merah.
6. **Responsive by default** — mobile-first, tanpa horizontal scroll.

---

## 2. Identitas Merek

| Elemen | Nilai |
| --- | --- |
| Nama | Panambas |
| Tagline | Plant Decision Lab |
| Logo | Ikon `Leaf` Lucide di dalam kotak rounded gelap/hijau |
| Nada suara | Profesional, hangat, ringkas, Bahasa Indonesia |
| Simbol metode | `WandSparkles`, `Sparkles`, badge “TOPSIS” |

---

## 3. Warna

### Palet inti

| Token | Hex | Pemakaian |
| --- | --- | --- |
| `leaf-50` | `#effbf3` | Latar badge/panel lembut |
| `leaf-100` | `#d8f5e1` | Chip aktif, highlight |
| `leaf-200` | `#b4eac6` | Seleksi teks |
| `leaf-300` | `#86efac` | Teks di atas gelap |
| `leaf-400` | `#4ade80` | Grafik, aksen |
| `leaf-500` | `#22c55e` | Fokus ring, grafik |
| `leaf-600` | `#16a34a` | **Aksi utama / brand** |
| `leaf-700` | `#15803d` | Hover aksi utama |
| `leaf-800` | `#166534` | Teks di chip |
| `leaf-900` | `#14532d` | Teks sangat gelap |
| `ink-950` | `#060d0a` | Panel hero, overlay modal |
| `ink-900` | `#0a1410` | Teks utama, sidebar |
| `ink-800` | `#10201a` | Hover gelap |
| `ink-700` | `#172e26` | Permukaan gelap sekunder |
| `ink-600` | `#234237` | Border gelap |
| `ink-500` | `#35594b` | Teks sekunder di gelap |
| `lime` | `#a3e635` | Aksen futuristik terbatas |
| `surface` | `#f4f7f5` | Latar halaman |
| `muted` | `#64748b` | Teks muted (sama dengan slate-500) |

### Warna semantik (Tailwind bawaan)

| Makna | Kelas | Contoh |
| --- | --- | --- |
| Sukses / aman / utama | `leaf-*` | Badge pet-safe, tombol simpan |
| Peringatan | `amber-50/100/600/800` | Filter hewan, bobot belum 100% |
| Bahaya / tolak | `rose-*/red-*` | Validasi, hapus, error |
| Netral / info | `slate-*`, `sky-*` | Metadata, badge kategori |
| Aksen analitik | `violet-*` | Stat kriteria, distribusi |

Aturan:

- Jangan memakai hijau untuk aksi hapus.
- Jangan memakai lebih dari satu warna aksen kuat per kartu.
- Teks di atas `leaf-600`/`ink-900` harus putih.
- Kontras teks utama minimal WCAG AA.

---

## 4. Tipografi

| Peran | Font | Kelas | Ukuran |
| --- | --- | --- | --- |
| Display / judul | Sora | `font-display` | H1 24–28px, hero 36–48px |
| Body / UI | Plus Jakarta Sans | `font-sans` (default) | 14px dasar, 12–13px metadata |
| Eyebrow | Plus Jakarta Sans | `text-[11px] font-bold uppercase tracking-[0.18em]` | 11px |
| Angka statistik | Sora | `font-display text-3xl font-bold` | 30px |
| Tabel | Plus Jakarta Sans | `text-sm` | 14px |
| Label form | Plus Jakarta Sans | `.label` | 12px uppercase |

Aturan:

- Judul halaman memakai `PageHeader` (eyebrow opsional + H1 + deskripsi).
- Maksimal 2 level heading dalam satu kartu.
- Gunakan `tabular-nums` untuk kolom angka bila diperlukan.
- Hindari teks semua kapital pada paragraf; kapital hanya untuk eyebrow/label.

---

## 5. Spasi, Radius, Bayangan

| Token | Nilai | Pemakaian |
| --- | --- | --- |
| Grid dasar | 4px | Semua spacing Tailwind |
| Padding kartu | `p-5` / `p-6` / `p-7` | 20–28px |
| Gap halaman | `gap-5` | Antar kartu |
| Radius kartu | `rounded-2xl` (16px) | Kartu, panel |
| Radius tombol/input | `rounded-xl` (12px) | Kontrol |
| Radius badge | `rounded-full` | Chip |
| Bayangan kartu | `shadow-[0_1px_2px_rgba(16,32,26,0.04)]` | Kartu default |
| Bayangan hover | `shadow-soft` | Kartu interaktif |
| Glow | `shadow-glow` | Logo/CTA tertentu |

Lebar konten:

- Shell dashboard: sidebar 260–280px + area konten fleksibel.
- Konten dibatasi `max-w-[1400px]` dengan padding `px-4 sm:px-6 lg:px-8`.
- Form panjang maksimal `max-w-3xl`; halaman auth `max-w-[420px]`.

---

## 6. Layout Shell

### 6.1 Login

- Dua kolom di `lg`: panel kiri gelap (`ink-950`) dengan grid titik, glow hijau, hero copy, dan 3 statistik; panel kanan putih berisi form.
- Di mobile: panel kiri disembunyikan, logo tampil di atas form.
- Satu form login universal tanpa pilihan role, kartu akun demo, atau kredensial pengujian; kolom email/password kosong saat halaman dibuka.
- Di bawah form tersedia tautan **Lupa password?** menuju `/lupa-password` dan ajakan mendaftar dengan tombol **Daftar sebagai Pelanggan** menuju `/register`.

### 6.2 Registrasi pelanggan

- Menggunakan `AuthLayout` yang sama dengan halaman login agar identitas visual konsisten.
- Form berisi nama lengkap, email, password, konfirmasi password, tombol tampil/sembunyikan password, dan tombol kembali ke login.
- Lebar form `max-w-[420px]`, satu kolom, responsif 360px tanpa overflow horizontal.

### 6.3 Lupa password (3 langkah)

- Memakai `AuthLayout` yang sama; stepper horizontal ringkas: **Email → Kode OTP → Password baru**.
- Langkah 1: input email + tombol kirim kode; pesan sukses selalu generik.
- Langkah 2: input OTP 6 digit (`inputMode="numeric"`, `maxLength=6`, satu field atau six-box), hitung mundur kedaluwarsa, tombol kirim ulang dengan cooldown 60 detik, tautan ubah email.
- Langkah 3: password baru + konfirmasi dengan toggle lihat password, indikator kekuatan, dan tombol simpan.
- Sukses: banner hijau + sesi baru + redirect beranda role. Gagal: pesan tekstual di atas form, input OTP tetap fokus.
- Tidak pernah menampilkan OTP, tautan reset mentah, atau status keberadaan email.

### 6.4 Dashboard pelanggan & admin

- **Sidebar** gelap `ink-950` berisi logo, label area, menu, kartu CTA konsultasi (pelanggan), serta kartu pengguna + logout.
- **Topbar** putih sticky berisi judul area, status sistem, toggle notifikasi/profil, dan tombol menu mobile.
- **Konten** berlatar `surface`, kartu putih, dan `PageHeader`.
- Menu aktif: latar `leaf-500/10`, teks `leaf-300`, indikator batang kiri.
- Mobile: sidebar menjadi drawer dengan overlay; tombol menu `aria-label` tersedia.
- **Footer pelanggan** (`CustomerFooter`) tampil sekali di bawah semua halaman `/app/*`, didorong ke bawah dengan `mt-auto` agar tidak menutupi konten pendek. Footer admin memakai baris teks sederhana yang lama dan tidak berubah.

### 6.5 Grid umum

- Statistik: `grid gap-4 sm:grid-cols-2 xl:grid-cols-4`.
- Konten utama + panel samping: `grid gap-5 xl:grid-cols-[1.45fr_0.55fr]`.
- Kartu tanaman: `grid gap-4 sm:grid-cols-2 xl:grid-cols-3`.

---

## 7. Komponen

### 7.1 Tombol (`.btn` + varian)

| Varian | Kelas | Penggunaan |
| --- | --- | --- |
| Primary | `.btn-primary` | Aksi utama: Masuk, Lanjutkan, Simpan, Proses |
| Dark | `.btn-dark` | Aksi sekunder di atas latar terang |
| Secondary | `.btn-secondary` | Aksi alternatif, kembali, ekspor |
| Ghost | `.btn-ghost` | Aksi ringan dalam tabel/toolbar |
| Danger | `.btn-danger` | Hapus permanen |
| Small | `.btn-sm` | Toolbar tabel, aksi ikon+teks |

Aturan: selalu ada ikon Lucide untuk aksi utama; tombol disabled memakai `disabled:opacity-60`; loading memakai `Loader2 animate-spin` dan teks progres.

### 7.2 Kartu

- `.card` — permukaan putih, border slate, radius 16px.
- `.card-hover` — translasi -2px + shadow saat hover.
- Kartu statistik memakai `StatCard` (label uppercase, angka Sora, ikon berwarna).
- Kartu tanaman memakai gambar 4:3, badge kategori, harga, dan aksi favorit/bandingkan.

### 7.3 Badge & chip

- `.badge` + tone: `leaf`, `lime`, `amber`, `rose`, `slate`, `sky`, `violet`, `dark`.
- Badge pet-safe: hijau “Aman hewan”; tidak aman: amber/rose “Tidak aman hewan”.
- Status bobot: hijau jika 100%, amber jika belum.

### 7.4 Form

- `.label` uppercase 12px; input `.input` radius 12px, fokus `leaf-500` + ring 4px 10% opacity.
- Error input: `.input-error` + teks `text-xs text-rose-600` di bawah field.
- Field wajib ditandai `*`; hint abu-abu 11–12px.
- Pilihan berbentuk kartu (OptionGrid) untuk cahaya, kelembapan, area, penyiraman, pengalaman, dan toggle untuk pemilik hewan.
- Slider/stepper untuk suhu; preset chip untuk anggaran.

**Avatar pengguna:**

- Avatar bulat 64–96px di kartu profil dan 28–36px di topbar/sidebar.
- Placeholder default: inisial nama di atas `leaf-100` dengan teks `leaf-800`, atau ikon `UserRound`.
- Unggah: tombol **Ganti foto** + pratinjau lokal sebelum disimpan; batas 2 MB, JPEG/PNG/WebP; pesan error spesifik di bawah kontrol.
- Hapus: tombol **Hapus foto** dengan konfirmasi ringan; setelah sukses avatar kembali ke placeholder.
- State: memilih file → pratinjau, mengunggah (`Loader2`), berhasil (toast + avatar baru langsung), gagal (pesan + avatar lama dipertahankan).

**Password:**

- Grup **Ubah Password** terpisah dari data profil, dengan field Password Sebelumnya, Password Baru, dan Konfirmasi Password Baru.
- Semua field password memakai tombol tampil/sembunyikan dan `autoComplete` yang sesuai (`current-password`, `new-password`).
- Indikator kekuatan ringan (panjang + huruf + angka) bersifat membantu, bukan pengganti validasi server.
- Pesan sukses/gagal tampil di dalam kartu; ketiga field dikosongkan setelah submit.

### 7.5 Tabel

- `.table-modern`: header uppercase 11px di `slate-50`, baris hover `leaf-50/40`, border horizontal tipis.
- Tabel lebar dibungkus `overflow-x-auto`.
- Kolom angka rata kanan; kolom aksi sticky/rapat di kanan.
- Matriks admin memakai input angka 1–5 inline dengan highlight skor.
- Tabel detail TOPSIS memakai header kolom kriteria yang dapat di-scroll horizontal; sel angka `tabular-nums`, kolom nama tanaman sticky di kiri bila memungkinkan.

### 7.6 Modal

- Portal ke `document.body`, overlay `ink-950/50` + backdrop blur.
- Mobile: sheet dari bawah, `rounded-t-3xl`; desktop: center, `rounded-3xl`.
- Tutup dengan Escape, klik overlay, atau tombol X.
- Footer aksi sticky di bawah; body scroll independen.

### 7.7 Toast

- Posisi kanan atas, auto-dismiss, varian success/error/info.
- Ikon status + pesan singkat; tidak menutupi aksi utama.
- Digunakan untuk login, simpan, hapus, unggah, dan error jaringan.

### 7.8 State

| State | Representasi |
| --- | --- |
| Loading | `Loading` dengan spinner + label kontekstual; skeleton untuk daftar bila perlu |
| Empty | `EmptyState` ikon, judul, deskripsi, CTA |
| Error | Kartu/panel merah lembut + pesan + tombol coba lagi |
| Success | Toast hijau + perubahan UI langsung |
| Disabled | Opacity 60%, kursor not-allowed, alasan terlihat |

### 7.9 Grafik (Recharts)

- Area chart tren konsultasi: garis `leaf-600`, gradient hijau transparan, grid horizontal tipis.
- Bar chart tanaman teratas: `leaf-400`, radius sudut kanan 6px.
- Donut distribusi: palet hijau–lime–slate, `paddingAngle=3`, tanpa stroke.
- Tooltip putih, border slate, angka `id-ID`.
- Semua grafik dibungkus `ResponsiveContainer`.

### 7.10 Accordion detail TOPSIS

- 7 kartu tahap berurutan; header memuat nomor, judul, ringkasan satu baris, dan ikon chevron.
- Tahap pertama terbuka secara default; tahap lain dapat dibuka/tutup independen.
- Header memakai `button` dengan `aria-expanded` dan `aria-controls`; konten memiliki `role="region"`.
- Di dalam: rumus dalam blok monospace/`bg-slate-50`, tabel responsif, dan paragraf penjelasan Bahasa Indonesia.
- Peringatan snapshot lama memakai panel `amber` ringan, bukan error merah.
- Kartu rekomendasi teratas disorot `ring-2 ring-leaf-500` + badge “Rekomendasi Teratas”.

### 7.11 Footer kontak pelanggan (`CustomerFooter`)

- Satu komponen reusable di `src/components/layout/CustomerFooter.jsx`, dirender sekali oleh `DashboardLayout` hanya untuk `area="customer"`.
- Kartu gelap `ink-950` berborder `ink-800`, radius `rounded-2xl`, `shadow-soft`; grid 3 kolom di desktop (`md:grid-cols-3`) dan vertikal di mobile.
- Tiga bagian: identitas + logo `/favicon.svg`, “Hubungi Kami” (WhatsApp, website, email), dan “Lokasi Kami” (Office, Factory, Plantation).
- Ikon WhatsApp memakai SVG inline (Lucide tidak menyediakan logo brand) sebagai tautan aktif `https://wa.me/6285952469007` dengan `target="_blank" rel="noopener noreferrer"` dan `aria-label="Hubungi Panambas melalui WhatsApp"`. Nomor telepon memakai `tel:+6285952469007`, email `mailto:marketing@panambas.com`.
- Baris bawah memakai tahun berjalan (`new Date().getFullYear()`) dan teks “All Rights Reserved”.
- Semua tautan punya focus ring terlihat; alamat dibungkus `break-words`/`break-all` untuk mencegah overflow horizontal di 360px.

---

## 8. Ikonografi

- Library: **Lucide React**, stroke 2px, ukuran 14–20px di UI, 24–28px di empty state.
- Ikon selalu berpasangan dengan teks kecuali tombol ikon murni; tombol ikon wajib `aria-label` + `title`.
- Pemetaan: `Leaf` tanaman, `Sparkles`/`WandSparkles` TOPSIS, `Sun` cahaya, `Thermometer` suhu, `Droplets` air, `Wind` kelembapan, `Ruler` ukuran, `Wallet`/`TrendingUp` anggaran, `PawPrint` hewan, `Heart` favorit, `Scale`/`GitCompare` perbandingan, `ShieldCheck` admin, `History` riwayat, `BarChart3` analitik, `Camera`/`ImagePlus` avatar, `UserRound` placeholder profil, `KeyRound`/`Lock` password, `Mail` OTP, `ChevronDown` accordion.

---

## 9. Motion

| Animasi | Durasi | Pemakaian |
| --- | --- | --- |
| `animate-fade-up` | 0.4s | Masuk halaman/kartu, modal |
| `animate-fade-in` | 0.3s | Perpindahan step wizard, tab |
| `animate-pulse-soft` | 1.8s | Indikator status hidup |
| Hover kartu | 300ms | `-translate-y-0.5` + shadow |
| Tombol | 150–200ms | Warna/border |

Aturan: hormati `prefers-reduced-motion` secara konseptual dengan animasi singkat; jangan memakai animasi yang menghalangi input.

---

## 10. Responsif

| Breakpoint | Perilaku |
| --- | --- |
| `< 640px` | Sidebar drawer; grid 1 kolom; tabel scroll horizontal; modal sheet; tombol full-width pada form kunci |
| `640–1023px` | Grid 2 kolom untuk kartu/stat; sidebar tetap drawer |
| `1024px+` | Sidebar permanen; grid 3 kolom katalog |
| `1280px+` | Layout dua kolom konten + panel; 4 kolom statistik |

Checklist responsif:

- Tidak ada overflow horizontal pada 390px (terverifikasi).
- Target sentuh minimal 40×40px.
- Teks tidak terpotong pada kartu; truncate hanya untuk email/nama panjang.
- Grafik menyesuaikan lebar kontainer.

---

## 11. Aksesibilitas

- Semua input memiliki `<label htmlFor>` atau label visual yang terhubung.
- Pesan error tekstual, bukan hanya warna.
- Fokus keyboard terlihat (`focus:ring-4`).
- Modal menangkap Escape dan mengembalikan scroll body.
- Tombol ikon memiliki `aria-label`.
- Kontras teks utama `ink-900` di putih dan putih di `leaf-600` memenuhi AA.
- Status tidak disampaikan hanya lewat warna; sertakan teks/badge.

---

## 12. Format Konten

- Rupiah: `Rp185.000` (tanpa spasi setelah Rp pada kartu; `Intl.NumberFormat('id-ID')`).
- Persen bobot: satu desimal bila perlu (`15%`, `12,5%`).
- Skor preferensi: 4 desimal (`0,7444`).
- Angka detail TOPSIS: normalisasi/terbobot 4 desimal; kuadrat jarak maksimal 6 desimal; tampilkan `tabular-nums` dan konsisten dengan backend.
- Tanggal: `3 Nov 2026` / `3 November 2026`.
- Kode OTP: 6 digit, spasi antar digit opsional, tidak pernah disalin otomatis dari API.
- Label enum Bahasa Indonesia: cahaya rendah/sedang/terang tidak langsung/matahari langsung; penyiraman jarang/mingguan/sering/harian.
- Nada error: menjelaskan masalah + solusi, contoh “Total bobot 95%. Lengkapi 5% lagi.”

---

## 13. Do & Don't

**Do**

- Gunakan `PageHeader` di setiap halaman.
- Gunakan `EmptyState` untuk daftar kosong, bukan halaman kosong.
- Tampilkan konteks angka: label + satuan + hint.
- Pertahankan hierarki: satu aksi primary per area.
- Uji tampilan di 390px dan 1440px.

**Don't**

- Jangan menambah library UI baru tanpa alasan kuat.
- Jangan memakai gradient pelangi atau bayangan berlebihan.
- Jangan membuat tombol yang tidak memiliki handler.
- Jangan menampilkan data master yang berbeda antar halaman.
- Jangan menyembunyikan error; selalu beri umpan balik.
