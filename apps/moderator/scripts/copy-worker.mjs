// Menyalin worker pdf.js ke public/ agar dilayani dari origin yang sama.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const akar = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const kandidat = [];
try { kandidat.push(path.join(path.dirname(require.resolve("pdfjs-dist/package.json", { paths: [akar, path.join(akar, "../../packages/pdf-import")] })), "build/pdf.worker.min.mjs")); } catch { /* lanjut */ }
kandidat.push(path.join(akar, "../../node_modules/pdfjs-dist/build/pdf.worker.min.mjs"));
const sumber = kandidat.find((p) => existsSync(p));
if (!sumber) { console.error("pdf.worker.min.mjs tidak ditemukan. Jalankan npm install di root repo."); process.exit(1); }
mkdirSync(path.join(akar, "public"), { recursive: true });
copyFileSync(sumber, path.join(akar, "public/pdf.worker.min.mjs"));
console.log("Worker pdf.js disalin ke public/pdf.worker.min.mjs");
