<div align="center">
  <img src="public/logo.png" alt="Logo MyKuliahLife" width="96" />

  <h1>MyKuliahLife</h1>

  <p><strong>Satu workspace untuk kehidupan kuliah.</strong></p>

  <p>Kelola keuangan, jadwal dan presensi, capaian akademik, hingga kebiasaan harian<br />
  dalam satu PWA yang cepat, aman, dan bisa dipasang di semua perangkat.</p>

  <p>
    <a href="https://www.mykuliahlife.web.id/"><img src="https://img.shields.io/badge/Live-mykuliahlife.web.id-1665D8?style=flat-square&logo=googlechrome&logoColor=white" alt="Aplikasi live" /></a>
    <a href="package.json"><img src="https://img.shields.io/badge/version-1.0.0-334155?style=flat-square" alt="Versi 1.0.0" /></a>
    <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-18.3-149ECA?style=flat-square&logo=react&logoColor=white" alt="React 18.3" /></a>
    <a href="https://vitejs.dev/"><img src="https://img.shields.io/badge/Vite-6.2-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 6.2" /></a>
    <a href="https://supabase.com/"><img src="https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20RLS-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" /></a>
    <a href="https://web.dev/progressive-web-apps/"><img src="https://img.shields.io/badge/PWA-Installable-0EA5E9?style=flat-square&logo=pwa&logoColor=white" alt="PWA" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache--2.0-0F172A?style=flat-square" alt="Lisensi Apache 2.0" /></a>
    <a href="../../issues/new/choose"><img src="https://img.shields.io/badge/PRs-welcome-2EA043?style=flat-square" alt="Pull request diterima" /></a>
  </p>

  <p>
    <a href="#pratinjau">Pratinjau</a> &middot;
    <a href="#ikhtisar">Ikhtisar</a> &middot;
    <a href="#modul-inti">Modul inti</a> &middot;
    <a href="#arsitektur">Arsitektur</a> &middot;
    <a href="#keamanan">Keamanan</a> &middot;
    <a href="#teknologi">Teknologi</a> &middot;
    <a href="#mulai-cepat">Mulai cepat</a> &middot;
    <a href="#menjalankan-tes">Tes</a> &middot;
    <a href="#roadmap">Roadmap</a> &middot;
    <a href="#lisensi">Lisensi</a>
  </p>
</div>

---

## Pratinjau

Tampilan mobile-first: satu tangan untuk mencatat, layar lebar untuk membaca laporan.

| Beranda | Keuangan & Dompet | Akademik & Jadwal | Ekstra & SehatKu |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/beranda.png" alt="Beranda MyKuliahLife" width="210" /> | <img src="docs/screenshots/keuangan.png" alt="Modul keuangan dan dompet" width="210" /> | <img src="docs/screenshots/akademik.png" alt="Modul akademik dan jadwal kuliah" width="210" /> | <img src="docs/screenshots/ekstra.png" alt="Modul ekstra dan SehatKu" width="210" /> |

> Coba langsung tanpa mendaftar: **[www.mykuliahlife.web.id](https://www.mykuliahlife.web.id/)**. Buka **Mode Tamu** dan semua fitur aktif dengan data lokal.

---

## Ikhtisar

Tiga kebutuhan utama mahasiswa biasanya tersebar di tiga tempat berbeda: pengeluaran dicatat di satu aplikasi, jadwal dan tugas di tempat lain, dan IPK dihitung manual di spreadsheet. **MyKuliahLife** menyatukan ketiganya dalam satu workspace, ditambah utang-piutang, konsumsi BBM, perawatan kendaraan, dan kebiasaan harian.

Fokus produknya sederhana: **cepat dipakai saat mobile, cukup lega untuk dianalisis di desktop.**

- **Mobile-first, desktop-ready.** Pencatatan harian selesai dalam beberapa ketukan; tampilan desktop membuka ruang lebih luas untuk laporan dan perencanaan anggaran.
- **Mode Tamu tanpa login.** Semua fitur bisa dicoba langsung di browser tanpa membuat akun. Data mode tamu disimpan di perangkat dan tidak pernah dikirim ke database.
- **Cloud sync lintas perangkat.** Masuk dengan email, OTP, atau Google OAuth untuk menyimpan data ke PostgreSQL dengan otorisasi per baris.
- **PWA yang bisa dipasang.** Tambahkan ke layar utama di ponsel maupun desktop dan buka dalam mode `standalone` tanpa alamat bar browser.

### Batasan yang perlu diketahui

- Mode Tamu menyimpan data di `localStorage`, jadi data hilang jika penyimpanan browser dibersihkan. Gunakan akun dengan Supabase untuk sinkronisasi.
- Aplikasi dirancang untuk konteks kampus Indonesia: mata uang Rupiah, format tanggal Indonesia, dan preset bank/e-wallet lokal.

---

## Modul inti

Empat modul dengan data yang saling terhubung. Saat mencatat pembayaran utang, transaksi otomatis terbentuk dan saldo dompet ikut diperbarui.

### 1. Keuangan & budget engine

Pola keuangan mahasiswa tidak selalu mengikuti kalender bulan standar, jadi siklus anggaran dibuat bisa disesuaikan.

- **Siklus anggaran kustom.** Atur tanggal mulai siklus mengikuti jadwal kiriman atau gajian agar sisa jatah harian tetap akurat.
- **Multi-dompet.** Preset 12 bank dan 6 e-wallet populer (BCA, Mandiri, BRI, BNI, SeaBank, Jago, BSI, CIMB, Permata, Jenius, GoPay, DANA, OVO, ShopeePay, dan lainnya), ditambah dompet tunai serta dompet kustom.
- **Category guardrails.** Plafon belanja per kategori dengan indikator sisa jatah harian, tanpa harus membuka laporan penuh.
- **Tagihan dan target tabungan.** Halaman khusus untuk jatuh tempo, riwayat pembayaran, dan progres tiap target.
- **Analitik dan e-statement.** Proporsi pengeluaran per kategori dan dompet, tren 6 bulan, pola belanja mingguan, serta rekening koran yang bisa dicetak ke PDF atau diekspor ke CSV dan Excel.

### 2. Akademik & GPA tracker

Data akademik diarsipkan per semester, sehingga riwayat mata kuliah, presensi, dan nilai tidak saling bercampur.

- **Manajemen mata kuliah (semester 1 sampai 8).** Kelola SKS, jadwal, ruang kelas, dan kontak dosen per semester.
- **Presensi 16 pertemuan.** Tandai kehadiran dengan sekali ketuk, lengkap dengan hitungan sisa jatah alpa sebelum UAS.
- **Tugas dan catatan materi.** Hubungkan tenggat tugas, catatan kuliah, dan kisi-kisi ujian langsung ke mata kuliah terkait.
- **Kalkulator IPS dan IPK.** Hitung IPS dari bobot SKS dan nilai huruf, dengan pantauan IPK kumulatif menuju target kelulusan.

### 3. Ekstra & SehatKu

Utilitas yang sering dibutuhkan mahasiswa, tanpa perlu pindah aplikasi.

- **Utang dan piutang.** Simpan riwayat cicilan yang terhubung langsung ke transaksi dan saldo dompet pilihan.
- **Fuel tracker.** Catat pengisian BBM untuk memantau efisiensi `km/L` dan estimasi isi tangki.
- **Pengingat perawatan.** Jadwal servis berbasis kilometer dan waktu, dengan indikator kondisi oli mesin, oli gardan, dan servis berkala.
- **SehatKu.** Catat hidrasi, tidur, mood, kebiasaan harian, latihan napas, BMI, jadwal obat, hingga kunjungan dokter.

### 4. Profil, KTM digital & identitas

Ringkasan lintas modul sekaligus kartu identitas mahasiswa di dalam aplikasi.

- **KTM digital.** Kampus, jurusan, semester aktif, IPK, dan saldo dalam satu kartu ringkas.
- **Avatar pipeline di sisi klien.** Foto profil dipotong persegi dan dikompres di browser sebelum diunggah ke Supabase Storage, dengan fallback lokal jika unggahan gagal.
- **Snapshot lintas modul.** IPK, SKS aktif, jumlah dompet, dan target tabungan dalam satu tempat.

---

## Arsitektur

MyKuliahLife berjalan sebagai **serverless-first SPA** tanpa server aplikasi terpisah. React menangani UI dan state, Vite mengelola bundling, dan Supabase menyediakan autentikasi, PostgreSQL, serta object storage.

```text
Client (Browser / PWA terpasang)
├── React 18 SPA (Vite 6)
├── localStorage            -> namespace terpisah untuk Mode Tamu & fallback avatar
└── supabase-js (PKCE flow)
    ├── Supabase Auth       -> Email/Password, OTP, Google OAuth, reset password
    ├── PostgreSQL + RLS    -> policy kepemilikan, trigger immutable, CHECK constraint
    └── Supabase Storage    -> bucket avatar, akses dibatasi per folder auth.uid()
```

**Keputusan teknis utama**

- **Direct-to-database dengan policy zero-trust.** Frontend hanya memegang anon/publishable key. Otorisasi sepenuhnya dijaga PostgreSQL Row Level Security, bukan hanya oleh UI.
- **Namespace penyimpanan terpisah.** Key `localStorage` untuk Mode Tamu dipisahkan dari data akun, sehingga data percobaan lokal tidak tercampur ke data cloud saat pengguna login.
- **Outbox untuk sinkronisasi.** Perubahan transaksi masuk antrean lokal lebih dulu, lalu dikirim ke Supabase dengan koalesensi dan rekonsiliasi berbasis `tx.id` agar delta tidak pernah diterapkan dua kali.
- **Hardening build produksi.** `vite build` mematikan source map dan membuang pemanggilan `console` serta `debugger`.

---

## Keamanan

Lapisan pertahanan dipasang berlapis: database, edge header, sampai validasi di sisi klien.

| Lapisan | Implementasi |
| :--- | :--- |
| **Otorisasi database** | RLS aktif di semua tabel pengguna. Policy kepemilikan mencegah akses lintas akun, baik lewat UI maupun pemanggilan API langsung. |
| **Integritas kepemilikan** | Trigger database mengunci kolom `user_id` dan `profiles.id` agar tidak bisa diubah setelah dibuat. Fungsi `SECURITY DEFINER` membatasi `search_path` (mitigasi CWE-426). |
| **Validasi data** | `CHECK` constraint pada skema PostgreSQL menjaga integritas data dan menolak payload tidak valid. |
| **Isolasi storage** | Policy `SELECT`, `INSERT`, `UPDATE`, dan `DELETE` pada bucket `avatars` dibatasi ke folder `auth.uid()` untuk mencegah penimpaan file dan enumerasi pengguna. |
| **Autentikasi** | Supabase Auth dengan PKCE flow, verifikasi OTP, reset password, dan Google OAuth. Filter password umum serta indikator kekuatan kata sandi di sisi klien. |
| **Security header di edge** | `vercel.json` dan `public/_headers` memasang CSP, HSTS (preload), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP, dan CORP. |
| **Pertahanan sisi klien** | Sanitasi URL (hanya `http`/`https`), proteksi CSV formula injection (OWASP CWE-1236, RFC 4180), validasi email RFC 5322. |

Menemukan celah keamanan? Jangan buka issue publik. Ikuti panduan di [SECURITY.md](SECURITY.md).

---

## Teknologi

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend** | React 18.3, JavaScript (ESNext), CSS modular, Lucide React |
| **Build tool** | Vite 6.2 |
| **Autentikasi** | Supabase Auth (email/password, OTP, Google OAuth, PKCE) |
| **Database** | PostgreSQL dengan Row Level Security (Supabase) |
| **Object storage** | Supabase Storage (unggahan avatar terbatas per pengguna) |
| **Penyimpanan lokal** | Web Storage API (`localStorage`) |
| **Hosting & edge** | Vercel, Web App Manifest (PWA) |
| **Pengujian** | Node.js built-in test runner (`node --test`) |

---

## Struktur proyek

```text
MyKuliahLife/
├── public/                 # Aset statis: manifest PWA, ikon, robots.txt, sitemap.xml,
│                           # halaman privacy/terms/security, dan _headers
├── src/
│   ├── assets/             # Maskot, ikon kategori, brand dompet, aset modul ekstra
│   ├── components/
│   │   ├── academic/       # Mata kuliah, jadwal, presensi, tugas, nilai
│   │   ├── auth/           # Alur autentikasi dan registrasi
│   │   ├── charts/         # Visualisasi grafik dan analitik keuangan
│   │   ├── common/         # Primitif UI bersama dan navigasi
│   │   ├── desktop/        # Layout workspace desktop
│   │   ├── extras/         # Utang-piutang, BBM, perawatan kendaraan
│   │   ├── finance/        # Dompet, anggaran, tagihan, mutasi, laporan
│   │   └── health/         # SehatKu (wellness dan catatan medis)
│   ├── constants/          # Data awal dan konfigurasi default
│   ├── context/            # State global (AppContext)
│   ├── hooks/              # Custom React hook
│   ├── services/           # Klien Supabase dan lapisan sinkronisasi data
│   ├── styles/             # Design token dan stylesheet modular
│   ├── utils/              # Formatter, kalkulasi siklus, ledger, utilitas keamanan
│   ├── views/              # Entry view tiap modul utama
│   ├── App.jsx             # Root komponen dan routing view
│   └── main.jsx            # Bootstrap React
├── supabase/
│   └── migrations/         # 20 migrasi: skema, trigger, constraint, policy RLS, RPC atomik
├── tests/                  # Unit test ledger, sinkronisasi, dan perhitungan siklus
├── docs/screenshots/       # Tangkapan layar untuk README
├── index.html              # Entry point HTML dan splash screen pra-React
├── vercel.json             # Rewrite SPA, halaman legal, security header
└── vite.config.js          # Dev server dan hardening build produksi
```

---

## Mulai cepat

### Prasyarat

- **Node.js** `>= 18` dan **npm**
- **Supabase CLI** (opsional, hanya jika memakai database sendiri)

> Tanpa konfigurasi Supabase, aplikasi tetap berjalan penuh dengan **Mode Tamu** berbasis `localStorage`.

### 1. Clone dan instal

```bash
git clone https://github.com/farhanbaihaqi20/MyKuliahLife.git
cd MyKuliahLife
npm install
```

### 2. Konfigurasi environment (opsional)

Buat `.env.local` di root proyek dan isi kredensial dari dashboard Supabase. Gunakan **anon/publishable key**, dan jangan pernah menaruh `service_role` key di sisi klien.

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 3. Migrasi database (opsional)

Script `db:link` di `package.json` masih menunjuk ke project referensi. Tautkan dulu ke project Supabase milikmu, lalu dorong migrasinya:

```bash
npx supabase link --project-ref <your-project-ref>
npm run db:push
```

### 4. Jalankan dev server

```bash
npm run dev
```

Aplikasi berjalan di `http://localhost:5188`.

### Script yang tersedia

| Perintah | Keterangan |
| :--- | :--- |
| `npm run dev` | Menjalankan Vite dev server di port `5188` |
| `npm run build` | Build produksi teroptimasi ke `dist/` |
| `npm run preview` | Pratinjau hasil build dari `dist/` |
| `npm test` | Menjalankan seluruh unit test dengan `node --test` |
| `npm run db:link` | Menautkan CLI ke project Supabase |
| `npm run db:new` | Membuat file migrasi Supabase baru |
| `npm run db:push` | Mendorong semua migrasi ke project Supabase aktif |

---

## Menjalankan tes

Tes berjalan tanpa Supabase, tanpa `.env.local`, dan tanpa jaringan. Cukup Node.js.

```bash
npm test
```

Saat ini **33 tes** di tiga berkas, semuanya lulus:

| Berkas | Cakupan |
| :--- | :--- |
| `tests/walletLedger.test.js` | Saldo dompet, transfer, edit dan hapus transaksi, rollback berbasis `tx.id`, duplikasi nama dompet, alokasi persentase tanpa sisa, mode hapus akun. |
| `tests/syncOutbox.test.js` | Koalesensi outbox, persistensi antrean saat refresh, rekonsiliasi agar delta tidak diterapkan dua kali, paginasi data di atas 1000 baris. |
| `tests/utils.test.js` | Siklus anggaran tanpa off-by-one, format Rupiah, statistik presensi, evaluasi jadwal, pengingat perawatan, metrik kebiasaan, kekuatan kata sandi, alur `signUp`. |

Jalankan `npm test` dan `npm run build` sebelum membuka pull request.

---

## Deploy

Proyek ini siap di-deploy ke **Vercel** dengan pengaturan standar:

| Pengaturan | Nilai |
| :--- | :--- |
| **Build command** | `npm run build` |
| **Output directory** | `dist` |
| **Environment variables** | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` |

[`vercel.json`](vercel.json) sudah menangani fallback routing SPA, rewrite halaman `/privacy`, `/terms`, dan `/security`, serta security header di edge.

---

## Roadmap

Empat modul inti, sinkronisasi Supabase, dan PWA sudah aktif di produksi. Satu fitur masih dalam pengembangan:

- [x] Modul inti: Keuangan, Akademik, Ekstra, dan SehatKu
- [x] Sinkronisasi Supabase, hardening RLS, dan manifest PWA
- [x] Statistik gaya hidup: perbandingan belanja gaya hidup dan kebutuhan kuliah
- [ ] **Kalkulator split bill**: hitung patungan makan, sewa lapangan, atau tugas kelompok

Punya usulan lain? Buka [diskusi lewat issue](../../issues/new/choose).

---

## Kontribusi

Laporan bug dan usulan perbaikan sangat diterima:

1. **Bug report:** gunakan [template bug report](../../issues/new/choose), sertakan langkah reproduksi, hasil yang diharapkan, serta tangkapan layar jika menyangkut tampilan.
2. **Fitur atau perubahan besar:** buka issue lebih dulu untuk mendiskusikan ruang lingkup dan pendekatan teknis sebelum mengirim pull request.
3. **Pull request:** pastikan `npm test` dan `npm run build` lulus, jelaskan alasan perubahan, dan jaga satu PR untuk satu topik.

Untuk kerentanan keamanan, ikuti [SECURITY.md](SECURITY.md) dan jangan membuka issue publik.

---

## Lisensi

Dirilis di bawah **[Apache License 2.0](LICENSE)**. Penggunaan komersial, modifikasi, dan distribusi ulang diperbolehkan dengan ketentuan:

1. Sertakan [`LICENSE`](LICENSE) dan [`NOTICE`](NOTICE) sebagai atribusi kepada **Farhan Baihaqi**.
2. Dokumentasikan perubahan pada berkas yang dimodifikasi.
3. Jangan memakai nama atau merek **MyKuliahLife** untuk produk turunan tanpa izin tertulis.

---

<div align="center">
  <sub>Dibuat oleh <strong>Farhan Baihaqi</strong></sub><br />
  <sub>
    <a href="https://www.mykuliahlife.web.id/">Aplikasi</a> &middot;
    <a href="https://www.mykuliahlife.web.id/privacy">Kebijakan privasi</a> &middot;
    <a href="https://www.mykuliahlife.web.id/terms">Ketentuan layanan</a> &middot;
    <a href="https://www.mykuliahlife.web.id/security">Keamanan</a>
  </sub>
</div>
