import { expect, test } from "@playwright/test";
import { PORT } from "../constants";

const WEB = [`http://localhost:${PORT.web}`, `http://localhost:${PORT.webSaweria}`];
for (const base of WEB) {
  test(`header keamanan web (${base})`, async ({ request }) => {
    for (const p of ["/", "/e2e-mini", "/e2e-mini/mini", "/tidak-ada-xyz", "/api/revalidate"]) {
      const r = await request.get(base + p);
      const h = r.headers();
      expect(h["x-frame-options"], p).toBe("DENY");
      expect(h["x-content-type-options"], p).toBe("nosniff");
      expect(h["referrer-policy"], p).toBe("strict-origin-when-cross-origin");
      expect(h["x-powered-by"], p).toBeUndefined();
    }
  });
}

test.describe("ISR / halaman statis", () => {
  test("slug tidak dikenal -> 404 (halaman dan paket), tetap 404 berulang", async ({ request }) => {
    for (const p of ["/nope-1", "/nope-2", "/e2e-mini/nope", "/cpns/nope", "/nope/mini"]) {
      expect((await request.get(p)).status(), p).toBe(404);
      expect((await request.get(p)).status(), p).toBe(404);
    }
  });
  test("halaman publik disajikan dari cache statis (header Cache-Control s-maxage)", async ({ request }) => {
    const r = await request.get("/e2e-mini/mini");
    expect(r.status()).toBe(200);
    expect(r.headers()["cache-control"] ?? "").toMatch(/s-maxage=3600|stale-while-revalidate/);
  });
  test("slug dengan karakter aneh / panjang tidak menghasilkan 500", async ({ request }) => {
    for (const p of ["/%00", "/" + "a".repeat(3000), "/e2e-mini/..%2f..%2fetc", "/<script>"]) {
      const s = (await request.get(p)).status();
      expect(s, p).toBeLessThan(500);
    }
  });
  // BUG: URL dengan percent-encoding rusak (mis. /%E0%A4%A) menghasilkan HTTP 500 pada web (next start); seharusnya 400/404. Kemungkinan perilaku framework Next 16, tetapi bisa memicu noise di log/monitoring.
  test.fail("percent-encoding rusak tidak menghasilkan 500", async ({ request }) => {
    expect((await request.get("/%E0%A4%A")).status()).toBeLessThan(500);
  });
  test("POST /api/revalidate benar tetap 200 dan halaman tetap bisa dimuat sesudahnya", async ({ request }) => {
    const r = await request.post("/api/revalidate", { headers: { "x-revalidate-secret": "e2e-revalidate-secret" } });
    expect(r.status()).toBe(200);
    expect((await request.get("/e2e-mini")).status()).toBe(200);
    expect((await request.get("/nope-3")).status()).toBe(404);
  });
});
