import { asc, count, getDb, instansi, paket, bagian } from "@lsk/db";
import { simpanPaket, hapusPaket } from "@/lib/actions";
import { FormHapus } from "@/components/FormHapus";
import { Pesan } from "@/components/Pesan";

export const dynamic = "force-dynamic";
export const metadata = { title: "Paket" };

type Pk = typeof paket.$inferSelect;

function Form({ p, ins }: { p?: Pk; ins: { id: number; nama: string }[] }) {
  return (
    <form action={simpanPaket}>
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="cols">
        <label className="f">Instansi<select className="full" name="instansiId" required defaultValue={p?.instansiId}>{ins.map((i) => <option key={i.id} value={i.id}>{i.nama}</option>)}</select></label>
        <label className="f">Slug (URL)<input type="text" name="slug" required pattern="[a-z0-9][a-z0-9\-]*" defaultValue={p?.slug} /></label>
        <label className="f">Nama<input type="text" name="nama" required defaultValue={p?.nama} /></label>
        <label className="f">Durasi (menit)<input type="number" name="durasiMenit" min={1} defaultValue={p?.durasiMenit ?? 60} /></label>
      </div>
      <label className="f">Deskripsi<textarea name="deskripsi" defaultValue={p?.deskripsi} /></label>
      <label className="f"><input type="checkbox" name="aktif" defaultChecked={p?.aktif ?? true} /> Aktif (tampil di situs publik)</label>
      <button type="submit" className="primary" data-testid="simpan-paket">Simpan</button>
    </form>
  );
}

export default async function Halaman({ searchParams }: { searchParams: Promise<{ pesan?: string; peringatan?: string }> }) {
  const sp = await searchParams;
  const db = await getDb();
  const ins = await db.select().from(instansi).orderBy(asc(instansi.urutan));
  const daftar = await db.select().from(paket).orderBy(asc(paket.instansiId), asc(paket.id));
  const jml = await db.select({ id: bagian.paketId, n: count() }).from(bagian).groupBy(bagian.paketId);
  return (
    <>
      <h1>Paket</h1>
      <Pesan {...sp} />
      {daftar.map((p) => (
        <div className="card" key={p.id} data-testid={`paket-${p.slug}`}>
          <div className="spread"><div><b>{p.nama}</b> <span className="muted">{ins.find((i) => i.id === p.instansiId)?.nama} /{p.slug} · {p.durasiMenit} menit · {p.aktif ? "aktif" : "nonaktif"}</span></div>
            <FormHapus aksi={hapusPaket} id={p.id} ketik={jml.find((j) => j.id === p.id)?.n ? p.slug : undefined} konfirmasi={`Hapus paket "${p.nama}" beserta semua bagian dan soalnya? Tidak bisa dibatalkan.`} /></div>
          <details><summary>Ubah</summary><Form p={p} ins={ins} /></details>
        </div>
      ))}
      {ins.length ? <div className="card"><h2>Tambah paket</h2><Form ins={ins} /></div> : <p className="note">Buat instansi dulu.</p>}
    </>
  );
}
