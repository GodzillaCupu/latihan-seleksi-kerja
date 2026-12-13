"use client";
import { useRef, useState } from "react";
import { HURUF } from "@lsk/core";
import { parseSoal, type DraftSoal } from "@lsk/pdf-import/parse";
import { simpanDraf, type HasilSimpan } from "@/lib/actions";

interface Draft extends DraftSoal { pilih: boolean; topik: string; sumber: string }
interface Opsi { id: number; label: string }

export function ImportClient({ bagian }: { bagian: Opsi[] }) {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<"auto" | "ocr" | "teks">("auto");
  const [progres, setProgres] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const [teks, setTeks] = useState("");
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [sisa, setSisa] = useState("");
  const [bagianId, setBagianId] = useState(bagian[0]?.id ?? 0);
  const [prefiks, setPrefiks] = useState("");
  const [hasil, setHasil] = useState<HasilSimpan | null>(null);
  const [galat, setGalat] = useState("");
  const abort = useRef<AbortController | null>(null);

  async function ekstrak() {
    if (!file) return;
    setGalat(""); setSibuk(true); setProgres("Memuat mesin PDF…");
    abort.current = new AbortController();
    try {
      const { ekstrakPdf, gabungTeks } = await import("@lsk/pdf-import/extract");
      const hal = await ekstrakPdf(file, {
        mode, pdfWorkerSrc: "/pdf.worker.min.mjs", signal: abort.current.signal,
        onProgress: (p) => setProgres(`Halaman ${p.halaman}/${p.total}: ${p.tahap}${p.persen != null ? ` ${Math.round(p.persen)}%` : ""}`),
      });
      setTeks(gabungTeks(hal));
      setProgres(`Selesai: ${hal.length} halaman (${hal.filter((h) => h.metode === "ocr").length} lewat OCR). Periksa dan perbaiki teks di bawah.`);
    } catch (e) {
      setGalat(abort.current.signal.aborted ? "Ekstraksi dibatalkan." : "Gagal membaca PDF: " + (e instanceof Error ? e.message : "kesalahan tak dikenal"));
      setProgres("");
    } finally { setSibuk(false); }
  }

  function parse() {
    const r = parseSoal(teks);
    setDrafts(r.soal.map((s) => ({ ...s, pilih: true, topik: "", sumber: file ? file.name.replace(/\.pdf$/i, "") : "" })));
    setSisa(r.sisa); setHasil(null);
  }
  const ubah = (i: number, p: Partial<Draft>) => setDrafts((d) => d.map((x, j) => (j === i ? { ...x, ...p } : x)));

  async function simpan() {
    const terpilih = drafts.filter((d) => d.pilih);
    if (!terpilih.length) return;
    setSibuk(true); setGalat("");
    try {
      const r = await simpanDraf(bagianId, prefiks, terpilih.map((d) => ({ nomor: d.nomor, soal: d.soal, pilihan: d.pilihan, jawaban: d.jawaban, pembahasan: d.pembahasan, topik: d.topik, sumber: d.sumber })));
      setHasil(r);
      const gagalNomor = new Set(r.gagal.map((g) => g.nomor));
      setDrafts((d) => d.filter((x) => !x.pilih || gagalNomor.has(x.nomor)));
    } catch { setGalat("Gagal menyimpan. Coba lagi."); } finally { setSibuk(false); }
  }

  return (
    <>
      <div className="card">
        <h2>1. Unggah PDF atau tempel teks</h2>
        <div className="cols">
          <label className="f">Berkas PDF<input type="file" accept="application/pdf,.pdf" data-testid="import-upload" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
          <label className="f">Mode<select className="full" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} data-testid="import-mode">
            <option value="auto">Otomatis (OCR hanya untuk halaman scan)</option><option value="ocr">OCR paksa semua halaman</option><option value="teks">Teks saja (tanpa OCR)</option></select></label>
        </div>
        <div className="row">
          <button type="button" className="primary" disabled={!file || sibuk} onClick={ekstrak} data-testid="btn-ekstrak">Ekstrak teks</button>
          {sibuk && progres && <button type="button" onClick={() => abort.current?.abort()}>Batal</button>}
        </div>
        {progres && <p className="muted" role="status" data-testid="progres">{progres}</p>}
        {galat && <p className="note" role="alert">{galat}</p>}
        <p className="muted" style={{ fontSize: ".85rem" }}>OCR halaman scan lambat dan perlu mengunduh data bahasa saat pertama kali. Hasil OCR bisa salah, jadi tinjau teks sebelum parse.</p>
      </div>

      <div className="card">
        <h2>2. Teks hasil ekstraksi</h2>
        <label className="f">Teks (bisa diedit, atau tempel langsung)<textarea rows={12} value={teks} onChange={(e) => setTeks(e.target.value)} data-testid="teks-ekstrak" /></label>
        <button type="button" className="primary" disabled={!teks.trim()} onClick={parse} data-testid="btn-parse">Parse</button>
      </div>

      {drafts.length > 0 || hasil ? (
        <div className="card">
          <h2>3. Tinjau draf ({drafts.length})</h2>
          {hasil && (
            <div className={hasil.gagal.length ? "note" : "ok-msg"} role="status" data-testid="hasil-simpan">
              {hasil.tersimpan} soal disimpan sebagai draf. {hasil.gagal.length > 0 && `Gagal: ${hasil.gagal.map((g) => `no. ${g.nomor} (${g.galat})`).join(", ")}.`}
            </div>
          )}
          {drafts.length > 0 && (
            <div className="cols">
              <label className="f">Bagian tujuan (hanya tipe benar/salah)<select className="full" value={bagianId} onChange={(e) => setBagianId(+e.target.value)} data-testid="import-bagian">
                {bagian.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</select></label>
              <label className="f">Awalan kode (kosong = kode bagian)<input type="text" value={prefiks} onChange={(e) => setPrefiks(e.target.value)} placeholder="twk" /></label>
            </div>
          )}
          {drafts.map((d, i) => (
            <div key={d.nomor + "-" + i} className={"review" + (d.peringatan.length ? " warnrow" : "")} data-testid="draft-soal">
              <label><input type="checkbox" checked={d.pilih} onChange={(e) => ubah(i, { pilih: e.target.checked })} aria-label={`Simpan soal ${d.nomor}`} /> <b>Soal {d.nomor}</b></label>
              {d.peringatan.length > 0 && <div className="err" data-testid="draft-peringatan">⚠ {d.peringatan.join(" · ")}</div>}
              <label className="f">Teks soal<textarea value={d.soal} onChange={(e) => ubah(i, { soal: e.target.value })} aria-label={`Teks soal ${d.nomor}`} /></label>
              {d.pilihan.map((p, k) => (
                <div className="opt-row" key={k}><span className="k">{HURUF[k]}.</span>
                  <input type="text" value={p} onChange={(e) => ubah(i, { pilihan: d.pilihan.map((x, j) => (j === k ? e.target.value : x)) })} aria-label={`Pilihan ${HURUF[k]} soal ${d.nomor}`} /></div>
              ))}
              <div className="cols">
                <label className="f">Kunci<select className="full" value={d.jawaban ?? ""} onChange={(e) => ubah(i, { jawaban: e.target.value === "" ? null : +e.target.value })} aria-label={`Kunci soal ${d.nomor}`}>
                  <option value="">(belum ada)</option>{d.pilihan.map((_, k) => <option key={k} value={k}>{HURUF[k]}</option>)}</select></label>
                <label className="f">Topik<input type="text" value={d.topik} onChange={(e) => ubah(i, { topik: e.target.value })} aria-label={`Topik soal ${d.nomor}`} /></label>
                <label className="f">Sumber<input type="text" value={d.sumber} onChange={(e) => ubah(i, { sumber: e.target.value })} aria-label={`Sumber soal ${d.nomor}`} /></label>
              </div>
              <label className="f">Pembahasan<textarea value={d.pembahasan} onChange={(e) => ubah(i, { pembahasan: e.target.value })} aria-label={`Pembahasan soal ${d.nomor}`} /></label>
            </div>
          ))}
          {drafts.length > 0 && (
            <div className="row"><button type="button" className="primary" disabled={sibuk || !bagianId || !drafts.some((d) => d.pilih)} onClick={simpan} data-testid="btn-simpan-draf">Simpan terpilih sebagai draf</button>
              <button type="button" onClick={() => setDrafts((d) => d.map((x) => ({ ...x, pilih: x.peringatan.length === 0 })))}>Pilih hanya yang tanpa peringatan</button></div>
          )}
          {sisa.trim() && <details><summary>Teks yang tidak terpetakan</summary><pre style={{ whiteSpace: "pre-wrap" }}>{sisa}</pre></details>}
        </div>
      ) : null}
    </>
  );
}
