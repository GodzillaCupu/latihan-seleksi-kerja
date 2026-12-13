/**
 * Membuat fixture PDF untuk e2e Import PDF (hasilnya kecil dan ikut dikomit):
 *  - soal-digital.pdf: PDF berteks, 3 soal bernomor + tabel KUNCI JAWABAN.
 *  - soal-scan.pdf: PDF hanya gambar (tanpa lapisan teks) hasil screenshot HTML, untuk uji OCR.
 * Jalankan: npm run e2e:fixtures
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const dir = path.dirname(fileURLToPath(import.meta.url));

export const SOAL = [
  { q: "Ibu kota negara Republik Indonesia adalah", o: ["Bandung", "Jakarta", "Surabaya", "Medan", "Makassar"], k: "B" },
  { q: "Hasil dari 15 ditambah 27 adalah", o: ["32", "41", "42", "43", "52"], k: "C" },
  { q: "Lambang negara Indonesia adalah", o: ["Garuda Pancasila", "Elang Jawa", "Harimau", "Banteng", "Naga"], k: "A" },
];

async function digital() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage([595, 842]);
  let y = 790;
  const tulis = (t, o = {}) => { page.drawText(t, { x: 50, y, size: o.size ?? 12, font: o.bold ? bold : font, color: rgb(0, 0, 0) }); y -= o.gap ?? 20; };
  tulis("TRYOUT FIXTURE E2E", { bold: true, size: 16, gap: 30 });
  SOAL.forEach((s, i) => {
    tulis(`${i + 1}. ${s.q}`);
    s.o.forEach((p, j) => tulis(`${"ABCDE"[j]}. ${p}`, { gap: 16 }));
    y -= 10;
  });
  y -= 10;
  tulis("KUNCI JAWABAN", { bold: true });
  tulis(SOAL.map((s, i) => `${i + 1}. ${s.k}`).join("   "));
  writeFileSync(path.join(dir, "soal-digital.pdf"), await pdf.save());
}

async function scan() {
  const { chromium } = await import("@playwright/test");
  const html = `<html><body style="margin:0;background:#fff;font-family:Arial,Helvetica,sans-serif;color:#000;width:1240px;height:1754px">
    <div style="padding:90px 100px;font-size:40px;line-height:1.5">
    <p>1. Ibu kota negara Republik Indonesia adalah</p>
    <p>A. Bandung<br>B. Jakarta<br>C. Surabaya<br>D. Medan<br>E. Makassar</p>
    <p>Jawaban: B</p></div></body></html>`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1240, height: 1754 } });
  await page.setContent(html);
  const png = await page.screenshot({ type: "png" });
  await browser.close();
  const pdf = await PDFDocument.create();
  const img = await pdf.embedPng(png);
  const p = pdf.addPage([595, 842]);
  p.drawImage(img, { x: 0, y: 0, width: 595, height: 842 });
  writeFileSync(path.join(dir, "soal-scan.pdf"), await pdf.save());
}

await digital();
await scan();
console.log("Fixture dibuat di", dir);
