import { describe, expect, it } from "vitest";
import {
  acak, apakahBenar, formatWaktu, hitungHasil, indeksKunci, maksSoal, skorSoal, susunSimulasi,
  type BagianKonfig, type SoalLatihan,
} from "./index";

const bag = (o: Partial<BagianKonfig> = {}): BagianKonfig => ({
  id: 1, kode: "B", nama: "B", deskripsi: "", tipePenilaian: "benar_salah", nilaiBenar: 5, nilaiSalah: 0,
  jumlahSoalSimulasi: 0, passingGrade: null, urutan: 0, ...o,
});
const soal = (id: number, bagianId: number, o: Partial<SoalLatihan> = {}): SoalLatihan => ({
  id, kode: "s" + id, bagianId, topik: "t", teks: "q", pilihan: ["a", "b", "c", "d", "e"], jawaban: null, skor: null, pembahasan: "", sumber: null, ...o,
});

describe("skorSoal benar_salah", () => {
  const b = bag({ nilaiBenar: 4, nilaiSalah: -1 });
  const s = soal(1, 1, { jawaban: 2 });
  it("benar = nilaiBenar, salah = nilaiSalah (negatif)", () => {
    expect(skorSoal(b, s, 2)).toBe(4);
    expect(skorSoal(b, s, 0)).toBe(-1);
  });
  it("kosong selalu 0, bukan nilaiSalah", () => {
    expect(skorSoal(b, s, null)).toBe(0);
  });
  it("total memperhitungkan nilai salah negatif", () => {
    const h = hitungHasil([b], [s, soal(2, 1, { jawaban: 0 })], [2, 3], { simulasiPenuh: false });
    expect(h.total).toBe(3);
    expect(h.perBagian[0]).toMatchObject({ skor: 3, maks: 8, benar: 1, jumlah: 2 });
  });
});

describe("skor_pilihan", () => {
  const b = bag({ tipePenilaian: "skor_pilihan" });
  const s = soal(1, 1, { skor: [2, 5, 1, 4, 3] });
  it("skor mengikuti pilihan", () => {
    expect(skorSoal(b, s, 1)).toBe(5);
    expect(skorSoal(b, s, 2)).toBe(1);
  });
  it("maks = skor tertinggi, benar = pilihan skor tertinggi", () => {
    expect(maksSoal(b, s)).toBe(5);
    expect(apakahBenar(b, s, 1)).toBe(true);
    expect(apakahBenar(b, s, 3)).toBe(false);
  });
  it("indeksKunci memuat semua pilihan bernilai maks (seri)", () => {
    expect(indeksKunci(b, soal(1, 1, { skor: [5, 3, 5] }))).toEqual([0, 2]);
    expect(indeksKunci(b, s)).toEqual([1]);
  });
  it("skor null / indeks di luar jangkauan tidak melempar", () => {
    expect(skorSoal(b, soal(1, 1, { skor: null }), 0)).toBe(0);
    expect(skorSoal(b, s, 9)).toBe(0);
    expect(maksSoal(b, soal(1, 1, { skor: [] }))).toBe(0);
    expect(maksSoal(b, soal(1, 1, { skor: null }))).toBe(0);
  });
});

describe("benar_salah helpers", () => {
  const b = bag();
  it("indeksKunci", () => {
    expect(indeksKunci(b, soal(1, 1, { jawaban: 3 }))).toEqual([3]);
    expect(indeksKunci(b, soal(1, 1, { jawaban: null }))).toEqual([]);
  });
  it("apakahBenar kosong = false; jawaban null pada soal = tidak ada yang benar", () => {
    expect(apakahBenar(b, soal(1, 1, { jawaban: 0 }), null)).toBe(false);
    expect(apakahBenar(b, soal(1, 1, { jawaban: 0 }), 0)).toBe(true);
  });
});

describe("hitungHasil", () => {
  const b1 = bag({ id: 1, kode: "A", passingGrade: 10, urutan: 2 });
  const b2 = bag({ id: 2, kode: "B", passingGrade: null, urutan: 1 });
  const ss = [soal(1, 1, { jawaban: 0 }), soal(2, 1, { jawaban: 0 }), soal(3, 2, { jawaban: 0 })];
  it("urutan bagian mengikuti urutan konfigurasi, bukan urutan soal", () => {
    const h = hitungHasil([b1, b2], ss, [0, 0, 0], { simulasiPenuh: true });
    expect(h.perBagian.map((x) => x.kode)).toEqual(["B", "A"]);
  });
  it("jawaban semua kosong (array pendek) bernilai 0 dan tidak melempar", () => {
    const h = hitungHasil([b1, b2], ss, [], { simulasiPenuh: true });
    expect(h.total).toBe(0);
    expect(h.lulus).toBe(false);
  });
  it("lulus hanya bila SEMUA bagian ber-PG terpenuhi (batas tepat sama = lulus)", () => {
    expect(hitungHasil([b1, b2], ss, [0, 0, null], { simulasiPenuh: true }).lulus).toBe(true);
    expect(hitungHasil([b1, b2], ss, [0, null, 0], { simulasiPenuh: true }).lulus).toBe(false);
  });
  it("tanpa passing grade sama sekali -> lulus null walau simulasi penuh", () => {
    const h = hitungHasil([bag({ id: 1 }), b2], ss, [0, 0, 0], { simulasiPenuh: true });
    expect(h.lulus).toBeNull();
  });
  it("simulasi tidak penuh: PG tidak dinilai di bagian maupun total", () => {
    const h = hitungHasil([b1, b2], ss, [0, 0, 0], { simulasiPenuh: false });
    expect(h.lulus).toBeNull();
    expect(h.perBagian.every((x) => x.passingGrade === null && x.lulus === null)).toBe(true);
  });
  it("soal dari bagian tak dikenal diabaikan", () => {
    const h = hitungHasil([b2], [soal(9, 99, { jawaban: 0 })], [0], { simulasiPenuh: true });
    expect(h.perBagian).toEqual([]);
    expect(h.total).toBe(0);
  });
  it("campuran benar_salah + skor_pilihan", () => {
    const sp = bag({ id: 3, kode: "TKP", tipePenilaian: "skor_pilihan", passingGrade: 4, urutan: 3 });
    const h = hitungHasil([b1, sp], [soal(1, 1, { jawaban: 0 }), soal(2, 3, { skor: [1, 2, 3, 4, 5] })], [0, 3], { simulasiPenuh: true });
    expect(h.total).toBe(9);
    expect(h.perBagian[1]).toMatchObject({ skor: 4, maks: 5, benar: 0, lulus: true });
  });
});

describe("susunSimulasi", () => {
  const b1 = bag({ id: 1, kode: "A", jumlahSoalSimulasi: 3, urutan: 0 });
  const b2 = bag({ id: 2, kode: "B", jumlahSoalSimulasi: 2, urutan: 1 });
  const bank = (n1: number, n2: number) => [
    ...Array.from({ length: n1 }, (_, i) => soal(i + 1, 1)),
    ...Array.from({ length: n2 }, (_, i) => soal(100 + i, 2)),
  ];
  it("bank cukup: penuh, durasi tidak diskalakan", () => {
    const r = susunSimulasi([b1, b2], bank(10, 10), 60);
    expect(r.penuh).toBe(true);
    expect(r.soal).toHaveLength(5);
    expect(r.menit).toBe(60);
  });
  it("bank kurang: tidak penuh dan durasi proporsional", () => {
    const r = susunSimulasi([b1, b2], bank(3, 1), 50);
    expect(r.penuh).toBe(false);
    expect(r.soal).toHaveLength(4);
    expect(r.menit).toBe(40);
  });
  it("durasi hasil skala minimal 5 menit", () => {
    const r = susunSimulasi([b1, b2], bank(1, 0), 10);
    expect(r.menit).toBe(5);
  });
  it("jumlahSoalSimulasi 0 = pakai semua soal bagian", () => {
    const r = susunSimulasi([bag({ id: 1, jumlahSoalSimulasi: 0 })], bank(7, 0), 30);
    expect(r.soal).toHaveLength(7);
    expect(r.penuh).toBe(true);
  });
  it("tanpa soal sama sekali: tidak penuh, durasi minimal 5", () => {
    const r = susunSimulasi([b1], [], 30);
    expect(r).toEqual({ soal: [], menit: 5, penuh: false });
  });
  it("soal dikelompokkan per bagian sesuai urutan, tanpa duplikat", () => {
    const r = susunSimulasi([b2, b1], bank(10, 10), 60, () => 0.3);
    expect(r.soal.map((s) => s.bagianId)).toEqual([1, 1, 1, 2, 2]);
    expect(new Set(r.soal.map((s) => s.id)).size).toBe(5);
  });
});

describe("acak & formatWaktu", () => {
  it("acak tidak mengubah input dan mempertahankan elemen", () => {
    const a = [1, 2, 3, 4, 5];
    const r = acak(a);
    expect(a).toEqual([1, 2, 3, 4, 5]);
    expect([...r].sort()).toEqual(a);
  });
  it("formatWaktu", () => {
    expect(formatWaktu(0)).toBe("00:00");
    expect(formatWaktu(65)).toBe("01:05");
    expect(formatWaktu(3600)).toBe("1:00:00");
    expect(formatWaktu(3725.9)).toBe("1:02:05");
    expect(formatWaktu(-5)).toBe("00:00");
  });
});
