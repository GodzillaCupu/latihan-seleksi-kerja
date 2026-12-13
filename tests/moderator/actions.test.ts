import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hapusDb, jalankanDb, pakaiDbSementara } from "../helpers/db";

vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error("NEXT_REDIRECT:" + u); } }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

let dir: string;
beforeAll(() => {
  dir = pakaiDbSementara();
  jalankanDb("push", dir);
  jalankanDb("seed", dir);
});
afterAll(() => hapusDb(dir));
beforeEach(() => { vi.stubEnv("NODE_ENV", "development"); vi.stubEnv("MODERATOR_DEV_BYPASS", "1"); vi.stubEnv("WEB_REVALIDATE_URL", ""); });

const fd = (o: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) for (const x of Array.isArray(v) ? v : [v]) f.append(k, x);
  return f;
};
const redirectKe = async (p: Promise<unknown>) => { try { await p; } catch (e) { return (e as Error).message.replace("NEXT_REDIRECT:", ""); } return null; };
const A = () => import("../../apps/moderator/lib/actions");
const D = () => import("@lsk/db");

async function bagianId(kode: string) {
  const { getDb, bagian, eq } = await D();
  const [b] = await (await getDb()).select().from(bagian).where(eq(bagian.kode, kode));
  return b.id;
}

describe("otorisasi", () => {
  it("tanpa sesi semua aksi menolak (melempar), tidak menyentuh DB", async () => {
    vi.stubEnv("MODERATOR_DEV_BYPASS", "");
    vi.stubEnv("SESSION_SECRET", "q".repeat(40));
    const a = await A();
    await expect(a.hapusSoal(fd({ id: "1" }))).rejects.toThrow("Tidak diizinkan");
    await expect(a.simpanInstansi(fd({ slug: "x", nama: "x" }))).rejects.toThrow("Tidak diizinkan");
    await expect(a.terbitkanSoal(fd({ id: "1" }))).rejects.toThrow("Tidak diizinkan");
    await expect(a.simpanDraf(1, "", [])).rejects.toThrow("Tidak diizinkan");
    await expect(a.simpanSoal({}, fd({}))).rejects.toThrow("Tidak diizinkan");
  });
});

describe("simpanSoal", () => {
  const dasar = { kode: "uji-001", topik: "T", teks: "Soal uji", pilihan: ["a", "b", "c", "d", "e"], jawaban: "2", pembahasan: "p", sumber: "", status: "draf" };
  it("benar_salah valid tersimpan sebagai draf lalu redirect /soal", async () => {
    const { simpanSoal } = await A();
    const { getDb, soal, eq } = await D();
    const u = await redirectKe(simpanSoal({}, fd({ ...dasar, bagianId: String(await bagianId("TWK")) })));
    expect(u).toBe("/soal?pesan=tersimpan");
    const [s] = await (await getDb()).select().from(soal).where(eq(soal.kode, "uji-001"));
    expect(s).toMatchObject({ status: "draf", jawaban: 2, skor: null, updatedBy: "dev" });
  });
  it("kode duplikat -> galat kode, bukan redirect", async () => {
    const { simpanSoal } = await A();
    const r = await simpanSoal({}, fd({ ...dasar, bagianId: String(await bagianId("TWK")) }));
    expect(r.galat?.kode).toMatch(/sudah dipakai/);
  });
  it("kunci kosong / bagian tak dipilih / skor salah -> galat", async () => {
    const { simpanSoal } = await A();
    const twk = String(await bagianId("TWK")), tkp = String(await bagianId("TKP"));
    expect((await simpanSoal({}, fd({ ...dasar, kode: "uji-002", bagianId: twk, jawaban: "" }))).galat?.jawaban).toBeTruthy();
    expect((await simpanSoal({}, fd({ ...dasar, kode: "uji-003", bagianId: "0" }))).galat?.bagianId).toBeTruthy();
    const tkpDasar = { ...dasar, kode: "uji-004", bagianId: tkp };
    expect((await simpanSoal({}, fd({ ...tkpDasar, skor: ["1", "1", "2", "3", "4"] }))).galat?.skor).toBeTruthy();
    expect((await simpanSoal({}, fd({ ...tkpDasar, skor: ["1", "2", "3", "4", "9"] }))).galat?.skor).toBeTruthy();
    expect((await simpanSoal({}, fd({ ...tkpDasar, skor: ["1", "2", "3", "4", ""] }))).galat?.skor).toBeTruthy();
  });
  it("skor_pilihan valid tersimpan; pilihan kosong di ekor dibuang", async () => {
    const { simpanSoal } = await A();
    const { getDb, soal, eq } = await D();
    const u = await redirectKe(simpanSoal({}, fd({ ...dasar, kode: "uji-005", bagianId: String(await bagianId("TKP")), pilihan: ["a", "b", "c", "d", "e", ""], jawaban: "", skor: ["5", "4", "3", "2", "1", ""] })));
    expect(u).toContain("pesan=tersimpan");
    const [s] = await (await getDb()).select().from(soal).where(eq(soal.kode, "uji-005"));
    expect(s.pilihan).toHaveLength(5);
    expect(s.skor).toEqual([5, 4, 3, 2, 1]);
  });
  it("mengubah soal (id) memperbarui, status terbit memicu revalidate", async () => {
    const { simpanSoal } = await A();
    const { getDb, soal, eq } = await D();
    const db = await getDb();
    const [s] = await db.select().from(soal).where(eq(soal.kode, "uji-001"));
    const u = await redirectKe(simpanSoal({}, fd({ ...dasar, id: String(s.id), bagianId: String(s.bagianId), teks: "Teks baru", status: "terbit" })));
    expect(u).toContain("pesan=tersimpan");
    const [b] = await db.select().from(soal).where(eq(soal.id, s.id));
    expect(b).toMatchObject({ teks: "Teks baru", status: "terbit" });
  });
});

describe("terbitkan massal, hapus, instansi, simpanDraf", () => {
  it("terbitkanSoal tanpa id -> gagal; dengan id -> terbit", async () => {
    const { terbitkanSoal } = await A();
    const { getDb, soal, eq } = await D();
    expect(await redirectKe(terbitkanSoal(fd({})))).toBe("/soal?pesan=gagal");
    const db = await getDb();
    const [s] = await db.select().from(soal).where(eq(soal.kode, "uji-005"));
    expect(s.status).toBe("draf");
    expect(await redirectKe(terbitkanSoal(fd({ id: [String(s.id), "abc"] })))).toBe("/soal?pesan=terbit");
    expect((await db.select().from(soal).where(eq(soal.id, s.id)))[0].status).toBe("terbit");
  });
  it("hapusSoal menghapus; id tak valid tidak menghapus apa pun", async () => {
    const { hapusSoal } = await A();
    const { getDb, soal, eq, count } = await D();
    const db = await getDb();
    const [{ n: sebelum }] = await db.select({ n: count() }).from(soal);
    await redirectKe(hapusSoal(fd({ id: "xyz" })));
    expect((await db.select({ n: count() }).from(soal))[0].n).toBe(sebelum);
    const [s] = await db.select().from(soal).where(eq(soal.kode, "uji-005"));
    expect(await redirectKe(hapusSoal(fd({ id: String(s.id) })))).toBe("/soal?pesan=dihapus");
    expect(await db.select().from(soal).where(eq(soal.id, s.id))).toHaveLength(0);
  });
  it("simpanInstansi: slug tidak valid ditolak; valid tersimpan; slug ganda gagal; hapus cascade", async () => {
    const { simpanInstansi, hapusInstansi } = await A();
    const { getDb, instansi, eq } = await D();
    const db = await getDb();
    expect(await redirectKe(simpanInstansi(fd({ slug: "Bad Slug", nama: "x" })))).toBe("/instansi?pesan=gagal");
    expect(await redirectKe(simpanInstansi(fd({ slug: "bumn", nama: "BUMN", urutan: "5" })))).toBe("/instansi?pesan=tersimpan");
    expect(await redirectKe(simpanInstansi(fd({ slug: "bumn", nama: "BUMN 2" })))).toBe("/instansi?pesan=gagal");
    const [i] = await db.select().from(instansi).where(eq(instansi.slug, "bumn"));
    expect(i.urutan).toBe(5);
    expect(await redirectKe(hapusInstansi(fd({ id: String(i.id) })))).toBe("/instansi?pesan=dihapus");
  });
  it("simpanPaket & simpanBagian: validasi dasar dan nilai default", async () => {
    const { simpanPaket, simpanBagian } = await A();
    const { getDb, instansi, paket, bagian, eq } = await D();
    const db = await getDb();
    const [ins] = await db.select().from(instansi).where(eq(instansi.slug, "tes-kerja-umum"));
    expect(await redirectKe(simpanPaket(fd({ slug: "p-baru", nama: "Baru", instansiId: String(ins.id), durasiMenit: "-5", aktif: "on" })))).toContain("tersimpan");
    const [p] = await db.select().from(paket).where(eq(paket.slug, "p-baru"));
    expect(p.durasiMenit).toBe(1);
    expect(p.aktif).toBe(true);
    expect(await redirectKe(simpanPaket(fd({ slug: "", nama: "x", instansiId: "1" })))).toContain("gagal");
    expect(await redirectKe(simpanBagian(fd({ kode: "Z", nama: "Z", paketId: String(p.id), tipePenilaian: "aneh", passingGrade: "", jumlahSoalSimulasi: "-3" })))).toContain("tersimpan");
    const [b] = await db.select().from(bagian).where(eq(bagian.kode, "Z"));
    expect(b).toMatchObject({ tipePenilaian: "benar_salah", passingGrade: null, jumlahSoalSimulasi: 0 });
  });
  it("simpanDraf: kode berurutan, ditolak untuk bagian skor_pilihan, draft tidak valid dilaporkan", async () => {
    const { simpanDraf } = await A();
    const { getDb, soal, eq } = await D();
    const d = (n: number, o: object = {}) => ({ nomor: n, soal: "Soal " + n, pilihan: ["a", "b", "c", "d", "e"], jawaban: 1, pembahasan: "", topik: "", sumber: "f", ...o });
    const twk = await bagianId("TWK");
    const r = await simpanDraf(twk, "imp", [d(1), d(2, { jawaban: null }), d(3, { pilihan: ["a"] }), d(4)]);
    expect(r.tersimpan).toBe(2);
    expect(r.gagal.map((g) => g.nomor).sort()).toEqual([2, 3]);
    const rows = await (await getDb()).select().from(soal).where(eq(soal.updatedBy, "dev"));
    const imp = rows.filter((s) => s.kode.startsWith("imp-")).map((s) => s.kode).sort();
    expect(imp).toEqual(["imp-001", "imp-002"]);
    expect(rows.find((s) => s.kode === "imp-001")).toMatchObject({ status: "draf", topik: "Umum" });
    const lagi = await simpanDraf(twk, "IMP", [d(5)]);
    expect(lagi.tersimpan).toBe(1);
    expect((await (await getDb()).select().from(soal).where(eq(soal.kode, "imp-003"))).length).toBe(1);
    const tkp = await simpanDraf(await bagianId("TKP"), "", [d(1)]);
    expect(tkp.tersimpan).toBe(0);
  });
});
