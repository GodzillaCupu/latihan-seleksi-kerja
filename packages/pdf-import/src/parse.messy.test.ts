import { describe, expect, it } from "vitest";
import { ambilKunciAkhir, normalisasi, parseSoal } from "./parse";

const OCR = `
TRYOUT SKD CPNS 2026
PETUNJUK: Pilihlah satu jawaban yang paling tepat.

1 . Pancasila sebagai dasar negara tercantum dalam . . .
A . Pembukaan UUD 1945   B . Batang Tubuh   C . Penjelasan
D . Tap MPR    E . Piagam Jakarta
2) Ibu kota Indonesia pada tahun 1945 adalah
a) Bandung
b) Jakarta
c) Yogyakarta
d) Surabaya
e) Medan
Jawaban : B
Pembahasan: Jakarta ditetapkan sebagai ibu kota
sejak proklamasi.
3. Hasil dari 12 x 12 adalah ...
(A) 124
(B) 144
(C) 154
(D) 164
(E) 174
Kunci jawaban: (B)

Halaman 2 dari 3

KUNCI JAWABAN
1. A   2. B   3) B
`;

describe("parseSoal pada teks OCR berantakan", () => {
  const r = parseSoal(OCR);
  it("menemukan 3 soal dan menaruh judul/petunjuk di sisa", () => {
    expect(r.soal.map((s) => s.nomor)).toEqual([1, 2, 3]);
    expect(r.sisa).toMatch(/TRYOUT/);
  });
  it("pilihan satu baris dan 'A .' dengan spasi", () => {
    expect(r.soal[0].pilihan).toHaveLength(5);
    expect(r.soal[0].pilihan[0]).toBe("Pembukaan UUD 1945");
    expect(r.soal[0].pilihan[4]).toBe("Piagam Jakarta");
  });
  it("kunci dari tabel akhir dipakai bila soal tak punya kunci", () => {
    expect(r.soal[0].jawaban).toBe(0);
    expect(r.soal[0].peringatan).toEqual([]);
  });
  it("kunci inline lebih diutamakan dan pembahasan multi-baris disambung", () => {
    expect(r.soal[1].jawaban).toBe(1);
    expect(r.soal[1].pembahasan).toBe("Jakarta ditetapkan sebagai ibu kota\nsejak proklamasi.");
  });
  it("format (A) dan 'Kunci jawaban: (B)'", () => {
    expect(r.soal[2].pilihan.slice(0, 4)).toEqual(["124", "144", "154", "164"]);
    expect(r.soal[2].jawaban).toBe(1);
  });
  it("footer halaman setelah kunci tidak menempel ke pilihan E", () => {
    expect(r.soal[2].pilihan[4]).toBe("174");
  });
  it("angka 1945 di dalam soal bukan nomor baru", () => {
    expect(r.soal[1].soal).toMatch(/1945/);
    expect(r.soal).toHaveLength(3);
  });
});

describe("parseSoal kasus tepi", () => {
  it("teks kosong / tanpa soal", () => {
    expect(parseSoal("")).toEqual({ soal: [], sisa: "" });
    expect(parseSoal("hanya judul\nlalu paragraf").soal).toEqual([]);
  });
  it("CRLF, NBSP, dan kutip pintar dinormalisasi", () => {
    const t = normalisasi("1.\u00a0Soal “ini”\r\nA. satu\r\n");
    expect(t).toContain('"ini"');
    expect(t).not.toContain("\r");
    expect(t).not.toContain("\u00a0");
  });
  it("hanya 2 pasangan di tabel kunci tidak dianggap tabel kunci", () => {
    const { kunci } = ambilKunciAkhir("1. x\nKUNCI JAWABAN\n1. A 2. B");
    expect(kunci.size).toBe(0);
  });
  it("kunci menunjuk pilihan yang tidak ada diberi peringatan", () => {
    const r = parseSoal("1. Soal\nA. x\nB. y\nJawaban: E");
    expect(r.soal[0].peringatan.join()).toMatch(/tidak ada/);
  });
  it("tanpa kunci diberi peringatan, 6 pilihan terhenti di 5", () => {
    const r = parseSoal("1. Soal\nA. a\nB. b\nC. c\nD. d\nE. e\nF. f");
    expect(r.soal[0].pilihan).toHaveLength(5);
    expect(r.soal[0].peringatan.join()).toMatch(/Kunci jawaban tidak ditemukan/);
  });
  it("nomor lompat (1,2,4) tidak memulai soal baru untuk 4", () => {
    const r = parseSoal("1. a\nA. 1\n2. b\nA. 1\n4. c\nA. 1");
    expect(r.soal.map((s) => s.nomor)).toEqual([1, 2]);
  });
  it("nomor pertama 6 ke atas tidak dikenali sebagai awal soal (halaman lanjutan > 5)", () => {
    expect(parseSoal("7. soal tengah\nA. x\nB. y").soal).toEqual([]);
  });
  it("tidak melempar untuk input acak", () => {
    for (const t of ["\n\n\n", "A. B. C.", "1.", "1. ", "((((", "Jawaban: A", "KUNCI JAWABAN"]) expect(() => parseSoal(t)).not.toThrow();
  });
});
