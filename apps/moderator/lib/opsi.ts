import { asc, eq, getDb, bagian, instansi, paket } from "@lsk/db";

export async function opsiBagian() {
  const rows = await (await getDb())
    .select({ id: bagian.id, kode: bagian.kode, tipe: bagian.tipePenilaian, paket: paket.nama, instansi: instansi.nama })
    .from(bagian).innerJoin(paket, eq(bagian.paketId, paket.id)).innerJoin(instansi, eq(paket.instansiId, instansi.id))
    .orderBy(asc(instansi.urutan), asc(paket.id), asc(bagian.urutan));
  return rows.map((r) => ({ id: r.id, tipe: r.tipe, label: `${r.instansi} / ${r.paket} / ${r.kode}` }));
}
