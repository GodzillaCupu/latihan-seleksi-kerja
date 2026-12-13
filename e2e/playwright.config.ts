import path from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { MOD_USER, PORT, SESSION_SECRET } from "./constants";

const ROOT = path.resolve(__dirname, "..");
const NEXT = `node "${path.join(ROOT, "node_modules/next/dist/bin/next")}"`;
const E2E = path.join(ROOT, ".e2e");
const CI = !!process.env.CI;


const modEnv = {
  DATABASE_URL: "",
  SESSION_SECRET,
  MODERATOR_GITHUB_USERS: MOD_USER.toLowerCase(),
  GITHUB_CLIENT_ID: "e2e-client-id",
  GITHUB_CLIENT_SECRET: "e2e-client-secret",
  // Sengaja menunjuk ke port mati: dipakai untuk menguji peringatan 'situs publik gagal diberi tahu'.
  WEB_REVALIDATE_URL: "http://127.0.0.1:3999/api/revalidate",
  REVALIDATE_SECRET: "e2e-revalidate-secret",
};

export default defineConfig({
  testDir: __dirname,
  testMatch: /.*\.spec\.ts/,
  outputDir: path.join(E2E, "test-results"),
  // Tes OCR butuh jaringan (unduh data bahasa). Lewati lokal dengan E2E_SKIP_OCR=1.
  grepInvert: process.env.E2E_SKIP_OCR === "1" ? /@ocr/ : undefined,
  workers: 1,
  retries: CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  forbidOnly: CI,
  reporter: CI ? [["list"], ["html", { open: "never", outputFolder: path.join(ROOT, "playwright-report") }]] : [["list"]],
  use: { trace: "retain-on-failure", screenshot: "only-on-failure", locale: "id-ID" },
  projects: [
    { name: "web", testMatch: /web\/.*\.spec\.ts/, use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORT.web}` } },
    { name: "moderator", testMatch: /moderator\/.*\.spec\.ts/, use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORT.moderator}` } },
  ],
  webServer: [
    {
      // situs publik, build produksi, tanpa Saweria
      command: `${NEXT} start -p ${PORT.web}`,
      cwd: path.join(ROOT, "apps/web"),
      url: `http://localhost:${PORT.web}`,
      env: { DATABASE_URL: "", PGLITE_DIR: path.join(E2E, "db-web"), REVALIDATE_SECRET: "e2e-revalidate-secret" },
      reuseExistingServer: !CI, timeout: 120_000,
    },
    {
      // situs publik dengan NEXT_PUBLIC_SAWERIA_URL ditanam saat build (lihat e2e/scripts/prepare.mjs)
      command: `${NEXT} start .e2e/web-saweria -p ${PORT.webSaweria}`,
      cwd: ROOT,
      url: `http://localhost:${PORT.webSaweria}`,
      env: { DATABASE_URL: "", PGLITE_DIR: path.join(E2E, "db-web-saweria") },
      reuseExistingServer: !CI, timeout: 120_000,
    },
    {
      // moderator build produksi; MODERATOR_DEV_BYPASS=1 sengaja diset untuk membuktikan bypass ditolak di produksi
      command: `${NEXT} start -p ${PORT.moderator}`,
      cwd: path.join(ROOT, "apps/moderator"),
      url: `http://localhost:${PORT.moderator}/login`,
      env: { ...modEnv, PGLITE_DIR: path.join(E2E, "db-mod"), MODERATOR_DEV_BYPASS: "1", MODERATOR_BASE_URL: `http://localhost:${PORT.moderator}` },
      reuseExistingServer: !CI, timeout: 120_000,
    },
    {
      // moderator mode dev dengan bypass (satu-satunya konteks yang sah untuk bypass)
      command: `${NEXT} dev -p ${PORT.moderatorDev}`,
      cwd: path.join(ROOT, "apps/moderator"),
      url: `http://localhost:${PORT.moderatorDev}/login`,
      env: { ...modEnv, PGLITE_DIR: path.join(E2E, "db-mod-dev"), MODERATOR_DEV_BYPASS: "1", MODERATOR_BASE_URL: `http://localhost:${PORT.moderatorDev}` },
      reuseExistingServer: !CI, timeout: 180_000,
    },
  ],
});
