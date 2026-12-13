ALTER TABLE "bagian" ADD CONSTRAINT "bagian_tipe_penilaian_valid" CHECK ("bagian"."tipe_penilaian" in ('benar_salah', 'skor_pilihan'));--> statement-breakpoint
ALTER TABLE "bagian" ADD CONSTRAINT "bagian_passing_grade_nonneg" CHECK ("bagian"."passing_grade" is null or "bagian"."passing_grade" >= 0);--> statement-breakpoint
ALTER TABLE "bagian" ADD CONSTRAINT "bagian_nilai_benar_nonneg" CHECK ("bagian"."nilai_benar" >= 0);--> statement-breakpoint
ALTER TABLE "soal" ADD CONSTRAINT "soal_status_valid" CHECK ("soal"."status" in ('draf', 'terbit'));