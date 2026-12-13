import Link from "next/link";
import { count, eq, getDb, bagian, instansi, paket, soal } from "@lsk/db";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const db = await getDb();
  const [[i], [p], [b], [semua], [terbit], [draf]] = await Promise.all([
    db.select({ n: count() }).from(instansi),
    db.select({ n: count() }).from(paket),
    db.select({ n: count() }).from(bagian),
    db.select({ n: count() }).from(soal),
    db.select({ n: count() }).from(soal).where(eq(soal.status, "terbit")),
    db.select({ n: count() }).from(soal).where(eq(soal.status, "draf")),
  ]);
  const kartu = [
    ["Instansi", i.n, "/instansi"], ["Paket", p.n, "/paket"], ["Bagian", b.n, "/bagian"],
    ["Soal", semua.n, "/soal"], ["Terbit", terbit.n, "/soal?status=terbit"], ["Draf", draf.n, "/soal?status=draf"],
  ] as const;
  return (
    <>
      <h1>Dashboard</h1>
      <div className="grid">
        {kartu.map(([nama, n, href]) => (
          <Link key={nama} href={href} className="tile" data-testid={`stat-${nama.toLowerCase()}`}><span className="muted">{nama}</span><div className="stat">{n}</div></Link>
        ))}
      </div>
      <div className="card"><div className="row">
        <Link className="btn primary" href="/soal/baru">Tambah soal</Link>
        <Link className="btn" href="/import">Import PDF</Link>
      </div></div>
    </>
  );
}
