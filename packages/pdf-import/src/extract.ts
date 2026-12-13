/**
 * Ekstraksi teks dari PDF di browser, gratis tanpa server:
 *  - PDF digital: teks diambil langsung dari lapisan teks (pdf.js).
 *  - PDF scan / halaman berupa gambar: halaman dirender ke canvas lalu di-OCR dengan Tesseract.js
 *    (bahasa Indonesia + Inggris). Semua berjalan di perangkat moderator, jadi tidak ada biaya API.
 *
 * Modul ini hanya untuk browser (butuh DOM/canvas). Impor secara dinamis dari komponen client.
 */
import type { PDFDocumentProxy, TextItem } from "pdfjs-dist/types/src/display/api";

export type MetodeHalaman = "teks" | "ocr";

export interface HalamanTerekstrak {
  halaman: number;
  metode: MetodeHalaman;
  teks: string;
  /** keyakinan OCR 0–100 (hanya untuk metode "ocr") */
  keyakinan?: number;
}

export interface OpsiEkstraksi {
  /** "auto": OCR hanya halaman yang tidak punya teks. "ocr": paksa OCR semua halaman. "teks": tanpa OCR. */
  mode?: "auto" | "ocr" | "teks";
  /** URL file worker pdf.js yang disajikan aplikasi, misalnya "/pdf.worker.min.mjs" */
  pdfWorkerSrc: string;
  /** bahasa Tesseract, default "ind+eng" */
  bahasa?: string;
  /** skala render untuk OCR; 2 ≈ 144 dpi. Lebih tinggi = lebih akurat tetapi lebih lambat */
  skalaOcr?: number;
  onProgress?: (info: { halaman: number; total: number; tahap: string; persen?: number }) => void;
  signal?: AbortSignal;
}

/** Halaman dianggap berisi teks bila punya minimal sekian karakter non-spasi. */
const MIN_KARAKTER_TEKS = 25;

/** Susun ulang item teks pdf.js menjadi baris, berdasarkan posisi vertikal. */
function susunBaris(items: TextItem[]): string {
  const baris: { y: number; potong: { x: number; s: string }[] }[] = [];
  for (const it of items) {
    if (!("str" in it) || !it.str) continue;
    const x = it.transform[4], y = it.transform[5];
    const toleransi = Math.max(2, Math.abs(it.transform[3]) * 0.5);
    let b = baris.find(r => Math.abs(r.y - y) <= toleransi);
    if (!b) { b = { y, potong: [] }; baris.push(b); }
    b.potong.push({ x, s: it.str });
  }
  return baris
    .sort((a, b) => b.y - a.y)
    .map(r => r.potong.sort((a, b) => a.x - b.x).map(p => p.s).join(" ").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

export async function ekstrakPdf(file: File | ArrayBuffer, opsi: OpsiEkstraksi): Promise<HalamanTerekstrak[]> {
  const { mode = "auto", bahasa = "ind+eng", skalaOcr = 2, onProgress, signal } = opsi;
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = opsi.pdfWorkerSrc;

  const data = file instanceof ArrayBuffer ? file : await file.arrayBuffer();
  const doc: PDFDocumentProxy = await pdfjs.getDocument({ data: new Uint8Array(data) }).promise;
  const total = doc.numPages;
  const hasil: HalamanTerekstrak[] = [];
  let ocrWorker: Awaited<ReturnType<typeof import("tesseract.js")["createWorker"]>> | null = null;
  let halamanAktif = 0;

  try {
    for (let n = 1; n <= total; n++) {
      if (signal?.aborted) throw new DOMException("Dibatalkan", "AbortError");
      halamanAktif = n;
      onProgress?.({ halaman: n, total, tahap: "Membaca teks" });
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const teks = susunBaris(content.items as TextItem[]);
      const adaTeks = teks.replace(/\s/g, "").length >= MIN_KARAKTER_TEKS;

      if (mode === "teks" || (mode === "auto" && adaTeks)) {
        hasil.push({ halaman: n, metode: "teks", teks });
        continue;
      }

      if (!ocrWorker) {
        onProgress?.({ halaman: n, total, tahap: "Menyiapkan OCR (unduh data bahasa sekali saja)" });
        const { createWorker } = await import("tesseract.js");
        ocrWorker = await createWorker(bahasa, 1, {
          logger: m => {
            if (m.status === "recognizing text") onProgress?.({ halaman: halamanAktif, total, tahap: "OCR", persen: Math.round(m.progress * 100) });
          },
        });
      }

      onProgress?.({ halaman: n, total, tahap: "Merender halaman" });
      const viewport = page.getViewport({ scale: skalaOcr });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;

      const { data: ocr } = await ocrWorker.recognize(canvas);
      hasil.push({ halaman: n, metode: "ocr", teks: ocr.text.trim(), keyakinan: Math.round(ocr.confidence) });
      canvas.width = canvas.height = 0; // bebaskan memori
      page.cleanup();
    }
  } finally {
    await ocrWorker?.terminate();
    await doc.destroy();
  }
  return hasil;
}

/** Gabungkan teks semua halaman menjadi satu string untuk parser. */
export function gabungTeks(halaman: HalamanTerekstrak[]): string {
  return halaman.map(h => h.teks).join("\n");
}
