import type { BagianKonfig, HasilBagian, HasilSesi, SoalLatihan } from "./types";

type Jawaban = number | null;

export function skorSoal(b: BagianKonfig, s: SoalLatihan, j: Jawaban): number {
  if (j == null) return 0;
  if (b.tipePenilaian === "skor_pilihan") return s.skor?.[j] ?? 0;
  return j === s.jawaban ? b.nilaiBenar : b.nilaiSalah;
}

/** Skor kosong: 0 untuk semua tipe (jawaban kosong tidak pernah mendapat nilai). */
export function maksSoal(b: BagianKonfig, s: SoalLatihan): number {
  if (b.tipePenilaian === "skor_pilihan") return s.skor && s.skor.length ? Math.max(...s.skor) : 0;
  return b.nilaiBenar;
}

/** Benar = menjawab pilihan dengan nilai tertinggi (skor_pilihan) atau sesuai kunci (benar_salah). */
export function apakahBenar(b: BagianKonfig, s: SoalLatihan, j: Jawaban): boolean {
  if (j == null) return false;
  if (b.tipePenilaian === "skor_pilihan") return !!s.skor && s.skor[j] === Math.max(...s.skor);
  return j === s.jawaban;
}

export function indeksKunci(b: BagianKonfig, s: SoalLatihan): number[] {
  if (b.tipePenilaian === "skor_pilihan" && s.skor) {
    const m = Math.max(...s.skor);
    return s.skor.flatMap((v, i) => (v === m ? [i] : []));
  }
  return s.jawaban == null ? [] : [s.jawaban];
}

export interface OpsiHitung {
  /** true bila sesi simulasi memakai jumlah soal penuh sesuai konfigurasi di semua bagian */
  simulasiPenuh: boolean;
}

export function hitungHasil(
  bagian: BagianKonfig[],
  soal: SoalLatihan[],
  jawab: Jawaban[],
  opsi: OpsiHitung,
): HasilSesi {
  const peta = new Map(bagian.map((b) => [b.id, b]));
  const acc = new Map<number, HasilBagian>();
  soal.forEach((s, i) => {
    const b = peta.get(s.bagianId);
    if (!b) return;
    let h = acc.get(b.id);
    if (!h) {
      h = { bagianId: b.id, kode: b.kode, nama: b.nama, skor: 0, maks: 0, benar: 0, jumlah: 0,
        passingGrade: opsi.simulasiPenuh ? b.passingGrade : null, lulus: null };
      acc.set(b.id, h);
    }
    h.skor += skorSoal(b, s, jawab[i] ?? null);
    h.maks += maksSoal(b, s);
    h.jumlah++;
    if (apakahBenar(b, s, jawab[i] ?? null)) h.benar++;
  });
  const perBagian = [...acc.values()].sort(
    (a, b) => (peta.get(a.bagianId)!.urutan - peta.get(b.bagianId)!.urutan) || a.bagianId - b.bagianId,
  );
  for (const h of perBagian) if (h.passingGrade != null) h.lulus = h.skor >= h.passingGrade;
  const total = perBagian.reduce((a, h) => a + h.skor, 0);
  const dinilai = perBagian.filter((h) => h.passingGrade != null);
  const lulus = opsi.simulasiPenuh && dinilai.length ? dinilai.every((h) => h.lulus) : null;
  return { perBagian, total, lulus };
}

export function acak<T>(arr: readonly T[], rnd: () => number = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export interface RencanaSimulasi {
  soal: SoalLatihan[];
  menit: number;
  penuh: boolean;
}

/** Pilih N soal acak per bagian sesuai konfigurasi; durasi diskalakan bila bank lebih kecil. */
export function susunSimulasi(
  bagian: BagianKonfig[],
  semuaSoal: SoalLatihan[],
  durasiMenit: number,
  rnd: () => number = Math.random,
): RencanaSimulasi {
  const urut = [...bagian].sort((a, b) => a.urutan - b.urutan || a.id - b.id);
  let target = 0;
  const soal: SoalLatihan[] = [];
  for (const b of urut) {
    const n = b.jumlahSoalSimulasi > 0 ? b.jumlahSoalSimulasi : semuaSoal.filter((s) => s.bagianId === b.id).length;
    target += n;
    soal.push(...acak(semuaSoal.filter((s) => s.bagianId === b.id), rnd).slice(0, n));
  }
  const penuh = target > 0 && soal.length === target;
  const menit = target > 0 ? Math.max(5, Math.round((durasiMenit * soal.length) / target)) : durasiMenit;
  return { soal, menit, penuh };
}

export function formatWaktu(detik: number): string {
  const s0 = Math.max(0, Math.floor(detik));
  const h = Math.floor(s0 / 3600), m = Math.floor((s0 % 3600) / 60), s = s0 % 60;
  return (h ? h + ":" : "") + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
}
