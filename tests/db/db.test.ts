import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hapusDb, jalankanDb, pakaiDbSementara } from "../helpers/db";

let dir: string;
let outSeed1 = "";
let outSeed2 = "";

beforeAll(() => {
  dir = pakaiDbSementara();
  jalankanDb("push", dir);
  jalankanDb("push", dir); // push idempoten
  outSeed1 = jalankanDb("seed", dir);
  outSeed2 = jalankanDb("seed", dir);
});
afterAll(() => hapusDb(dir));

async function muat() {
  const m = await import("../../packages/db/src/index");
  return { db: await m.getDb(), ...m };
}

describe("push + seed", () => {
  it("seed pertama menambah soal, seed kedua idempoten (0 baru)", () => {
    expect(outSeed1).toMatch(/(\d+) soal diproses, (\d+) baru/);
    const [, n1, b1] = /(\d+) soal diproses, (\d+) baru/.exec(outSeed1)!;
    expect(Number(b1)).toBe(Number(n1));
    expect(Number(n1)).toBeGreaterThan(100);
    const [, n2, b2] = /(\d+) soal diproses, (\d+) baru/.exec(outSeed2)!;
    expect(Number(n2)).toBe(Number(n1));
    expect(Number(b2)).toBe(0);
  });

  it("struktur hasil seed: 2 instansi, 3 paket, 7 bagian, semua soal terbit", async () => {
    const { db, instansi, paket, bagian, soal, eq, count } = await muat();
    expect((await db.select().from(instansi)).map((i) => i.slug).sort()).toEqual(["cpns", "tes-kerja-umum"]);
    expect(await db.select().from(paket)).toHaveLength(3);
    expect(await db.select().from(bagian)).toHaveLength(7);
    const [{ n: draf }] = await db.select({ n: count() }).from(soal).where(eq(soal.status, "draf"));
    expect(draf).toBe(0);
  });

});

describe("integritas skema", () => {
  it("kode soal unik", async () => {
    const { db, soal, bagian } = await muat();
    const [b] = await db.select().from(bagian).limit(1);
    const baris = { bagianId: b.id, kode: "dup-001", teks: "t", pilihan: ["a", "b"], jawaban: 0 };
    await db.insert(soal).values(baris);
    await expect(db.insert(soal).values(baris)).rejects.toThrow();
  });

  it("status default 'draf'", async () => {
    const { db, soal, eq } = await muat();
    const [s] = await db.select().from(soal).where(eq(soal.kode, "dup-001"));
    expect(s.status).toBe("draf");
    expect(s.topik).toBe("");
  });

  it("slug paket unik hanya dalam satu instansi", async () => {
    const { db, instansi, paket } = await muat();
    const [a] = await db.insert(instansi).values({ slug: "ins-a", nama: "A" }).returning();
    const [b] = await db.insert(instansi).values({ slug: "ins-b", nama: "B" }).returning();
    await db.insert(paket).values({ instansiId: a.id, slug: "p", nama: "P" });
    await db.insert(paket).values({ instansiId: b.id, slug: "p", nama: "P" });
    await expect(db.insert(paket).values({ instansiId: a.id, slug: "p", nama: "P2" })).rejects.toThrow();
  });

  it("slug instansi unik", async () => {
    const { db, instansi } = await muat();
    await expect(db.insert(instansi).values({ slug: "ins-a", nama: "X" })).rejects.toThrow();
  });

  it("kode bagian unik per paket", async () => {
    const { db, paket, bagian, eq, instansi } = await muat();
    const [ins] = await db.select().from(instansi).where(eq(instansi.slug, "ins-a"));
    const [p] = await db.select().from(paket).where(eq(paket.instansiId, ins.id));
    await db.insert(bagian).values({ paketId: p.id, kode: "K", nama: "K" });
    await expect(db.insert(bagian).values({ paketId: p.id, kode: "K", nama: "K2" })).rejects.toThrow();
  });

  it("FK: soal dengan bagian tak ada ditolak", async () => {
    const { db, soal } = await muat();
    await expect(db.insert(soal).values({ bagianId: 999999, kode: "orphan", teks: "t", pilihan: ["a", "b"] })).rejects.toThrow();
  });

  it("hapus instansi men-cascade ke paket, bagian, soal", async () => {
    const { db, instansi, paket, bagian, soal, eq } = await muat();
    const [ins] = await db.insert(instansi).values({ slug: "casc", nama: "C" }).returning();
    const [p] = await db.insert(paket).values({ instansiId: ins.id, slug: "p", nama: "P" }).returning();
    const [b] = await db.insert(bagian).values({ paketId: p.id, kode: "B", nama: "B" }).returning();
    await db.insert(soal).values({ bagianId: b.id, kode: "casc-1", teks: "t", pilihan: ["a", "b"], jawaban: 0 });
    await db.delete(instansi).where(eq(instansi.id, ins.id));
    expect(await db.select().from(paket).where(eq(paket.id, p.id))).toHaveLength(0);
    expect(await db.select().from(bagian).where(eq(bagian.id, b.id))).toHaveLength(0);
    expect(await db.select().from(soal).where(eq(soal.kode, "casc-1"))).toHaveLength(0);
  });

  it("JSONB pilihan/skor tersimpan dan terbaca utuh", async () => {
    const { db, soal, bagian, eq } = await muat();
    const [b] = await db.select().from(bagian).limit(1);
    await db.insert(soal).values({ bagianId: b.id, kode: "json-1", teks: "t", pilihan: ["é", "\"q\"", "😀"], skor: [5, 1, 3] });
    const [s] = await db.select().from(soal).where(eq(soal.kode, "json-1"));
    expect(s.pilihan).toEqual(["é", "\"q\"", "😀"]);
    expect(s.skor).toEqual([5, 1, 3]);
  });
});
