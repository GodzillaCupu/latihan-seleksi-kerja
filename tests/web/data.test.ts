import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hapusDb, jalankanDb, pakaiDbSementara } from "../helpers/db";

// Di luar runtime Next, unstable_cache tidak tersedia: ganti dengan passthrough.
vi.mock("next/cache", () => ({ unstable_cache: <T extends (...a: never[]) => unknown>(fn: T) => fn, revalidateTag: vi.fn() }));

let dir: string;
beforeAll(() => {
  dir = pakaiDbSementara();
  jalankanDb("push", dir);
  jalankanDb("seed", dir);
});
afterAll(() => hapusDb(dir));

describe("query publik hanya menampilkan soal terbit", () => {
  it("dataPaket: draf tidak ikut, terbit ikut; daftarInstansi menghitung terbit saja", async () => {
    const { getDb, soal, bagian, paket, instansi, eq, and } = await import("@lsk/db");
    const { dataPaket, daftarInstansi, detailInstansi } = await import("../../apps/web/lib/data");
    const db = await getDb();
    const [ins] = await db.select().from(instansi).where(eq(instansi.slug, "tes-kerja-umum"));
    const [pk] = await db.select().from(paket).where(and(eq(paket.instansiId, ins.id), eq(paket.slug, "tes-kemampuan-umum")));
    const [bg] = await db.select().from(bagian).where(and(eq(bagian.paketId, pk.id), eq(bagian.kode, "VERBAL")));

    const sebelum = (await dataPaket("tes-kerja-umum", "tes-kemampuan-umum"))!;
    const nSebelum = sebelum.soal.length;
    const instSebelum = (await daftarInstansi()).find((i) => i.slug === "tes-kerja-umum")!.jumlahSoal;
    expect(instSebelum).toBe(nSebelum);

    await db.insert(soal).values({ bagianId: bg.id, kode: "rahasia-draf", teks: "SOAL DRAF RAHASIA", pilihan: ["a", "b"], jawaban: 0, status: "draf" });
    await db.insert(soal).values({ bagianId: bg.id, kode: "publik-terbit", teks: "SOAL TERBIT BARU", pilihan: ["a", "b"], jawaban: 1, status: "terbit" });

    const sesudah = (await dataPaket("tes-kerja-umum", "tes-kemampuan-umum"))!;
    expect(sesudah.soal).toHaveLength(nSebelum + 1);
    expect(sesudah.soal.some((s) => s.kode === "rahasia-draf")).toBe(false);
    expect(sesudah.soal.some((s) => s.kode === "publik-terbit")).toBe(true);
    expect((await daftarInstansi()).find((i) => i.slug === "tes-kerja-umum")!.jumlahSoal).toBe(nSebelum + 1);
    const det = (await detailInstansi("tes-kerja-umum"))!;
    expect(det.paket[0].jumlahSoal).toBe(nSebelum + 1);
  });

  it("paket nonaktif dan instansi tanpa paket aktif tidak tampil", async () => {
    const { getDb, paket, instansi, eq } = await import("@lsk/db");
    const { dataPaket, daftarInstansi, detailInstansi } = await import("../../apps/web/lib/data");
    const db = await getDb();
    const [ins] = await db.select().from(instansi).where(eq(instansi.slug, "cpns"));
    await db.update(paket).set({ aktif: false }).where(eq(paket.instansiId, ins.id));
    expect(await dataPaket("cpns", "skd")).toBeNull();
    expect((await daftarInstansi()).some((i) => i.slug === "cpns")).toBe(false);
    expect((await detailInstansi("cpns"))!.paket).toEqual([]);
  });

  it("slug tidak ada -> null", async () => {
    const { dataPaket, detailInstansi } = await import("../../apps/web/lib/data");
    expect(await dataPaket("nope", "nope")).toBeNull();
    expect(await dataPaket("tes-kerja-umum", "nope")).toBeNull();
    expect(await detailInstansi("nope")).toBeNull();
  });

  it("bagian tanpa soal terbit tetap muncul dengan 0 soal", async () => {
    const { getDb, soal, bagian, eq } = await import("@lsk/db");
    const { dataPaket } = await import("../../apps/web/lib/data");
    const db = await getDb();
    const [bg] = await db.select().from(bagian).where(eq(bagian.kode, "LOGIKA"));
    await db.update(soal).set({ status: "draf" }).where(eq(soal.bagianId, bg.id));
    const d = (await dataPaket("tes-kerja-umum", "tes-kemampuan-umum"))!;
    expect(d.bagian.some((b) => b.kode === "LOGIKA")).toBe(true);
    expect(d.soal.filter((s) => s.bagianId === bg.id)).toHaveLength(0);
  });
});
