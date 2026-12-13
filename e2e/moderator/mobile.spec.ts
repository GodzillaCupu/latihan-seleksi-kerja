import { expect, test } from "@playwright/test";
import { loginModerator } from "../helpers";

test.use({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
test.beforeEach(async ({ context }) => { await loginModerator(context); });

test("panel moderator di 375px: halaman utama tanpa overflow halaman (tabel boleh scroll sendiri)", async ({ page }) => {
  for (const p of ["/", "/instansi", "/paket", "/bagian", "/soal", "/soal/baru", "/import"]) {
    const r = await page.goto(p);
    expect(r?.status(), p).toBe(200);
    const lebih = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(lebih, `${p} overflow ${lebih}px`).toBeLessThanOrEqual(1);
  }
});

test("form soal dapat diisi dan disimpan di layar sempit", async ({ page }) => {
  const kode = "mob-" + Date.now().toString(36);
  await page.goto("/soal/baru");
  await page.getByTestId("f-kode").fill(kode);
  await page.getByTestId("f-topik").fill("Mobile");
  await page.getByTestId("f-teks").fill("Soal dari ponsel");
  for (const [i, p] of ["a", "b", "c", "d", "e"].entries()) await page.getByTestId(`f-pilihan-${i}`).fill(p);
  await page.getByTestId("f-kunci-1").check();
  await page.getByTestId("simpan-soal").tap();
  await expect(page).toHaveURL(/pesan=tersimpan/);
  await expect(page.getByTestId(`soal-${kode}`)).toBeVisible();
});
