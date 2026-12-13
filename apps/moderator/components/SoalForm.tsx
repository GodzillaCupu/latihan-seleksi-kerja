"use client";
import { useActionState, useState } from "react";
import { HURUF } from "@lsk/core";
import { simpanSoal, type StateSoal } from "@/lib/actions";

export interface BagianOpsi { id: number; label: string; tipe: "benar_salah" | "skor_pilihan" }
export interface SoalAwal {
  id: number; bagianId: number; kode: string; topik: string; teks: string; pilihan: string[];
  jawaban: number | null; skor: number[] | null; pembahasan: string; sumber: string; status: "draf" | "terbit";
}

export function SoalForm({ bagian, awal }: { bagian: BagianOpsi[]; awal: SoalAwal }) {
  const [state, aksi, pending] = useActionState<StateSoal, FormData>(simpanSoal, {});
  const [bagianId, setBagianId] = useState(awal.bagianId || bagian[0]?.id || 0);
  const [pilihan, setPilihan] = useState<string[]>(awal.pilihan.length ? awal.pilihan : ["", "", "", "", ""]);
  const [skor, setSkor] = useState<string[]>((awal.skor ?? []).map(String));
  const [jawaban, setJawaban] = useState<string>(awal.jawaban == null ? "" : String(awal.jawaban));
  const tipe = bagian.find((b) => b.id === bagianId)?.tipe ?? "benar_salah";
  const g = state.galat ?? {};
  const v = { ...awal, ...((state.nilai ?? {}) as Partial<SoalAwal>) };
  const E = ({ k }: { k: string }) => (g[k] ? <div className="err" role="alert" data-testid={`galat-${k}`}>{g[k]}</div> : null);

  return (
    <form action={aksi}>
      <input type="hidden" name="id" value={awal.id || ""} />
      <div className="card">
        <div className="cols">
          <label className="f">Bagian<select className="full" name="bagianId" value={bagianId} onChange={(e) => setBagianId(+e.target.value)} data-testid="f-bagian">
            {bagian.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</select><E k="bagianId" /></label>
          <label className="f">Kode unik (mis. twk-031)<input type="text" name="kode" defaultValue={v.kode} required data-testid="f-kode" /><E k="kode" /></label>
          <label className="f">Topik<input type="text" name="topik" defaultValue={v.topik} required data-testid="f-topik" /><E k="topik" /></label>
          <label className="f">Status<select className="full" name="status" defaultValue={v.status} data-testid="f-status"><option value="draf">Draf</option><option value="terbit">Terbit</option></select></label>
        </div>
        <label className="f">Teks soal<textarea name="teks" defaultValue={v.teks} required rows={4} data-testid="f-teks" /><E k="teks" /></label>

        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend><b>Pilihan</b> <span className="muted">({tipe === "benar_salah" ? "pilih satu sebagai kunci" : "isi skor 1–5 tiap pilihan"})</span></legend>
          {pilihan.map((p, i) => (
            <div className="opt-row" key={i}>
              <span className="k">{HURUF[i]}.</span>
              <input type="text" name="pilihan" value={p} onChange={(e) => setPilihan(pilihan.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`Pilihan ${HURUF[i]}`} data-testid={`f-pilihan-${i}`} />
              {tipe === "benar_salah"
                ? <label><input type="radio" name="jawaban" value={i} checked={jawaban === String(i)} onChange={() => setJawaban(String(i))} data-testid={`f-kunci-${i}`} /> kunci</label>
                : <input type="number" name="skor" min={1} max={5} style={{ width: 80 }} value={skor[i] ?? ""} onChange={(e) => { const s = pilihan.map((_, j) => skor[j] ?? ""); s[i] = e.target.value; setSkor(s); }} aria-label={`Skor ${HURUF[i]}`} data-testid={`f-skor-${i}`} />}
            </div>
          ))}
          <E k="pilihan" /><E k="jawaban" /><E k="skor" />
          <div className="row">
            <button type="button" disabled={pilihan.length >= 6} onClick={() => setPilihan([...pilihan, ""])}>+ Pilihan</button>
            <button type="button" disabled={pilihan.length <= 2} onClick={() => { setPilihan(pilihan.slice(0, -1)); setSkor(skor.slice(0, -1)); if (+jawaban >= pilihan.length - 1) setJawaban(""); }}>− Pilihan</button>
          </div>
        </fieldset>

        <label className="f">Pembahasan<textarea name="pembahasan" defaultValue={v.pembahasan} rows={3} data-testid="f-pembahasan" /></label>
        <label className="f">Sumber (opsional)<input type="text" name="sumber" defaultValue={v.sumber} data-testid="f-sumber" /></label>
        <E k="_" />
        <div className="row"><button type="submit" className="primary" disabled={pending} data-testid="simpan-soal">{pending ? "Menyimpan…" : "Simpan"}</button><a className="btn" href="/soal">Batal</a></div>
      </div>
    </form>
  );
}
