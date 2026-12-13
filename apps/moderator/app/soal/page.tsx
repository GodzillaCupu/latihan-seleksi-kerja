import Link from "next/link";
import { and, asc, count, desc, eq, ilike, or, getDb, bagian, instansi, paket, soal } from "@lsk/db";
import { hapusSoal, terbitkanSoal } from "@/lib/actions";
import { FormHapus } from "@/components/FormHapus";
import { Pesan } from "@/components/Pesan";

export const dynamic = "force-dynamic";
export const metadata = { title: "Soal" };
const PER = 20;

type SP = { pesan?: string; peringatan?: string; instansi?: string; paket?: string; bagian?: string; status?: string; topik?: string; q?: string; hal?: string };

export default async function Halaman({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const db = await getDb();
  const n = (v?: string) => (v && Number.isInteger(Number(v)) ? Number(v) : undefined);
  const hal = Math.max(1, n(sp.hal) ?? 1);
  const kond = [
    n(sp.instansi) && eq(paket.instansiId, n(sp.instansi)!),
    n(sp.paket) && eq(bagian.paketId, n(sp.paket)!),
    n(sp.bagian) && eq(soal.bagianId, n(sp.bagian)!),
    (sp.status === "draf" || sp.status === "terbit") && eq(soal.status, sp.status),
    sp.topik && ilike(soal.topik, `%${sp.topik.replace(/[%_]/g, "")}%`),
    sp.q && or(ilike(soal.teks, `%${sp.q.replace(/[%_]/g, "")}%`), ilike(soal.kode, `%${sp.q.replace(/[%_]/g, "")}%`)),
  ].filter(Boolean) as ReturnType<typeof eq>[];
  const dasar = db.select({ s: soal, kodeBagian: bagian.kode, paketNama: paket.nama }).from(soal)
    .innerJoin(bagian, eq(soal.bagianId, bagian.id)).innerJoin(paket, eq(bagian.paketId, paket.id));
  const [rows, [tot], ins, pks, bgs] = await Promise.all([
    dasar.where(and(...kond)).orderBy(desc(soal.updatedAt), asc(soal.id)).limit(PER).offset((hal - 1) * PER),
    db.select({ n: count() }).from(soal).innerJoin(bagian, eq(soal.bagianId, bagian.id)).innerJoin(paket, eq(bagian.paketId, paket.id)).where(and(...kond)),
    db.select().from(instansi).orderBy(asc(instansi.urutan)),
    db.select().from(paket).orderBy(asc(paket.id)),
    db.select().from(bagian).orderBy(asc(bagian.paketId), asc(bagian.urutan)),
  ]);
  const halaman = Math.max(1, Math.ceil(tot.n / PER));
  const qs = (h: number) => { const u = new URLSearchParams(); for (const [k, v] of Object.entries(sp)) if (v && k !== "hal" && k !== "pesan" && k !== "peringatan") u.set(k, v); u.set("hal", String(h)); return "/soal?" + u; };

  return (
    <>
      <div className="spread"><h1>Soal <span className="muted" style={{ fontSize: "1rem" }}>({tot.n})</span></h1>
        <div className="row"><Link className="btn primary" href="/soal/baru" data-testid="soal-baru">Tambah soal</Link><Link className="btn" href="/import">Import PDF</Link></div></div>
      <Pesan pesan={sp.pesan} peringatan={sp.peringatan} />
      <form method="get" className="card filters" data-testid="filter-soal">
        <label className="f">Instansi<select className="full" name="instansi" defaultValue={sp.instansi ?? ""}><option value="">Semua</option>{ins.map((i) => <option key={i.id} value={i.id}>{i.nama}</option>)}</select></label>
        <label className="f">Paket<select className="full" name="paket" defaultValue={sp.paket ?? ""}><option value="">Semua</option>{pks.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}</select></label>
        <label className="f">Bagian<select className="full" name="bagian" defaultValue={sp.bagian ?? ""}><option value="">Semua</option>{bgs.map((b) => <option key={b.id} value={b.id}>{b.kode} ({pks.find((p) => p.id === b.paketId)?.nama})</option>)}</select></label>
        <label className="f">Status<select className="full" name="status" defaultValue={sp.status ?? ""}><option value="">Semua</option><option value="terbit">Terbit</option><option value="draf">Draf</option></select></label>
        <label className="f">Topik<input type="search" name="topik" defaultValue={sp.topik} /></label>
        <label className="f">Cari teks/kode<input type="search" name="q" defaultValue={sp.q} /></label>
        <div className="row"><button type="submit" className="primary">Terapkan</button><Link className="btn" href="/soal">Reset</Link></div>
      </form>

      <form id="bulk" action={terbitkanSoal} />
      <div className="card tbl-scroll">
        <table data-testid="tabel-soal">
          <thead><tr><th></th><th>Kode</th><th>Soal</th><th>Bagian</th><th>Topik</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {rows.map(({ s, kodeBagian, paketNama }) => (
              <tr key={s.id} data-testid={`soal-${s.kode}`}>
                <td>{s.status === "draf" && <input type="checkbox" name="id" value={s.id} form="bulk" aria-label={`Pilih ${s.kode}`} />}</td>
                <td><Link href={`/soal/${s.id}`}>{s.kode}</Link></td>
                <td style={{ maxWidth: 380 }}>{s.teks.length > 110 ? s.teks.slice(0, 110) + "…" : s.teks}</td>
                <td>{kodeBagian}<div className="muted" style={{ fontSize: ".78rem" }}>{paketNama}</div></td>
                <td>{s.topik}</td>
                <td><span className="tag">{s.status}</span></td>
                <td><FormHapus aksi={hapusSoal} id={s.id} konfirmasi={`Hapus soal ${s.kode}? Tidak bisa dibatalkan.`} /></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="muted">Tidak ada soal.</td></tr>}
          </tbody>
        </table>
        <div className="row" style={{ marginTop: 12 }}><button type="submit" form="bulk" data-testid="terbitkan-terpilih">Terbitkan terpilih</button><span className="muted">Hanya soal berstatus draf yang bisa dicentang.</span></div>
        <div className="pagi">
          {hal > 1 ? <Link className="btn" href={qs(hal - 1)}>‹ Sebelumnya</Link> : <span />}
          <span className="muted" data-testid="halaman">Halaman {hal} dari {halaman}</span>
          {hal < halaman && <Link className="btn" href={qs(hal + 1)}>Berikutnya ›</Link>}
        </div>
      </div>
    </>
  );
}
