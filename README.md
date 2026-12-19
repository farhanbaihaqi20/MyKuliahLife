<div align="center">
  <img src="public/logo.png" alt="MyKuliahLife" width="112" />

  <h1>MyKuliahLife</h1>
  <p><strong>Student Financial &amp; Academic OS</strong><br />
  Keuangan, perkuliahan, dan rutinitas harian mahasiswa dalam satu aplikasi.</p>

  <p>
    <a href="https://mykuliahlife.web.id"><strong>Buka Live &rarr; mykuliahlife.web.id</strong></a>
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
    <a href="#kenapa-mykuliahlife">Kenapa MyKuliahLife</a> &middot;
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


---

## Kenapa MyKuliahLife

Uang bulanan, jadwal kuliah, tugas, IPK, sampai pengingat servis motor biasanya tersebar di banyak aplikasi. MyKuliahLife menyatukannya dalam satu **Progressive Web App (PWA)** yang ringan, cepat dibuka dari HP, dan tetap nyaman dipakai di desktop.

Masuk dengan email atau Google untuk sinkronisasi lintas perangkat lewat **Supabase**. Ingin mencoba tanpa mendaftar? **Mode Tamu** menyimpan seluruh data di perangkatmu, jadi kamu bisa langsung menjelajahi semua fitur.

---

## Fitur

### Keuangan
* **Multi-dompet.** Kelola saldo 12 bank populer, 6 e-wallet, uang tunai, dan dompet kustom dalam satu dashboard. BCA, Mandiri, BRI, GoPay, DANA, dan OVO sudah dikenali otomatis.
* **Siklus anggaran fleksibel.** Sesuaikan tanggal mulai siklus dengan jadwal kiriman atau gajian, lalu tentukan plafon per kategori. Sisa jatah belanja harian dihitung otomatis.
* **Tagihan dan target tabungan.** Catat tagihan rutin seperti kos, listrik, Wi-Fi, dan UKT beserta jatuh tempo, lalu pantau progres setiap target tabungan.
* **Laporan dan analitik.** Lihat proporsi pengeluaran per kategori dan dompet, buka rincian mutasi, bandingkan tren 6 bulan terakhir, dan cek pola belanja mingguan. Rekening koran siap dicetak atau disimpan sebagai PDF, dan datanya bisa diekspor ke Excel (.csv).

### Akademik dan IPK
* **Multi-semester.** Kelola mata kuliah dari semester 1 sampai 8 tanpa data yang saling tumpang tindih.
* **Jadwal dan presensi pintar.** Simpan SKS, ruang kelas, dan kontak dosen. Presensi 16 pertemuan dicatat dengan satu ketukan, lengkap dengan sisa jatah alpa sebelum UAS.
* **Tugas dan catatan materi.** Checklist tugas terhubung langsung ke mata kuliah, dengan ruang catatan untuk materi atau kisi-kisi ujian.
* **Kalkulator IPS dan IPK.** IPS dihitung otomatis dari bobot SKS dan nilai huruf, IPK kumulatif diperbarui secara langsung, dan progres menuju target IPK kelulusan terlihat jelas.

### Ekstra dan SehatKu
* **Utang dan piutang.** Catat pinjaman atau kasbon, lalu ikuti riwayat cicilannya. Setiap pembayaran tercatat sebagai transaksi dan menyesuaikan saldo dompet.
* **BBM dan kendaraan.** Catat pengisian bensin, lihat estimasi isi tangki, dan pantau efisiensi bahan bakar dalam km/L.
* **Servis dan ganti oli.** Dapatkan pengingat perawatan berdasarkan kilometer dan waktu, dengan indikator kondisi kendaraan.
* **SehatKu.** Modul wellness untuk hidrasi, tidur, mood, kebiasaan harian, latihan napas, BMI, catatan obat, dan kunjungan dokter.

### Profil, KTM Digital, dan Privasi
* **KTM digital.** Kartu mahasiswa berisi kampus, jurusan, semester aktif, IPK, dan ringkasan saldo.
* **Foto profil yang efisien.** Gambar dipotong dan dikompres di browser sebelum diunggah ke Supabase Storage. Jika sinkronisasi gagal, foto tetap tersimpan di perangkat.
* **Ringkasan profil.** IPK, SKS aktif, jumlah dompet, target tabungan, dan metrik penting lain tersaji dalam satu layar.
* **Keamanan data.** Seluruh tabel Supabase dilindungi **Row Level Security (RLS)**, sehingga data setiap pengguna terisolasi dengan ketat.

---

## Tech Stack

| Bagian | Teknologi |
| :--- | :--- |
| Frontend | React 18.3, JavaScript (ESNext), Modern Vanilla CSS |
| Build Tool | Vite 6.2 |
| Backend & Auth | Supabase (PostgreSQL, Auth, Storage, Row Level Security) |
| Penyimpanan & Media | Web Storage API (`localStorage`), HTML5 Canvas |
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
* Akun **Supabase** (opsional, karena aplikasi tetap bisa dijalankan dengan Mode Tamu)

### Langkah Instalasi

```bash
# 1. Clone repositori
git clone https://github.com/farhanbaihaqi20/MyKuliahLife.git
cd MyKuliahLife

# 2. Install dependensi
npm install
```

Buat file `.env.local` di root proyek jika ingin menghubungkan aplikasi ke instance Supabase milikmu:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Jalankan migrasi database di `supabase/migrations/` (opsional jika memakai Supabase sendiri):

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

- [x] Modul Keuangan (multi-dompet, siklus anggaran, tagihan, target tabungan, analitik)
- [x] Modul Akademik (multi-semester, presensi pintar, tugas, catatan kuliah)
- [x] Kalkulator IPS, IPK kumulatif, dan target IPK kelulusan
- [x] Modul Ekstra (utang & piutang, BBM & kendaraan, servis & ganti oli)
- [x] Modul SehatKu (hidrasi, tidur, mood, habit, latihan napas, BMI, catatan medis)
- [x] Manifest PWA dan hardening keamanan Supabase RLS
- [ ] **Kalkulator Split Bill:** hitung patungan makan, sewa lapangan, atau tugas kelompok
- [ ] **Statistik Gaya Hidup:** bandingkan kebiasaan belanja gaya hidup dengan kebutuhan kuliah

---

## Kontribusi

Pull request, laporan bug, dan usulan fitur sangat kami hargai. Untuk perubahan besar, buka Issue terlebih dahulu agar ruang lingkup dan arah implementasinya bisa disepakati sebelum coding.

---

## Lisensi & Atribusi

Proyek ini dirilis di bawah lisensi **[Apache License 2.0](LICENSE)**.

Kamu bebas menggunakan, memodifikasi, dan mendistribusikan ulang proyek ini, termasuk untuk keperluan komersial, dengan syarat:

1. Menyertakan salinan berkas [`LICENSE`](LICENSE) dan [`NOTICE`](NOTICE) sebagai atribusi kepada pembuat asli, **Farhan Baihaqi**.
2. Mencantumkan catatan perubahan yang jelas apabila memodifikasi berkas kode sumber.
3. Tidak menggunakan nama atau merek **MyKuliahLife** untuk mempromosikan produk turunan tanpa izin.

---

<div align="center">
  <sub>Built by <strong>Farhan Baihaqi</strong></sub>
</div>
