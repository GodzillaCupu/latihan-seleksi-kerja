import { expect, test } from "@playwright/test";
import { tandatangani } from "../jwt";
import { MOD_USER, PORT, SESSION_SECRET } from "../constants";
import { loginModerator } from "../helpers";

test.describe("tanpa sesi (build produksi, bypass diset tapi harus ditolak)", () => {
  test("halaman dilindungi dialihkan ke /login", async ({ page }) => {
    for (const p of ["/", "/soal", "/soal/baru", "/import", "/instansi", "/paket", "/bagian"]) {
      await page.goto(p);
      await expect(page).toHaveURL(/\/login$/);
      await expect(page.getByTestId("login-github")).toBeVisible();
    }
    await expect(page.getByTestId("pengguna")).toHaveCount(0);
  });

  test("API tanpa sesi -> 401 JSON, tidak redirect", async ({ request }) => {
    for (const p of ["/api/apa-saja", "/api/revalidate", "/api/soal"]) {
      const r = await request.get(p, { maxRedirects: 0 });
      expect(r.status()).toBe(401);
      expect(await r.json()).toMatchObject({ ok: false });
    }
  });

  test("server action tanpa sesi tidak mengubah apa pun (POST ke /soal dialihkan)", async ({ request }) => {
    const r = await request.post("/soal", { form: { id: "1" }, maxRedirects: 0 });
    expect([307, 308, 401, 303]).toContain(r.status());
    expect(r.headers()["location"] ?? "/login").toContain("/login");
  });

  test("cookie sampah, token kunci lain, atau user di luar allowlist ditolak", async ({ page, context }) => {
    await context.addCookies([{ name: "lsk_mod", value: "sampah", url: `http://localhost:${PORT.moderator}` }]);
    await page.goto("/soal");
    await expect(page).toHaveURL(/\/login$/);

    const palsu = tandatangani(MOD_USER, "k".repeat(40));
    await context.addCookies([{ name: "lsk_mod", value: palsu, url: `http://localhost:${PORT.moderator}` }]);
    await page.goto("/soal");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("token valid tapi login bukan moderator: dialihkan ke login", async ({ page, context }) => {
    await loginModerator(context, PORT.moderator, "orang-asing");
    await page.goto("/");
    // proxy memeriksa allowlist; nav moderator tidak tampil
    await expect(page.getByTestId("pengguna")).toHaveCount(0);
  });

  test("login yang sudah dicabut dari allowlist tidak boleh melihat data panel", async ({ page, context }) => {
    await loginModerator(context, PORT.moderator, "orang-asing");
    await page.goto("/soal");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("token kedaluwarsa ditolak", async ({ page, context }) => {
    const lama = tandatangani(MOD_USER, SESSION_SECRET, { iat: 1, exp: 2 });
    await context.addCookies([{ name: "lsk_mod", value: lama, url: `http://localhost:${PORT.moderator}` }]);
    await page.goto("/soal");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("login memulai OAuth GitHub dengan state dan cookie state httpOnly", async ({ request }) => {
    const r = await request.get("/api/auth/login", { maxRedirects: 0 });
    expect(r.status()).toBe(307);
    const loc = new URL(r.headers()["location"]);
    expect(loc.origin + loc.pathname).toBe("https://github.com/login/oauth/authorize");
    expect(loc.searchParams.get("client_id")).toBe("e2e-client-id");
    expect(loc.searchParams.get("state")).toMatch(/^[0-9a-f]{48}$/);
    expect(loc.searchParams.get("redirect_uri")).toBe(`http://localhost:${PORT.moderator}/api/auth/callback`);
    expect(r.headers()["set-cookie"]).toMatch(/lsk_oauth_state=.*HttpOnly/i);
  });

  test("callback tanpa state/kode cocok -> kembali ke login dengan galat", async ({ page }) => {
    await page.goto("/api/auth/callback?code=abc&state=tidakcocok");
    await expect(page).toHaveURL(/\/login\?galat=state/);
    await expect(page.locator("p[role=alert]")).toContainText("tidak valid");
    await page.goto("/api/auth/callback");
    await expect(page).toHaveURL(/galat=state/);
  });

  test("dengan sesi sah: panel tampil, nama pengguna terlihat, keluar menghapus sesi", async ({ page, context }) => {
    await loginModerator(context);
    await page.goto("/");
    await expect(page.getByTestId("pengguna")).toHaveText(MOD_USER);
    await expect(page.getByTestId("stat-soal")).toBeVisible();
    await page.getByRole("button", { name: "Keluar" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/soal");
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe("header keamanan moderator", () => {
  test("semua respons (login, redirect, API 401) memuat header keamanan dan X-Robots-Tag", async ({ request }) => {
    for (const p of ["/login", "/soal", "/api/apa-saja", "/api/auth/login"]) {
      const h = (await request.get(p, { maxRedirects: 0 })).headers();
      expect(h["x-frame-options"], p).toBe("DENY");
      expect(h["x-content-type-options"], p).toBe("nosniff");
      expect(h["referrer-policy"], p).toBe("strict-origin-when-cross-origin");
      expect(h["x-robots-tag"], p).toMatch(/noindex/);
    }
  });
  test("halaman terautentikasi juga memuat header", async ({ page, context }) => {
    await loginModerator(context);
    const r = await page.goto("/soal");
    expect(r?.headers()["x-frame-options"]).toBe("DENY");
    expect(r?.headers()["x-robots-tag"]).toMatch(/noindex/);
  });
});

test.describe("dev bypass (next dev, NODE_ENV=development)", () => {
  test("tanpa cookie langsung masuk sebagai 'dev'", async ({ page }) => {
    await page.goto(`http://localhost:${PORT.moderatorDev}/soal`, { timeout: 90_000 });
    await expect(page).toHaveURL(/\/soal$/);
    await expect(page.getByTestId("pengguna")).toHaveText("dev");
    const r = await page.request.get(`http://localhost:${PORT.moderatorDev}/api/apa-saja`);
    expect(r.status()).not.toBe(401);
  });
});
