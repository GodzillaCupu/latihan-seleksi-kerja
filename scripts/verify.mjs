/**
 * Menjalankan seluruh pemeriksaan seperti CI: typecheck -> vitest -> build kedua app -> e2e Playwright.
 * Build kedua app dilakukan oleh `e2e:prepare` (termasuk varian Saweria), jadi tidak diulang di sini.
 *
 * Env:
 *   VERIFY_FAST=1  lewati tes @ocr (butuh jaringan dan lambat)
 */
import { spawnSync } from "node:child_process";

const cepat = process.env.VERIFY_FAST === "1";
const langkah = [
  ["typecheck", "npm run typecheck"],
  ["vitest (unit + integrasi)", "npm test"],
  ["build web + moderator, lalu e2e Playwright" + (cepat ? " (tanpa @ocr)" : " (termasuk @ocr)"), "npm run e2e"],
];
const env = { ...process.env, ...(cepat ? { E2E_SKIP_OCR: "1" } : {}) };

for (const [nama, cmd] of langkah) {
  console.log(`\n==> ${nama}\n    $ ${cmd}`);
  const t = Date.now();
  const r = spawnSync(cmd, { stdio: "inherit", shell: true, env });
  if (r.status !== 0) { console.error(`\nGAGAL pada langkah: ${nama}`); process.exit(r.status ?? 1); }
  console.log(`    selesai dalam ${((Date.now() - t) / 1000).toFixed(0)} dtk`);
}
console.log("\nverify: semua langkah lulus.");
