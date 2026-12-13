"use server";
import { redirect } from "next/navigation";
import { validasiSoal } from "@lsk/core";
import { count, eq, getDb, inArray, ilike, bagian, instansi, paket, soal } from "@lsk/db";
import { wajibSesi } from "./session";
import { revalidateWeb } from "./revalidate";

const SLUG = /^[a-z0-9][a-z0-9-]*$/;
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const int = (fd: FormData, k: string, d = 0) => { const v = str(fd, k); const n = Number(v); return v !== "" && Number.isInteger(n) ? n : d; };
const intOrNull = (fd: FormData, k: string) => { const v = str(fd, k); return v === "" || !Number.isInteger(Number(v)) ? null : Number(v); };
const ids = (fd: FormData) => fd.getAll("id").map(Number).filter((n) => Number.isInteger(n));

/** Kode galat Postgres (driver pg/PGlite/Neon menaruhnya di error atau error.cause). */
function kodePg(e: unknown): string | undefined {
  const x = e as { code?: string; cause?: { code?: string } } | null;
  return x?.code ?? x?.cause?.code;
}

async function selesai(path: string, pesan: string, web = true): Promise<never> {
  const ok = web ? await revalidateWeb() : true;
  redirect(`${path}${path.includes("?") ? "&" : "?"}pesan=${pesan}${ok ? "" : "&peringatan=web"}`);
}

async function jalankan(path: string, fn: () => Promise<void>, pesan = "tersimpan") {
  await wajibSesi();
  try { await fn(); } catch { return redirect(`${path}?pesan=gagal`); }
  return selesai(path, pesan);
}

// ---------- instansi ----------
export async function simpanInstansi(fd: FormData) {
  await jalankan("/instansi", async () => {
    const id = int(fd, "id", 0), slug = str(fd, "slug"), nama = str(fd, "nama");
    if (!SLUG.test(slug) || !nama) throw new Error("tidak valid");
    const v = { slug, nama, deskripsi: str(fd, "deskripsi"), urutan: int(fd, "urutan") };
    const db = await getDb();
    if (id) await db.update(instansi).set(v).where(eq(instansi.id, id)); else await db.insert(instansi).values(v);
  });
}
/** Induk yang masih berisi hanya boleh dihapus bila teks konfirmasi (slug/kode) diketik dengan benar. */
async function izinHapus(fd: FormData, path: string, tabel: "instansi" | "paket" | "bagian"): Promise<boolean> {
  const db = await getDb();
  const id = int(fd, "id");
  let anak = 0, ref = "";
  if (tabel === "instansi") {
    [{ n: anak }] = await db.select({ n: count() }).from(paket).where(eq(paket.instansiId, id));
    ref = (await db.select({ s: instansi.slug }).from(instansi).where(eq(instansi.id, id)))[0]?.s ?? "";
  } else if (tabel === "paket") {
    [{ n: anak }] = await db.select({ n: count() }).from(bagian).where(eq(bagian.paketId, id));
    ref = (await db.select({ s: paket.slug }).from(paket).where(eq(paket.id, id)))[0]?.s ?? "";
  } else {
    [{ n: anak }] = await db.select({ n: count() }).from(soal).where(eq(soal.bagianId, id));
    ref = (await db.select({ s: bagian.kode }).from(bagian).where(eq(bagian.id, id)))[0]?.s ?? "";
  }
  return anak === 0 || (ref !== "" && str(fd, "konfirmasi") === ref);
}

export async function hapusInstansi(fd: FormData) {
  await wajibSesi();
  if (!(await izinHapus(fd, "/instansi", "instansi"))) return redirect("/instansi?pesan=konfirmasi");
  await jalankan("/instansi", async () => { await (await getDb()).delete(instansi).where(eq(instansi.id, int(fd, "id"))); }, "dihapus");
}

// ---------- paket ----------
export async function simpanPaket(fd: FormData) {
  await jalankan("/paket", async () => {
    const id = int(fd, "id", 0), slug = str(fd, "slug"), nama = str(fd, "nama"), instansiId = int(fd, "instansiId");
    if (!SLUG.test(slug) || !nama || !instansiId) throw new Error("tidak valid");
    const v = { instansiId, slug, nama, deskripsi: str(fd, "deskripsi"), durasiMenit: Math.max(1, int(fd, "durasiMenit", 60)), aktif: fd.get("aktif") === "on" };
    const db = await getDb();
    if (id) await db.update(paket).set(v).where(eq(paket.id, id)); else await db.insert(paket).values(v);
  });
}
export async function hapusPaket(fd: FormData) {
  await wajibSesi();
  if (!(await izinHapus(fd, "/paket", "paket"))) return redirect("/paket?pesan=konfirmasi");
  await jalankan("/paket", async () => { await (await getDb()).delete(paket).where(eq(paket.id, int(fd, "id"))); }, "dihapus");
}

// ---------- bagian ----------
export async function simpanBagian(fd: FormData) {
  await jalankan("/bagian", async () => {
    const id = int(fd, "id", 0), kode = str(fd, "kode"), nama = str(fd, "nama"), paketId = int(fd, "paketId");
    const tipe = str(fd, "tipePenilaian") === "skor_pilihan" ? "skor_pilihan" : "benar_salah";
    if (!kode || !nama || !paketId) throw new Error("tidak valid");
    const v = { paketId, kode, nama, deskripsi: str(fd, "deskripsi"), tipePenilaian: tipe as "benar_salah" | "skor_pilihan", nilaiBenar: int(fd, "nilaiBenar", 5), nilaiSalah: int(fd, "nilaiSalah", 0), jumlahSoalSimulasi: Math.max(0, int(fd, "jumlahSoalSimulasi")), passingGrade: intOrNull(fd, "passingGrade"), urutan: int(fd, "urutan") };
    const db = await getDb();
    if (id) await db.update(bagian).set(v).where(eq(bagian.id, id)); else await db.insert(bagian).values(v);
  });
}
export async function hapusBagian(fd: FormData) {
  await wajibSesi();
  if (!(await izinHapus(fd, "/bagian", "bagian"))) return redirect("/bagian?pesan=konfirmasi");
  await jalankan("/bagian", async () => { await (await getDb()).delete(bagian).where(eq(bagian.id, int(fd, "id"))); }, "dihapus");
}

// ---------- soal ----------
export interface StateSoal { galat?: Record<string, string>; nilai?: Record<string, unknown> }

export async function simpanSoal(_prev: StateSoal, fd: FormData): Promise<StateSoal> {
  const sesi = await wajibSesi();
  const id = int(fd, "id", 0), bagianId = int(fd, "bagianId", 0);
  const status: "draf" | "terbit" = str(fd, "status") === "terbit" ? "terbit" : "draf";
  const pilihan = fd.getAll("pilihan").map((x) => String(x).trim());
  while (pilihan.length > 2 && pilihan[pilihan.length - 1] === "") pilihan.pop();
  const nilai = { id, bagianId, status, kode: str(fd, "kode"), topik: str(fd, "topik"), teks: str(fd, "teks"), pilihan, jawaban: str(fd, "jawaban"), skor: fd.getAll("skor").map(String), pembahasan: str(fd, "pembahasan"), sumber: str(fd, "sumber") };
  const db = await getDb();
  const [bg] = bagianId ? await db.select().from(bagian).where(eq(bagian.id, bagianId)) : [];
  if (!bg) return { galat: { bagianId: "Pilih bagian" }, nilai };
  const mentah = bg.tipePenilaian === "benar_salah"
    ? { kode: nilai.kode, topik: nilai.topik, teks: nilai.teks, pilihan, pembahasan: nilai.pembahasan, sumber: nilai.sumber, jawaban: nilai.jawaban === "" ? undefined : Number(nilai.jawaban) }
    : { kode: nilai.kode, topik: nilai.topik, teks: nilai.teks, pilihan, pembahasan: nilai.pembahasan, sumber: nilai.sumber, skor: nilai.skor.slice(0, pilihan.length).map((x) => (x === "" ? NaN : Number(x))) };
  const v = validasiSoal(bg.tipePenilaian, mentah);
  if (!v.ok) return { galat: v.galat, nilai };
  const d = { ...v.data, bagianId, status, updatedAt: new Date(), updatedBy: sesi.login };
  try {
    if (id) await db.update(soal).set(d).where(eq(soal.id, id)); else await db.insert(soal).values(d);
  } catch (e) {
    if (kodePg(e) === "23505") return { galat: { kode: "Kode sudah dipakai soal lain" }, nilai };
    console.error("simpanSoal gagal", e);
    return { galat: { _: "Gagal menyimpan soal. Coba lagi." }, nilai };
  }
  return selesai("/soal", "tersimpan", status === "terbit" || !!id);
}

export async function hapusSoal(fd: FormData) {
  await jalankan("/soal", async () => { await (await getDb()).delete(soal).where(eq(soal.id, int(fd, "id"))); }, "dihapus");
}

export async function terbitkanSoal(fd: FormData) {
  const sesi = await wajibSesi();
  const daftar = ids(fd);
  if (!daftar.length) return redirect("/soal?pesan=gagal");
  await (await getDb()).update(soal).set({ status: "terbit", updatedAt: new Date(), updatedBy: sesi.login }).where(inArray(soal.id, daftar));
  return selesai("/soal", "terbit");
}

// ---------- import PDF ----------
export interface DraftSimpan { soal: string; pilihan: string[]; jawaban: number | null; pembahasan: string; topik: string; sumber: string; nomor: number }
export interface HasilSimpan { tersimpan: number; gagal: { nomor: number; galat: string }[]; webOk: boolean }

export async function simpanDraf(bagianId: number, prefiks: string, drafts: DraftSimpan[]): Promise<HasilSimpan> {
  const sesi = await wajibSesi();
  if (drafts.length > 200) return { tersimpan: 0, gagal: [{ nomor: 0, galat: "Maksimal 200 draf per penyimpanan" }], webOk: true };
  const db = await getDb();
  const [bg] = await db.select().from(bagian).where(eq(bagian.id, bagianId));
  if (!bg || bg.tipePenilaian !== "benar_salah") return { tersimpan: 0, gagal: drafts.map((d) => ({ nomor: d.nomor, galat: "Bagian tujuan harus bertipe benar/salah" })), webOk: true };
  const pre = (prefiks.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+/, "") || bg.kode.toLowerCase()).slice(0, 40);
  const ada = await db.select({ kode: soal.kode }).from(soal).where(ilike(soal.kode, `${pre}-%`));
  let maks = 0;
  for (const { kode } of ada) { const m = /-(\d+)$/.exec(kode); if (m) maks = Math.max(maks, Number(m[1])); }
  const gagal: HasilSimpan["gagal"] = [];
  const valid: (typeof soal.$inferInsert)[] = [];
  for (const d of drafts) {
    const kode = `${pre}-${String(maks + valid.length + 1).padStart(3, "0")}`;
    const v = validasiSoal("benar_salah", { kode, topik: d.topik || "Umum", teks: d.soal, pilihan: d.pilihan.map((p) => p.trim()), jawaban: d.jawaban ?? undefined, pembahasan: d.pembahasan, sumber: d.sumber });
    if (!v.ok) { gagal.push({ nomor: d.nomor, galat: Object.values(v.galat).join("; ") }); continue; }
    valid.push({ ...v.data, bagianId, status: "draf", updatedBy: sesi.login });
  }
  let tersimpan = 0;
  if (valid.length) {
    try { await db.insert(soal).values(valid); tersimpan = valid.length; }
    catch (e) { console.error("simpanDraf gagal", e); return { tersimpan: 0, gagal: [...gagal, ...drafts.map((d) => ({ nomor: d.nomor, galat: "Gagal menyimpan (kode bentrok atau galat database)" }))], webOk: true }; }
  }
  return { tersimpan, gagal, webOk: true };
}

