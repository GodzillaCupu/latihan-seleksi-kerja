# Berkontribusi

Terima kasih sudah membantu. Cara termudah: kirim soal baru atau perbaikan lewat pull request.

## Soal baru
- Soal harus **buatan sendiri** atau berlisensi bebas yang kompatibel dengan CC BY 4.0. Dilarang menyalin soal berhak cipta (buku, bimbel, soal asli instansi).
- Beri pembahasan yang menjelaskan alasan jawaban, dan isi `sumber` bila mengutip aturan atau referensi.
- Tambahkan ke berkas JSON di `packages/db/seed-data/` (format ada di [README.technical.md](README.technical.md#menambah-instansi-dan-soal)), lalu jalankan `npm run db:seed`. Soal baru memakai kode unik, misalnya `twk-031`.
- Bagian bertipe `skor_pilihan` (mis. TKP): skor 1–5 per pilihan; untuk 5 pilihan, setiap angka 1–5 muncul tepat sekali.

## Kode
- `npm install`, lalu `npm run typecheck && npm test` harus lulus sebelum PR.
- Teks antarmuka memakai Bahasa Indonesia. Jangan memakai `dangerouslySetInnerHTML` untuk data soal.
- Perubahan skema: ubah `packages/db/src/schema.ts`, lalu `npm run generate -w @lsk/db` dan sertakan berkas migrasi.

Dengan mengirim kontribusi, kamu setuju kode berlisensi MIT dan soal berlisensi CC BY 4.0.
