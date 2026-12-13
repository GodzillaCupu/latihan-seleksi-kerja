/** Mengaktifkan hook git di .githooks (tanpa dependensi). Tidak melakukan apa-apa bila belum ada repo git. */
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync } from "node:fs";

if (!existsSync(".git")) {
  console.log("Belum ada repo git (.git tidak ditemukan). Jalankan `git init` dulu, lalu `npm run hooks:install` lagi. Tidak ada yang diubah.");
  process.exit(0);
}
try { chmodSync(".githooks/pre-push", 0o755); } catch { /* Windows: bit eksekusi tidak berlaku */ }
const r = spawnSync("git", ["config", "core.hooksPath", ".githooks"], { stdio: "inherit" });
if (r.status !== 0) process.exit(r.status ?? 1);
console.log("Hook aktif: git push akan menjalankan `npm run verify` (mode cepat tanpa @ocr). Lewati sekali dengan SKIP_VERIFY=1 git push, atau jalankan penuh dengan VERIFY_FULL=1 git push.");
