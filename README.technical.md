# Dokumentasi Teknis — Latihan Seleksi Kerja

Dokumen ini berisi panduan teknis untuk pengembang dan moderator yang ingin menjalankan proyek secara lokal, melakukan deploy, mengelola bank soal, atau menjalankan pengujian. Untuk ringkasan bagi pengguna umum, lihat [README.md](README.md).

## Dua Aplikasi & Arsitektur Monorepo

| App | Paket | Fungsi |
|---|---|---|
| `apps/web` | `@lsk/web` | Situs latihan **publik** (Next.js, tanpa login). Hanya membaca soal berstatus `terbit`, di-cache dengan tag `soal`. |
| `apps/moderator` | `@lsk/moderator` | Panel **moderator** terpisah: login GitHub, CRUD instansi/paket/bagian/soal, terbitkan massal, dan Import PDF (dengan OCR gratis di browser). |

Paket bersama:
- `packages/core`: tipe data, mesin penilaian, validasi Zod
- `packages/db`: skema Drizzle, klien Neon/PGlite, seed
- `packages/pdf-import`: ekstraksi PDF + parser soal

```text
 Peserta ──► apps/web (Vercel) ──┐
                 ▲  revalidateTag │ baca soal terbit
                 │ POST /api/revalidate
 Moderator ─► apps/moderator ─────┼──► Postgres (Neon; lokal: PGlite di .pglite/)
   (GitHub OAuth)  │ tulis        │
                   └─ Import PDF: ekstraksi + OCR berjalan di browser moderator
```

## Pengembangan Lokal

Butuh Node 20+ (diuji di Node 22).

```bash
npm install
npm run db:push      # membuat tabel (PGlite lokal di .pglite/ bila DATABASE_URL kosong)
npm run db:seed      # mengisi CPNS (SKD, SKB) dan Tes Kerja Umum
npm run dev:web      # http://localhost:3000
MODERATOR_DEV_BYPASS=1 npm run dev:moderator   # http://localhost:3001 (login dilewati, hanya non-produksi)
```

**Windows PowerShell:** `$env:MODERATOR_DEV_BYPASS=1; npm run dev:moderator` (CMD: `set MODERATOR_DEV_BYPASS=1 && npm run dev:moderator`).

Salin `apps/*/.env.example` menjadi `.env.local` bila perlu. Perintah lain: `npm test`, `npm run typecheck`, `npm run build:web`, `npm run build:moderator`.

> **Catatan:** PGlite adalah database dalam-proses dan tidak aman dipakai dua proses sekaligus. Jalankan `web` dan `moderator` bergantian, atau arahkan keduanya ke Postgres/Neon lewat `DATABASE_URL`.

## Deploy

1. **Neon:** Buat project di [neon.tech](https://neon.tech), salin connection string ke `DATABASE_URL`. Jalankan sekali dari komputermu:
   ```bash
   DATABASE_URL=... npm run db:push && DATABASE_URL=... npm run db:seed
   ```
2. **GitHub OAuth App:** Buka *Settings > Developer settings > OAuth Apps*. Isi *Homepage URL* dengan URL moderator, dan *Authorization callback URL* dengan `https://<domain-moderator>/api/auth/callback`. Simpan Client ID dan Client Secret.
3. **Vercel:** Buat **dua project** dari repo ini dengan *Root Directory* `apps/web` dan `apps/moderator` (aktifkan *"Include source files outside of the Root Directory"*).
   - `web`: `DATABASE_URL`, `REVALIDATE_SECRET`, `NEXT_PUBLIC_SAWERIA_URL`/`NEXT_PUBLIC_SAWERIA_QR` (opsional, lihat langkah 4), `NEXT_PUBLIC_SITE_URL`.
   - `moderator`: `DATABASE_URL`, `SESSION_SECRET` (acak, min 32 karakter), `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `MODERATOR_GITHUB_USERS` (daftar login GitHub dipisah koma) dan/atau `MODERATOR_GITHUB_IDS` (id numerik akun GitHub, lebih aman karena login bisa didaftarkan ulang orang lain; diizinkan bila id atau login cocok), `MODERATOR_BASE_URL`, `WEB_REVALIDATE_URL` (`https://<domain-web>/api/revalidate`), `REVALIDATE_SECRET` (sama dengan di web). Jangan set `MODERATOR_DEV_BYPASS`.
4. **Saweria:** `apps/web/.env.production` (dikomit) sudah berisi tautan dan QR pemilik, jadi Vercel berjalan tanpa konfigurasi. Untuk fork, ubah file itu atau timpa lewat env Vercel: `NEXT_PUBLIC_SAWERIA_URL` (tautan halaman Saweria; kosong = seluruh UI donasi disembunyikan) dan `NEXT_PUBLIC_SAWERIA_QR` (path gambar QR di `apps/web/public`, mis. `/saweria-qr.png`; kosong = hanya QR disembunyikan). Tombol "Dukung" di header dan halaman hasil membuka dialog berisi QR (disembunyikan di layar sempit) dan tombol "Buka Saweria".

Setelah moderator menerbitkan atau mengubah soal, `web` diberi tahu lewat `/api/revalidate`. Bila gagal, perubahan tetap tersimpan dan moderator melihat peringatan (cache publik paling lambat segar dalam 1 jam).

## Menambah Instansi dan Soal

- **Lewat panel moderator:** **Instansi** > **Paket** > **Bagian** > **Soal**. Tiap bagian punya tipe penilaian: `benar_salah` (satu kunci; nilai benar/salah diatur) atau `skor_pilihan` (tiap pilihan bernilai 1–5, seperti TKP), jumlah soal simulasi, dan *passing grade* opsional. Paket dinyatakan lulus hanya bila semua bagian ber-*passing grade* terpenuhi dan simulasi memakai jumlah soal penuh.
- **Lewat berkas:** Tambahkan JSON di `packages/db/seed-data/` dan daftarkan di `packages/db/src/seed.ts`. Bentuk soal:
  ```json
  {
    "kode": "twk-031",
    "topik": "...",
    "teks": "...",
    "pilihan": ["..."],
    "jawaban": 2,
    "pembahasan": "...",
    "sumber": "..."
  }
  ```
  *(Untuk tipe `skor_pilihan`, ganti `"jawaban"` dengan `"skor": [1, 2, 3, 4, 5]`.)*
  Seed bersifat idempoten: instansi/paket/bagian/soal yang sudah ada tidak ditimpa (agar suntingan moderator aman). Pakai `npm run db:seed:force` untuk menimpa instansi/paket/bagian dengan definisi seed (soal tetap tidak ditimpa).
- Menghapus instansi/paket/bagian yang masih berisi mengharuskan mengetik slug/kode-nya sebagai konfirmasi.

## Import PDF

Hanya tersedia di panel moderator. Unggah PDF, pilih mode (otomatis / OCR paksa / teks saja), periksa teks hasil ekstraksi, tekan **Parse**, tinjau dan edit setiap draf (peringatan disorot), pilih bagian tujuan, lalu simpan sebagai `draf`.

- Ekstraksi dan OCR (`pdf.js` + `Tesseract.js`, bahasa Indonesia/Inggris) berjalan **di browser**, gratis, tanpa layanan berbayar. Berkas PDF mentah **tidak pernah diunggah atau disimpan**.
- OCR bisa keliru: tinjauan manusia wajib. Impor ke bagian `skor_pilihan` (TKP) belum didukung; gunakan form soal.
- **Kebijakan hak cipta:** Hanya impor materi buatan sendiri atau berlisensi bebas. Jangan mengimpor soal asli instansi, buku, atau bimbel tanpa izin.

## Pengujian

Vitest (penilaian, validasi, parser PDF, DB PGlite sementara, auth moderator), Playwright (alur web publik dan panel moderator, termasuk Import PDF dan OCR), CI GitHub Actions, dan hook pre-push.

```bash
npm test                          # unit + integrasi
npx playwright install chromium   # sekali saja
npm run e2e                       # build kedua app + semua tes e2e (E2E_SKIP_OCR=1 untuk melewati @ocr)
npm run verify                    # typecheck + vitest + e2e, sama dengan CI (VERIFY_FAST=1 melewati @ocr)
npm run hooks:install             # aktifkan hook pre-push (setelah git init)
```

Detail lengkap ada di [docs/TESTING.md](docs/TESTING.md).
