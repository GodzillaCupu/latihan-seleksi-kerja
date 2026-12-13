import { z } from "zod";
import type { TipePenilaian } from "./types";

const pilihanSchema = z
  .array(z.string().trim().min(1, "Pilihan tidak boleh kosong").max(1000, "Pilihan maksimal 1000 karakter"))
  .min(2, "Minimal 2 pilihan")
  .max(6, "Maksimal 6 pilihan");

const dasar = {
  kode: z.string().trim().min(1, "Kode wajib diisi").max(60).regex(/^[a-z0-9][a-z0-9_-]*$/, "Kode: huruf kecil, angka, - atau _"),
  topik: z.string().trim().min(1, "Topik wajib diisi").max(300, "Topik maksimal 300 karakter"),
  teks: z.string().trim().min(1, "Teks soal wajib diisi").max(5000, "Teks soal maksimal 5000 karakter"),
  pilihan: pilihanSchema,
  pembahasan: z.string().trim().max(5000, "Pembahasan maksimal 5000 karakter").default(""),
  sumber: z.string().trim().max(300, "Sumber maksimal 300 karakter").nullish().transform((v) => (v ? v : null)),
};

export const soalBenarSalahSchema = z
  .object({ ...dasar, jawaban: z.number({ error: "Pilih kunci jawaban" }).int().min(0), skor: z.null().optional() })
  .superRefine((v, ctx) => {
    if (v.jawaban >= v.pilihan.length) ctx.addIssue({ code: "custom", path: ["jawaban"], message: "Kunci menunjuk pilihan yang tidak ada" });
  });

export const soalSkorPilihanSchema = z
  .object({ ...dasar, skor: z.array(z.number({ error: "Isi skor 1–5 untuk setiap pilihan" }).int().min(1, "Skor minimal 1").max(5, "Skor maksimal 5")), jawaban: z.null().optional() })
  .superRefine((v, ctx) => {
    if (v.skor.length !== v.pilihan.length)
      ctx.addIssue({ code: "custom", path: ["skor"], message: "Jumlah skor harus sama dengan jumlah pilihan" });
    else if (v.pilihan.length === 5 && new Set(v.skor).size !== 5)
      ctx.addIssue({ code: "custom", path: ["skor"], message: "Untuk 5 pilihan, skor 1–5 harus muncul tepat sekali" });
  });

export interface SoalValid {
  kode: string;
  topik: string;
  teks: string;
  pilihan: string[];
  jawaban: number | null;
  skor: number[] | null;
  pembahasan: string;
  sumber: string | null;
}

export type HasilValidasi = { ok: true; data: SoalValid } | { ok: false; galat: Record<string, string> };

export function validasiSoal(tipe: TipePenilaian, input: unknown): HasilValidasi {
  const skema = tipe === "benar_salah" ? soalBenarSalahSchema : soalSkorPilihanSchema;
  const r = skema.safeParse(input);
  if (r.success) {
    const d = r.data as Record<string, unknown>;
    return { ok: true, data: { ...(d as object), jawaban: (d.jawaban as number | null | undefined) ?? null, skor: (d.skor as number[] | null | undefined) ?? null } as SoalValid };
  }
  const galat: Record<string, string> = {};
  for (const i of r.error.issues) {
    const k = i.path.length ? String(i.path[0]) : "_";
    galat[k] ??= i.message;
  }
  return { ok: false, galat };
}
