import { asc, count, getDb, instansi, paket, bagian, soal } from "@lsk/db";
import { simpanBagian, hapusBagian } from "@/lib/actions";
import { FormHapus } from "@/components/FormHapus";
import { Pesan } from "@/components/Pesan";

export const dynamic = "force-dynamic";
export const metadata = { title: "Bagian" };

type Bg = typeof bagian.$inferSelect;

function Form({ b, pk }: { b?: Bg; pk: { id: number; label: string }[] }) {
  return (
    <form action={simpanBagian}>
      {b && <input type="hidden" name="id" value={b.id} />}
      <div className="cols">
        <label className="f">Paket<select className="full" name="paketId" required defaultValue={b?.paketId}>{pk.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
        <label className="f">Kode (mis. TWK)<input type="text" name="kode" required defaultValue={b?.kode} /></label>
        <label className="f">Nama<input type="text" name="nama" required defaultValue={b?.nama} /></label>
        <label className="f">Tipe penilaian<select className="full" name="tipePenilaian" defaultValue={b?.tipePenilaian ?? "benar_salah"}><option value="benar_salah">Benar/salah (kunci tunggal)</option><option value="skor_pilihan">Skor per pilihan (mis. TKP 1–5)</option></select></label>
        <label className="f">Nilai benar<input type="number" name="nilaiBenar" defaultValue={b?.nilaiBenar ?? 5} /></label>
        <label className="f">Nilai salah<input type="number" name="nilaiSalah" defaultValue={b?.nilaiSalah ?? 0} /></label>
        <label className="f">Jumlah soal simulasi (0 = semua)<input type="number" name="jumlahSoalSimulasi" min={0} defaultValue={b?.jumlahSoalSimulasi ?? 0} /></label>
        <label className="f">Passing grade (kosong = tanpa)<input type="number" name="passingGrade" defaultValue={b?.passingGrade ?? ""} /></label>
        <label className="f">Urutan<input type="number" name="urutan" defaultValue={b?.urutan ?? 0} /></label>
      </div>
      <label className="f">Deskripsi<textarea name="deskripsi" defaultValue={b?.deskripsi} /></label>
      <button type="submit" className="primary" data-testid="simpan-bagian">Simpan</button>
    </form>
  );
}

export default async function Halaman({ searchParams }: { searchParams: Promise<{ pesan?: string; peringatan?: string }> }) {
  const sp = await searchParams;
  const db = await getDb();
  const ins = await db.select().from(instansi);
  const pks = await db.select().from(paket).orderBy(asc(paket.instansiId), asc(paket.id));
  const pk = pks.map((p) => ({ id: p.id, label: `${ins.find((i) => i.id === p.instansiId)?.nama} / ${p.nama}` }));
  const daftar = await db.select().from(bagian).orderBy(asc(bagian.paketId), asc(bagian.urutan));
  const jml = await db.select({ id: soal.bagianId, n: count() }).from(soal).groupBy(soal.bagianId);
  return (
    <>
      <h1>Bagian</h1>
      <Pesan {...sp} />
      {daftar.map((b) => (
        <div className="card" key={b.id} data-testid={`bagian-${b.kode}`}>
          <div className="spread"><div><b>{b.kode}</b> {b.nama} <span className="muted">{pk.find((p) => p.id === b.paketId)?.label} · {b.tipePenilaian} · simulasi {b.jumlahSoalSimulasi || "semua"} · PG {b.passingGrade ?? "–"}</span></div>
            <FormHapus aksi={hapusBagian} id={b.id} ketik={jml.find((j) => j.id === b.id)?.n ? b.kode : undefined} konfirmasi={`Hapus bagian "${b.kode}" beserta semua soalnya? Tidak bisa dibatalkan.`} /></div>
          <details><summary>Ubah</summary><Form b={b} pk={pk} /></details>
        </div>
      ))}
      {pk.length ? <div className="card"><h2>Tambah bagian</h2><Form pk={pk} /></div> : <p className="note">Buat paket dulu.</p>}
    </>
  );
}
