import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hapusDb, jalankanDb, pakaiDbSementara } from "../helpers/db";

let dir: string;
beforeAll(() => { dir = pakaiDbSementara(); jalankanDb("push", dir); jalankanDb("seed", dir); });
afterAll(() => hapusDb(dir));

/** Jalankan SQL langsung lalu tutup, supaya proses anak (seed) bisa membuka folder yang sama. */
async function sql<T = Record<string, unknown>>(q: string): Promise<T[]> {
  const c = new PGlite(dir);
  await c.waitReady;
  try { return (await c.query<T>(q)).rows; } finally { await c.close(); }
}

describe("seed vs perubahan moderator", () => {
  it("seed ulang tidak menimpa instansi/paket/bagian yang diubah; --force menimpa", async () => {
    await sql("update instansi set nama='CPNS DIUBAH' where slug='cpns'");
    await sql("update paket set nama='SKD DIUBAH', durasi_menit=7 where slug='skd'");
    await sql("update bagian set nama='TWK DIUBAH', passing_grade=1 where kode='TWK'");
    jalankanDb("seed", dir);
    expect((await sql<{ nama: string }>("select nama from instansi where slug='cpns'"))[0].nama).toBe("CPNS DIUBAH");
    expect((await sql<{ nama: string; durasi_menit: number }>("select nama, durasi_menit from paket where slug='skd'"))[0]).toEqual({ nama: "SKD DIUBAH", durasi_menit: 7 });
    expect((await sql<{ nama: string; passing_grade: number }>("select nama, passing_grade from bagian where kode='TWK'"))[0]).toEqual({ nama: "TWK DIUBAH", passing_grade: 1 });

    jalankanDb("seed", dir, ["--force"]);
    expect((await sql<{ nama: string }>("select nama from instansi where slug='cpns'"))[0].nama).toBe("CPNS");
    expect((await sql<{ nama: string; durasi_menit: number }>("select nama, durasi_menit from paket where slug='skd'"))[0]).toEqual({ nama: "SKD", durasi_menit: 100 });
    expect((await sql<{ nama: string; passing_grade: number }>("select nama, passing_grade from bagian where kode='TWK'"))[0]).toEqual({ nama: "Tes Wawasan Kebangsaan", passing_grade: 65 });
  });

  it("seed (juga --force) tidak menimpa teks soal yang sudah diedit moderator dan tidak menggandakan soal", async () => {
    const [{ n }] = await sql<{ n: number }>("select count(*)::int as n from soal");
    await sql("update soal set teks='SOAL DIEDIT' where kode=(select kode from soal order by id limit 1)");
    jalankanDb("seed", dir, ["--force"]);
    expect((await sql<{ n: number }>("select count(*)::int as n from soal"))[0].n).toBe(n);
    expect((await sql<{ n: number }>("select count(*)::int as n from soal where teks='SOAL DIEDIT'"))[0].n).toBe(1);
  });
});

describe("CHECK constraint (migrasi 0001)", () => {
  const bagianBaru = (extra: string) => `insert into bagian (paket_id, kode, nama, ${extra.split("|")[0]}) values ((select id from paket limit 1), 'chk-${Math.random().toString(36).slice(2, 6)}', 'x', ${extra.split("|")[1]})`;
  it.each([
    ["tipe_penilaian|'aneh'"],
    ["passing_grade|-1"],
    ["nilai_benar|-5"],
  ])("bagian menolak nilai tidak valid: %s", async (e) => {
    await expect(sql(bagianBaru(e))).rejects.toThrow(/check|constraint/i);
  });
  it("passing_grade NULL dan 0 diterima", async () => {
    await sql(bagianBaru("passing_grade|NULL"));
    await sql(bagianBaru("passing_grade|0"));
  });
  it("soal menolak status di luar draf/terbit", async () => {
    await expect(sql("insert into soal (bagian_id, kode, teks, pilihan, status) values ((select id from bagian limit 1), 'chk-st', 't', '[\"a\",\"b\"]', 'ngawur')")).rejects.toThrow(/check|constraint/i);
  });
});
