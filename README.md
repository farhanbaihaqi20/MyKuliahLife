<div align="center">
  <img src="public/logo.png" alt="MyKuliahLife Logo" width="104" />

  <h1>MyKuliahLife</h1>
  <p><strong>One workspace for university life.</strong></p>
  <p>Kelola keuangan, jadwal dan presensi kuliah, capaian akademik, hingga kebiasaan harian dalam satu PWA yang cepat, aman, dan lintas perangkat.</p>

  <p>
    <a href="https://www.mykuliahlife.web.id/"><img src="https://img.shields.io/badge/Live-www.mykuliahlife.web.id-1665D8?style=flat-square&logo=googlechrome&logoColor=white" alt="Live App" /></a>
    <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-18.3-149ECA?style=flat-square&logo=react&logoColor=white" alt="React 18.3" /></a>
    <a href="https://vitejs.dev/"><img src="https://img.shields.io/badge/Vite-6.2-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 6.2" /></a>
    <a href="https://supabase.com/"><img src="https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20RLS-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" /></a>
    <a href="https://web.dev/progressive-web-apps/"><img src="https://img.shields.io/badge/PWA-Installable-0EA5E9?style=flat-square&logo=pwa&logoColor=white" alt="PWA" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-0F172A?style=flat-square" alt="Apache 2.0 License" /></a>
  </p>

  <p>
    <a href="#preview">Preview</a> &middot;
    <a href="#overview">Overview</a> &middot;
    <a href="#core-modules">Core Modules</a> &middot;
    <a href="#architecture">Architecture</a> &middot;
    <a href="#security">Security</a> &middot;
    <a href="#getting-started">Getting Started</a> &middot;
    <a href="#roadmap">Roadmap</a> &middot;
    <a href="#license">License</a>
  </p>
</div>

---

## Preview

| Beranda | Keuangan & Dompet | Akademik & Jadwal | Ekstra & SehatKu |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/beranda.png" alt="Beranda MyKuliahLife" width="210" /> | <img src="docs/screenshots/keuangan.png" alt="Keuangan dan Dompet MyKuliahLife" width="210" /> | <img src="docs/screenshots/akademik.png" alt="Akademik dan Jadwal MyKuliahLife" width="210" /> | <img src="docs/screenshots/ekstra.png" alt="Ekstra dan SehatKu MyKuliahLife" width="210" /> |

---

## Overview

Di keseharian kuliah, tiga hal utama biasanya tersebar di banyak tempat. Pengeluaran dicatat di satu aplikasi, jadwal dan tugas di tempat lain, sedangkan IPK dihitung manual lewat spreadsheet. **MyKuliahLife** ([www.mykuliahlife.web.id](https://www.mykuliahlife.web.id/)) menyatukan semuanya dalam satu workspace, termasuk pencatatan utang-piutang, konsumsi BBM, perawatan kendaraan, dan kebiasaan harian.

Fokus utamanya sederhana: cepat dipakai saat mobile, cukup lega untuk analisis di desktop.

- **Mobile-first, Desktop-ready:** Pencatatan harian dirancang singkat untuk satu tangan di ponsel, sementara tampilan desktop memberi ruang lebih luas untuk laporan dan perencanaan anggaran.
- **Guest Mode tanpa login:** Seluruh fitur bisa dicoba langsung di browser tanpa bikin akun. Data mode tamu disimpan lokal dan tidak dikirim ke database.
- **Cloud Sync lintas perangkat:** Masuk dengan email atau Google OAuth untuk menyinkronkan data ke PostgreSQL secara aman.
- **Installable PWA:** Bisa dipasang ke layar utama di ponsel maupun desktop dengan mode tampilan `standalone`.

---

## Core Modules

Empat modul utama dengan data yang saling terhubung. Contohnya, saat mencatat pembayaran utang, transaksi otomatis terbuat dan saldo dompet ikut diperbarui.

### 1. Keuangan & Budget Engine
Dirancang mengikuti pola keuangan mahasiswa, bukan sekadar kalender bulan standar.

- **Custom Budget Cycle:** Tanggal mulai siklus anggaran bisa disesuaikan dengan jadwal kiriman atau gajian agar sisa jatah harian tetap akurat.
- **Multi-wallet Tracking:** Preset bawaan untuk 12 bank dan 6 e-wallet populer (BCA, Mandiri, BRI, BNI, SeaBank, Jago, GoPay, DANA, OVO, dan lainnya), ditambah dompet tunai serta kustom.
- **Category Guardrails:** Plafon belanja per kategori dengan indikator sisa jatah harian, tanpa perlu membuka laporan penuh.
- **Tagihan & Target Tabungan:** Halaman khusus untuk jadwal jatuh tempo, riwayat bayar, dan progres tiap target tabungan.
- **Analytics & E-Statement:** Proporsi pengeluaran per kategori dan dompet, tren 6 bulan, pola belanja mingguan, serta rekening koran yang bisa dicetak ke PDF atau diekspor ke CSV.

### 2. Akademik & GPA Tracker
Data akademik diarsipkan terpisah per semester, jadi histori mata kuliah, presensi, dan nilai tidak saling bercampur.

- **Manajemen Mata Kuliah (Semester 1 sampai 8):** Kelola SKS, jadwal, ruang kelas, dan kontak dosen per semester.
- **Presensi 16 Pertemuan:** Tandai kehadiran dengan sekali ketuk, lengkap dengan hitungan sisa jatah alpa sebelum UAS.
- **Tugas & Catatan Materi:** Hubungkan deadline tugas, catatan kuliah, dan kisi-kisi ujian langsung ke mata kuliah terkait.
- **Kalkulator IPS & IPK Otomatis:** Hitung IPS dari bobot SKS dan nilai huruf, disertai pantauan IPK kumulatif menuju target kelulusan.

### 3. Ekstra & SehatKu
Utilitas tambahan yang sering dibutuhkan mahasiswa tanpa harus pindah aplikasi.

- **Utang & Piutang:** Simpan riwayat cicilan yang langsung terhubung ke transaksi dan saldo dompet pilihan.
- **Fuel Tracker:** Catat pengisian BBM untuk memantau efisiensi `km/L` dan estimasi isi tangki.
- **Maintenance Reminder:** Pengingat servis berbasis kilometer dan waktu dengan indikator kondisi oli mesin, oli gardan, dan servis berkala.
- **SehatKu (Wellness Module):** Catat hidrasi, tidur, mood, kebiasaan harian, latihan napas, BMI, jadwal obat, hingga kunjungan dokter.

### 4. Profil, KTM Digital & Identitas
Ringkasan lintas modul sekaligus kartu identitas mahasiswa di dalam aplikasi.

- **KTM Digital:** Menampilkan kampus, jurusan, semester aktif, IPK, dan saldo dalam satu kartu ringkas.
- **Client-side Avatar Pipeline:** Foto profil dipotong persegi dan dikompres di browser sebelum diunggah ke Supabase Storage, dengan fallback lokal jika unggahan gagal.
- **Cross-module Snapshot:** Ringkasan metrik inti seperti IPK, SKS aktif, jumlah dompet, dan target tabungan di satu tempat.

---

## Architecture

MyKuliahLife berjalan sebagai **serverless-first SPA** tanpa server aplikasi terpisah. React menangani UI dan state, Vite mengelola bundling, dan Supabase menyediakan autentikasi, PostgreSQL, serta storage.

```text
Client (Browser / Installed PWA)
├── React 18 SPA (Vite 6)
├── localStorage            -> Penyimpanan terpisah untuk Mode Tamu & fallback avatar
└── supabase-js (PKCE Flow)
    ├── Supabase Auth       -> Email/Password, OTP, Google OAuth, Password Reset
    ├── PostgreSQL + RLS    -> Ownership policies, immutable triggers, CHECK constraints
    └── Supabase Storage    -> Avatar bucket dengan akses per folder auth.uid()
```

**Keputusan Teknis Utama**
- **Direct-to-DB dengan Zero-Trust Policies:** Frontend hanya memakai anon/publishable key. Otorisasi sepenuhnya dikunci lewat PostgreSQL Row Level Security (RLS), bukan hanya lewat UI.
- **Namespace Storage Terpisah:** Key `localStorage` untuk Mode Tamu dipisahkan dari data akun supaya hasil coba-coba lokal tidak tercampur ke data cloud saat login.
- **Hardening Build Produksi:** Vite menonaktifkan source map di produksi dan menghapus pemanggilan `console` maupun `debugger` saat `vite build`.

---

## Security

Lapisan keamanan diterapkan dari database, edge headers, sampai validasi di sisi klien.

| Lapisan | Implementasi |
| :--- | :--- |
| **Database Authorization** | RLS aktif di semua tabel pengguna. Policy kepemilikan mencegah akses lintas akun, baik dari UI maupun API langsung. |
| **Ownership Integrity** | Trigger database mengunci kolom `user_id` dan `profiles.id` agar tidak bisa diubah setelah dibuat. Fungsi `SECURITY DEFINER` membatasi `search_path` (mitigasi CWE-426). |
| **Data Validation** | `CHECK` constraints di skema PostgreSQL menjaga integritas data dan menolak payload tidak valid. |
| **Storage Isolation** | Policy `SELECT`, `INSERT`, `UPDATE`, dan `DELETE` pada bucket `avatars` dibatasi ke folder `auth.uid()` untuk mencegah penimpaan file dan user enumeration. |
| **Authentication** | Supabase Auth dengan PKCE flow, verifikasi OTP, reset password, dan Google OAuth. |
| **Edge Security Headers** | `vercel.json` dan `public/_headers` memasang CSP, HSTS (preload), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP, dan CORP. |
| **Client-side Defenses** | Sanitasi URL (hanya `http`/`https`), proteksi CSV Formula Injection (OWASP CWE-1236, RFC 4180), validasi email RFC 5322, serta filter password umum dan kekuatan kata sandi. |

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 18.3, JavaScript (ESNext), Modular CSS, Lucide React |
| **Build Tool** | Vite 6.2 |
| **Auth** | Supabase Auth (Email/Password, OTP, Google OAuth, PKCE) |
| **Database** | PostgreSQL dengan Row Level Security (Supabase) |
| **Object Storage** | Supabase Storage (scoped avatar uploads) |
| **Local Persistence** | Web Storage API (`localStorage`) |
| **Hosting & Edge** | Vercel, Web App Manifest (PWA) |

---

## Project Structure

```text
MyKuliahLife/
├── public/                 # Aset statis, manifest PWA, ikon, security.txt, privacy & terms
├── src/
│   ├── assets/             # Maskot, ikon kategori, brand dompet, & modul ekstra
│   ├── components/
│   │   ├── academic/       # Mata kuliah, jadwal, presensi, tugas, & nilai
│   │   ├── auth/           # Alur autentikasi & registrasi
│   │   ├── charts/         # Visualisasi grafik & analitik keuangan
│   │   ├── common/         # Primitif UI shared & navigasi
│   │   ├── desktop/        # Layout workspace desktop
│   │   ├── extras/         # Utang-piutang, BBM, & servis kendaraan
│   │   ├── finance/        # Dompet, anggaran, tagihan, mutasi, & laporan
│   │   └── health/         # SehatKu (wellness & catatan medis)
│   ├── constants/          # Data awal & konfigurasi default aplikasi
│   ├── context/            # State global (AppContext)
│   ├── hooks/              # Custom React hooks
│   ├── services/           # Klien Supabase & lapisan sinkronisasi data
│   ├── styles/             # Design tokens & stylesheet modular
│   ├── utils/              # Formatters, kalkulasi siklus, helper modul, & utilitas keamanan
│   └── views/              # Entry views tiap modul utama
├── supabase/
│   └── migrations/         # Skema PostgreSQL, trigger, constraint, & policy RLS
├── index.html              # Entry point HTML & splash screen pra-React
├── vercel.json             # Rewrite SPA, halaman legal, & security headers
└── vite.config.js          # Konfigurasi dev server & hardening build produksi
```

---

## Getting Started

### Prerequisites
- **Node.js** `>= 18` dan **npm**
- **Supabase CLI** (opsional, hanya dibutuhkan jika memakai backend database sendiri)

> Tanpa konfigurasi Supabase pun aplikasi langsung jalan penuh menggunakan **Mode Tamu** berbasis `localStorage`.

### 1. Clone & Install

```bash
git clone https://github.com/farhanbaihaqi20/MyKuliahLife.git
cd MyKuliahLife
npm install
```

### 2. Environment Setup (Optional)

Buat file `.env.local` di root proyek, lalu masukkan kredensial dari dashboard Supabase. Gunakan **anon/publishable key**, jangan gunakan `service_role` key di sisi klien.

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 3. Database Migrations (Optional)

Script `db:link` di `package.json` masih mengarah ke project referensi. Tautkan dulu ke project Supabase sendiri, lalu jalankan migrasi:

```bash
npx supabase link --project-ref <your-project-ref>
npm run db:push
```

### 4. Start Dev Server

```bash
npm run dev
```

Aplikasi berjalan secara lokal di `http://localhost:5188`.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Menjalankan Vite dev server di port `5188` |
| `npm run build` | Build produksi teroptimasi ke folder `dist/` |
| `npm run preview` | Preview hasil build lokal dari folder `dist/` |
| `npm run db:new` | Membuat file migrasi Supabase baru |
| `npm run db:push` | Mendorong semua migrasi ke project Supabase aktif |

---

## Deployment

Proyek ini siap di-deploy ke **Vercel** dengan pengaturan standar:

- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variables:** `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`

File [`vercel.json`](vercel.json) sudah menangani SPA fallback routing, rewrite halaman `/privacy` dan `/terms`, serta security headers di edge.

---

## Roadmap

Empat modul inti, sinkronisasi Supabase, dan PWA sudah aktif di produksi. Dua fitur pratinjau di modul Ekstra masuk daftar rilis berikutnya:

- [x] Core modules: Keuangan, Akademik, Ekstra, dan SehatKu
- [x] Sinkronisasi Supabase, hardening RLS, dan manifest PWA
- [ ] **Kalkulator Split Bill:** Hitung patungan makan, sewa lapangan, atau tugas kelompok
- [x] **Statistik Gaya Hidup:** Analisis perbandingan belanja gaya hidup dan kebutuhan kuliah

---

## Contributing

Pull request, laporan bug, dan masukan perbaikan sangat terbuka melalui GitHub:

1. **Bug Report:** Sertakan langkah reproduksi, hasil yang diharapkan, dan screenshot jika terkait tampilan.
2. **Feature atau Perubahan Besar:** Buka **Issue** terlebih dahulu untuk mendiskusikan ruang lingkup dan pendekatan teknis sebelum membuat Pull Request.

---

## License

Dirilis di bawah lisensi **[Apache License 2.0](LICENSE)**. Penggunaan komersial, modifikasi, dan distribusi ulang diperbolehkan dengan ketentuan:

1. Menyertakan file [`LICENSE`](LICENSE) dan [`NOTICE`](NOTICE) sebagai atribusi kepada **Farhan Baihaqi**.
2. Mendokumentasikan perubahan pada file yang dimodifikasi.
3. Tidak memakai nama atau merek **MyKuliahLife** untuk produk turunan tanpa izin tertulis.

---

<div align="center">
  <sub>Built by <strong>Farhan Baihaqi</strong></sub><br />
  <sub><a href="https://www.mykuliahlife.web.id/">MyKuliahLife</a> &middot; <a href="https://www.mykuliahlife.web.id/privacy.html">Kebijakan Privasi</a> &middot; <a href="https://www.mykuliahlife.web.id/terms.html">Ketentuan Layanan</a></sub>
</div>
