import path from "node:path";
import { defineConfig } from "vitest/config";

const r = (...p: string[]) => path.resolve(__dirname, ...p);

export default defineConfig({
  test: {
    projects: [
      { test: { name: "packages", include: ["packages/**/src/**/*.test.ts"], environment: "node" } },
      {
        resolve: { alias: { "@": r("apps/web") } },
        test: { name: "web", include: ["tests/web/**/*.test.ts"], environment: "node", testTimeout: 60_000, hookTimeout: 120_000 },
      },
      {
        resolve: { alias: { "@": r("apps/moderator") } },
        test: { name: "moderator", include: ["tests/moderator/**/*.test.ts"], environment: "node", testTimeout: 60_000, hookTimeout: 120_000 },
      },
      { test: { name: "db", include: ["tests/db/**/*.test.ts"], environment: "node", testTimeout: 60_000, hookTimeout: 180_000 } },
    ],
  },
});
