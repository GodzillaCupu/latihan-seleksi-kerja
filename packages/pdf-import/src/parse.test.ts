import { describe, expect, it } from "vitest";
import { normalisasi, parseSoal } from "./parse";

describe("parseSoal", () => {
  it("mengenali soal, pilihan per baris, jawaban, dan pembahasan", () => {
    const r = parseSoal(`
PETUNJUK: Pilih jawaban yang paling tepat.

1. Ketua BPUPKI adalah ...
A. Ir. Soekarno
B. Drs. Mohammad Hatta
C. dr. Radjiman Wedyodiningrat
D. Mr. Soepomo
E. Mr. Muhammad Yamin
Jawaban: C
Pembahasan: BPUPKI diketuai dr. Radjiman.
Soekarno menjadi ketua PPKI.

2. 15% dari 240 adalah ...
A. 24 B. 30 C. 36 D. 40 E. 48
Kunci: C
`);
    expect(r.soal).toHaveLength(2);
    expect(r.soal[0]).toMatchObject({ nomor: 1, soal: "Ketua BPUPKI adalah ...", jawaban: 2 });
    expect(r.soal[0].pilihan[2]).toBe("dr. Radjiman Wedyodiningrat");
    expect(r.soal[0].pembahasan).toBe("BPUPKI diketuai dr. Radjiman.\nSoekarno menjadi ketua PPKI.");
    expect(r.soal[0].peringatan).toEqual([]);
    expect(r.soal[1].pilihan).toEqual(["24", "30", "36", "40", "48"]);
    expect(r.soal[1].jawaban).toBe(2);
    expect(r.sisa).toContain("PETUNJUK");
  });

  it("memakai tabel kunci jawaban di akhir dokumen", () => {
    const r = parseSoal(`1) Soal satu
a) satu
b) dua
c) tiga
d) empat
e) lima
2) Soal dua
(A) x (B) y (C) z (D) w (E) v

KUNCI JAWABAN
1. B   2. E`);
    // tabel kunci minimal 3 pasangan; di sini hanya 2, jadi tidak dipakai
    expect(r.soal[0].jawaban).toBeNull();
    expect(r.soal[1].pilihan).toEqual(["x", "y", "z", "w", "v"]);

    const r2 = parseSoal(`1. a\nA. 1\nB. 2\nC. 3\nD. 4\nE. 5\n2. b\nA. 1\nB. 2\nC. 3\nD. 4\nE. 5\n3. c\nA. 1\nB. 2\nC. 3\nD. 4\nE. 5\nKunci Jawaban\n1. B 2. E 3. A`);
    expect(r2.soal.map(s => s.jawaban)).toEqual([1, 4, 0]);
    expect(r2.soal.every(s => s.peringatan.length === 0)).toBe(true);
  });

  it("tidak menganggap angka di dalam soal sebagai nomor baru", () => {
    const r = parseSoal(`1. UUD disahkan pada tahun
1945. Siapa ketua PPKI?
A. a
B. b
C. c
D. d
E. e
Jawaban: A`);
    expect(r.soal).toHaveLength(1);
    expect(r.soal[0].soal).toBe("UUD disahkan pada tahun\n1945. Siapa ketua PPKI?");
  });

  it("menyambung pilihan yang terpotong ke baris berikutnya", () => {
    const r = parseSoal(`1. Pilih yang benar
A. pilihan pertama yang sangat
panjang sekali
B. dua
C. tiga
D. empat
E. lima`);
    expect(r.soal[0].pilihan[0]).toBe("pilihan pertama yang sangat panjang sekali");
    expect(r.soal[0].peringatan).toContain("Kunci jawaban tidak ditemukan");
  });

  it("memberi peringatan bila pilihan tidak lengkap", () => {
    const r = parseSoal(`1. Soal\nA. satu\nB. dua\nC. tiga\nJawaban: B`);
    expect(r.soal[0].peringatan).toContain("Ditemukan 3 pilihan (seharusnya 5)");
  });

  it("merapikan artefak OCR seperti spasi sebelum titik", () => {
    expect(normalisasi("A . satu\r\nB ) dua")).toBe("A. satu\nB) dua");
    const r = parseSoal(`1 . Soal OCR\nA . satu\nB . dua\nC . tiga\nD . empat\nE . lima\nJawaban : D`);
    expect(r.soal).toHaveLength(1);
    expect(r.soal[0].jawaban).toBe(3);
  });
});
