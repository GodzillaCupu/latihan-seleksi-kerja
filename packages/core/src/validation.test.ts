import { describe, expect, it } from "vitest";
import { validasiSoal } from "./index";

const dasar = { kode: "twk-001", topik: "Pancasila", teks: "Soal?", pilihan: ["a", "b", "c", "d", "e"], pembahasan: "x" };
const galat = (tipe: "benar_salah" | "skor_pilihan", o: object) => {
  const r = validasiSoal(tipe, { ...dasar, ...o });
  return r.ok ? null : r.galat;
};

describe("validasiSoal benar_salah", () => {
  it("valid: normalisasi jawaban/skor/sumber", () => {
    const r = validasiSoal("benar_salah", { ...dasar, jawaban: 2 });
    expect(r).toMatchObject({ ok: true, data: { jawaban: 2, skor: null, sumber: null } });
  });
  it.each([[-1], [5], [1.5], [NaN]])("indeks jawaban %s ditolak", (j) => {
    expect(galat("benar_salah", { jawaban: j })).toHaveProperty("jawaban");
  });
  it("jawaban hilang ditolak dengan pesan", () => {
    expect(galat("benar_salah", {})?.jawaban).toMatch(/kunci/i);
  });
  it("kunci di luar jumlah pilihan (3 pilihan, kunci 3) ditolak", () => {
    expect(galat("benar_salah", { pilihan: ["a", "b", "c"], jawaban: 3 })?.jawaban).toMatch(/tidak ada/i);
    expect(validasiSoal("benar_salah", { ...dasar, pilihan: ["a", "b", "c"], jawaban: 2 }).ok).toBe(true);
  });
  it("batas jumlah pilihan 2..6", () => {
    expect(galat("benar_salah", { pilihan: ["a"], jawaban: 0 })).toHaveProperty("pilihan");
    expect(galat("benar_salah", { pilihan: [], jawaban: 0 })).toHaveProperty("pilihan");
    expect(galat("benar_salah", { pilihan: "abcdefg".split(""), jawaban: 0 })).toHaveProperty("pilihan");
    expect(validasiSoal("benar_salah", { ...dasar, pilihan: ["a", "b"], jawaban: 1 }).ok).toBe(true);
    expect(validasiSoal("benar_salah", { ...dasar, pilihan: "abcdef".split(""), jawaban: 5 }).ok).toBe(true);
  });
  it("pilihan hanya spasi ditolak; teks di-trim", () => {
    expect(galat("benar_salah", { pilihan: ["a", "  "], jawaban: 0 })).toHaveProperty("pilihan");
    const r = validasiSoal("benar_salah", { ...dasar, teks: "  hai  ", jawaban: 0 });
    expect(r.ok && r.data.teks).toBe("hai");
  });
  it.each([["TWK-001"], ["twk 001"], ["-twk"], [""], ["a".repeat(61)]])("kode %j ditolak", (kode) => {
    expect(galat("benar_salah", { kode, jawaban: 0 })).toHaveProperty("kode");
  });
  it("topik dan teks wajib", () => {
    expect(galat("benar_salah", { topik: " ", jawaban: 0 })).toHaveProperty("topik");
    expect(galat("benar_salah", { teks: "", jawaban: 0 })).toHaveProperty("teks");
  });
  it("skor pada benar_salah ditolak (harus null)", () => {
    expect(validasiSoal("benar_salah", { ...dasar, jawaban: 0, skor: [1, 2, 3, 4, 5] }).ok).toBe(false);
  });
  it("input bukan objek tidak melempar", () => {
    expect(validasiSoal("benar_salah", null).ok).toBe(false);
    expect(validasiSoal("benar_salah", undefined).ok).toBe(false);
  });
});

describe("validasiSoal skor_pilihan", () => {
  it("valid 5 pilihan permutasi 1..5", () => {
    const r = validasiSoal("skor_pilihan", { ...dasar, skor: [3, 1, 5, 2, 4] });
    expect(r).toMatchObject({ ok: true, data: { skor: [3, 1, 5, 2, 4], jawaban: null } });
  });
  it.each([[0], [6], [-1], [2.5], [NaN]])("skor %s di luar 1-5 ditolak", (v) => {
    expect(galat("skor_pilihan", { skor: [v, 2, 3, 4, 5] })).toHaveProperty("skor");
  });
  it("skor duplikat pada 5 pilihan ditolak", () => {
    expect(galat("skor_pilihan", { skor: [1, 1, 2, 3, 4] })?.skor).toMatch(/tepat sekali/i);
  });
  it("duplikat diperbolehkan bila pilihan bukan 5", () => {
    expect(validasiSoal("skor_pilihan", { ...dasar, pilihan: ["a", "b", "c", "d"], skor: [1, 1, 2, 2] }).ok).toBe(true);
    expect(validasiSoal("skor_pilihan", { ...dasar, pilihan: "abcdef".split(""), skor: [1, 1, 2, 3, 4, 5] }).ok).toBe(true);
  });
  it("jumlah skor harus sama dengan jumlah pilihan", () => {
    expect(galat("skor_pilihan", { skor: [1, 2, 3, 4] })?.skor).toMatch(/sama/i);
    expect(galat("skor_pilihan", { skor: [1, 2, 3, 4, 5, 5] })?.skor).toBeTruthy();
  });
  it("jawaban pada skor_pilihan ditolak", () => {
    expect(validasiSoal("skor_pilihan", { ...dasar, skor: [1, 2, 3, 4, 5], jawaban: 1 }).ok).toBe(false);
  });
  it("skor hilang ditolak", () => {
    expect(galat("skor_pilihan", {})).toHaveProperty("skor");
  });
});
