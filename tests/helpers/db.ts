import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

export const ROOT = path.resolve(__dirname, "../..");
const TSX = path.join(ROOT, "node_modules/tsx/dist/cli.mjs");

/** Folder PGlite sementara; set PGLITE_DIR dan kosongkan DATABASE_URL SEBELUM klien db dibuka. */
export function pakaiDbSementara(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "lsk-test-"));
  process.env.PGLITE_DIR = dir;
  delete process.env.DATABASE_URL;
  return dir;
}

export function hapusDb(dir: string) {
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); } catch { /* Windows kadang menahan berkas */ }
}

/** Jalankan skrip db (push/seed) di proses anak. PGlite hanya boleh dibuka satu proses, jadi panggil sebelum db dibuka di proses ini. */
export function jalankanDb(skrip: "push" | "seed", dir: string, args: string[] = []): string {
  const r = spawnSync(process.execPath, [TSX, path.join(ROOT, "packages/db/src", skrip + ".ts"), ...args], {
    env: { ...process.env, PGLITE_DIR: dir, DATABASE_URL: "" },
    encoding: "utf8",
    cwd: ROOT,
  });
  if (r.status !== 0) throw new Error(`${skrip} gagal: ${r.stdout}\n${r.stderr}`);
  return r.stdout;
}
