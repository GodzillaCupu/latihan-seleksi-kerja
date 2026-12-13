import { notFound } from "next/navigation";
import { eq, getDb, soal } from "@lsk/db";
import { SoalForm } from "@/components/SoalForm";
import { opsiBagian } from "@/lib/opsi";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ubah soal" };

export default async function Halaman({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [s] = await (await getDb()).select().from(soal).where(eq(soal.id, id));
  if (!s) notFound();
  return (
    <>
      <h1>Ubah soal <span className="muted">{s.kode}</span></h1>
      <SoalForm bagian={await opsiBagian()} awal={{ id: s.id, bagianId: s.bagianId, kode: s.kode, topik: s.topik, teks: s.teks, pilihan: s.pilihan, jawaban: s.jawaban, skor: s.skor, pembahasan: s.pembahasan, sumber: s.sumber ?? "", status: s.status }} />
      <p className="muted">Terakhir diubah {s.updatedAt.toLocaleString("id-ID")} oleh {s.updatedBy ?? "–"}.</p>
    </>
  );
}
