import { SoalForm } from "@/components/SoalForm";
import { opsiBagian } from "@/lib/opsi";

export const dynamic = "force-dynamic";
export const metadata = { title: "Soal baru" };

export default async function Halaman() {
  const bg = await opsiBagian();
  if (!bg.length) return <p className="note">Buat instansi, paket, dan bagian dulu.</p>;
  return (
    <>
      <h1>Soal baru</h1>
      <SoalForm bagian={bg} awal={{ id: 0, bagianId: bg[0].id, kode: "", topik: "", teks: "", pilihan: [], jawaban: null, skor: null, pembahasan: "", sumber: "", status: "draf" }} />
    </>
  );
}
