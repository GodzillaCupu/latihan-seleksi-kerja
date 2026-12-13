import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validasiSoal, type TipePenilaian } from "@lsk/core";
import { and, eq } from "drizzle-orm";
import { getDb, memakaiNeon } from "./client";
import { bagian, instansi, paket, soal } from "./schema";

const dataDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../seed-data");
const muat = (f: string) => JSON.parse(readFileSync(path.join(dataDir, f + ".json"), "utf8")) as Record<string, unknown>[];

interface DefBagian { kode: string; nama: string; deskripsi: string; tipe: TipePenilaian; nilaiBenar: number; jumlah: number; pg: number | null; berkas: string }
interface DefPaket { slug: string; nama: string; deskripsi: string; durasi: number; bagian: DefBagian[] }
interface DefInstansi { slug: string; nama: string; deskripsi: string; paket: DefPaket[] }

const DEF: DefInstansi[] = [
  {
    slug: "cpns", nama: "CPNS", deskripsi: "Seleksi Calon Pegawai Negeri Sipil: SKD (TWK, TIU, TKP) dan SKB.",
    paket: [
      {
        slug: "skd", nama: "SKD", durasi: 100,
        deskripsi: "Seleksi Kompetensi Dasar sesuai format CAT BKN: 110 soal, 100 menit.",
        bagian: [
          { kode: "TWK", nama: "Tes Wawasan Kebangsaan", deskripsi: "Pancasila, UUD 1945, NKRI, Bhinneka Tunggal Ika, sejarah, integritas, bela negara.", tipe: "benar_salah", nilaiBenar: 5, jumlah: 30, pg: 65, berkas: "cpns-twk" },
          { kode: "TIU", nama: "Tes Intelegensia Umum", deskripsi: "Verbal (analogi, sinonim, antonim), numerik (deret, hitungan), logika.", tipe: "benar_salah", nilaiBenar: 5, jumlah: 35, pg: 80, berkas: "cpns-tiu" },
          { kode: "TKP", nama: "Tes Karakteristik Pribadi", deskripsi: "Pelayanan publik, jejaring kerja, sosial budaya, TIK, profesionalisme, anti radikalisme.", tipe: "skor_pilihan", nilaiBenar: 5, jumlah: 45, pg: 166, berkas: "cpns-tkp" },
        ],
      },
      {
        slug: "skb-pengetahuan-umum-asn", nama: "SKB Pengetahuan Umum ASN", durasi: 20,
        deskripsi: "Materi SKB sesungguhnya berbeda tiap jabatan. Paket ini berisi pengetahuan umum kepegawaian yang relevan untuk banyak formasi.",
        bagian: [
          { kode: "SKB", nama: "Seleksi Kompetensi Bidang", deskripsi: "Pengetahuan umum ASN.", tipe: "benar_salah", nilaiBenar: 5, jumlah: 14, pg: null, berkas: "cpns-skb-umum-asn" },
        ],
      },
    ],
  },
  {
    slug: "tes-kerja-umum", nama: "Tes Kerja Umum", deskripsi: "Latihan tes kemampuan umum untuk seleksi kerja swasta dan BUMN: verbal, numerik, logika.",
    paket: [
      {
        slug: "tes-kemampuan-umum", nama: "Tes Kemampuan Umum", durasi: 30,
        deskripsi: "Verbal, numerik, dan logika. 40 soal, 30 menit.",
        bagian: [
          { kode: "VERBAL", nama: "Verbal", deskripsi: "Sinonim, antonim, analogi, pemahaman bacaan.", tipe: "benar_salah", nilaiBenar: 1, jumlah: 12, pg: null, berkas: "tku-verbal" },
          { kode: "NUMERIK", nama: "Numerik", deskripsi: "Deret, hitungan, persentase, perbandingan.", tipe: "benar_salah", nilaiBenar: 1, jumlah: 16, pg: null, berkas: "tku-numerik" },
          { kode: "LOGIKA", nama: "Logika", deskripsi: "Silogisme, penalaran, pola.", tipe: "benar_salah", nilaiBenar: 1, jumlah: 12, pg: null, berkas: "tku-logika" },
        ],
      },
    ],
  },
];

const force = process.argv.includes("--force"); // tanpa --force: data instansi/paket/bagian yang sudah ada (mungkin diubah moderator) tidak ditimpa
const db = await getDb();
let nSoal = 0, nBaru = 0;
for (const [ii, i] of DEF.entries()) {
  const nilaiIns = { nama: i.nama, deskripsi: i.deskripsi, urutan: ii };
  const ins = force
    ? (await db.insert(instansi).values({ slug: i.slug, ...nilaiIns }).onConflictDoUpdate({ target: instansi.slug, set: nilaiIns }).returning())[0]
    : (await db.insert(instansi).values({ slug: i.slug, ...nilaiIns }).onConflictDoNothing({ target: instansi.slug }).returning())[0]
      ?? (await db.select().from(instansi).where(eq(instansi.slug, i.slug)))[0];
  for (const p of i.paket) {
    const nilaiPk = { nama: p.nama, deskripsi: p.deskripsi, durasiMenit: p.durasi };
    const pk = force
      ? (await db.insert(paket).values({ instansiId: ins.id, slug: p.slug, ...nilaiPk }).onConflictDoUpdate({ target: [paket.instansiId, paket.slug], set: nilaiPk }).returning())[0]
      : (await db.insert(paket).values({ instansiId: ins.id, slug: p.slug, ...nilaiPk }).onConflictDoNothing({ target: [paket.instansiId, paket.slug] }).returning())[0]
        ?? (await db.select().from(paket).where(and(eq(paket.instansiId, ins.id), eq(paket.slug, p.slug))))[0];
    for (const [bi, b] of p.bagian.entries()) {
      const nilai = { nama: b.nama, deskripsi: b.deskripsi, tipePenilaian: b.tipe, nilaiBenar: b.nilaiBenar, nilaiSalah: 0, jumlahSoalSimulasi: b.jumlah, passingGrade: b.pg, urutan: bi };
      const bg = force
        ? (await db.insert(bagian).values({ paketId: pk.id, kode: b.kode, ...nilai }).onConflictDoUpdate({ target: [bagian.paketId, bagian.kode], set: nilai }).returning())[0]
        : (await db.insert(bagian).values({ paketId: pk.id, kode: b.kode, ...nilai }).onConflictDoNothing({ target: [bagian.paketId, bagian.kode] }).returning())[0]
          ?? (await db.select().from(bagian).where(and(eq(bagian.paketId, pk.id), eq(bagian.kode, b.kode))))[0];
      for (const s of muat(b.berkas)) {
        const v = validasiSoal(b.tipe, s);
        if (!v.ok) throw new Error(`Soal ${String(s.kode)} tidak valid: ${JSON.stringify(v.galat)}`);
        const r = await db.insert(soal).values({ bagianId: bg.id, ...v.data, status: "terbit", updatedBy: "seed" })
          .onConflictDoNothing({ target: soal.kode }).returning({ id: soal.id });
        nSoal++; nBaru += r.length;
      }
    }
  }
}
console.log(`Seed selesai (${memakaiNeon() ? "Neon" : "PGlite lokal"}): ${nSoal} soal diproses, ${nBaru} baru.`);
process.exit(0);
