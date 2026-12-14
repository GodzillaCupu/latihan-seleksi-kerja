import { expect, test } from "@playwright/test";
import { PORT } from "../constants";

test.describe("beranda dan navigasi", () => {
  test("beranda mencantumkan instansi seed dan data uji", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Latihan Seleksi Kerja" })).toBeVisible();
    for (const s of ["cpns", "tes-kerja-umum", "e2e-mini"]) await expect(page.getByTestId(`instansi-${s}`)).toBeVisible();
  });

  test("instansi -> paket -> menu paket", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("instansi-e2e-mini").click();
    await expect(page).toHaveURL(/\/e2e-mini$/);
    await expect(page.getByTestId("paket-mini")).toContainText("6 soal");
    await page.getByTestId("paket-mini").click();
    await expect(page.getByRole("heading", { name: "Paket Mini" })).toBeVisible();
    await expect(page.getByTestId("mulai-simulasi")).toBeEnabled();
    await expect(page.getByTestId("latihan-MINI")).toContainText("4 soal");
    await expect(page.getByTestId("latihan-SKOR")).toContainText("2 soal");
    await expect(page.getByText("Passing grade: MINI 10 · SKOR 6")).toBeVisible();
  });

  test("soal draf tidak pernah tampil di web publik", async ({ page }) => {
    await page.goto("/e2e-mini");
    // 4 terbit + 2 skor = 6; draf tidak dihitung
    await expect(page.getByTestId("paket-mini")).toContainText("6 soal");
    await page.goto("/e2e-mini/mini");
    await expect(page.getByTestId("latihan-MINI")).toContainText("4 soal");
    await page.getByTestId("latihan-MINI").click();
    await page.getByTestId("filter-jumlah").selectOption("0");
    await page.getByTestId("mulai-latihan").click();
    await expect(page.getByTestId("nav-grid").getByRole("button")).toHaveCount(4);
    // telusuri semua soal: teks draf tidak boleh muncul
    for (let i = 0; i < 4; i++) {
      await expect(page.getByTestId("soal-teks")).not.toContainText("DRAF RAHASIA");
      if (i < 3) await page.getByTestId("btn-next").click();
    }
    await expect(page.locator("body")).not.toContainText("SOAL DRAF RAHASIA E2E");
    // dan tidak bocor di HTML/JSON halaman
    const html = await (await page.request.get("/e2e-mini/mini")).text();
    expect(html).not.toContain("SOAL DRAF RAHASIA E2E");
    expect(html).not.toContain("mini-draf");
  });

  test("404: instansi, paket, dan rute acak", async ({ page }) => {
    for (const p of ["/tidak-ada-instansi", "/e2e-mini/tidak-ada", "/a/b/c/d"]) {
      const res = await page.goto(p);
      expect(res?.status()).toBe(404);
      await expect(page.getByRole("heading", { name: "Halaman tidak ditemukan" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Kembali ke beranda" })).toHaveAttribute("href", "/");
    }
  });
});

test.describe("API revalidate", () => {
  test("tanpa/ salah rahasia 401, rahasia benar 200", async ({ request }) => {
    expect((await request.post("/api/revalidate")).status()).toBe(401);
    expect((await request.post("/api/revalidate", { headers: { "x-revalidate-secret": "salah" } })).status()).toBe(401);
    const ok = await request.post("/api/revalidate", { headers: { "x-revalidate-secret": "e2e-revalidate-secret" } });
    expect(ok.status()).toBe(200);
    expect(await ok.json()).toEqual({ ok: true });
  });
  test("GET tidak diizinkan (405)", async ({ request }) => {
    expect((await request.get("/api/revalidate")).status()).toBe(405);
  });
});

test.describe("donasi Saweria", () => {
  const base = `http://localhost:${PORT.webSaweria}`;
  test("disembunyikan saat NEXT_PUBLIC_SAWERIA_URL kosong (meski .env.production terisi)", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("donasi")).toHaveCount(0);
    await expect(page.getByTestId("donasi-dialog")).toHaveCount(0);
  });
  test("dialog terbuka lewat tombol, tertutup dengan Esc dan tombol Tutup", async ({ page }) => {
    await page.goto(base + "/");
    const dlg = page.getByRole("dialog", { name: "Dukung Latihan Seleksi Kerja" });
    await expect(dlg).toBeHidden();
    await page.getByTestId("donasi").click();
    await expect(dlg).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dlg).toBeHidden();
    await page.getByTestId("donasi").click();
    await expect(dlg).toBeVisible();
    await page.getByTestId("donasi-tutup").click();
    await expect(dlg).toBeHidden();
  });
  test("desktop: QR tampil dan termuat; tautan aman", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(base + "/");
    await page.getByTestId("donasi").click();
    const qr = page.getByRole("img", { name: "Kode QR Saweria GodzillaCupu" });
    await expect(qr).toBeVisible();
    await expect.poll(() => qr.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    const l = page.getByTestId("donasi-link");
    await expect(l).toHaveAttribute("href", "https://saweria.co/e2e-test");
    await expect(l).toHaveAttribute("target", "_blank");
    await expect(l).toHaveAttribute("rel", /noopener/);
  });
  test("layar sempit (375px): QR disembunyikan, tautan tetap tampil", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto(base + "/");
    await page.getByTestId("donasi").click();
    await expect(page.getByTestId("donasi-link")).toBeVisible();
    await expect(page.getByRole("img", { name: "Kode QR Saweria GodzillaCupu" })).toBeHidden();
  });
  test("halaman hasil: pemicu membuka dialog", async ({ page }) => {
    await page.goto(base + "/e2e-mini/kurang");
    await page.getByTestId("mulai-simulasi").click();
    await page.getByTestId("konfirmasi-ok").click();
    await page.getByTestId("btn-akhiri").click();
    await page.getByTestId("konfirmasi-ok").click();
    await page.getByTestId("donasi-hasil").click();
    await expect(page.getByTestId("donasi-dialog-hasil")).toBeVisible();
    await expect(page.getByTestId("donasi-dialog-hasil").getByTestId("donasi-link")).toHaveAttribute("href", "https://saweria.co/e2e-test");
  });
  test("tidak ada pemicu donasi di hasil saat env kosong", async ({ page }) => {
    await page.goto("/e2e-mini/kurang");
    await page.getByTestId("mulai-simulasi").click();
    await page.getByTestId("konfirmasi-ok").click();
    await page.getByTestId("btn-akhiri").click();
    await page.getByTestId("konfirmasi-ok").click();
    await expect(page.getByTestId("skor-total")).toBeVisible();
    await expect(page.getByTestId("donasi-hasil")).toHaveCount(0);
  });
});

test.describe("tema", () => {
  test("toggle gelap tersimpan setelah reload dan menempel di navigasi", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const html = page.locator("html");
    await expect(page.getByTestId("tema")).toContainText("Gelap");
    await page.getByTestId("tema").click();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expect(page.getByTestId("tema")).toContainText("Terang");
    expect(await page.evaluate(() => localStorage.getItem("lsk-theme"))).toBe("dark");
    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await page.goto("/e2e-mini");
    await expect(html).toHaveAttribute("data-theme", "dark");
    await page.getByTestId("tema").click();
    await expect(html).toHaveAttribute("data-theme", "light");
    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "light");
  });
  test("tanpa pilihan, mengikuti preferensi sistem", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(page.getByTestId("tema")).toContainText("Terang");
  });
});
