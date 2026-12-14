import { expect, test, type Page } from "@playwright/test";

const URL_MINI = "/e2e-mini/mini";

async function mulai(page: Page, path = URL_MINI) {
  page.on("dialog", (d) => void d.accept()); // beforeunload saat reload
  await page.goto(path);
  await page.getByTestId("mulai-simulasi").click();
  await page.getByTestId("konfirmasi-ok").click();
  await expect(page.getByTestId("nomor-soal")).toHaveText("1");
}
const kunciSesi = (page: Page) => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("lsk-sesi-")));
const detik = async (page: Page) => {
  const m = /(\d+):(\d+)/.exec((await page.getByTestId("timer").textContent()) ?? "")!;
  return Number(m[1]) * 60 + Number(m[2]);
};

test.describe("simulasi dilanjutkan setelah reload", () => {
  test("jawaban, ragu, posisi soal, dan timer dipertahankan", async ({ page }) => {
    await mulai(page);
    await page.getByTestId("opsi-C").click();
    await page.getByTestId("btn-ragu").click();
    await page.getByTestId("nav-2").click();
    await page.getByTestId("opsi-B").click();
    await page.getByTestId("nav-4").click();
    await expect.poll(() => kunciSesi(page)).toHaveLength(1);
    const sebelum = await detik(page);
    await page.waitForTimeout(2200);
    await page.reload();

    await expect(page.getByTestId("nomor-soal")).toHaveText("4");
    await expect(page.getByTestId("nav-grid").getByRole("button")).toHaveCount(5);
    await expect(page.getByTestId("nav-1")).toHaveClass(/ragu/);
    await expect(page.getByTestId("nav-2")).toHaveClass(/ans/);
    await page.getByTestId("nav-1").click();
    await expect(page.getByTestId("opsi-C")).toHaveAttribute("aria-pressed", "true");
    await page.getByTestId("nav-2").click();
    await expect(page.getByTestId("opsi-B")).toHaveAttribute("aria-pressed", "true");
    // timer tidak di-reset: tetap berkurang dari sebelum reload
    const sesudah = await detik(page);
    expect(sesudah).toBeLessThan(sebelum);
    expect(sesudah).toBeGreaterThan(sebelum - 30);
    // dan terus berjalan
    const a = await detik(page);
    await page.waitForTimeout(2200);
    expect(await detik(page)).toBeLessThan(a);
  });

  test("setelah dilanjutkan bisa diakhiri normal; sesi tersimpan dihapus dan tidak muncul lagi", async ({ page }) => {
    await mulai(page);
    await page.getByTestId("opsi-C").click();
    await page.reload();
    await expect(page.getByTestId("nomor-soal")).toHaveText("1");
    await page.getByTestId("btn-akhiri").click();
    await page.getByTestId("konfirmasi-ok").click();
    await expect(page.getByTestId("skor-total")).toBeVisible();
    expect(await kunciSesi(page)).toHaveLength(0);
    await page.reload();
    await expect(page.getByTestId("mulai-simulasi")).toBeVisible();
    await expect(page.getByTestId("tabel-riwayat")).toBeVisible();
  });

  test("tombol 'Kembali ke paket' dari hasil tidak meninggalkan sesi lama", async ({ page }) => {
    await mulai(page);
    await page.getByTestId("btn-akhiri").click();
    await page.getByTestId("konfirmasi-ok").click();
    await page.getByTestId("btn-menu").click();
    expect(await kunciSesi(page)).toHaveLength(0);
  });

  test("latihan tidak disimpan/dilanjutkan (hanya simulasi)", async ({ page }) => {
    page.on("dialog", (d) => void d.accept());
    await page.goto(URL_MINI);
    await page.getByTestId("latihan-MINI").click();
    await page.getByTestId("mulai-latihan").click();
    await page.getByTestId("opsi-C").click();
    expect(await kunciSesi(page)).toHaveLength(0);
    await page.reload();
    await expect(page.getByTestId("mulai-simulasi")).toBeVisible();
  });

  test("simulasi kedaluwarsa dinilai otomatis saat halaman dibuka lagi", async ({ page }) => {
    await mulai(page);
    await page.getByTestId("nav-1").click();
    await page.getByTestId("opsi-C").click();
    await expect.poll(() => kunciSesi(page)).toHaveLength(1);
    await page.evaluate(() => {
      const k = Object.keys(localStorage).find((x) => x.startsWith("lsk-sesi-"))!;
      const v = JSON.parse(localStorage.getItem(k)!);
      v.endAt = Date.now() - 5000;
      localStorage.setItem(k, JSON.stringify(v));
    });
    // cegah komponen menimpa penyimpanan sebelum reload: reload segera
    await page.reload();
    await expect(page.getByTestId("skor-total")).toBeVisible();
    await expect(page.getByText("(waktu habis)")).toBeVisible();
    expect(await kunciSesi(page)).toHaveLength(0);
    // satu jawaban benar = 5 poin pada bagian MINI (atau 0 bila soal 1 dari bagian lain)
    await expect(page.getByTestId("skor-MINI")).toContainText("5 / 15");
    await page.getByTestId("btn-menu").click();
    await expect(page.getByTestId("tabel-riwayat").locator("tbody tr")).toHaveCount(1);
  });

  test("data sesi rusak / soal sudah berubah: dibuang, menu normal tampil", async ({ page }) => {
    page.on("dialog", (d) => void d.accept());
    await page.goto(URL_MINI);
    // kunci sesi memakai id paket: mulai sekali lalu timpa isinya
    await page.getByTestId("mulai-simulasi").click();
    await page.getByTestId("konfirmasi-ok").click();
    await expect.poll(() => kunciSesi(page)).toHaveLength(1);
    await page.evaluate(() => {
      const k = Object.keys(localStorage).find((x) => x.startsWith("lsk-sesi-"))!;
      localStorage.setItem(k, JSON.stringify({ ids: [999991, 999992], idx: 0, jawab: [null, null], ragu: [false, false], mulai: Date.now(), endAt: Date.now() + 600000, penuh: true, judul: "x" }));
    });
    await page.reload();
    await expect(page.getByTestId("mulai-simulasi")).toBeVisible();
    expect(await kunciSesi(page)).toHaveLength(0);
    await page.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.startsWith("lsk-sesi-")); if (k) localStorage.setItem(k, "{rusak"); });
    await page.reload();
    await expect(page.getByTestId("mulai-simulasi")).toBeVisible();
  });
});

test.describe("pengumuman waktu (aria-live)", () => {
  test("region polite berstatus; mengumumkan sisa 5 menit lalu 1 menit", async ({ page }) => {
    await page.clock.install();
    await mulai(page); // paket mini: 10 menit
    const live = page.getByTestId("pengumuman-waktu");
    await expect(live).toHaveAttribute("aria-live", "polite");
    await expect(live).toHaveAttribute("role", "status");
    await expect(live).toHaveText("");
    await page.clock.fastForward("04:00");
    await expect(live).toHaveText("");
    await page.clock.fastForward("01:05"); // sisa ~4:55
    await expect(live).toHaveText("Sisa waktu 5 menit");
    await page.clock.fastForward("03:50"); // sisa ~1:05
    await expect(live).toHaveText("Sisa waktu 5 menit");
    await page.clock.fastForward("00:10"); // sisa ~0:55
    await expect(live).toHaveText("Sisa waktu 1 menit");
  });

  test("lompat langsung ke <1 menit hanya mengumumkan 1 menit; sesi baru mereset pengumuman", async ({ page }) => {
    await page.clock.install();
    await mulai(page);
    await page.clock.fastForward("09:30");
    await expect(page.getByTestId("pengumuman-waktu")).toHaveText("Sisa waktu 1 menit");
    await page.getByTestId("btn-akhiri").click();
    await page.getByTestId("konfirmasi-ok").click();
    await page.getByTestId("btn-ulang").click();
    await page.getByTestId("konfirmasi-ok").click();
    await expect(page.getByTestId("nomor-soal")).toHaveText("1");
    await expect(page.getByTestId("pengumuman-waktu")).toHaveText("");
  });
});
