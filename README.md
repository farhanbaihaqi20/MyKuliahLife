<div align="center">
  <img src="public/logo.png" alt="MyKuliahLife" width="112" />

  <h1>MyKuliahLife</h1>
  <p>Satu aplikasi untuk atur keuangan, perkuliahan, dan rutinitas harian mahasiswa.</p>

  <p>
    <a href="https://mykuliahlife.web.id"><strong>Buka Live Demo &rarr; mykuliahlife.web.id</strong></a>
  </p>

  <p>
    <a href="https://mykuliahlife.web.id"><img src="https://img.shields.io/badge/Live%20Demo-mykuliahlife.web.id-1665D8?style=flat-square&logo=googlechrome&logoColor=white" alt="Live Demo" /></a>
    <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=0F172A" alt="React 18.3" /></a>
    <a href="https://vitejs.dev/"><img src="https://img.shields.io/badge/Vite-6.2-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 6.2" /></a>
    <a href="https://supabase.com/"><img src="https://img.shields.io/badge/Supabase-PostgreSQL%20%26%20Auth-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" /></a>
    <a href="https://web.dev/progressive-web-apps/"><img src="https://img.shields.io/badge/PWA-Installable-0EA5E9?style=flat-square&logo=pwa&logoColor=white" alt="PWA" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-0F172A?style=flat-square" alt="Apache 2.0 License" /></a>
  </p>

  <p>
    <a href="#preview">Preview</a> &middot;
    <a href="#fitur">Fitur</a> &middot;
    <a href="#tech-stack">Tech Stack</a> &middot;
    <a href="#menjalankan-secara-lokal">Instalasi</a> &middot;
    <a href="#roadmap">Roadmap</a> &middot;
    <a href="#lisensi--atribusi">Lisensi</a>
  </p>
</div>

---

## Preview

| Beranda | Keuangan & Dompet | Akademik & Jadwal | Ekstra & SehatKu |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/beranda.png" alt="Beranda MyKuliahLife" width="210" /> | <img src="docs/screenshots/keuangan.png" alt="Keuangan dan Dompet MyKuliahLife" width="210" /> | <img src="docs/screenshots/akademik.png" alt="Akademik dan Jadwal MyKuliahLife" width="210" /> | <img src="docs/screenshots/ekstra.png" alt="Menu Lainnya dan SehatKu MyKuliahLife" width="210" /> |

> Coba langsung tanpa daftar akun menggunakan **Mode Demo Tamu** di **[mykuliahlife.web.id](https://mykuliahlife.web.id)**.

---

## Ringkasan

Kebanyakan mahasiswa harus pindah-pindah aplikasi untuk urusan dasar: catatan pengeluaran di satu tempat, jadwal kuliah dan tugas di tempat lain, hitung IPK pakai spreadsheet, belum lagi catat utang teman, bensin motor, sampai jadwal tidur.

**MyKuliahLife** menggabungkan semuanya ke dalam satu **Progressive Web App (PWA)** yang ringan dan nyaman dipakai dari HP. Aplikasi ini langsung bisa dicoba secara offline lewat **Mode Tamu**, atau disinkronkan lintas perangkat menggunakan **Supabase**.

---

## Fitur

### Keuangan
* **Multi-Dompet** — Pantau saldo rekening bank (BCA, SeaBank, Mandiri, BRI, BNI, BSI, Bank Jago, CIMB Niaga), e-wallet (GoPay, DANA, OVO, ShopeePay), uang tunai, hingga dompet kustom buatan sendiri.
* **Siklus Anggaran Fleksibel** — Tanggal awal bulan bisa disesuaikan dengan hari kiriman atau gajian, lengkap dengan batas belanja per kategori dan indikator *burn-rate*.
* **Tagihan & Target Tabungan** — Catat tagihan rutin (kos, listrik, Wi-Fi, UKT) beserta jatuh tempo, dan lacak progres tabungan untuk kebutuhan tertentu.
* **Laporan & Analitik** — Visualisasi proporsi pengeluaran per kategori/dompet dengan *drill-down* mutasi, **Pola Hari Terboros** (Senin–Minggu), komparasi 6 bulan terakhir, dan ringkasan rekening koran.

### Akademik & IPK
* **Multi-Semester (1–8)** — Arsipkan dan kelola mata kuliah per semester tanpa tumpang tindih.
* **Jadwal & Smart Presensi** — Simpan SKS, ruang kelas, kontak dosen, serta hitung sisa toleransi ketidakhadiran supaya aman sebelum UAS.
* **Tugas & Catatan Materi** — Checklist tugas yang terhubung langsung ke mata kuliah, ditambah ruang catatan singkat untuk materi atau kisi-kisi ujian.
* **Kalkulator IPS & Simulasi IPK** — Hitung IPS otomatis dari bobot SKS dan nilai huruf (A–E), pantau IPK kumulatif *real-time*, dan simulasikan target predikat kelulusan.

### Ekstra & SehatKu
* **Utang & Piutang** — Catat uang dipinjamkan atau kasbon beserta riwayat cicilan/pelunasan yang terhubung ke transaksi tanpa mengacaukan anggaran bulanan.
* **BBM & Kendaraan** — Catat pengisian bensin, lihat estimasi tangki visual, dan hitung efisiensi konsumsi bahan bakar (`km/L`).
* **Servis & Ganti Oli** — Pengingat perawatan motor (oli mesin, oli gardan, servis berkala) berdasarkan kilometer dan waktu dengan indikator kondisi kendaraan.
* **SehatKu** — Ruang wellness terpisah untuk melacak hidrasi, tidur, *mood check-in*, kebiasaan harian, latihan napas (*breathing reset*), kalkulator BMI, serta catatan obat dan kunjungan dokter.

### Profil, KTM Digital & Privasi
* **KTM Digital** — Tampilan kartu mahasiswa dengan info kampus, jurusan, semester aktif, dan barcode ID.
* **Avatar Lokal (Tanpa Upload ke Server)** — Foto profil dikompres langsung di browser via HTML5 Canvas (~20 KB) dan disimpan di `localStorage` perangkat.
* **Ringkasan Eksekutif** — Lihat metrik penting (IPK, SKS aktif, tugas belum selesai, total saldo, belanja berjalan, dan tagihan aktif) dalam satu layar.
* **Keamanan Data** — Seluruh tabel Supabase dilindungi kebijakan *Row Level Security (RLS)* sehingga data tiap pengguna terisolasi ketat.

---

## Tech Stack

| Bagian | Teknologi |
| :--- | :--- |
| Frontend | React 18.3, JavaScript (ESNext), Modern Vanilla CSS |
| Build Tool | Vite 6.2 |
| Backend & Auth | Supabase (PostgreSQL, Auth, Row Level Security) |
| Offline & Media | Web Storage API (`localStorage`), HTML5 Canvas |
| UI & Ikon | Lucide React, Canvas Confetti |
| Deployment | Vercel, PWA Web App Manifest |

---

## Struktur Proyek

```text
MyKuliahLife/
├── public/                 # Aset statis, manifest PWA, ikon, terms & privacy
├── src/
│   ├── assets/             # Maskot, ikon kategori, dompet, & modul ekstra
│   ├── components/
│   │   ├── academic/       # Komponen mata kuliah & jadwal
│   │   ├── auth/           # Komponen login & registrasi
│   │   ├── charts/         # Grafik pengeluaran & analitik
│   │   ├── common/         # Komponen UI shared & navigasi
│   │   ├── desktop/        # Adaptasi tampilan desktop
│   │   ├── extras/         # Utang-piutang, BBM, & servis kendaraan
│   │   ├── finance/        # Dompet, anggaran, tagihan, mutasi, & laporan
│   │   └── health/         # Modul SehatKu (wellness & catatan medis)
│   ├── context/            # State global (AppContext)
│   ├── hooks/              # Custom React hooks
│   ├── services/           # Klien Supabase & sinkronisasi data
│   ├── styles/             # Design tokens & stylesheet modular
│   ├── utils/              # Helper format mata uang, tanggal, & kalkulasi
│   └── views/              # Halaman utama aplikasi
├── supabase/
│   └── migrations/         # Skema PostgreSQL & kebijakan RLS
├── index.html              # Entry point + instant pre-React splash screen
└── vercel.json             # Konfigurasi routing & security headers
```

---

## Menjalankan Secara Lokal

### Prasyarat
* **Node.js** 18+ dan **npm**
* Akun **Supabase** *(opsional — aplikasi tetap bisa dijalankan langsung memakai Mode Tamu)*

### Langkah Instalasi

```bash
# 1. Clone repositori
git clone https://github.com/farhanbaihaqi20/MyKuliahLife.git
cd MyKuliahLife

# 2. Install dependensi
npm install
```

Buat file `.env.local` di root proyek jika ingin menghubungkan ke instance Supabase milikmu:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Jalankan migrasi database di `supabase/migrations/` (opsional jika menggunakan Supabase sendiri):

```bash
npm run db:push
```

Jalankan server development atau build produksi:

```bash
# Development
npm run dev

# Build & preview produksi
npm run build
npm run preview
```

---

## Roadmap

- [x] Modul Keuangan (Multi-dompet, siklus anggaran, tagihan, target tabungan, analitik)
- [x] Modul Akademik (Multi-semester, presensi pintar, tugas, catatan kuliah)
- [x] Kalkulator IPS, IPK kumulatif, & simulasi predikat kelulusan
- [x] Modul Ekstra (Utang & Piutang, BBM & Kendaraan, Servis & Ganti Oli)
- [x] Modul SehatKu (Hidrasi, tidur, mood, habit, latihan napas, BMI, catatan medis)
- [x] Dukungan PWA penuh & *hardening* keamanan Supabase RLS
- [ ] **Kalkulator Split Bill** — Hitung patungan makan, sewa lapangan, atau tugas kelompok
- [ ] **Statistik Gaya Hidup** — Perbandingan kebiasaan belanja gaya hidup vs kebutuhan kuliah

---

## Kontribusi

Pull request, laporan bug, dan usulan fitur sangat diterima. Untuk perubahan besar, silakan buka *Issue* terlebih dahulu supaya arah perubahannya bisa didiskusikan sebelum mulai coding.

---

## Lisensi & Atribusi

Proyek ini dirilis di bawah lisensi **[Apache License 2.0](LICENSE)**.

Kamu bebas menggunakan (termasuk untuk keperluan komersial), memodifikasi, dan melakukan *fork* terhadap repositori ini, dengan syarat:
1. Menyertakan salinan berkas [`LICENSE`](LICENSE) dan [`NOTICE`](NOTICE) sebagai atribusi kepada pembuat asli (**Farhan Baihaqi**).
2. Mencantumkan catatan perubahan yang jelas apabila memodifikasi berkas kode sumber.
3. Tidak menggunakan nama atau merek **MyKuliahLife** untuk mempromosikan produk turunan tanpa izin.

---

<div align="center">
  <sub>Built by <strong>Farhan Baihaqi</strong></sub>
</div>
