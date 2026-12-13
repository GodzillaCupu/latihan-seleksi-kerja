import path from "node:path";
import { expect, test } from "@playwright/test";
import { loginModerator } from "../helpers";

const FIX = (f: string) => path.join(__dirname, "../fixtures", f);
const U = Date.now().toString(36);

test.beforeEach(async ({ context }) => { await loginModerator(context); });
test.describe.configure({ mode: "serial" });

test.describe("Import PDF", () => {
  test("PDF digital: ekstrak, parse 3 draf, simpan sebagai draf, muncul di daftar soal", async ({ page }) => {
    await page.goto("/import");
    await expect(page.getByTestId("btn-ekstrak")).toBeDisabled();
    await page.getByTestId("import-upload").setInputFiles(FIX("soal-digital.pdf"));
    await page.getByTestId("import-mode").selectOption("teks");
    await page.getByTestId("btn-ekstrak").click();
    await expect(page.getByTestId("progres")).toContainText("Selesai: 1 halaman (0 lewat OCR)");
    const teks = page.getByTestId("teks-ekstrak");
    await expect(teks).toHaveValue(/Ibu kota negara/);
    await expect(teks).toHaveValue(/KUNCI JAWABAN/);

    await page.getByTestId("btn-parse").click();
    const drafts = page.getByTestId("draft-soal");
    await expect(drafts).toHaveCount(3);
    await expect(page.getByTestId("draft-peringatan")).toHaveCount(0); // kunci dari tabel akhir dipakai
    await expect(page.getByLabel("Teks soal 1")).toHaveValue(/Ibu kota negara Republik Indonesia/);
    await expect(page.getByLabel("Kunci soal 1")).toHaveValue("1"); // B
    await expect(page.getByLabel("Kunci soal 2")).toHaveValue("2"); // C
    await expect(page.getByLabel("Kunci soal 3")).toHaveValue("0"); // A
    await expect(page.getByLabel("Pilihan B soal 1")).toHaveValue("Jakarta");

    // moderator menyunting sebelum simpan
    await page.getByLabel("Topik soal 1").fill("Geografi");
    await page.getByLabel("Teks soal 3").fill("Lambang negara Indonesia (diedit) adalah");
    await page.getByTestId("import-bagian").selectOption({ label: (await page.getByTestId("import-bagian").locator("option").allTextContents()).find((o) => o.includes("VERBAL"))! });
    await page.getByPlaceholder("twk").fill("e2eimp" + U.replace(/[^a-z0-9]/g, ""));
    await page.getByLabel("Simpan soal 2").uncheck();
    await page.getByTestId("btn-simpan-draf").click();
    await expect(page.getByTestId("hasil-simpan")).toContainText("2 soal disimpan sebagai draf");
    await expect(page.getByTestId("draft-soal")).toHaveCount(1); // yang tidak dipilih tetap tinggal

    await page.goto(`/soal?status=draf&q=e2eimp${U.replace(/[^a-z0-9]/g, "")}`);
    await expect(page.getByTestId("tabel-soal").locator("tbody tr")).toHaveCount(2);
    await expect(page.getByTestId("tabel-soal")).toContainText("Ibu kota negara Republik Indonesia");
    await expect(page.getByTestId("tabel-soal")).toContainText("(diedit)");
    await expect(page.getByTestId("tabel-soal")).toContainText("draf");
  });

  test("teks ditempel langsung: peringatan untuk soal tanpa kunci/pilihan lengkap", async ({ page }) => {
    await page.goto("/import");
    await page.getByTestId("teks-ekstrak").fill("1. Soal tanpa kunci\nA. satu\nB. dua\nC. tiga\n\n2. Soal lengkap\nA. a\nB. b\nC. c\nD. d\nE. e\nJawaban: D");
    await page.getByTestId("btn-parse").click();
    await expect(page.getByTestId("draft-soal")).toHaveCount(2);
    await expect(page.getByTestId("draft-peringatan")).toHaveCount(1);
    await expect(page.getByTestId("draft-peringatan")).toContainText("3 pilihan");
    await expect(page.getByTestId("draft-peringatan")).toContainText("Kunci jawaban tidak ditemukan");
    await page.getByRole("button", { name: "Pilih hanya yang tanpa peringatan" }).click();
    await expect(page.getByLabel("Simpan soal 1")).not.toBeChecked();
    await expect(page.getByLabel("Simpan soal 2")).toBeChecked();
  });

  test("draf tidak valid dilaporkan gagal, tidak ikut tersimpan", async ({ page }) => {
    await page.goto("/import");
    await page.getByTestId("teks-ekstrak").fill("1. Soal tanpa kunci\nA. satu\nB. dua\nC. tiga\nD. empat\nE. lima");
    await page.getByTestId("btn-parse").click();
    await page.getByTestId("btn-simpan-draf").click();
    await expect(page.getByTestId("hasil-simpan")).toContainText("0 soal disimpan");
    await expect(page.getByTestId("hasil-simpan")).toContainText("Gagal");
  });

  test("file bukan PDF menampilkan galat, bukan crash", async ({ page }) => {
    await page.goto("/import");
    await page.getByTestId("import-upload").setInputFiles({ name: "bukan.pdf", mimeType: "application/pdf", buffer: Buffer.from("ini bukan pdf") });
    await page.getByTestId("btn-ekstrak").click();
    await expect(page.locator("p[role=alert]")).toContainText("Gagal membaca PDF");
  });

  test("@ocr PDF scan (gambar saja): OCR paksa mengenali teks soal", async ({ page }) => {
    test.setTimeout(240_000);
    await page.goto("/import");
    await page.getByTestId("import-upload").setInputFiles(FIX("soal-scan.pdf"));
    // mode 'teks' pada PDF scan tidak menghasilkan teks (kontrol negatif)
    await page.getByTestId("import-mode").selectOption("ocr");
    await page.getByTestId("btn-ekstrak").click();
    await expect(page.getByTestId("progres")).toContainText("Selesai: 1 halaman (1 lewat OCR)", { timeout: 200_000 });
    const hasil = await page.getByTestId("teks-ekstrak").inputValue();
    expect(hasil.replace(/\s+/g, " ")).toMatch(/ibu\s*kota/i);
    expect(hasil).toMatch(/Jakarta/i);
    await page.getByTestId("btn-parse").click();
    await expect(page.getByTestId("draft-soal").first()).toBeVisible();
  });

  test("@ocr mode otomatis pada PDF scan juga memakai OCR", async ({ page }) => {
    test.setTimeout(240_000);
    await page.goto("/import");
    await page.getByTestId("import-upload").setInputFiles(FIX("soal-scan.pdf"));
    await page.getByTestId("btn-ekstrak").click();
    await expect(page.getByTestId("progres")).toContainText("(1 lewat OCR)", { timeout: 200_000 });
  });
});

test("mode 'teks saja' pada PDF scan tidak menghasilkan teks (tanpa OCR)", async ({ page }) => {
  await page.goto("/import");
  await page.getByTestId("import-upload").setInputFiles(FIX("soal-scan.pdf"));
  await page.getByTestId("import-mode").selectOption("teks");
  await page.getByTestId("btn-ekstrak").click();
  await expect(page.getByTestId("progres")).toContainText("Selesai: 1 halaman (0 lewat OCR)");
  await expect(page.getByTestId("teks-ekstrak")).toHaveValue("");
});
