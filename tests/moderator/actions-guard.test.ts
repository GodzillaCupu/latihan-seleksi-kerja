import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hapusDb, jalankanDb, pakaiDbSementara } from "../helpers/db";

vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error("NEXT_REDIRECT:" + u); } }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

let dir: string;
beforeAll(() => { dir = pakaiDbSementara(); jalankanDb("push", dir); jalankanDb("seed", dir); });
afterAll(() => hapusDb(dir));
beforeEach(() => { vi.stubEnv("NODE_ENV", "development"); vi.stubEnv("MODERATOR_DEV_BYPASS", "1"); vi.stubEnv("WEB_REVALIDATE_URL", ""); });

const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.append(k, v); return f; };
const redir = async (p: Promise<unknown>) => { try { await p; } catch (e) { return (e as Error).message.replace("NEXT_REDIRECT:", ""); } return null; };
const A = () => import("../../apps/moderator/lib/actions");
const D = () => import("@lsk/db");

describe("penghapusan induk yang berisi memerlukan konfirmasi (diverifikasi server)", () => {
  it("bagian berisi soal: tanpa/ salah kode ditolak, data utuh; kode benar menghapus", async () => {
    const { hapusBagian } = await A();
    const { getDb, bagian, soal, eq, count } = await D();
    const db = await getDb();
    const [b] = await db.select().from(bagian).where(eq(bagian.kode, "TIU"));
    const n = async () => (await db.select({ n: count() }).from(soal).where(eq(soal.bagianId, b.id)))[0].n;
    const sebelum = await n();
    expect(sebelum).toBeGreaterThan(0);
    for (const k of [undefined, "", "tiu", "TWK", " TIU2"]) {
      expect(await redir(hapusBagian(fd({ id: String(b.id), ...(k === undefined ? {} : { konfirmasi: k }) })))).toBe("/bagian?pesan=konfirmasi");
    }
    expect(await n()).toBe(sebelum);
    expect(await redir(hapusBagian(fd({ id: String(b.id), konfirmasi: "TIU" })))).toBe("/bagian?pesan=dihapus");
    expect(await db.select().from(bagian).where(eq(bagian.id, b.id))).toHaveLength(0);
    expect(await n()).toBe(0); // cascade
  });
  it("bagian kosong boleh dihapus tanpa konfirmasi", async () => {
    const { hapusBagian } = await A();
    const { getDb, bagian, paket, eq } = await D();
    const db = await getDb();
    const [p] = await db.select().from(paket).limit(1);
    const [b] = await db.insert(bagian).values({ paketId: p.id, kode: "KOSONG", nama: "k" }).returning();
    expect(await redir(hapusBagian(fd({ id: String(b.id) })))).toBe("/bagian?pesan=dihapus");
  });
  it("paket berisi bagian: ditolak tanpa slug; diterima dengan slug", async () => {
    const { hapusPaket } = await A();
    const { getDb, paket, eq } = await D();
    const db = await getDb();
    const [p] = await db.select().from(paket).where(eq(paket.slug, "skb-pengetahuan-umum-asn"));
    expect(await redir(hapusPaket(fd({ id: String(p.id) })))).toBe("/paket?pesan=konfirmasi");
    expect(await redir(hapusPaket(fd({ id: String(p.id), konfirmasi: "salah" })))).toBe("/paket?pesan=konfirmasi");
    expect(await db.select().from(paket).where(eq(paket.id, p.id))).toHaveLength(1);
    expect(await redir(hapusPaket(fd({ id: String(p.id), konfirmasi: "skb-pengetahuan-umum-asn" })))).toBe("/paket?pesan=dihapus");
    expect(await db.select().from(paket).where(eq(paket.id, p.id))).toHaveLength(0);
  });
  it("instansi berisi paket: ditolak tanpa slug; diterima dengan slug", async () => {
    const { hapusInstansi } = await A();
    const { getDb, instansi, soal, count, eq } = await D();
    const db = await getDb();
    const [i] = await db.select().from(instansi).where(eq(instansi.slug, "cpns"));
    expect(await redir(hapusInstansi(fd({ id: String(i.id) })))).toBe("/instansi?pesan=konfirmasi");
    expect(await redir(hapusInstansi(fd({ id: String(i.id), konfirmasi: "CPNS" })))).toBe("/instansi?pesan=konfirmasi");
    expect(await db.select().from(instansi).where(eq(instansi.id, i.id))).toHaveLength(1);
    expect(await redir(hapusInstansi(fd({ id: String(i.id), konfirmasi: "cpns" })))).toBe("/instansi?pesan=dihapus");
    expect((await db.select({ n: count() }).from(soal))[0].n).toBeGreaterThan(0); // soal instansi lain utuh
  });
  it("id tidak ada / sampah tidak menghapus apa pun dan tidak melempar selain redirect", async () => {
    const { hapusBagian } = await A();
    expect(await redir(hapusBagian(fd({ id: "999999" })))).toMatch(/^\/bagian\?pesan=/);
    expect(await redir(hapusBagian(fd({ id: "abc", konfirmasi: "x" })))).toMatch(/^\/bagian\?pesan=/);
  });
});

describe("batas masukan server", () => {
  const dasar = { kode: "lim-001", topik: "T", teks: "Soal", pembahasan: "", sumber: "", status: "draf" };
  const kirim = async (o: Record<string, string | string[]>) => {
    const { simpanSoal } = await A();
    const { getDb, bagian, eq } = await D();
    const [b] = await (await getDb()).select().from(bagian).where(eq(bagian.kode, "VERBAL"));
    const f = new FormData();
    for (const [k, v] of Object.entries({ ...dasar, bagianId: String(b.id), jawaban: "0", pilihan: ["a", "b"], ...o })) for (const x of Array.isArray(v) ? v : [v]) f.append(k, x);
    return simpanSoal({}, f);
  };
  it("panjang maksimum: teks 5001, topik 301, sumber 301, pembahasan 5001, pilihan 1001 ditolak", async () => {
    expect((await kirim({ kode: "lim-a", teks: "x".repeat(5001) })).galat?.teks).toMatch(/maksimal/);
    expect((await kirim({ kode: "lim-b", topik: "x".repeat(301) })).galat?.topik).toMatch(/maksimal/);
    expect((await kirim({ kode: "lim-c", sumber: "x".repeat(301) })).galat?.sumber).toMatch(/maksimal/);
    expect((await kirim({ kode: "lim-d", pembahasan: "x".repeat(5001) })).galat?.pembahasan).toMatch(/maksimal/);
    expect((await kirim({ kode: "lim-e", pilihan: ["a", "x".repeat(1001)] })).galat?.pilihan).toMatch(/maksimal/);
  });
  it("tepat di batas diterima", async () => {
    const u = await redir(kirim({ kode: "lim-ok", teks: "x".repeat(5000), topik: "y".repeat(300), sumber: "z".repeat(300), pembahasan: "p".repeat(5000), pilihan: ["a", "x".repeat(1000)] }));
    expect(u).toBe("/soal?pesan=tersimpan");
  });
});

describe("simpanDraf maksimum 200", () => {
  const d = (n: number) => ({ nomor: n, soal: "Soal " + n, pilihan: ["a", "b", "c", "d", "e"], jawaban: 0, pembahasan: "", topik: "", sumber: "" });
  it("201 draf ditolak seluruhnya; 200 draf diterima", async () => {
    const { simpanDraf } = await A();
    const { getDb, bagian, soal, eq, count } = await D();
    const db = await getDb();
    const [b] = await db.select().from(bagian).where(eq(bagian.kode, "NUMERIK"));
    const hitung = async () => (await db.select({ n: count() }).from(soal).where(eq(soal.bagianId, b.id)))[0].n;
    const awal = await hitung();
    const tolak = await simpanDraf(b.id, "cap", Array.from({ length: 201 }, (_, i) => d(i + 1)));
    expect(tolak.tersimpan).toBe(0);
    expect(tolak.gagal[0].galat).toMatch(/200/);
    expect(await hitung()).toBe(awal);
    const ok = await simpanDraf(b.id, "cap", Array.from({ length: 200 }, (_, i) => d(i + 1)));
    expect(ok.tersimpan).toBe(200);
    expect(ok.gagal).toEqual([]);
    expect(await hitung()).toBe(awal + 200);
    const kode = (await db.select({ k: soal.kode }).from(soal).where(eq(soal.bagianId, b.id))).map((x) => x.k).filter((k) => k.startsWith("cap-"));
    expect(new Set(kode).size).toBe(200);
  });
  it("campuran valid + tidak valid: yang valid tetap tersimpan, yang tidak dilaporkan per nomor", async () => {
    const { simpanDraf } = await A();
    const { getDb, bagian, eq } = await D();
    const [b] = await (await getDb()).select().from(bagian).where(eq(bagian.kode, "LOGIKA"));
    const r = await simpanDraf(b.id, "mix", [d(1), { ...d(2), jawaban: null }, d(3)]);
    expect(r.tersimpan).toBe(2);
    expect(r.gagal.map((g) => g.nomor)).toEqual([2]);
  });
});

describe("kode duplikat vs galat lain (23505)", () => {
  it("duplikat -> pesan kode; galat DB lain tidak disamarkan sebagai duplikat", async () => {
    const { simpanSoal } = await A();
    const { getDb, bagian, eq } = await D();
    const db = await getDb();
    const [b] = await db.select().from(bagian).where(eq(bagian.kode, "VERBAL"));
    const f = (kode: string, bagianId: string) => { const x = new FormData(); for (const [k, v] of Object.entries({ bagianId, kode, topik: "T", teks: "s", jawaban: "0", status: "draf" })) x.append(k, v); x.append("pilihan", "a"); x.append("pilihan", "b"); return x; };
    expect(await redir(simpanSoal({}, f("dupx-1", String(b.id))))).toContain("pesan=tersimpan");
    expect((await simpanSoal({}, f("dupx-1", String(b.id)))).galat?.kode).toMatch(/sudah dipakai/);
    // bagian yang tidak ada: bukan galat kode
    const r = await simpanSoal({}, f("dupx-2", "999999"));
    expect(r.galat?.kode).toBeUndefined();
  });
});
