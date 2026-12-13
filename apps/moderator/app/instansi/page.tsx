import { asc, count, eq, getDb, instansi, paket } from "@lsk/db";
import { simpanInstansi, hapusInstansi } from "@/lib/actions";
import { FormHapus } from "@/components/FormHapus";
import { Pesan } from "@/components/Pesan";

export const dynamic = "force-dynamic";
export const metadata = { title: "Instansi" };

type Inst = typeof instansi.$inferSelect;

function Form({ i }: { i?: Inst }) {
  return (
    <form action={simpanInstansi}>
      {i && <input type="hidden" name="id" value={i.id} />}
      <div className="cols">
        <label className="f">Slug (URL)<input type="text" name="slug" required pattern="[a-z0-9][a-z0-9\-]*" defaultValue={i?.slug} placeholder="cpns" /></label>
        <label className="f">Nama<input type="text" name="nama" required defaultValue={i?.nama} /></label>
        <label className="f">Urutan<input type="number" name="urutan" defaultValue={i?.urutan ?? 0} /></label>
      </div>
      <label className="f">Deskripsi<textarea name="deskripsi" defaultValue={i?.deskripsi} /></label>
      <button type="submit" className="primary" data-testid="simpan-instansi">Simpan</button>
    </form>
  );
}

export default async function Halaman({ searchParams }: { searchParams: Promise<{ pesan?: string; peringatan?: string }> }) {
  const sp = await searchParams;
  const daftar = await (await getDb()).select().from(instansi).orderBy(asc(instansi.urutan), asc(instansi.nama));
  const jml = await (await getDb()).select({ id: paket.instansiId, n: count() }).from(paket).groupBy(paket.instansiId);
  const anak = (id: number) => jml.find((j) => j.id === id)?.n ?? 0;
  return (
    <>
      <h1>Instansi</h1>
      <Pesan {...sp} />
      {daftar.map((i) => (
        <div className="card" key={i.id} data-testid={`instansi-${i.slug}`}>
          <div className="spread"><div><b>{i.nama}</b> <span className="muted">/{i.slug} · urutan {i.urutan}</span></div>
            <FormHapus aksi={hapusInstansi} id={i.id} ketik={anak(i.id) ? i.slug : undefined} konfirmasi={`Hapus instansi "${i.nama}" beserta SEMUA paket, bagian, dan soalnya? Tidak bisa dibatalkan.`} /></div>
          <details><summary>Ubah</summary><Form i={i} /></details>
        </div>
      ))}
      <div className="card"><h2>Tambah instansi</h2><Form /></div>
    </>
  );
}
