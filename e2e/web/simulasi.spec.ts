import { expect, test, type Page } from "@playwright/test";

const ke = async (page: Page, path = "/e2e-mini/mini") => { await page.goto(path); };

/** Mulai simulasi dan terima dialog konfirmasi; mengembalikan pesan dialog. */
async function mulai(page: Page) {
  const pesan: string[] = [];
  page.on("dialog", (d) => { pesan.push(d.message()); void d.accept(); });
  await page.getByTestId("mulai-simulasi").click();
  await expect(page.getByTestId("nomor-soal")).toHaveText("1");
  return pesan;
}

test.describe("simulasi", () => {
  test("mulai: konfirmasi berisi jumlah soal & menit; timer berjalan; 5 soal (3 + 2)", async ({ page }) => {
    await ke(page);
    const pesan = await mulai(page);
    expect(pesan[0]).toContain("5 soal, 10 menit");
    await expect(page.getByTestId("timer")).toContainText(/⏱ (09|10):\d\d/);
    await expect(page.getByTestId("nav-grid").getByRole("button")).toHaveCount(5);
    const t1 = await page.getByTestId("timer").textContent();
    await page.waitForTimeout(2200);
    expect(await page.getByTestId("timer").textContent()).not.toBe(t1);
  });

  test("batal konfirmasi tidak memulai simulasi", async ({ page }) => {
    await ke(page);
    page.on("dialog", (d) => void d.dismiss());
    await page.getByTestId("mulai-simulasi").click();
    await expect(page.getByTestId("tabel-riwayat")).toHaveCount(0);
    await expect(page.getByTestId("mulai-simulasi")).toBeVisible();
  });

  test("jawab dengan klik dan keyboard (huruf, angka), pindah soal dengan panah, ragu dengan R", async ({ page }) => {
    await ke(page);
    await mulai(page);
    // klik
    await page.getByTestId("opsi-C").click();
    await expect(page.getByTestId("opsi-C")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("pembahasan")).toHaveCount(0); // tidak ada bocoran saat simulasi
    // simulasi boleh ganti jawaban
    await page.getByTestId("opsi-D").click();
    await expect(page.getByTestId("opsi-D")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("opsi-C")).toHaveAttribute("aria-pressed", "false");
    // keyboard: panah kanan, huruf kecil, angka
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("nomor-soal")).toHaveText("2");
    await page.keyboard.press("b");
    await expect(page.getByTestId("opsi-B")).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("3");
    await expect(page.getByTestId("opsi-C")).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("r");
    await expect(page.getByTestId("btn-ragu")).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByTestId("nomor-soal")).toHaveText("2");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft"); // di soal 1 tidak melewati batas
    await expect(page.getByTestId("nomor-soal")).toHaveText("1");
    await expect(page.getByTestId("btn-prev")).toBeDisabled();
  });

  test("tombol ragu-ragu dan grid navigasi menandai status soal", async ({ page }) => {
    await ke(page);
    await mulai(page);
    await page.getByTestId("opsi-A").click();
    await expect(page.getByTestId("nav-1")).toHaveClass(/ans/);
    await expect(page.getByTestId("nav-2")).not.toHaveClass(/ans/);
    await page.getByTestId("btn-ragu").click();
    await expect(page.getByTestId("btn-ragu")).toContainText("✓ Ragu-ragu");
    await expect(page.getByTestId("nav-1")).toHaveClass(/ragu/);
    await page.getByTestId("btn-ragu").click(); // toggle off
    await expect(page.getByTestId("nav-1")).not.toHaveClass(/ragu/);
    await page.getByTestId("nav-4").click();
    await expect(page.getByTestId("nomor-soal")).toHaveText("4");
    await expect(page.getByTestId("nav-4")).toHaveAttribute("aria-current", "true");
    // soal 4 berasal dari bagian SKOR: label bagian di grid
    await expect(page.getByTestId("nav-grid")).toContainText("SKOR");
    await expect(page.getByTestId("btn-next")).toBeEnabled();
    await page.getByTestId("nav-5").click();
    await expect(page.getByTestId("btn-next")).toBeDisabled();
  });

  test("tombol 'Akhiri ujian': konfirmasi menyebut soal kosong dan ragu; batal tetap di soal", async ({ page }) => {
    await ke(page);
    const pesan: string[] = [];
    let terima = false;
    page.on("dialog", (d) => { pesan.push(d.message()); void (d.message().startsWith("Mulai simulasi") || terima ? d.accept() : d.dismiss()); });
    await page.getByTestId("mulai-simulasi").click();
    await page.getByTestId("opsi-C").click();
    await page.getByTestId("btn-ragu").click();
    await page.getByTestId("btn-akhiri").click();
    expect(pesan.at(-1)).toContain("Masih ada 4 soal kosong dan 1 ragu-ragu");
    await expect(page.getByTestId("skor-total")).toHaveCount(0); // dibatalkan
    terima = true;
    await page.getByTestId("btn-akhiri").click();
    await expect(page.getByTestId("skor-total")).toBeVisible();
  });

  test("semua benar: skor 25, lulus semua passing grade", async ({ page }) => {
    await ke(page);
    await mulai(page);
    for (let i = 1; i <= 5; i++) {
      await page.getByTestId(i <= 3 ? "opsi-C" : "opsi-E").click();
      if (i < 5) await page.getByTestId("btn-next").click();
    }
    await page.getByTestId("btn-akhiri").click();
    // 3 x 5 (benar_salah) + 2 x 5 (skor maksimal)
    await expect(page.getByTestId("skor-total")).toHaveText("25");
    await expect(page.getByTestId("status-lulus")).toHaveText("Memenuhi semua passing grade");
    await expect(page.getByTestId("skor-MINI")).toContainText("15 / 15");
    await expect(page.getByTestId("skor-MINI")).toContainText("Lulus");
    await expect(page.getByTestId("skor-SKOR")).toContainText("10 / 10");
    await expect(page.getByTestId("skor-SKOR")).toContainText("Lulus");
  });

  test("jawaban salah semua: tidak lulus; satu bagian lulus tidak cukup", async ({ page }) => {
    await ke(page);
    await mulai(page);
    for (let i = 1; i <= 5; i++) {
      // MINI salah (A), SKOR terbaik (E) -> SKOR lulus (10 >= 6) tapi MINI 0 < 10
      await page.getByTestId(i <= 3 ? "opsi-A" : "opsi-E").click();
      if (i < 5) await page.getByTestId("btn-next").click();
    }
    await page.getByTestId("btn-akhiri").click();
    await expect(page.getByTestId("skor-total")).toHaveText("10");
    await expect(page.getByTestId("status-lulus")).toHaveText("Belum memenuhi passing grade");
    await expect(page.getByTestId("skor-MINI")).toContainText("Belum");
    await expect(page.getByTestId("skor-SKOR")).toContainText("Lulus");
  });

  test("tanpa jawaban sama sekali: skor 0", async ({ page }) => {
    await ke(page);
    await mulai(page);
    await page.getByTestId("btn-akhiri").click();
    await expect(page.getByTestId("skor-total")).toHaveText("0");
    await expect(page.getByTestId("status-lulus")).toContainText("Belum");
  });

  test("filter pembahasan: salah, kosong, ragu, semua", async ({ page }) => {
    await ke(page);
    await mulai(page);
    // soal 1 benar? urutan soal acak, tapi semua MINI kuncinya C dan SKOR E terbaik.
    await page.getByTestId("opsi-C").click(); // soal 1 (MINI) benar
    await page.getByTestId("btn-next").click();
    await page.getByTestId("opsi-A").click(); // soal 2 (MINI) salah
    await page.getByTestId("btn-ragu").click();
    // soal 3-5 kosong
    await page.getByTestId("btn-akhiri").click();
    const f = page.getByTestId("filter-review");
    const item = page.getByTestId("review-item");
    await expect(item).toHaveCount(5);
    await f.selectOption("salah");
    await expect(item).toHaveCount(1);
    await expect(item).toContainText("Jawabanmu: A. Opsi A");
    await f.selectOption("kosong");
    await expect(item).toHaveCount(3);
    await expect(item.first()).toContainText("(kosong)");
    await f.selectOption("ragu");
    await expect(item).toHaveCount(1);
    await expect(item.first()).toContainText("2.");
    await f.selectOption("semua");
    await expect(item).toHaveCount(5);
    await expect(item.first()).toContainText("Pembahasan mini");
  });

  test("hasil: menu kembali, simulasi lagi memulai sesi baru", async ({ page }) => {
    await ke(page);
    const pesan = await mulai(page);
    await page.getByTestId("btn-akhiri").click();
    await page.getByTestId("btn-ulang").click();
    await expect(page.getByTestId("nomor-soal")).toHaveText("1");
    expect(pesan.filter((m) => m.startsWith("Mulai simulasi"))).toHaveLength(2);
    await page.getByTestId("btn-akhiri").click();
    await page.getByTestId("btn-menu").click();
    await expect(page.getByTestId("mulai-simulasi")).toBeVisible();
  });

  test("'Simulasi lagi' lalu batal konfirmasi tidak boleh menyisakan halaman kosong", async ({ page }) => {
    await ke(page);
    let terima = true;
    page.on("dialog", (d) => void (terima ? d.accept() : d.dismiss()));
    await page.getByTestId("mulai-simulasi").click();
    await page.getByTestId("btn-akhiri").click();
    await expect(page.getByTestId("skor-total")).toBeVisible();
    terima = false;
    await page.getByTestId("btn-ulang").click();
    await expect(page.getByTestId("skor-total")).toBeVisible();
  });

  test("bank kurang dari target: catatan, passing grade tidak dinilai, durasi disesuaikan", async ({ page }) => {
    await ke(page, "/e2e-mini/kurang");
    await expect(page.getByText("Bank soal belum cukup")).toBeVisible();
    const pesan = await mulai(page);
    expect(pesan[0]).toContain("2 soal, 5 menit");
    await page.getByTestId("opsi-C").click();
    await page.getByTestId("btn-akhiri").click();
    await expect(page.getByTestId("skor-total")).toHaveText("5");
    await expect(page.getByTestId("status-lulus")).toHaveCount(0);
    await expect(page.getByText("belum memakai jumlah soal penuh")).toBeVisible();
  });

  test("waktu habis: alert lalu hasil otomatis (jam dipercepat)", async ({ page }) => {
    await page.clock.install();
    await ke(page, "/e2e-mini/kurang");
    const pesan: string[] = [];
    page.on("dialog", (d) => { pesan.push(d.message()); void d.accept(); });
    await page.getByTestId("mulai-simulasi").click();
    await expect(page.getByTestId("timer")).toContainText(/(04:5\d|05:00)/);
    await page.clock.fastForward("05:05");
    await expect(page.getByTestId("skor-total")).toBeVisible();
    expect(pesan.some((m) => m.includes("Waktu habis"))).toBe(true);
    await expect(page.getByText("(waktu habis)")).toBeVisible();
  });

  test("peringatan beforeunload aktif saat simulasi berjalan", async ({ page }) => {
    await ke(page);
    await mulai(page);
    const dicegah = await page.evaluate(() => {
      const e = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    });
    expect(dicegah).toBe(true);
  });
});

test.describe("riwayat", () => {
  test("simulasi tersimpan di localStorage dan tampil setelah reload; bisa dihapus", async ({ page }) => {
    await ke(page);
    await mulai(page);
    for (let i = 1; i <= 5; i++) {
      await page.getByTestId(i <= 3 ? "opsi-C" : "opsi-E").click();
      if (i < 5) await page.getByTestId("btn-next").click();
    }
    await page.getByTestId("btn-akhiri").click();
    await page.getByTestId("btn-menu").click();
    const tabel = page.getByTestId("tabel-riwayat");
    await expect(tabel).toContainText("25");
    await expect(tabel).toContainText("Lulus PG");

    await page.reload();
    await expect(page.getByTestId("tabel-riwayat")).toContainText("Lulus PG");
    await expect(page.getByTestId("tabel-riwayat").locator("tbody tr")).toHaveCount(1);

    // riwayat terikat ke paket: paket lain kosong
    await page.goto("/e2e-mini/kurang");
    await expect(page.getByTestId("tabel-riwayat")).toHaveCount(0);

    await page.goto("/e2e-mini/mini"); // handler dialog dari mulai() masih aktif
    await page.getByRole("button", { name: "Hapus riwayat" }).click();
    await expect(page.getByTestId("tabel-riwayat")).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId("tabel-riwayat")).toHaveCount(0);
  });

  test("localStorage rusak tidak membuat halaman gagal", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("lsk-riwayat-1", "{bukan json"));
    await page.goto("/e2e-mini/mini");
    await expect(page.getByTestId("mulai-simulasi")).toBeVisible();
  });
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
  test("smoke: beranda, paket, latihan, tanpa overflow horizontal", async ({ page }) => {
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await page.goto("/");
    await expect(page.getByTestId("instansi-e2e-mini")).toBeVisible();
    expect(await overflow()).toBeLessThanOrEqual(1);
    await page.getByTestId("instansi-e2e-mini").tap();
    await page.getByTestId("paket-mini").tap();
    await expect(page.getByTestId("mulai-simulasi")).toBeVisible();
    expect(await overflow()).toBeLessThanOrEqual(1);
    await page.getByTestId("latihan-MINI").tap();
    await page.getByTestId("mulai-latihan").tap();
    await page.getByTestId("opsi-C").tap();
    await expect(page.getByTestId("pembahasan")).toBeVisible();
    expect(await overflow()).toBeLessThanOrEqual(1);
    await expect(page.getByTestId("nav-grid")).toBeVisible();
  });
  test("smoke: simulasi dan hasil di layar sempit", async ({ page }) => {
    page.on("dialog", (d) => void d.accept());
    await page.goto("/e2e-mini/mini");
    await page.getByTestId("mulai-simulasi").tap();
    await page.getByTestId("opsi-C").tap();
    await page.getByTestId("btn-akhiri").tap();
    await expect(page.getByTestId("skor-total")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  });
});
