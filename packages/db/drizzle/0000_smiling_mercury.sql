CREATE TABLE "bagian" (
	"id" serial PRIMARY KEY NOT NULL,
	"paket_id" integer NOT NULL,
	"kode" text NOT NULL,
	"nama" text NOT NULL,
	"deskripsi" text DEFAULT '' NOT NULL,
	"tipe_penilaian" text DEFAULT 'benar_salah' NOT NULL,
	"nilai_benar" integer DEFAULT 5 NOT NULL,
	"nilai_salah" integer DEFAULT 0 NOT NULL,
	"jumlah_soal_simulasi" integer DEFAULT 0 NOT NULL,
	"passing_grade" integer,
	"urutan" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "instansi" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"nama" text NOT NULL,
	"deskripsi" text DEFAULT '' NOT NULL,
	"urutan" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "instansi_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "paket" (
	"id" serial PRIMARY KEY NOT NULL,
	"instansi_id" integer NOT NULL,
	"slug" text NOT NULL,
	"nama" text NOT NULL,
	"deskripsi" text DEFAULT '' NOT NULL,
	"durasi_menit" integer DEFAULT 60 NOT NULL,
	"aktif" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "soal" (
	"id" serial PRIMARY KEY NOT NULL,
	"bagian_id" integer NOT NULL,
	"kode" text NOT NULL,
	"topik" text DEFAULT '' NOT NULL,
	"teks" text NOT NULL,
	"pilihan" jsonb NOT NULL,
	"jawaban" integer,
	"skor" jsonb,
	"pembahasan" text DEFAULT '' NOT NULL,
	"sumber" text,
	"status" text DEFAULT 'draf' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text,
	CONSTRAINT "soal_kode_unique" UNIQUE("kode")
);
--> statement-breakpoint
ALTER TABLE "bagian" ADD CONSTRAINT "bagian_paket_id_paket_id_fk" FOREIGN KEY ("paket_id") REFERENCES "public"."paket"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paket" ADD CONSTRAINT "paket_instansi_id_instansi_id_fk" FOREIGN KEY ("instansi_id") REFERENCES "public"."instansi"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "soal" ADD CONSTRAINT "soal_bagian_id_bagian_id_fk" FOREIGN KEY ("bagian_id") REFERENCES "public"."bagian"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "bagian_paket_kode" ON "bagian" USING btree ("paket_id","kode");--> statement-breakpoint
CREATE UNIQUE INDEX "paket_instansi_slug" ON "paket" USING btree ("instansi_id","slug");--> statement-breakpoint
CREATE INDEX "soal_bagian_status" ON "soal" USING btree ("bagian_id","status");