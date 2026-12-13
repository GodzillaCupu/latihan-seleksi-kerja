import { sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const instansi = pgTable("instansi", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  nama: text("nama").notNull(),
  deskripsi: text("deskripsi").notNull().default(""),
  urutan: integer("urutan").notNull().default(0),
});

export const paket = pgTable(
  "paket",
  {
    id: serial("id").primaryKey(),
    instansiId: integer("instansi_id").notNull().references(() => instansi.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    nama: text("nama").notNull(),
    deskripsi: text("deskripsi").notNull().default(""),
    durasiMenit: integer("durasi_menit").notNull().default(60),
    aktif: boolean("aktif").notNull().default(true),
  },
  (t) => [uniqueIndex("paket_instansi_slug").on(t.instansiId, t.slug)],
);

export const bagian = pgTable(
  "bagian",
  {
    id: serial("id").primaryKey(),
    paketId: integer("paket_id").notNull().references(() => paket.id, { onDelete: "cascade" }),
    kode: text("kode").notNull(),
    nama: text("nama").notNull(),
    deskripsi: text("deskripsi").notNull().default(""),
    tipePenilaian: text("tipe_penilaian").$type<"benar_salah" | "skor_pilihan">().notNull().default("benar_salah"),
    nilaiBenar: integer("nilai_benar").notNull().default(5),
    nilaiSalah: integer("nilai_salah").notNull().default(0),
    jumlahSoalSimulasi: integer("jumlah_soal_simulasi").notNull().default(0),
    passingGrade: integer("passing_grade"),
    urutan: integer("urutan").notNull().default(0),
  },
  (t) => [
    uniqueIndex("bagian_paket_kode").on(t.paketId, t.kode),
    check("bagian_tipe_penilaian_valid", sql`${t.tipePenilaian} in ('benar_salah', 'skor_pilihan')`),
    check("bagian_passing_grade_nonneg", sql`${t.passingGrade} is null or ${t.passingGrade} >= 0`),
    check("bagian_nilai_benar_nonneg", sql`${t.nilaiBenar} >= 0`),
  ],
);

export const soal = pgTable(
  "soal",
  {
    id: serial("id").primaryKey(),
    bagianId: integer("bagian_id").notNull().references(() => bagian.id, { onDelete: "cascade" }),
    kode: text("kode").notNull().unique(),
    topik: text("topik").notNull().default(""),
    teks: text("teks").notNull(),
    pilihan: jsonb("pilihan").$type<string[]>().notNull(),
    jawaban: integer("jawaban"),
    skor: jsonb("skor").$type<number[]>(),
    pembahasan: text("pembahasan").notNull().default(""),
    sumber: text("sumber"),
    status: text("status").$type<"draf" | "terbit">().notNull().default("draf"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().default(sql`now()`),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().default(sql`now()`).$onUpdate(() => new Date()),
    updatedBy: text("updated_by"),
  },
  (t) => [
    index("soal_bagian_status").on(t.bagianId, t.status),
    check("soal_status_valid", sql`${t.status} in ('draf', 'terbit')`),
  ],
);

export type Instansi = typeof instansi.$inferSelect;
export type Paket = typeof paket.$inferSelect;
export type Bagian = typeof bagian.$inferSelect;
export type Soal = typeof soal.$inferSelect;
