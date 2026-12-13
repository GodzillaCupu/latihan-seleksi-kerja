import Link from "next/link";
import { daftarInstansi } from "@/lib/data";

export const revalidate = 3600;

export default async function Beranda() {
  const daftar = await daftarInstansi().catch(() => []); // build tanpa tabel: halaman kosong lalu diperbarui lewat revalidasi
  return (
    <>
      <h1>Latihan Seleksi Kerja</h1>
      <p className="muted">Gratis, tanpa login. Pilih instansi atau jenis tes, lalu mulai simulasi atau latihan per bagian dengan pembahasan.</p>
      {daftar.length === 0 ? (
        <p className="note">Belum ada paket soal yang terbit.</p>
      ) : (
        <div className="grid">
          {daftar.map((i) => (
            <Link key={i.slug} href={`/${i.slug}`} className="tile" data-testid={`instansi-${i.slug}`}>
              <b>{i.nama} <span className="tag">{i.jumlahSoal} soal</span></b>
              <div className="muted" style={{ fontSize: ".9rem" }}>{i.deskripsi}</div>
              <div className="muted" style={{ fontSize: ".85rem" }}>{i.jumlahPaket} paket</div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
