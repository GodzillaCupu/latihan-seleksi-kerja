/**
 * Menyiapkan semua yang dibutuhkan e2e: fixture PDF, database PGlite terpisah per server, dan build.
 * Pakai E2E_SKIP_BUILD=1 untuk memakai ulang build yang ada.
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E2E = path.join(ROOT, ".e2e");
const TSX = path.join(ROOT, "node_modules/tsx/dist/cli.mjs");
const NEXT = path.join(ROOT, "node_modules/next/dist/bin/next");
const run = (cmd, args, opt = {}) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", cwd: ROOT, ...opt, env: { ...process.env, DATABASE_URL: "", ...(opt.env ?? {}) } });
  if (r.status !== 0) { console.error(`Gagal: ${cmd} ${args.join(" ")}`); process.exit(r.status ?? 1); }
};
const dbScript = (name, dir) => run(process.execPath, [TSX, name], { env: { PGLITE_DIR: dir } });
const skipBuild = process.env.E2E_SKIP_BUILD === "1" && existsSync(path.join(ROOT, "apps/web/.next/BUILD_ID"));

// 1. fixture PDF (kecil, dikomit; dibuat ulang bila hilang)
if (!existsSync(path.join(ROOT, "e2e/fixtures/soal-digital.pdf")) || !existsSync(path.join(ROOT, "e2e/fixtures/soal-scan.pdf"))) {
  run(process.execPath, ["e2e/fixtures/generate.mjs"]);
}

// 2. database (satu folder per server: PGlite tidak boleh dibuka dua proses sekaligus)
mkdirSync(E2E, { recursive: true });
const db = (n) => path.join(E2E, "db-" + n);
for (const n of ["web", "web-saweria", "mod", "mod-dev"]) rmSync(db(n), { recursive: true, force: true });
rmSync(path.join(E2E, "READY"), { force: true });
dbScript("packages/db/src/push.ts", db("web"));
dbScript("packages/db/src/seed.ts", db("web"));
dbScript("e2e/scripts/seed-extra.mts", db("web"));
cpSync(db("web"), db("web-saweria"), { recursive: true });
dbScript("packages/db/src/push.ts", db("mod"));
dbScript("packages/db/src/seed.ts", db("mod"));
cpSync(db("mod"), db("mod-dev"), { recursive: true });

// 3. build
if (skipBuild) { console.log("E2E_SKIP_BUILD=1: memakai build yang ada"); }
else {
  // varian dengan tombol Saweria (NEXT_PUBLIC_* ditanam saat build) -> disalin ke .e2e/web-saweria
  run(process.execPath, [NEXT, "build"], { cwd: path.join(ROOT, "apps/web"), env: { PGLITE_DIR: db("web"), NEXT_PUBLIC_SAWERIA_URL: "https://saweria.co/e2e-test", NEXT_PUBLIC_SAWERIA_QR: "/saweria-qr.png" } });
  const sal = path.join(E2E, "web-saweria");
  rmSync(path.join(sal, ".next"), { recursive: true, force: true }); // buang route-cache build lama
  mkdirSync(sal, { recursive: true });
  // symlink paket eksternal (pglite) didereferensi; cache dan folder dev tidak perlu
  cpSync(path.join(ROOT, "apps/web/.next"), path.join(sal, ".next"), { recursive: true, dereference: true, filter: (src) => !/[\\/]\.next[\\/](dev|cache)([\\/]|$)/.test(src) });
  for (const f of ["next.config.ts", "package.json"]) cpSync(path.join(ROOT, "apps/web", f), path.join(sal, f));
  cpSync(path.join(ROOT, "apps/web/public"), path.join(sal, "public"), { recursive: true });
  // varian biasa (tanpa Saweria) tetap di apps/web/.next
  run(process.execPath, [NEXT, "build"], { cwd: path.join(ROOT, "apps/web"), env: { PGLITE_DIR: db("web"), NEXT_PUBLIC_SAWERIA_URL: "", NEXT_PUBLIC_SAWERIA_QR: "" } });
  run("npm", ["run", "build", "-w", "@lsk/moderator"], { shell: true });
}
writeFileSync(path.join(E2E, "READY"), new Date().toISOString());
console.log("e2e siap.");
