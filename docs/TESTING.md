# Pengujian

Tiga lapis, semuanya bisa dijalankan lokal dan otomatis di CI.

| Lapis | Alat | Lokasi | Perintah |
|---|---|---|---|
| Unit + integrasi | Vitest | `packages/*/src/*.test.ts`, `tests/{db,web,moderator}` | `npm test` |
| End-to-end | Playwright (Chromium) | `e2e/` | `npm run e2e` |
| Semuanya (seperti CI) | skrip | `scripts/verify.mjs` | `npm run verify` |

## Vitest

- `packages/core`: penilaian (benar/salah dengan nilai salah, skor pilihan, jawaban kosong, passing grade termasuk simulasi tidak penuh, skala durasi) dan validasi zod.
- `packages/pdf-import`: `parseSoal` pada teks OCR yang berantakan.
- `tests/db`: skema, push, seed idempoten, kendala unik/FK/cascade. Memakai PGlite di folder sementara (`PGLITE_DIR`), jadi tidak menyentuh `.pglite/` milikmu.
- `tests/web`: query publik hanya mengembalikan soal `terbit`, handler `/api/revalidate` (cek rahasia).
- `tests/moderator`: JWT sesi (tanda tangan, kedaluwarsa), allowlist tidak peka huruf besar/kecil, bypass dev ditolak saat `NODE_ENV=production`, penjaga `proxy.ts`, server action (validasi, terbitkan massal, hapus, simpan draf impor) pada DB sementara.

Satu proyek saja: `npx vitest run --project db`. Proyek: `packages`, `web`, `moderator`, `db`.

## Playwright (e2e)

`npm run e2e` = `e2e:prepare` lalu `e2e:run`.

`e2e:prepare` (`e2e/scripts/prepare.mjs`):
1. membuat fixture PDF bila belum ada (`e2e/fixtures/generate.mjs`, pdf-lib + screenshot Chromium; hasilnya kecil dan dikomit),
2. membuat database PGlite terpisah per server di `.e2e/` (PGlite tidak boleh dibuka dua proses), diisi seed biasa + data uji deterministik (`e2e/scripts/seed-extra.mts`: instansi `e2e-mini`, soal draf rahasia, paket dengan bank kurang),
3. build produksi web dan moderator. Web dibangun dua kali karena `NEXT_PUBLIC_SAWERIA_URL`/`NEXT_PUBLIC_SAWERIA_QR` ditanam saat build; varian Saweria disalin ke `.e2e/web-saweria`.

`e2e:run` memulai empat server lewat `webServer` (port berbeda dari dev):

| Port | Server |
|---|---|
| 3100 | web, produksi, tanpa Saweria |
| 3102 | web, produksi, dengan Saweria |
| 3101 | moderator, produksi (`MODERATOR_DEV_BYPASS=1` sengaja diset: harus ditolak) |
| 3103 | moderator, `next dev` dengan bypass |

Tes moderator memakai cookie sesi yang ditandatangani dengan `SESSION_SECRET` e2e (`e2e/jwt.ts`), jadi login GitHub tidak dipalsukan, hanya dilewati. `WEB_REVALIDATE_URL` sengaja menunjuk port mati untuk menguji peringatan "situs publik gagal diberi tahu".

Variabel env:

| Env | Efek |
|---|---|
| `E2E_SKIP_OCR=1` | lewati tes bertanda `@ocr` (butuh jaringan: unduh data bahasa Tesseract dari CDN) |
| `E2E_SKIP_BUILD=1` | pakai ulang build yang ada (DB tetap dibuat ulang) |
| `CI=1` | tanpa `reuseExistingServer`, 1 retry, laporan HTML di `playwright-report/` |

Menjalankan sebagian: `npm run e2e:run -- --project=web`, `-g "simulasi"`, `--ui`. Setelah `e2e:prepare` sekali, `e2e:run` bisa diulang tanpa build.
Pertama kali: `npx playwright install chromium`.

Bug aplikasi yang sudah diketahui ditandai `test.fail` / `it.fails` dengan komentar `// BUG:`. Saat bug diperbaiki, tes itu akan gagal ("expected to fail but passed"): hapus penanda `.fail` / `.fails`.

## Pipeline

- **CI** (`.github/workflows/ci.yml`, push dan pull request): `npm ci` -> typecheck -> vitest -> build web + moderator -> Chromium Playwright (cache `~/.cache/ms-playwright`) -> e2e termasuk `@ocr`. Laporan diunggah bila gagal.
- **Lokal**: `npm run verify` menjalankan typecheck, vitest, build, dan e2e. `VERIFY_FAST=1 npm run verify` melewati `@ocr`.
- **Hook pre-push** (`.githooks/pre-push`, tanpa dependensi): aktifkan sekali dengan `npm run hooks:install` (butuh `git init`; tanpa repo git skrip hanya mencetak pesan). Hook menjalankan `verify` mode cepat. `VERIFY_FULL=1 git push` menyertakan `@ocr`; `SKIP_VERIFY=1 git push` melewati hook.

## Batasan yang diketahui

- Alur "soal diterbitkan di moderator -> muncul di web setelah `POST /api/revalidate`" tidak bisa diuji end-to-end lokal karena PGlite hanya boleh dibuka satu proses (web dan moderator memakai DB terpisah). Yang diuji terpisah: endpoint revalidate web (rahasia, 200/401), peringatan moderator saat web tidak terjangkau, dan query publik hanya `terbit`. Dengan Postgres/Neon bersama (`DATABASE_URL`) alur penuh bisa ditambahkan.
