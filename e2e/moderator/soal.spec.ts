import { expect, test, type Page } from "@playwright/test";
import { loginModerator, terimaDialog } from "../helpers";

test.beforeEach(async ({ context }) => { await loginModerator(context); });

const U = Date.now().toString(36);
const kode = (s: string) => `e2e-${s}-${U}`;

async function isiSoal(page: Page, o: { kode: string; teks?: string; bagian?: string; kunci?: number; status?: "draf" | "terbit"; pilihan?: string[] }) {
  await page.goto("/soal/baru");
  if (o.bagian) await page.getByTestId("f-bagian").selectOption({ label: o.bagian });
  await page.getByTestId("f-kode").fill(o.kode);
  await page.getByTestId("f-topik").fill("Topik E2E");
  await page.getByTestId("f-teks").fill(o.teks ?? `Teks soal ${o.kode}`);
  const pil = o.pilihan ?? ["Satu", "Dua", "Tiga", "Empat", "Lima"];
  for (const [i, p] of pil.entries()) await page.getByTestId(`f-pilihan-${i}`).fill(p);
  if (o.kunci != null) await page.getByTestId(`f-kunci-${o.kunci}`).check();
  if (o.status) await page.getByTestId("f-status").selectOption(o.status);
}

test.describe.configure({ mode: "serial" });

test.describe("CRUD soal", () => {
  test("validasi: kunci kosong dan kode salah menampilkan galat, tidak tersimpan", async ({ page }) => {
    await isiSoal(page, { kode: "KODE Salah!" });
    await page.getByTestId("simpan-soal").click();
    await expect(page.getByTestId("galat-jawaban")).toBeVisible();
    await expect(page.getByTestId("galat-kode")).toContainText("huruf kecil");
    await expect(page).toHaveURL(/\/soal\/baru/);
    // nilai yang sudah diketik dipertahankan
    await expect(page.getByTestId("f-teks")).toHaveValue(/Teks soal/);
  });

  test("validasi: pilihan kurang dari 2 dan teks kosong", async ({ page }) => {
    await page.goto("/soal/baru");
    await page.getByTestId("f-kode").fill(kode("v2"));
    await page.getByTestId("f-topik").fill("T");
    await page.getByTestId("f-teks").fill("ada teks");
    await page.getByTestId("f-pilihan-0").fill("hanya satu");
    await page.getByTestId("f-kunci-0").check();
    await page.getByTestId("simpan-soal").click();
    await expect(page.getByTestId("galat-pilihan")).toBeVisible();
  });

  test("buat soal terbit, lalu edit, lalu hapus (dengan konfirmasi)", async ({ page }) => {
    const k = kode("crud");
    await isiSoal(page, { kode: k, kunci: 1, status: "terbit" });
    await page.getByTestId("simpan-soal").click();
    await expect(page).toHaveURL(/\/soal\?pesan=tersimpan/);
    await expect(page.getByTestId("pesan")).toContainText("disimpan");
    // WEB_REVALIDATE_URL menunjuk ke port mati -> peringatan muncul tapi data tersimpan
    await expect(page.getByTestId("peringatan-web")).toBeVisible();
    const baris = page.getByTestId(`soal-${k}`);
    await expect(baris).toContainText("terbit");

    await baris.getByRole("link", { name: k }).click();
    await page.getByTestId("f-teks").fill("Teks sudah diedit");
    await page.getByTestId("f-kunci-3").check();
    await page.getByTestId("simpan-soal").click();
    await expect(page.getByTestId(`soal-${k}`)).toContainText("Teks sudah diedit");

    // batalkan hapus
    const dlg = terimaDialog(page, false);
    await page.getByTestId(`soal-${k}`).getByTestId("hapus").click();
    await expect(page.getByTestId(`soal-${k}`)).toBeVisible();
    expect(dlg[0]).toContain(`Hapus soal ${k}`);
    page.removeAllListeners("dialog");
    terimaDialog(page, true);
    await page.getByTestId(`soal-${k}`).getByTestId("hapus").click();
    await expect(page.getByTestId("pesan")).toContainText("dihapus");
    await expect(page.getByTestId(`soal-${k}`)).toHaveCount(0);
  });

  test("kode duplikat ditolak dengan galat", async ({ page }) => {
    const k = kode("dup");
    await isiSoal(page, { kode: k, kunci: 0 });
    await page.getByTestId("simpan-soal").click();
    await expect(page).toHaveURL(/\/soal\?pesan=tersimpan/);
    await isiSoal(page, { kode: k, kunci: 0 });
    await page.getByTestId("simpan-soal").click();
    await expect(page.getByTestId("galat-kode")).toContainText("sudah dipakai");
  });

  test("bagian skor_pilihan: skor duplikat ditolak, skor valid tersimpan", async ({ page }) => {
    const k = kode("tkp");
    await page.goto("/soal/baru");
    await page.getByTestId("f-bagian").selectOption({ label: /TKP/ as unknown as string }).catch(async () => {
      const opsi = await page.getByTestId("f-bagian").locator("option").allTextContents();
      await page.getByTestId("f-bagian").selectOption({ label: opsi.find((o) => o.includes("TKP"))! });
    });
    await page.getByTestId("f-kode").fill(k);
    await page.getByTestId("f-topik").fill("Sikap");
    await page.getByTestId("f-teks").fill("Soal skor");
    for (let i = 0; i < 5; i++) await page.getByTestId(`f-pilihan-${i}`).fill("P" + i);
    for (const [i, s] of ["1", "1", "2", "3", "4"].entries()) await page.getByTestId(`f-skor-${i}`).fill(s);
    await page.getByTestId("simpan-soal").click();
    await expect(page.getByTestId("galat-skor")).toContainText("tepat sekali");
    for (const [i, s] of ["5", "4", "3", "2", "1"].entries()) await page.getByTestId(`f-skor-${i}`).fill(s);
    await page.getByTestId("simpan-soal").click();
    await expect(page).toHaveURL(/\/soal\?pesan=tersimpan/);
    await expect(page.getByTestId(`soal-${k}`)).toContainText("draf");
  });

  test("tombol +/- pilihan membatasi 2..6", async ({ page }) => {
    await page.goto("/soal/baru");
    const tambah = page.getByRole("button", { name: "+ Pilihan" }), kurang = page.getByRole("button", { name: "− Pilihan" });
    await tambah.click();
    await expect(page.getByTestId("f-pilihan-5")).toBeVisible();
    await expect(tambah).toBeDisabled();
    for (let i = 0; i < 4; i++) await kurang.click();
    await expect(page.getByTestId("f-pilihan-2")).toHaveCount(0);
    await expect(kurang).toBeDisabled();
  });
});

test.describe("daftar soal, filter, terbitkan massal", () => {
  test("terbitkan massal: draf dicentang -> terbit; soal terbit tidak punya checkbox", async ({ page }) => {
    const a = kode("bulk-a"), b = kode("bulk-b");
    for (const k of [a, b]) {
      await isiSoal(page, { kode: k, kunci: 2, status: "draf" });
      await page.getByTestId("simpan-soal").click();
      await expect(page).toHaveURL(/\/soal\?pesan=tersimpan/);
    }
    await page.goto(`/soal?q=${U}&status=draf`);
    await expect(page.getByTestId(`soal-${a}`)).toBeVisible();
    await expect(page.getByTestId(`soal-${b}`)).toBeVisible();
    await page.getByLabel(`Pilih ${a}`).check();
    await page.getByLabel(`Pilih ${b}`).check();
    await page.getByTestId("terbitkan-terpilih").click();
    await expect(page.getByTestId("pesan")).toContainText("diterbitkan");
    await page.goto(`/soal?q=${U}&status=terbit`);
    await expect(page.getByTestId(`soal-${a}`)).toContainText("terbit");
    await expect(page.getByLabel(`Pilih ${a}`)).toHaveCount(0);
    await page.goto(`/soal?q=bulk-a-${U}&status=draf`);
    await expect(page.getByTestId(`soal-${a}`)).toHaveCount(0);
  });

  test("terbitkan terpilih tanpa centang -> pesan gagal", async ({ page }) => {
    await page.goto("/soal");
    await page.getByTestId("terbitkan-terpilih").click();
    await expect(page.getByTestId("pesan")).toContainText("gagal");
  });

  test("filter status, cari teks, paginasi (20 per halaman)", async ({ page }) => {
    await page.goto("/soal?status=terbit");
    await expect(page.getByTestId("halaman")).toContainText(/Halaman 1 dari \d+/);
    await expect(page.getByTestId("tabel-soal").locator("tbody tr")).toHaveCount(20);
    await page.getByRole("link", { name: "Berikutnya ›" }).click();
    await expect(page).toHaveURL(/hal=2/);
    await expect(page.getByTestId("halaman")).toContainText("Halaman 2");
    await page.goto("/soal?q=tidak-ada-yang-cocok-xyz");
    await expect(page.getByText("Tidak ada soal.")).toBeVisible();
    await page.goto("/soal?hal=9999");
    await expect(page.getByText("Tidak ada soal.")).toBeVisible();
    await page.goto("/soal?q=%25"); // karakter wildcard tidak meledak
    await expect(page.getByTestId("tabel-soal")).toBeVisible();
  });

  test("/soal/[id] dengan id tidak ada atau sampah -> 404, bukan 500", async ({ page }) => {
    for (const id of ["999999", "abc", "-1"]) {
      const r = await page.goto(`/soal/${id}`);
      expect(r?.status(), id).toBe(404);
    }
  });
});

test.describe("instansi, paket, bagian", () => {
  test("tambah, ubah, hapus instansi (cascade) dan slug tidak valid ditolak", async ({ page }) => {
    const slug = "e2e-" + U;
    await page.goto("/instansi");
    const form = page.locator("div.card", { hasText: "Tambah instansi" });
    await form.locator("input[name=slug]").fill(slug);
    await form.locator("input[name=nama]").fill("Instansi E2E");
    await form.getByTestId("simpan-instansi").click();
    await expect(page.getByTestId("pesan")).toContainText("disimpan");
    await expect(page.getByTestId(`instansi-${slug}`)).toContainText("Instansi E2E");

    // ubah nama
    const kartu = page.getByTestId(`instansi-${slug}`);
    await kartu.getByText("Ubah").click();
    await kartu.locator("input[name=nama]").fill("Instansi E2E v2");
    await kartu.getByTestId("simpan-instansi").click();
    await expect(page.getByTestId(`instansi-${slug}`)).toContainText("Instansi E2E v2");

    // paket + bagian di bawahnya
    await page.goto("/paket");
    const fp = page.locator("div.card", { hasText: "Tambah paket" });
    await fp.locator("select[name=instansiId]").selectOption({ label: "Instansi E2E v2" });
    await fp.locator("input[name=slug]").fill("p-" + U);
    await fp.locator("input[name=nama]").fill("Paket E2E");
    await fp.getByTestId("simpan-paket").click();
    await expect(page.getByTestId(`paket-p-${U}`)).toBeVisible();

    await page.goto("/bagian");
    const fb = page.locator("div.card", { hasText: "Tambah bagian" });
    await fb.locator("select[name=paketId]").selectOption({ label: /Paket E2E/ as unknown as string }).catch(async () => {
      const opsi = await fb.locator("select[name=paketId] option").allTextContents();
      await fb.locator("select[name=paketId]").selectOption({ label: opsi.find((o) => o.includes("Paket E2E"))! });
    });
    await fb.locator("input[name=kode]").fill("BE");
    await fb.locator("input[name=nama]").fill("Bagian E2E");
    await fb.getByTestId("simpan-bagian").click();
    await expect(page.getByTestId("bagian-BE")).toBeVisible();

    // hapus instansi -> paket & bagian ikut hilang
    await page.goto("/instansi");
    const dlg = terimaDialog(page, true, slug);
    await page.getByTestId(`instansi-${slug}`).getByTestId("hapus").click();
    expect(dlg[0]).toContain("SEMUA paket, bagian, dan soalnya");
    await expect(page.getByTestId(`instansi-${slug}`)).toHaveCount(0);
    await page.goto("/paket");
    await expect(page.getByTestId(`paket-p-${U}`)).toHaveCount(0);
    await page.goto("/bagian");
    await expect(page.getByTestId("bagian-BE")).toHaveCount(0);
  });

  test("slug instansi tidak valid ditolak oleh server (lewat bypass validasi HTML)", async ({ page }) => {
    await page.goto("/instansi");
    const form = page.locator("div.card", { hasText: "Tambah instansi" });
    await form.locator("form").evaluate((f) => f.setAttribute("novalidate", ""));
    await form.locator("input[name=slug]").fill("Slug Salah!");
    await form.locator("input[name=nama]").fill("X");
    await form.getByTestId("simpan-instansi").click();
    await expect(page.getByTestId("pesan")).toContainText("gagal");
  });
});
