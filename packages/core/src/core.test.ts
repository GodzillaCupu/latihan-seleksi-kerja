import { describe, expect, it } from "vitest";
import { hitungHasil, susunSimulasi, validasiSoal, type BagianKonfig, type SoalLatihan } from "./index";

const bs: BagianKonfig = { id: 1, kode: "TWK", nama: "TWK", deskripsi: "", tipePenilaian: "benar_salah", nilaiBenar: 5, nilaiSalah: 0, jumlahSoalSimulasi: 2, passingGrade: 10, urutan: 1 };
const sp: BagianKonfig = { id: 2, kode: "TKP", nama: "TKP", deskripsi: "", tipePenilaian: "skor_pilihan", nilaiBenar: 5, nilaiSalah: 0, jumlahSoalSimulasi: 1, passingGrade: 4, urutan: 2 };
const mk = (id: number, bagianId: number, o: Partial<SoalLatihan>): SoalLatihan => ({ id, kode: "x" + id, bagianId, topik: "t", teks: "q", pilihan: ["a", "b", "c", "d", "e"], jawaban: null, skor: null, pembahasan: "", sumber: null, ...o });
const soal = [mk(1, 1, { jawaban: 0 }), mk(2, 1, { jawaban: 1 }), mk(3, 2, { skor: [1, 2, 3, 4, 5] })];

describe("penilaian", () => {
  it("menghitung skor, benar, dan kelulusan", () => {
    const h = hitungHasil([bs, sp], soal, [0, 0, 4], { simulasiPenuh: true });
    expect(h.perBagian.map((x) => x.skor)).toEqual([5, 5]);
    expect(h.total).toBe(10);
    expect(h.perBagian[0].lulus).toBe(false);
    expect(h.perBagian[1].lulus).toBe(true);
    expect(h.lulus).toBe(false);
    const ok = hitungHasil([bs, sp], soal, [0, 1, 3], { simulasiPenuh: true });
    expect(ok.lulus).toBe(true);
  });
  it("tidak menilai passing grade bila bukan simulasi penuh", () => {
    const h = hitungHasil([bs, sp], soal, [0, 1, 4], { simulasiPenuh: false });
    expect(h.lulus).toBeNull();
    expect(h.perBagian[0].lulus).toBeNull();
  });
  it("jawaban kosong bernilai 0", () => {
    expect(hitungHasil([bs, sp], soal, [null, null, null], { simulasiPenuh: true }).total).toBe(0);
  });
  it("menyusun simulasi dan menskalakan durasi", () => {
    const r = susunSimulasi([bs, sp], soal, 100, () => 0.5);
    expect(r.soal).toHaveLength(3);
    expect(r.penuh).toBe(true);
    const k = susunSimulasi([bs, sp], soal.slice(1), 100, () => 0.5);
    expect(k.penuh).toBe(false);
    expect(k.menit).toBe(67);
  });
});

describe("validasi soal", () => {
  const dasar = { kode: "twk-001", topik: "A", teks: "Q", pilihan: ["a", "b", "c", "d", "e"], pembahasan: "p" };
  it("benar_salah butuh kunci valid", () => {
    expect(validasiSoal("benar_salah", { ...dasar, jawaban: 2 }).ok).toBe(true);
    expect(validasiSoal("benar_salah", { ...dasar, jawaban: 5 }).ok).toBe(false);
    expect(validasiSoal("benar_salah", dasar).ok).toBe(false);
  });
  it("skor_pilihan: 1-5 unik untuk 5 pilihan", () => {
    expect(validasiSoal("skor_pilihan", { ...dasar, skor: [1, 2, 3, 4, 5] }).ok).toBe(true);
    expect(validasiSoal("skor_pilihan", { ...dasar, skor: [1, 2, 3, 4, 4] }).ok).toBe(false);
    expect(validasiSoal("skor_pilihan", { ...dasar, skor: [1, 2, 3, 4, 6] }).ok).toBe(false);
    expect(validasiSoal("skor_pilihan", { ...dasar, pilihan: ["a", "b", "c"], skor: [1, 1, 5] }).ok).toBe(true);
    expect(validasiSoal("skor_pilihan", { ...dasar, skor: [1, 2, 3] }).ok).toBe(false);
  });
  it("menolak pilihan kosong dan kode tidak valid", () => {
    expect(validasiSoal("benar_salah", { ...dasar, pilihan: ["a", ""], jawaban: 0 }).ok).toBe(false);
    expect(validasiSoal("benar_salah", { ...dasar, kode: "Ada Spasi", jawaban: 0 }).ok).toBe(false);
  });
});
