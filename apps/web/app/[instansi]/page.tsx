import Link from "next/link";
import { notFound } from "next/navigation";
import { detailInstansi, slugAman } from "@/lib/data";

export const revalidate = 3600;

export async function generateStaticParams() {
  return [...new Set((await slugAman()).map((x) => x.instansi))].map((instansi) => ({ instansi }));
}

async function ambil(slug: string) {
  if (!(await slugAman()).some((x) => x.instansi === slug)) return null; // slug asing: tanpa kunci cache baru
  return detailInstansi(slug);
}

export async function generateMetadata({ params }: { params: Promise<{ instansi: string }> }) {
  const d = await ambil((await params).instansi);
  return { title: d ? d.nama : "Tidak ditemukan" };
}

export default async function HalamanInstansi({ params }: { params: Promise<{ instansi: string }> }) {
  const d = await ambil((await params).instansi);
  if (!d) notFound();
  return (
    <>
      <div className="crumb muted"><Link href="/">Beranda</Link> / {d.nama}</div>
      <h1>{d.nama}</h1>
      <p className="muted">{d.deskripsi}</p>
      <div className="grid">
        {d.paket.map((p) => (
          <Link key={p.slug} href={`/${d.slug}/${p.slug}`} className="tile" data-testid={`paket-${p.slug}`}>
            <b>{p.nama} <span className="tag">{p.jumlahSoal} soal</span></b>
            <div className="muted" style={{ fontSize: ".9rem" }}>{p.deskripsi}</div>
            <div className="muted" style={{ fontSize: ".85rem" }}>{p.durasiMenit} menit · {p.bagian.join(", ")}</div>
          </Link>
        ))}
      </div>
    </>
  );
}
