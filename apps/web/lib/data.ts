import { unstable_cache } from "next/cache";
import { and, asc, count, eq, getDb, inArray, bagian, instansi, paket, soal } from "@lsk/db";
import type { BagianKonfig, SoalLatihan } from "@lsk/core";

export const TAG_SOAL = "soal";
const opsi = { tags: [TAG_SOAL], revalidate: 3600 };

export interface InstansiRingkas { slug: string; nama: string; deskripsi: string; jumlahPaket: number; jumlahSoal: number }
export interface PaketRingkas { slug: string; nama: string; deskripsi: string; durasiMenit: number; jumlahSoal: number; bagian: string[] }

export const daftarInstansi = unstable_cache(async (): Promise<InstansiRingkas[]> => {
  const db = await getDb();
  const ins = await db.select().from(instansi).orderBy(asc(instansi.urutan), asc(instansi.nama));
  const pk = await db.select({ id: paket.id, instansiId: paket.instansiId }).from(paket).where(eq(paket.aktif, true));
  const cnt = await db.select({ paketId: bagian.paketId, n: count() }).from(soal)
    .innerJoin(bagian, eq(soal.bagianId, bagian.id)).where(eq(soal.status, "terbit")).groupBy(bagian.paketId);
  return ins.map((i) => {
    const ps = pk.filter((p) => p.instansiId === i.id);
    const ids = new Set(ps.map((p) => p.id));
    return { slug: i.slug, nama: i.nama, deskripsi: i.deskripsi, jumlahPaket: ps.length, jumlahSoal: cnt.filter((c) => ids.has(c.paketId)).reduce((a, c) => a + c.n, 0) };
  }).filter((i) => i.jumlahPaket > 0);
}, ["daftar-instansi"], opsi);

export const detailInstansi = unstable_cache(async (slug: string) => {
  const db = await getDb();
  const [ins] = await db.select().from(instansi).where(eq(instansi.slug, slug));
  if (!ins) return null;
  const pk = await db.select().from(paket).where(and(eq(paket.instansiId, ins.id), eq(paket.aktif, true))).orderBy(asc(paket.id));
  const pids = pk.map((p) => p.id);
  const bg = pids.length ? await db.select({ id: bagian.id, paketId: bagian.paketId, kode: bagian.kode }).from(bagian).where(inArray(bagian.paketId, pids)).orderBy(asc(bagian.urutan)) : [];
  const cnt = pids.length ? await db.select({ bagianId: soal.bagianId, n: count() }).from(soal)
    .where(and(eq(soal.status, "terbit"), inArray(soal.bagianId, bg.map((b) => b.id)))).groupBy(soal.bagianId) : [];
  const paketRingkas: PaketRingkas[] = pk.map((p) => {
    const bs = bg.filter((b) => b.paketId === p.id);
    const ids = new Set(bs.map((b) => b.id));
    return { slug: p.slug, nama: p.nama, deskripsi: p.deskripsi, durasiMenit: p.durasiMenit, jumlahSoal: cnt.filter((c) => ids.has(c.bagianId)).reduce((a, c) => a + c.n, 0), bagian: bs.map((b) => b.kode) };
  });
  return { slug: ins.slug, nama: ins.nama, deskripsi: ins.deskripsi, paket: paketRingkas };
}, ["detail-instansi"], opsi);

/** Daftar slug yang sah (satu kunci cache) untuk generateStaticParams dan penolakan slug asing tanpa membuat kunci cache baru. */
export const daftarSlug = unstable_cache(async (): Promise<{ instansi: string; paket: string }[]> => {
  const db = await getDb();
  const rows = await db.select({ i: instansi.slug, p: paket.slug }).from(paket).innerJoin(instansi, eq(paket.instansiId, instansi.id)).where(eq(paket.aktif, true));
  return rows.map((r) => ({ instansi: r.i, paket: r.p }));
}, ["daftar-slug"], opsi);

/** Untuk generateStaticParams: tidak boleh gagal bila database/tabel belum ada saat build. */
export async function slugAman(): Promise<{ instansi: string; paket: string }[]> {
  try { return await daftarSlug(); } catch { return []; }
}

export interface DataPaket {
  instansi: { slug: string; nama: string };
  paket: { id: number; slug: string; nama: string; deskripsi: string; durasiMenit: number };
  bagian: BagianKonfig[];
  soal: SoalLatihan[];
}

export const dataPaket = unstable_cache(async (instansiSlug: string, paketSlug: string): Promise<DataPaket | null> => {
  const db = await getDb();
  const [ins] = await db.select().from(instansi).where(eq(instansi.slug, instansiSlug));
  if (!ins) return null;
  const [pk] = await db.select().from(paket).where(and(eq(paket.instansiId, ins.id), eq(paket.slug, paketSlug), eq(paket.aktif, true)));
  if (!pk) return null;
  const bg = await db.select().from(bagian).where(eq(bagian.paketId, pk.id)).orderBy(asc(bagian.urutan), asc(bagian.id));
  const bids = bg.map((b) => b.id);
  const rows = bids.length ? await db.select().from(soal).where(and(eq(soal.status, "terbit"), inArray(soal.bagianId, bids))).orderBy(asc(soal.id)) : [];
  return {
    instansi: { slug: ins.slug, nama: ins.nama },
    paket: { id: pk.id, slug: pk.slug, nama: pk.nama, deskripsi: pk.deskripsi, durasiMenit: pk.durasiMenit },
    bagian: bg.map((b) => ({ id: b.id, kode: b.kode, nama: b.nama, deskripsi: b.deskripsi, tipePenilaian: b.tipePenilaian, nilaiBenar: b.nilaiBenar, nilaiSalah: b.nilaiSalah, jumlahSoalSimulasi: b.jumlahSoalSimulasi, passingGrade: b.passingGrade, urutan: b.urutan })),
    soal: rows.map((s) => ({ id: s.id, kode: s.kode, bagianId: s.bagianId, topik: s.topik, teks: s.teks, pilihan: s.pilihan, jawaban: s.jawaban, skor: s.skor, pembahasan: s.pembahasan, sumber: s.sumber })),
  };
}, ["data-paket"], opsi);
