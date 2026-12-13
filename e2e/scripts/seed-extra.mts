/** Data deterministik untuk e2e web (dijalankan setelah seed biasa): instansi kecil + satu soal draf rahasia. */
import { bagian, getDb, instansi, paket, soal } from "@lsk/db";

const db = await getDb();
const pil = ["Opsi A", "Opsi B", "Opsi C", "Opsi D", "Opsi E"];
const [ins] = await db.insert(instansi).values({ slug: "e2e-mini", nama: "E2E Mini", deskripsi: "Data uji otomatis", urutan: 99 }).returning();

// Paket 'mini': bank cukup, 2 bagian (benar/salah + skor pilihan), passing grade.
const [mini] = await db.insert(paket).values({ instansiId: ins.id, slug: "mini", nama: "Paket Mini", deskripsi: "Paket uji", durasiMenit: 10 }).returning();
const [bMini] = await db.insert(bagian).values({ paketId: mini.id, kode: "MINI", nama: "Bagian Mini", tipePenilaian: "benar_salah", nilaiBenar: 5, nilaiSalah: 0, jumlahSoalSimulasi: 3, passingGrade: 10, urutan: 0 }).returning();
const [bSkor] = await db.insert(bagian).values({ paketId: mini.id, kode: "SKOR", nama: "Bagian Skor", tipePenilaian: "skor_pilihan", jumlahSoalSimulasi: 2, passingGrade: 6, urutan: 1 }).returning();
for (let i = 1; i <= 4; i++) {
  await db.insert(soal).values({ bagianId: bMini.id, kode: `mini-${i}`, topik: i <= 2 ? "Topik Satu" : "Topik Dua", teks: `Mini soal ${i}: pilih C`, pilihan: pil, jawaban: 2, pembahasan: `Pembahasan mini ${i}`, status: "terbit" });
}
await db.insert(soal).values({ bagianId: bMini.id, kode: "mini-draf", topik: "Topik Satu", teks: "SOAL DRAF RAHASIA E2E", pilihan: pil, jawaban: 2, pembahasan: "x", status: "draf" });
for (let i = 1; i <= 2; i++) {
  await db.insert(soal).values({ bagianId: bSkor.id, kode: `skor-${i}`, topik: "Sikap", teks: `Skor soal ${i}: E terbaik`, pilihan: pil, skor: [1, 2, 3, 4, 5], pembahasan: `Pembahasan skor ${i}`, status: "terbit" });
}

// Paket 'kurang': bank lebih kecil dari target simulasi (tidak penuh -> passing grade tidak dinilai).
const [kurang] = await db.insert(paket).values({ instansiId: ins.id, slug: "kurang", nama: "Paket Kurang", durasiMenit: 10 }).returning();
const [bK] = await db.insert(bagian).values({ paketId: kurang.id, kode: "K", nama: "Bagian K", tipePenilaian: "benar_salah", nilaiBenar: 5, jumlahSoalSimulasi: 5, passingGrade: 5, urutan: 0 }).returning();
for (let i = 1; i <= 2; i++) {
  await db.insert(soal).values({ bagianId: bK.id, kode: `kurang-${i}`, topik: "K", teks: `Kurang soal ${i}: pilih C`, pilihan: pil, jawaban: 2, pembahasan: `Pembahasan kurang ${i}`, status: "terbit" });
}
console.log("seed-extra selesai");
process.exit(0);
