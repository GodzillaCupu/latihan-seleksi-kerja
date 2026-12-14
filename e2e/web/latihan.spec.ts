import { expect, test } from "@playwright/test";

test.describe("latihan per bagian", () => {
  test("pembahasan muncul setelah menjawab, jawaban terkunci, kunci ditandai", async ({ page }) => {
    await page.goto("/e2e-mini/mini");
    await page.getByTestId("latihan-MINI").click();
    await expect(page.getByRole("heading", { name: "Latihan MINI" })).toBeVisible();
    await page.getByTestId("filter-jumlah").selectOption("0");
    await page.getByTestId("mulai-latihan").click();

    await expect(page.getByTestId("timer")).toHaveText("Tanpa timer");
    await expect(page.getByTestId("pembahasan")).toHaveCount(0);
    await expect(page.getByTestId("btn-ragu")).toHaveCount(0); // ragu-ragu hanya di simulasi
    await page.getByTestId("opsi-A").click();
    const pb = page.getByTestId("pembahasan");
    await expect(pb).toBeVisible();
    await expect(pb).toContainText("Kurang tepat");
    await expect(pb).toContainText("Jawaban: C");
    await expect(pb).toContainText(/Pembahasan mini \d/);
    await expect(page.getByTestId("opsi-C")).toHaveClass(/ok/);
    await expect(page.getByTestId("opsi-A")).toHaveClass(/bad/);
    await expect(page.getByTestId("opsi-B")).toBeDisabled();
  });

  test("jawaban benar menampilkan 'Tepat.' dan tidak bisa diubah", async ({ page }) => {
    await page.goto("/e2e-mini/mini");
    await page.getByTestId("latihan-MINI").click();
    await page.getByTestId("mulai-latihan").click();
    await page.getByTestId("opsi-C").click();
    await expect(page.getByTestId("pembahasan")).toContainText("Tepat.");
    await page.keyboard.press("a"); // tetap terkunci
    await expect(page.getByTestId("opsi-C")).toHaveClass(/sel/);
    await expect(page.getByTestId("opsi-A")).not.toHaveClass(/sel/);
  });

  test("filter topik dan jumlah membatasi soal", async ({ page }) => {
    await page.goto("/e2e-mini/mini");
    await page.getByTestId("latihan-MINI").click();
    await expect(page.getByTestId("filter-topik")).toContainText("Topik Satu (2)");
    await page.getByTestId("filter-topik").selectOption("Topik Satu");
    await page.getByTestId("filter-jumlah").selectOption("0");
    await page.getByTestId("mulai-latihan").click();
    await expect(page.getByTestId("nav-grid").getByRole("button")).toHaveCount(2);
  });

  test("bagian skor_pilihan: tiap opsi menampilkan skor setelah menjawab", async ({ page }) => {
    await page.goto("/e2e-mini/mini");
    await page.getByTestId("latihan-SKOR").click();
    await page.getByTestId("mulai-latihan").click();
    await page.getByTestId("opsi-B").click();
    await expect(page.getByTestId("pembahasan")).toContainText("Skormu 2 dari 5");
    await expect(page.getByTestId("opsi-B")).toContainText("skor 2");
    await expect(page.getByTestId("opsi-E")).toHaveClass(/ok/);
  });

  test("selesai latihan -> hasil tanpa riwayat dan tanpa verdict passing grade", async ({ page }) => {
    await page.goto("/e2e-mini/mini");
    await page.getByTestId("latihan-MINI").click();
    await page.getByTestId("mulai-latihan").click();
    await page.getByTestId("opsi-C").click();
    await page.getByTestId("btn-akhiri").click();
    await page.getByTestId("konfirmasi-ok").click();
    await expect(page.getByTestId("skor-total")).toHaveText("5");
    await expect(page.getByTestId("status-lulus")).toHaveCount(0);
    await page.getByTestId("btn-menu").click();
    await expect(page.getByTestId("tabel-riwayat")).toHaveCount(0);
  });
});
