export type TipePenilaian = "benar_salah" | "skor_pilihan";
export type StatusSoal = "draf" | "terbit";

export const HURUF = "ABCDEF";

export interface BagianKonfig {
  id: number;
  kode: string;
  nama: string;
  deskripsi: string;
  tipePenilaian: TipePenilaian;
  nilaiBenar: number;
  nilaiSalah: number;
  jumlahSoalSimulasi: number;
  /** null = tidak ada passing grade */
  passingGrade: number | null;
  urutan: number;
}

/** Soal sebagaimana dikirim ke situs latihan publik. */
export interface SoalLatihan {
  id: number;
  kode: string;
  bagianId: number;
  topik: string;
  teks: string;
  pilihan: string[];
  jawaban: number | null;
  skor: number[] | null;
  pembahasan: string;
  sumber: string | null;
}

export interface HasilBagian {
  bagianId: number;
  kode: string;
  nama: string;
  skor: number;
  maks: number;
  benar: number;
  jumlah: number;
  passingGrade: number | null;
  lulus: boolean | null;
}

export interface HasilSesi {
  perBagian: HasilBagian[];
  total: number;
  /** null bila passing grade tidak dinilai (bukan simulasi penuh atau tidak ada passing grade) */
  lulus: boolean | null;
}
