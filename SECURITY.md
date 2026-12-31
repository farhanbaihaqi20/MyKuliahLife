# Kebijakan keamanan

## Versi yang didukung

MyKuliahLife dikembangkan sebagai satu lini rilis. Perbaikan keamanan hanya diterapkan pada versi terbaru di branch `main`.

| Versi | Didukung |
| :--- | :---: |
| 1.0.x | ✅ |
| < 1.0 | ❌ |

## Melaporkan kerentanan

**Jangan membuka issue publik untuk masalah keamanan.**

Gunakan [GitHub Security Advisories](https://github.com/farhanbaihaqi20/MyKuliahLife/security/advisories/new) untuk pelaporan privat. Jika formulir tersebut tidak tersedia, hubungi pemilik repositori lewat profil GitHub [@farhanbaihaqi20](https://github.com/farhanbaihaqi20).

Sertakan sebanyak mungkin detail berikut:

- Deskripsi kerentanan dan dampaknya.
- Langkah reproduksi atau proof of concept.
- Komponen terdampak (frontend, policy RLS, migrasi, header edge, storage).
- Versi atau commit yang diuji.
- Saran mitigasi, jika ada.

## Yang perlu diketahui pelapor

- Laporan ditinjau secara best effort. Proyek ini tidak memiliki SLA formal atau program bounty.
- Kamu akan menerima konfirmasi penerimaan, lalu kabar lanjutan saat perbaikan siap.
- Kredit pelapor akan dicantumkan pada advisory, kecuali kamu meminta sebaliknya.

## Cakupan

Laporan yang relevan antara lain:

- Bypass Row Level Security, termasuk akses data akun lain.
- Eskalasi hak akses lewat policy storage `avatars` atau fungsi `SECURITY DEFINER`.
- XSS, termasuk eksekusi lewat data yang disimpan (nama dompet, catatan, nama mata kuliah).
- Kebocoran kredensial, misalnya `service_role` key yang terekspos ke bundel klien.
- Celah pada konfigurasi header keamanan di `vercel.json` atau `public/_headers`.
- Formula injection pada ekspor CSV/Excel, atau path traversal pada unggahan avatar.

Laporan di luar cakupan:

- Serangan yang memerlukan akses fisik ke perangkat pengguna.
- Hasil pemindaian otomatis tanpa bukti dampak (misalnya laporan generic "missing header" yang sudah diterapkan).
- Social engineering terhadap pengguna.

## Praktik keamanan yang sudah diterapkan

Ringkasan lengkap ada di bagian [Keamanan pada README](README.md#keamanan):

- Row Level Security aktif pada seluruh tabel pengguna, dengan policy kepemilikan per `auth.uid()`.
- Trigger database mengunci kolom kepemilikan dan mencegah perubahan `user_id`.
- `CHECK` constraint menolak payload tidak valid di level skema.
- Bucket `avatars` dibatasi ke folder `auth.uid()` untuk mencegah penimpaan file.
- Security header di edge: CSP, HSTS preload, `X-Frame-Options: DENY`, COOP, CORP, `Permissions-Policy`.
- Validasi klien: sanitasi URL, proteksi CSV formula injection, validasi email, filter password umum.

## Safe harbor

Penelitian keamanan yang dilakukan dengan itikad baik, tanpa merusak data, dan tanpa mengakses data pengguna lain akan dianggap aktivitas yang diizinkan. Jangan menguji pada akun milik orang lain, dan jangan melakukan uji beban terhadap instance produksi.
