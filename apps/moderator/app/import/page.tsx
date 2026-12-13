import { ImportClient } from "@/components/ImportClient";
import { opsiBagian } from "@/lib/opsi";

export const dynamic = "force-dynamic";
export const metadata = { title: "Import PDF" };

export default async function Halaman() {
  const bg = (await opsiBagian()).filter((b) => b.tipe === "benar_salah");
  return (
    <>
      <h1>Import soal dari PDF</h1>
      <p className="muted">Ekstraksi dan OCR berjalan di browser kamu (gratis, file PDF tidak diunggah ke server). Hasil selalu perlu ditinjau sebelum disimpan sebagai draf. Impor hanya soal buatan sendiri atau berlisensi bebas.</p>
      <ImportClient bagian={bg} />
    </>
  );
}
