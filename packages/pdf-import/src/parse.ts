/**
 * Parser teks soal → draf soal terstruktur. Murni (tanpa DOM), jadi bisa dites di Node.
 *
 * Format yang dikenali (umum di PDF soal Indonesia):
 *   1. Teks soal ...            atau  1) Teks soal ...
 *   A. pilihan  /  a) pilihan  /  (A) pilihan   (boleh satu baris berisi beberapa pilihan)
 *   Jawaban: B  /  Kunci: B  /  Kunci jawaban: (B)
 *   Pembahasan: ...  /  Penjelasan: ...
 * Kunci jawaban di akhir dokumen juga dikenali:
 *   KUNCI JAWABAN
 *   1. B   2. C   3) A ...
 */

export interface DraftSoal {
  nomor: number;
  soal: string;
  pilihan: string[];
  /** indeks 0–4, atau null bila kunci tidak ditemukan */
  jawaban: number | null;
  pembahasan: string;
  /** peringatan untuk moderator saat review */
  peringatan: string[];
}

export interface ParseResult {
  soal: DraftSoal[];
  /** teks yang tidak bisa dipetakan ke soal mana pun (misalnya judul, petunjuk) */
  sisa: string;
}

const HURUF = "ABCDE";
const RE_NOMOR = /^\s*(\d{1,3})\s*[.)]\s+(.*)$/;
// Penanda pilihan: "A." "A)" "(A)" "a." – diikuti spasi
const RE_OPSI_GLOBAL = /(?:^|\s)\(?([A-Ea-e])\s?[.)]\s+/g;
const RE_OPSI_AWAL = /^\s*\(?([A-Ea-e])\s?[.)]\s+/;
const RE_JAWABAN = /^\s*(?:jawaban|kunci(?:\s+jawaban)?|jawab)\s*[:：=\-]?\s*\(?([A-Ea-e])\b\)?\s*[.)]?\s*(.*)$/i;
const RE_PEMBAHASAN = /^\s*(?:pembahasan|penjelasan|alasan)\s*[:：\-]?\s*(.*)$/i;
const RE_KUNCI_HEADER = /^\s*(?:kunci\s+jawaban|kunci)\s*[:：]?\s*$/i;
const RE_PASANGAN_KUNCI = /(\d{1,3})\s*[.):\-]?\s*\(?([A-Ea-e])\)?(?![A-Za-z])/g;

/** Rapikan artefak umum dari ekstraksi PDF/OCR. */
/** Header/footer halaman: "Halaman 2 dari 3", "Hal. 2", "- 2 -", atau angka sendirian. */
const RE_FOOTER = /^(?:(?:halaman|hal\.?|page)\s*\d+(?:\s*(?:dari|of|\/)\s*\d+)?|[-–—]\s*\d{1,3}\s*[-–—]|\d{1,3})$/i;

export function normalisasi(teks: string): string {
  return teks
    .replace(/\r\n?/g, "\n")
    .replace(/ | | /g, " ")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, "...")
    .replace(/[ \t]+/g, " ")
    // OCR sering memberi spasi sebelum titik: "A . teks" → "A. teks"
    .replace(/(^|\s)\(?([A-Ea-e])\s+([.)])\s/gm, "$1$2$3 ")
    .split("\n").map(b => b.trim()).filter(b => !RE_FOOTER.test(b)).join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Ambil kunci jawaban yang dikumpulkan di akhir dokumen. Mengembalikan peta nomor → indeks dan teks tanpa bagian kunci. */
export function ambilKunciAkhir(teks: string): { kunci: Map<number, number>; teks: string } {
  const baris = teks.split("\n");
  const idx = baris.findIndex(b => RE_KUNCI_HEADER.test(b));
  const kunci = new Map<number, number>();
  if (idx < 0) return { kunci, teks };
  const bagian = baris.slice(idx + 1).join("\n");
  for (const m of bagian.matchAll(RE_PASANGAN_KUNCI)) {
    kunci.set(Number(m[1]), HURUF.indexOf(m[2].toUpperCase()));
  }
  // Hanya anggap sebagai tabel kunci jika minimal 3 pasangan ditemukan
  if (kunci.size < 3) return { kunci: new Map(), teks: baris.slice(0, idx).join("\n") };
  return { kunci, teks: baris.slice(0, idx).join("\n") };
}

/** Pecah teks menjadi blok per nomor soal. Nomor harus berurutan agar angka di dalam soal (misal "1945.") tidak dikira nomor baru. */
function pecahBlok(teks: string): { blok: { nomor: number; baris: string[] }[]; sisa: string[] } {
  const blok: { nomor: number; baris: string[] }[] = [];
  const sisa: string[] = [];
  for (const b of teks.split("\n")) {
    const m = b.match(RE_NOMOR);
    const terakhir = blok[blok.length - 1];
    if (m) {
      const n = Number(m[1]);
      const sah = terakhir ? n === terakhir.nomor + 1 : n <= 5; // soal pertama boleh mulai 1–5 (halaman lanjutan)
      if (sah) { blok.push({ nomor: n, baris: [m[2]] }); continue; }
    }
    if (terakhir) terakhir.baris.push(b); else if (b) sisa.push(b);
  }
  return { blok, sisa };
}

/** Pecah satu baris yang berisi beberapa pilihan, misalnya "A. 10  B. 20  C. 30". */
function pecahOpsiSebaris(baris: string): { huruf: string; teks: string }[] | null {
  const tanda = [...baris.matchAll(RE_OPSI_GLOBAL)];
  if (tanda.length === 0 || !RE_OPSI_AWAL.test(baris)) return null;
  // Harus berurutan A, B, C, ... agar "a" di tengah kalimat tidak dianggap pilihan
  const hurufAwal = HURUF.indexOf(tanda[0][1].toUpperCase());
  const urut = tanda.filter((t, i) => HURUF.indexOf(t[1].toUpperCase()) === hurufAwal + i);
  const dipakai = urut.length === tanda.length ? tanda : [tanda[0]];
  return dipakai.map((t, i) => {
    const mulai = t.index! + t[0].length;
    const akhir = i + 1 < dipakai.length ? dipakai[i + 1].index! : baris.length;
    return { huruf: t[1].toUpperCase(), teks: baris.slice(mulai, akhir).trim() };
  });
}

function parseBlok(nomor: number, baris: string[]): DraftSoal {
  const soalBaris: string[] = [];
  const pilihan: string[] = [];
  const hurufPilihan: string[] = [];
  let jawaban: number | null = null;
  const pembahasanBaris: string[] = [];
  let mode: "soal" | "opsi" | "pembahasan" | "kunci" = "soal";

  for (const b of baris) {
    if (!b) { if (mode === "pembahasan") pembahasanBaris.push(""); continue; }
    const mj = b.match(RE_JAWABAN);
    if (mj && mode !== "pembahasan") {
      jawaban = HURUF.indexOf(mj[1].toUpperCase());
      if (mj[2]) { mode = "pembahasan"; const p = mj[2].match(RE_PEMBAHASAN); pembahasanBaris.push(p ? p[1] : mj[2]); }
      else mode = "kunci";
      continue;
    }
    const mp = b.match(RE_PEMBAHASAN);
    if (mp) { mode = "pembahasan"; if (mp[1]) pembahasanBaris.push(mp[1]); continue; }
    if (mode === "pembahasan") { pembahasanBaris.push(b); continue; }
    if (mode === "kunci") continue; // teks liar setelah kunci (footer, dsb.) tidak boleh menempel ke pilihan

    const opsi = pilihan.length < 5 ? pecahOpsiSebaris(b) : null;
    const hurufBerikut = HURUF[pilihan.length];
    if (opsi && opsi[0].huruf === hurufBerikut) {
      for (const o of opsi) {
        if (o.huruf !== HURUF[pilihan.length]) break;
        pilihan.push(o.teks); hurufPilihan.push(o.huruf);
      }
      mode = "opsi";
      continue;
    }
    if (mode === "opsi" && pilihan.length) pilihan[pilihan.length - 1] = (pilihan[pilihan.length - 1] + " " + b).trim();
    else soalBaris.push(b);
  }

  const peringatan: string[] = [];
  const soal = soalBaris.join("\n").trim();
  if (!soal) peringatan.push("Teks soal kosong");
  if (pilihan.length !== 5) peringatan.push(`Ditemukan ${pilihan.length} pilihan (seharusnya 5)`);
  if (pilihan.some(p => !p)) peringatan.push("Ada pilihan kosong");
  return { nomor, soal, pilihan, jawaban, pembahasan: pembahasanBaris.join("\n").trim(), peringatan };
}

export function parseSoal(teksMentah: string): ParseResult {
  const teks = normalisasi(teksMentah);
  const { kunci, teks: tanpaKunci } = ambilKunciAkhir(teks);
  const { blok, sisa } = pecahBlok(tanpaKunci);
  const soal = blok.map(b => parseBlok(b.nomor, b.baris));
  for (const s of soal) {
    if (s.jawaban == null && kunci.has(s.nomor)) s.jawaban = kunci.get(s.nomor)!;
    if (s.jawaban == null) s.peringatan.push("Kunci jawaban tidak ditemukan");
    else if (s.jawaban >= s.pilihan.length) s.peringatan.push("Kunci menunjuk pilihan yang tidak ada");
  }
  return { soal, sisa: sisa.join("\n") };
}
