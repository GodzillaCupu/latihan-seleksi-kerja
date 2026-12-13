import Link from "next/link";
import { notFound } from "next/navigation";
import { dataPaket, slugAman } from "@/lib/data";
import { PaketApp } from "@/components/PaketApp";

export const revalidate = 3600;
type P = { params: Promise<{ instansi: string; paket: string }> };

export async function generateStaticParams() {
  return slugAman();
}

async function ambil(i: string, p: string) {
  if (!(await slugAman()).some((x) => x.instansi === i && x.paket === p)) return null; // slug asing: tanpa kunci cache baru
  return dataPaket(i, p);
}

export async function generateMetadata({ params }: P) {
  const { instansi, paket } = await params;
  const d = await ambil(instansi, paket);
  return { title: d ? `${d.paket.nama} · ${d.instansi.nama}` : "Tidak ditemukan" };
}

export default async function HalamanPaket({ params }: P) {
  const { instansi, paket } = await params;
  const d = await ambil(instansi, paket);
  if (!d) notFound();
  return (
    <>
      <div className="crumb muted"><Link href="/">Beranda</Link> / <Link href={`/${d.instansi.slug}`}>{d.instansi.nama}</Link> / {d.paket.nama}</div>
      <PaketApp data={d} />
    </>
  );
}
