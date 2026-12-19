<div align="center">
  <img src="public/logo.png" alt="MyKuliahLife" width="112" />

  <h1>MyKuliahLife</h1>
  <p>Catat pengeluaran, atur jadwal kuliah, dan pantau IPK dalam satu aplikasi.</p>

  <p>
    <a href="https://mykuliahlife.web.id"><strong>mykuliahlife.web.id</strong></a>
  </p>

  <p>
    <a href="https://mykuliahlife.web.id"><img src="https://img.shields.io/badge/Live%20Demo-mykuliahlife.web.id-1665D8?style=flat-square&logo=googlechrome&logoColor=white" alt="Live Demo" /></a>
    <a href="https://supabase.com/"><img src="https://img.shields.io/badge/Supabase-PostgreSQL%20%26%20Auth-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" /></a>
    <a href="https://web.dev/progressive-web-apps/"><img src="https://img.shields.io/badge/PWA-Installable-0EA5E9?style=flat-square&logo=pwa&logoColor=white" alt="PWA" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-0F172A?style=flat-square" alt="Apache 2.0 License" /></a>
  </p>

  <p>
    <a href="#preview">Preview</a> &middot;
    <a href="#ringkasan">Ringkasan</a> &middot;
    <a href="#fitur">Fitur</a> &middot;
    <a href="#arsitektur">Arsitektur</a> &middot;
    <a href="#keamanan">Keamanan</a> &middot;
    <a href="#menjalankan-secara-lokal">Instalasi</a> &middot;
    <a href="#roadmap">Roadmap</a> &middot;
    <a href="#lisensi">Lisensi</a>
  </p>
</div>

---

## Preview

| Beranda | Keuangan & Dompet | Akademik & Jadwal | Ekstra & SehatKu |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/beranda.png" alt="Beranda MyKuliahLife" width="210" /> | <img src="docs/screenshots/keuangan.png" alt="Keuangan dan Dompet MyKuliahLife" width="210" /> | <img src="docs/screenshots/akademik.png" alt="Akademik dan Jadwal MyKuliahLife" width="210" /> | <img src="docs/screenshots/ekstra.png" alt="Menu Lainnya dan SehatKu MyKuliahLife" width="210" /> |

---

## Ringkasan

Sehari-hari, mahasiswa mengelola setidaknya tiga hal yang saling berkaitan: uang, jadwal kuliah, dan capaian akademik. Pencatatan pengeluaran biasanya berada di aplikasi terpisah, jadwal dan tugas di tempat lain, sementara IPK dihitung manual lewat spreadsheet. MyKuliahLife menyatukan ketiganya dalam satu alur kerja, lalu menambahkan pencatatan pendukung seperti utang-piutang, konsumsi BBM, perawatan kendaraan, dan kebiasaan harian.

Aplikasi berjalan sebagai PWA berbasis React dengan tampilan standalone, sehingga bisa ditambahkan ke layar utama di HP maupun desktop. Pengguna bisa masuk dengan email atau Google untuk menyinkronkan data lintas perangkat. Jika hanya ingin mencoba, Mode Tamu menyimpan seluruh data di perangkat tanpa membuat akun, dan data tersebut tidak dikirim ke database Supabase.

Alur utama dibuat singkat karena sebagian besar pencatatan dilakukan sambil berjalan: mencatat transaksi, menandai presensi, atau memperbarui status tugas. Untuk pekerjaan yang lebih panjang, seperti meninjau laporan bulanan atau menyusun anggaran, tersedia tampilan desktop dengan ruang kerja yang lebih luas.

---

## Fitur

Fitur dibagi ke dalam empat area. Masing-masing memiliki halaman sendiri, tetapi data intinya saling terhubung. Pembayaran utang, misalnya, langsung tercatat sebagai transaksi dan memengaruhi saldo dompet yang sama.

### Keuangan

Modul keuangan menangani pencatatan transaksi, saldo dompet, anggaran, tagihan, dan laporan per periode. Siklus anggaran dapat dimulai pada tanggal yang berbeda dari awal bulan, mengikuti jadwal kiriman atau gajian, sehingga sisa uang dihitung sesuai pola pemasukan pengguna.

- Multi-dompet untuk 12 bank dan 6 e-wallet populer, termasuk BCA, Mandiri, BRI, GoPay, DANA, dan OVO, ditambah uang tunai serta dompet kustom.
- Plafon belanja per kategori dengan perhitungan sisa jatah harian, sehingga pengeluaran bisa dipantau tanpa harus membuka laporan penuh.
- Tagihan rutin dan target tabungan dikelola di halaman terpisah, lengkap dengan jatuh tempo, riwayat pembayaran, dan progres masing-masing.
- Laporan menampilkan proporsi pengeluaran per kategori dan dompet, rincian mutasi, tren enam bulan, serta pola belanja mingguan.
- Rekening koran mengikuti format e-statement dan bisa dicetak, disimpan sebagai PDF, atau diekspor ke CSV.

### Akademik

Data akademik dipisahkan per semester. Saat semester berganti, mata kuliah, jadwal, presensi, tugas, dan nilai tetap berada di arsipnya masing-masing sehingga riwayat tidak tercampur.

- Mata kuliah dikelola dari semester 1 sampai 8, termasuk bobot SKS, ruang kelas, dan kontak dosen.
- Presensi 16 pertemuan dicatat dengan satu ketukan, lengkap dengan status kehadiran dan sisa jatah alpa sebelum UAS.
- Tugas terhubung langsung ke mata kuliah, dengan catatan materi dan kisi-kisi ujian di halaman yang sama.
- IPS dihitung otomatis dari bobot SKS dan nilai huruf, sementara IPK kumulatif serta progres menuju target kelulusan ditampilkan di halaman nilai.

### Ekstra dan SehatKu

Bagian ini menampung pencatatan yang tidak masuk kategori keuangan utama atau akademik, tetapi cukup sering dibutuhkan mahasiswa.

- Utang dan piutang menyimpan riwayat cicilan. Setiap pembayaran masuk ke transaksi dan menyesuaikan saldo dompet yang dipilih.
- Catatan BBM menghitung efisiensi km/L dan estimasi isi tangki berdasarkan pengisian sebelumnya.
- Pengingat servis mengikuti kilometer dan waktu, dengan indikator kondisi kendaraan untuk oli mesin, oli gardan, dan servis berkala.
- SehatKu mencakup hidrasi, tidur, mood, kebiasaan harian, latihan napas, BMI, catatan obat, dan kunjungan dokter.

### Profil, KTM, dan Privasi

Halaman profil berfungsi sebagai kartu mahasiswa digital sekaligus ringkasan lintas modul. Data akun, foto, capaian akademik, dan kondisi keuangan ditampilkan di satu tempat.

- KTM digital menampilkan kampus, jurusan, semester aktif, IPK, dan saldo, sehingga informasi utama bisa dilihat tanpa membuka modul lain.
- Avatar dipotong menjadi rasio persegi dan dikompres di browser sebelum diunggah ke Supabase Storage. Jika unggahan ke cloud gagal, versi lokal tetap dipakai.
- Ringkasan profil mencakup IPK, SKS aktif, jumlah dompet, target tabungan, dan metrik lain yang relevan.
- Seluruh tabel pengguna dilindungi RLS, sehingga satu akun tidak dapat membaca atau mengubah data akun lain.

---

## Arsitektur

MyKuliahLife adalah single-page application tanpa server aplikasi terpisah. React menangani seluruh antarmuka, Vite menangani development dan build, sementara Supabase menyediakan autentikasi, database PostgreSQL, dan penyimpanan avatar. Vercel menghosting hasil build, mengatur fallback routing untuk SPA, dan menerapkan security headers.

```text
Browser
├── React SPA (Vite)
├── localStorage (Mode Tamu)
└── supabase-js
    ├── Auth
    ├── PostgreSQL + RLS
    └── Storage (avatar)
```

Pada mode akun, frontend berkomunikasi langsung dengan Supabase menggunakan anon key. Otorisasi tidak bergantung pada antarmuka: setiap tabel pengguna memiliki policy RLS yang membatasi baca dan tulis ke pemilik record, dan trigger database menjaga kolom `user_id` pada tabel utama tetap tidak berubah setelah dibuat.

Mode Tamu menggunakan `localStorage` dengan kunci penyimpanan yang terpisah dari data akun. Pemisahan ini membuat percobaan di mode tamu tidak bercampur dengan data cloud ketika pengguna nanti masuk.

---

## Keamanan

Keamanan ditangani di beberapa lapisan, bukan hanya di tampilan aplikasi.

- RLS aktif pada tabel pengguna. Policy berbasis kepemilikan memastikan satu akun tidak dapat mengakses data akun lain, baik melalui UI maupun request langsung ke API.
- Storage policy membatasi upload, update, dan delete avatar ke folder `auth.uid()`, sehingga pengguna tidak bisa menimpa atau menghapus file milik pengguna lain.
- `vercel.json` dan `public/_headers` menerapkan CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, dan Permissions-Policy pada setiap respons.
- Input yang berpotensi berbahaya disaring di sisi klien: URL eksternal dibatasi ke skema HTTP/HTTPS, ekspor CSV dilindungi dari formula injection, dan password diperiksa terhadap daftar password lemah.
- Alur autentikasi mendukung verifikasi OTP, reset password, dan login Google melalui Supabase Auth.

---

## Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| Frontend | React 18.3, JavaScript (ESNext), CSS modular, Lucide React |
| Build | Vite 6.2 |
| Autentikasi | Supabase Auth: email/password, OTP, Google OAuth, reset password |
| Database | PostgreSQL dengan Row Level Security |
| Penyimpanan | Supabase Storage untuk avatar pengguna |
| Data lokal | Web Storage API (`localStorage`) untuk Mode Tamu dan fallback avatar |
| Deployment | Vercel dan PWA Web App Manifest |

---

## Struktur Proyek

```text
MyKuliahLife/
├── public/                 # Aset statis, manifest PWA, ikon, terms & privacy
├── src/
│   ├── assets/             # Maskot, ikon kategori, dompet, & modul ekstra
│   ├── components/
│   │   ├── academic/       # Mata kuliah & jadwal
│   │   ├── auth/           # Login & registrasi
│   │   ├── charts/         # Grafik pengeluaran & analitik
│   │   ├── common/         # Komponen UI shared & navigasi
│   │   ├── desktop/        # Tampilan desktop
│   │   ├── extras/         # Utang-piutang, BBM, & servis kendaraan
│   │   ├── finance/        # Dompet, anggaran, tagihan, mutasi, & laporan
│   │   └── health/         # SehatKu (wellness & catatan medis)
│   ├── context/            # State global (AppContext)
│   ├── hooks/              # Custom React hooks
│   ├── services/           # Klien Supabase & sinkronisasi data
│   ├── styles/             # Design tokens & stylesheet modular
│   ├── utils/              # Helper format, tanggal, kalkulasi, & keamanan
│   └── views/              # Halaman utama aplikasi
├── supabase/
│   └── migrations/         # Skema PostgreSQL, trigger, & kebijakan RLS
├── index.html              # Entry point + splash screen pra-React
└── vercel.json             # Routing, rewrite, & security headers
```

---

## Menjalankan Secara Lokal

Untuk menjalankan proyek di lingkungan lokal, siapkan Node.js 18 atau lebih baru dan npm. Supabase tidak wajib untuk eksplorasi awal karena Mode Tamu berjalan sepenuhnya di browser. Jika ingin menghubungkan database, diperlukan Supabase CLI untuk menjalankan migrasi.

```bash
git clone https://github.com/farhanbaihaqi20/MyKuliahLife.git
cd MyKuliahLife
npm install
```

### Konfigurasi Supabase

Salin URL dan anon key dari dashboard Supabase ke `.env.local` di root proyek. Gunakan anon/public key, bukan service role key, karena seluruh akses data tetap dibatasi oleh RLS.

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Script `db:link` di `package.json` masih menunjuk ke project referensi. Untuk memakai project sendiri, jalankan `npx supabase link --project-ref <project-ref>` atau sesuaikan nilai tersebut. Setelah itu, terapkan migrasi:

```bash
npm run db:push
```

### Perintah Pengembangan

| Perintah | Keterangan |
| :--- | :--- |
| `npm run dev` | Menjalankan development server di port 5188 |
| `npm run build` | Membuat build produksi ke folder `dist` |
| `npm run preview` | Meninjau hasil build secara lokal |
| `npm run db:new` | Membuat file migrasi Supabase baru |
| `npm run db:push` | Menerapkan migrasi ke project Supabase |

---

## Deploy

Konfigurasi produksi sudah disiapkan untuk Vercel. Gunakan `npm run build` sebagai build command dan `dist` sebagai output directory. File `vercel.json` menangani SPA fallback, rewrite halaman `/privacy` dan `/terms`, serta security headers.

Sebelum deploy pertama, tambahkan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di Environment Variables project Vercel. Tidak ada server tambahan yang perlu dijalankan.

---

## Roadmap

Versi saat ini sudah mencakup empat modul utama, sinkronisasi cloud, dan manifest PWA. Dua fitur di menu Ekstra masih berstatus pratinjau dan belum tersedia untuk digunakan.

- [x] Modul keuangan, akademik, ekstra, dan SehatKu
- [x] Sinkronisasi Supabase, RLS, dan manifest PWA
- [ ] Kalkulator split bill untuk patungan makan, sewa lapangan, atau tugas kelompok
- [ ] Statistik gaya hidup: perbandingan belanja gaya hidup dan kebutuhan kuliah

---

## Kontribusi

Pull request dan laporan bug dapat dikirim melalui GitHub. Untuk laporan bug, sertakan langkah reproduksi, hasil yang diharapkan, dan tangkapan layar jika menyangkut tampilan. Untuk perubahan besar, buka Issue terlebih dahulu agar ruang lingkup dan pendekatan teknisnya bisa didiskusikan sebelum implementasi.

---

## Lisensi

Proyek ini dirilis di bawah [Apache License 2.0](LICENSE). Lisensi tersebut memperbolehkan penggunaan komersial, modifikasi, dan distribusi ulang dengan syarat berikut:

1. Sertakan [`LICENSE`](LICENSE) dan [`NOTICE`](NOTICE) sebagai atribusi kepada **Farhan Baihaqi**.
2. Tuliskan perubahan pada berkas yang dimodifikasi.
3. Jangan memakai nama atau merek **MyKuliahLife** untuk produk turunan tanpa izin.

---

<div align="center">
  <sub>Built by <strong>Farhan Baihaqi</strong></sub><br />
  <sub><a href="https://mykuliahlife.web.id/privacy">Kebijakan Privasi</a> &middot; <a href="https://mykuliahlife.web.id/terms">Ketentuan Layanan</a></sub>
</div>
