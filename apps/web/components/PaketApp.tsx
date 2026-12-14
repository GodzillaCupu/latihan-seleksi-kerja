"use client";
import { DonasiDialog } from "@/components/DonasiDialog";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  HURUF, acak, apakahBenar, formatWaktu, hitungHasil, indeksKunci, maksSoal, skorSoal, susunSimulasi,
  type BagianKonfig, type HasilSesi, type SoalLatihan,
} from "@lsk/core";
import type { DataPaket } from "@/lib/data";

type Mode = "simulasi" | "latihan";
interface Sesi {
  mode: Mode;
  judul: string;
  soal: SoalLatihan[];
  idx: number;
  jawab: (number | null)[];
  ragu: boolean[];
  mulai: number;
  endAt: number | null;
  penuh: boolean;
}
interface SesiTersimpan { ids: number[]; idx: number; jawab: (number | null)[]; ragu: boolean[]; mulai: number; endAt: number; penuh: boolean; judul: string }
interface Riwayat { tgl: string; skor: Record<string, number>; total: number; lulus: boolean | null }
interface Konfirmasi { judul: string; pesan: string; labelOk: string; labelBatal?: string; bahaya?: boolean; aksi: () => void }
type Layar = { t: "menu" } | { t: "setup"; bagianId: number } | { t: "sesi" } | { t: "hasil"; hasil: HasilSesi; waktuHabis: boolean; durasi: string };

const simpan = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* penyimpanan tidak tersedia */ } },
};

export function PaketApp({ data }: { data: DataPaket }) {
  const { paket, bagian, soal } = data;
  const kunciRiwayat = `lsk-riwayat-${paket.id}`;
  const kunciSesi = `lsk-sesi-${paket.id}`;
  const peta = useMemo(() => new Map(bagian.map((b) => [b.id, b])), [bagian]);
  const [layar, setLayar] = useState<Layar>({ t: "menu" });
  const [S, setS] = useState<Sesi | null>(null);
  const [sisa, setSisa] = useState(0);
  const [pengumuman, setPengumuman] = useState("");
  const diumumkan = useRef<Set<number>>(new Set());
  const [riwayat, setRiwayat] = useState<Riwayat[]>([]);
  const [konfirmasi, setKonfirmasi] = useState<Konfirmasi | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const konfirmasiJudulId = useId();
  const selesaiRef = useRef<(habis: boolean) => void>(() => {});

  useEffect(() => { setRiwayat(simpan.get<Riwayat[]>(kunciRiwayat, [])); }, [kunciRiwayat]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (konfirmasi && !el.open) el.showModal();
    else if (!konfirmasi && el.open) el.close();
  }, [konfirmasi]);

  const jumlahPer = (id: number) => soal.filter((s) => s.bagianId === id).length;
  const bagianAda = bagian.filter((b) => jumlahPer(b.id) > 0);
  const targetSim = bagian.reduce((a, b) => a + (b.jumlahSoalSimulasi > 0 ? b.jumlahSoalSimulasi : jumlahPer(b.id)), 0);
  const lengkap = bagian.every((b) => jumlahPer(b.id) >= (b.jumlahSoalSimulasi > 0 ? b.jumlahSoalSimulasi : jumlahPer(b.id))) && soal.length > 0;

  function mulaiSimulasi() {
    const r = susunSimulasi(bagian, soal, paket.durasiMenit);
    if (r.soal.length === 0) return;
    setKonfirmasi({
      judul: "Mulai Simulasi?",
      pesan: `${r.soal.length} soal acak · ${r.menit} menit.\nTimer berjalan terus sampai waktu habis atau kamu mengakhiri ujian.`,
      labelOk: "Mulai sekarang",
      labelBatal: "Batal",
      aksi: () => mulaiSesi({ mode: "simulasi", judul: `Simulasi ${paket.nama}`, soal: r.soal, endAt: Date.now() + r.menit * 60000, penuh: r.penuh }),
    });
  }

  function mulaiSesi(c: { mode: Mode; judul: string; soal: SoalLatihan[]; endAt?: number; penuh?: boolean }) {
    diumumkan.current = new Set(); setPengumuman("");
    setS({ mode: c.mode, judul: c.judul, soal: c.soal, idx: 0, jawab: c.soal.map(() => null), ragu: c.soal.map(() => false), mulai: Date.now(), endAt: c.endAt ?? null, penuh: !!c.penuh });
    setSisa(c.endAt ? (c.endAt - Date.now()) / 1000 : 0);
    setLayar({ t: "sesi" });
    window.scrollTo(0, 0);
  }

  const finalisasi = useCallback((snap: Sesi, habis: boolean) => {
    const hasil = hitungHasil(bagian, snap.soal, snap.jawab, { simulasiPenuh: snap.mode === "simulasi" && snap.penuh });
    if (snap.mode === "simulasi") {
      const skor: Record<string, number> = {};
      hasil.perBagian.forEach((h) => { skor[h.kode] = h.skor; });
      const r = [{ tgl: new Date().toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }), skor, total: hasil.total, lulus: hasil.lulus }, ...simpan.get<Riwayat[]>(kunciRiwayat, [])].slice(0, 50);
      simpan.set(kunciRiwayat, r);
      setRiwayat(r);
    }
    try { localStorage.removeItem(kunciSesi); } catch { /* abaikan */ }
    const akhir = habis && snap.endAt ? Math.min(Date.now(), snap.endAt) : Date.now();
    setS(snap);
    setLayar({ t: "hasil", hasil, waktuHabis: habis, durasi: formatWaktu((akhir - snap.mulai) / 1000) });
    window.scrollTo(0, 0);
  }, [bagian, kunciRiwayat, kunciSesi]);
  const selesai = useCallback((habis: boolean) => { if (S) finalisasi(S, habis); }, [S, finalisasi]);
  selesaiRef.current = selesai;

  // pulihkan simulasi yang sedang berjalan setelah refresh
  useEffect(() => {
    const t = simpan.get<SesiTersimpan | null>(kunciSesi, null);
    if (!t) return;
    const byId = new Map(soal.map((x) => [x.id, x]));
    const daftar = t.ids.map((id) => byId.get(id));
    if (daftar.some((x) => !x) || t.jawab.length !== daftar.length) { try { localStorage.removeItem(kunciSesi); } catch { /* abaikan */ } return; }
    const snap: Sesi = { mode: "simulasi", judul: t.judul, soal: daftar as SoalLatihan[], idx: Math.min(t.idx, daftar.length - 1), jawab: t.jawab, ragu: t.ragu, mulai: t.mulai, endAt: t.endAt, penuh: t.penuh };
    if (t.endAt <= Date.now()) { finalisasi(snap, true); return; }
    setS(snap); setSisa((t.endAt - Date.now()) / 1000); setLayar({ t: "sesi" });
  }, [kunciSesi]); // eslint-disable-line react-hooks/exhaustive-deps

  // simpan kemajuan simulasi
  useEffect(() => {
    if (layar.t !== "sesi" || !S || S.mode !== "simulasi" || !S.endAt) return;
    simpan.set(kunciSesi, { ids: S.soal.map((x) => x.id), idx: S.idx, jawab: S.jawab, ragu: S.ragu, mulai: S.mulai, endAt: S.endAt, penuh: S.penuh, judul: S.judul } satisfies SesiTersimpan);
  }, [layar.t, S, kunciSesi]);

  // timer
  useEffect(() => {
    if (layar.t !== "sesi" || !S?.endAt) return;
    const endAt = S.endAt;
    const tick = () => {
      const left = (endAt - Date.now()) / 1000;
      setSisa(left);
      if (left <= 60 && !diumumkan.current.has(60)) { diumumkan.current.add(60); diumumkan.current.add(300); setPengumuman("Sisa waktu 1 menit"); }
      else if (left <= 300 && !diumumkan.current.has(300)) { diumumkan.current.add(300); setPengumuman("Sisa waktu 5 menit"); }
      if (left <= 0) { clearInterval(id); setKonfirmasi(null); selesaiRef.current(true); }
    };
    const id = setInterval(tick, 1000);
    tick();
    return () => clearInterval(id);
  }, [layar.t, S?.endAt]); // eslint-disable-line react-hooks/exhaustive-deps

  // peringatan menutup tab saat simulasi
  useEffect(() => {
    if (layar.t !== "sesi" || S?.mode !== "simulasi") return;
    const f = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", f);
    return () => window.removeEventListener("beforeunload", f);
  }, [layar.t, S?.mode]);

  const pilih = useCallback((i: number) => {
    setS((s) => {
      if (!s || (s.mode === "latihan" && s.jawab[s.idx] != null)) return s;
      const jawab = s.jawab.slice(); jawab[s.idx] = i;
      return { ...s, jawab };
    });
  }, []);
  const pindah = useCallback((d: number) => setS((s) => (s && s.idx + d >= 0 && s.idx + d < s.soal.length ? { ...s, idx: s.idx + d } : s)), []);
  const toggleRagu = useCallback(() => setS((s) => {
    if (!s || s.mode !== "simulasi") return s;
    const ragu = s.ragu.slice(); ragu[s.idx] = !ragu[s.idx];
    return { ...s, ragu };
  }), []);

  // keyboard
  useEffect(() => {
    if (layar.t !== "sesi") return;
    const f = (e: KeyboardEvent) => {
      if (!S || dialogRef.current?.open || e.ctrlKey || e.metaKey || e.altKey) return;
      if (["INPUT", "SELECT", "TEXTAREA"].includes((document.activeElement as HTMLElement | null)?.tagName ?? "")) return;
      const k = e.key.toUpperCase();
      const n = S.soal[S.idx].pilihan.length;
      let i = HURUF.indexOf(k);
      if (i < 0 && /^[1-6]$/.test(k)) i = +k - 1;
      if (i >= 0 && i < n && k.length === 1) { pilih(i); return; }
      if (e.key === "ArrowRight") pindah(1);
      else if (e.key === "ArrowLeft") pindah(-1);
      else if (k === "R") toggleRagu();
    };
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, [layar.t, S, pilih, pindah, toggleRagu]);

  function akhiri() {
    if (!S) return;
    const kosong = S.jawab.filter((j) => j == null).length;
    const ragu = S.ragu.filter(Boolean).length;
    const pesan = kosong || ragu
      ? `Masih ada ${kosong} soal kosong${ragu ? ` dan ${ragu} ragu-ragu` : ""}.\nAkhiri dan lihat hasil sekarang?`
      : "Akhiri dan lihat hasil sekarang?";
    setKonfirmasi({
      judul: S.mode === "simulasi" ? "Akhiri ujian?" : "Selesai latihan?",
      pesan,
      labelOk: "Akhiri & lihat hasil",
      labelBatal: "Lanjut mengerjakan",
      aksi: () => selesai(false),
    });
  }

  function ke(menu: Layar) { try { localStorage.removeItem(kunciSesi); } catch { /* abaikan */ } setS(null); setLayar(menu); window.scrollTo(0, 0); }

  const dialogKonfirmasi = (
    <dialog
      ref={dialogRef}
      className="konfirmasi"
      aria-labelledby={konfirmasiJudulId}
      data-testid="konfirmasi-dialog"
      onClose={() => setKonfirmasi(null)}
      onClick={(e) => { if (e.target === dialogRef.current) setKonfirmasi(null); }}
    >
      {konfirmasi && (
        <>
          <h2 id={konfirmasiJudulId}>{konfirmasi.judul}</h2>
          <p data-testid="konfirmasi-pesan">{konfirmasi.pesan}</p>
          <div className="row">
            <button type="button" data-testid="konfirmasi-batal" onClick={() => setKonfirmasi(null)}>
              {konfirmasi.labelBatal ?? "Batal"}
            </button>
            <button
              type="button"
              className={konfirmasi.bahaya ? "danger" : "primary"}
              data-testid="konfirmasi-ok"
              onClick={() => {
                const { aksi } = konfirmasi;
                setKonfirmasi(null);
                aksi();
              }}
            >
              {konfirmasi.labelOk}
            </button>
          </div>
        </>
      )}
    </dialog>
  );

  // ---------- menu ----------
  if (layar.t === "menu") {
    return (
      <>
        {dialogKonfirmasi}
        <h1>{paket.nama}</h1>
        {paket.deskripsi && <p className="muted">{paket.deskripsi}</p>}
        <div className="card">
          <div className="spread">
            <div>
              <h2 style={{ margin: 0 }}>Simulasi</h2>
              <div className="muted">{targetSim} soal acak · {paket.durasiMenit} menit · {bagian.map((b) => `${b.kode} ${b.jumlahSoalSimulasi || jumlahPer(b.id)}`).join(", ")}</div>
              {bagian.some((b) => b.passingGrade != null) && (
                <div className="muted">Passing grade: {bagian.filter((b) => b.passingGrade != null).map((b) => `${b.kode} ${b.passingGrade}`).join(" · ")}</div>
              )}
            </div>
            <button type="button" className="primary" data-testid="mulai-simulasi" onClick={mulaiSimulasi} disabled={soal.length === 0}>Mulai simulasi</button>
          </div>
          {!lengkap && <p className="note">Bank soal belum cukup untuk satu simulasi penuh, jadi simulasi memakai semua soal yang ada dan waktunya disesuaikan.</p>}
        </div>

        <h2>Latihan per bagian</h2>
        <div className="grid">
          {bagian.map((b) => (
            <button key={b.id} type="button" className="tile" data-testid={`latihan-${b.kode}`} disabled={jumlahPer(b.id) === 0} onClick={() => ke({ t: "setup", bagianId: b.id })}>
              <b>{b.kode} <span className="tag">{jumlahPer(b.id)} soal</span></b>
              <div>{b.nama}</div>
              <div className="muted" style={{ fontSize: ".88rem" }}>{b.deskripsi}</div>
            </button>
          ))}
        </div>

        <div className="card">
          <h2>Riwayat simulasi</h2>
          {riwayat.length ? (
            <>
              <table data-testid="tabel-riwayat">
                <thead><tr><th>Tanggal</th>{bagian.map((b) => <th key={b.id} className="num">{b.kode}</th>)}<th className="num">Total</th><th>Status</th></tr></thead>
                <tbody>
                  {riwayat.slice(0, 10).map((r, i) => (
                    <tr key={i}>
                      <td>{r.tgl}</td>
                      {bagian.map((b) => <td key={b.id} className="num">{r.skor[b.kode] ?? "–"}</td>)}
                      <td className="num"><b>{r.total}</b></td>
                      <td className={r.lulus ? "pass" : r.lulus === false ? "fail" : "muted"}>{r.lulus ? "Lulus PG" : r.lulus === false ? "Belum" : "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p><button type="button" className="ghost" onClick={() => setKonfirmasi({
                judul: "Hapus riwayat simulasi?",
                pesan: "Semua riwayat simulasi paket ini di browser ini akan dihapus.",
                labelOk: "Hapus riwayat",
                labelBatal: "Batal",
                bahaya: true,
                aksi: () => { simpan.set(kunciRiwayat, []); setRiwayat([]); },
              })}>Hapus riwayat</button></p>
            </>
          ) : <p className="muted">Belum ada. Riwayat disimpan di browser ini saja.</p>}
        </div>

        <div className="card muted" style={{ fontSize: ".9rem" }}>
          <b>Pintasan keyboard saat mengerjakan:</b> A–E atau 1–5 pilih jawaban · ← → pindah soal · R tandai ragu-ragu.
        </div>
      </>
    );
  }

  // ---------- setup latihan ----------
  if (layar.t === "setup") {
    const b = peta.get(layar.bagianId)!;
    return <SetupLatihan b={b} soal={soal.filter((s) => s.bagianId === b.id)} onMulai={(l, t) => mulaiSesi({ mode: "latihan", judul: `Latihan ${b.kode}${t ? " · " + t : ""}`, soal: l })} onKembali={() => ke({ t: "menu" })} />;
  }

  // ---------- hasil ----------
  if (layar.t === "hasil" && S) {
    return (
      <>
        {dialogKonfirmasi}
        <Hasil S={S} bagian={bagian} hasil={layar.hasil} waktuHabis={layar.waktuHabis} durasi={layar.durasi}
          onMenu={() => ke({ t: "menu" })} onUlang={mulaiSimulasi} />
      </>
    );
  }

  // ---------- sesi ----------
  if (layar.t !== "sesi" || !S) return null;
  const s = S.soal[S.idx];
  const b = peta.get(s.bagianId) as BagianKonfig;
  const j = S.jawab[S.idx];
  const kunci = S.mode === "latihan" && j != null;
  const kunciIdx = indeksKunci(b, s);
  const multi = new Set(S.soal.map((x) => x.bagianId)).size > 1;
  const grup: { id: number; idx: number[] }[] = [];
  S.soal.forEach((x, i) => { const g = grup[grup.length - 1]; if (!g || g.id !== x.bagianId) grup.push({ id: x.bagianId, idx: [i] }); else g.idx.push(i); });

  return (
    <>
      {dialogKonfirmasi}
      <div className="spread">
        <div><b>{S.judul}</b><br /><span className="tag">{b.kode}</span> <span className="muted">{s.topik} · Soal <span data-testid="nomor-soal">{S.idx + 1}</span> dari {S.soal.length}</span></div>
        <div className="sr" role="status" aria-live="polite" data-testid="pengumuman-waktu">{pengumuman}</div>
        <div className={"timer" + (S.endAt && sisa <= 300 ? " low" : "")} data-testid="timer" role="timer">{S.endAt ? "⏱ " + formatWaktu(sisa) : "Tanpa timer"}</div>
      </div>
      <div className="card">
        <div className="q" data-testid="soal-teks">{s.teks}</div>
        {s.pilihan.map((p, i) => {
          let cls = "opt";
          if (kunci) {
            if (kunciIdx.includes(i)) cls += " ok"; else if (i === j) cls += " bad";
            if (i === j) cls += " sel";
          } else if (i === j) cls += " sel";
          return (
            <button key={i} type="button" className={cls} disabled={kunci} data-testid={`opsi-${HURUF[i]}`} aria-pressed={i === j} onClick={() => pilih(i)}>
              <span className="k">{HURUF[i]}.</span><span>{p}</span>
              {kunci && b.tipePenilaian === "skor_pilihan" && <span className="pts">skor {s.skor?.[i]}</span>}
            </button>
          );
        })}
        {kunci && (
          <div className="exp" data-testid="pembahasan">
            <b>{apakahBenar(b, s, j) ? "Tepat." : b.tipePenilaian === "skor_pilihan" ? `Skormu ${skorSoal(b, s, j)} dari ${maksSoal(b, s)}.` : "Kurang tepat."}</b>{" "}
            {b.tipePenilaian === "skor_pilihan" ? "" : `Jawaban: ${s.jawaban != null ? HURUF[s.jawaban] : "-"}.`} {s.pembahasan}
            {s.sumber && <div className="src muted">Sumber: {s.sumber}</div>}
          </div>
        )}
        <div className="nav">
          <button type="button" data-testid="btn-prev" onClick={() => pindah(-1)} disabled={S.idx === 0}>‹ Sebelumnya</button>
          {S.mode === "simulasi" && <button type="button" data-testid="btn-ragu" aria-pressed={S.ragu[S.idx]} onClick={toggleRagu}>{S.ragu[S.idx] ? "✓ Ragu-ragu" : "Ragu-ragu"}</button>}
          <button type="button" data-testid="btn-akhiri" onClick={akhiri}>{S.mode === "simulasi" ? "Akhiri ujian" : "Selesai"}</button>
          <button type="button" className="primary" data-testid="btn-next" onClick={() => pindah(1)} disabled={S.idx === S.soal.length - 1}>Berikutnya ›</button>
        </div>
      </div>
      <div className="card" data-testid="nav-grid">
        {grup.map((g, gi) => (
          <div key={gi}>
            {multi && <div className="sec-label muted">{peta.get(g.id)?.kode}</div>}
            <div className="dots">
              {g.idx.map((i) => {
                let c = S.jawab[i] != null ? "ans" : "";
                if (S.ragu[i]) c = "ragu";
                if (i === S.idx) c += " cur";
                return <button key={i} type="button" className={c} data-testid={`nav-${i + 1}`} aria-label={`Soal ${i + 1}`} aria-current={i === S.idx} onClick={() => setS({ ...S, idx: i })}>{i + 1}</button>;
              })}
            </div>
          </div>
        ))}
        <div className="legend muted">
          <span><i style={{ background: "var(--soft)", borderColor: "var(--accent)" }} />Dijawab</span>
          {S.mode === "simulasi" && <span><i style={{ background: "var(--warnbg)", borderColor: "var(--warn)" }} />Ragu-ragu</span>}
          <span><i />Belum</span>
        </div>
      </div>
    </>
  );
}

function SetupLatihan({ b, soal, onMulai, onKembali }: { b: BagianKonfig; soal: SoalLatihan[]; onMulai: (s: SoalLatihan[], topik: string) => void; onKembali: () => void }) {
  const [topik, setTopik] = useState("");
  const [jumlah, setJumlah] = useState(0);
  const daftar = useMemo(() => [...new Set(soal.map((s) => s.topik))].sort(), [soal]);
  return (
    <>
      <h1>Latihan {b.kode}</h1>
      <p className="muted">{b.nama}. Pembahasan muncul langsung setelah menjawab.</p>
      <div className="card">
        <p><label>Topik<br />
          <select data-testid="filter-topik" value={topik} onChange={(e) => setTopik(e.target.value)}>
            <option value="">Semua topik ({soal.length} soal)</option>
            {daftar.map((t) => <option key={t} value={t}>{t} ({soal.filter((s) => s.topik === t).length})</option>)}
          </select></label></p>
        <p><label>Jumlah soal<br />
          <select data-testid="filter-jumlah" value={jumlah} onChange={(e) => setJumlah(+e.target.value)}>
            <option value={10}>10</option><option value={20}>20</option><option value={0}>Semua</option>
          </select></label></p>
        <div className="row">
          <button type="button" className="primary" data-testid="mulai-latihan" onClick={() => {
            let l = acak(soal.filter((s) => !topik || s.topik === topik));
            if (jumlah) l = l.slice(0, jumlah);
            onMulai(l, topik);
          }}>Mulai</button>
          <button type="button" onClick={onKembali}>Kembali</button>
        </div>
      </div>
    </>
  );
}

function Hasil({ S, bagian, hasil, waktuHabis, durasi, onMenu, onUlang }: {
  S: Sesi; bagian: BagianKonfig[]; hasil: HasilSesi; waktuHabis: boolean; durasi: string; onMenu: () => void; onUlang: () => void;
}) {
  const [filter, setFilter] = useState("semua");
  const peta = new Map(bagian.map((b) => [b.id, b]));
  const adaSkorPilihan = hasil.perBagian.some((h) => peta.get(h.bagianId)?.tipePenilaian === "skor_pilihan");
  const pakaiPG = S.mode === "simulasi" && S.penuh;
  return (
    <>
      <h1>Hasil {S.judul}</h1>
      {waktuHabis && <p className="note" data-testid="waktu-habis-note">Waktu habis. Jawabanmu sudah dinilai otomatis.</p>}
      <div className="card">
        <div className="spread">
          <div className="big" data-testid="skor-total">{hasil.total}</div>
          {pakaiPG && hasil.lulus != null && <div className={hasil.lulus ? "pass" : "fail"} style={{ fontSize: "1.2rem" }} data-testid="status-lulus">{hasil.lulus ? "Memenuhi semua passing grade" : "Belum memenuhi passing grade"}</div>}
        </div>
        <p className="muted">Waktu pengerjaan {durasi}{waktuHabis ? " (waktu habis)" : ""}.</p>
        <table data-testid="tabel-skor">
          <thead><tr><th>Bagian</th><th className="num">Skor</th><th className="num">{adaSkorPilihan ? "Benar / skor maks" : "Benar"}</th><th className="num">PG</th><th>Status</th></tr></thead>
          <tbody>
            {hasil.perBagian.map((h) => (
              <tr key={h.bagianId} data-testid={`skor-${h.kode}`}>
                <td>{h.kode}</td><td className="num">{h.skor} / {h.maks}</td><td className="num">{h.benar} / {h.jumlah}</td>
                <td className="num">{h.passingGrade ?? "–"}</td>
                <td>{h.lulus == null ? "" : h.lulus ? <span className="pass">Lulus</span> : <span className="fail">Belum</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {S.mode === "simulasi" && !S.penuh && <p className="note">Simulasi belum memakai jumlah soal penuh, jadi passing grade tidak dinilai.</p>}
        <p className="muted" style={{ fontSize: ".85rem" }}>Skor tiap soal mengikuti penilaian bagian (benar bernilai tetap, atau tiap pilihan bernilai 1–5 pada bagian berskor). Soal kosong bernilai 0.</p>
        <div className="row">
          <button type="button" className="primary" data-testid="btn-menu" onClick={onMenu}>Kembali ke paket</button>
          {S.mode === "simulasi" && <button type="button" data-testid="btn-ulang" onClick={onUlang}>Simulasi lagi</button>}
          <DonasiDialog varian="hasil" />
        </div>
      </div>
      <div className="card">
        <div className="spread"><h2 style={{ margin: 0 }}>Pembahasan</h2>
          <select aria-label="Filter pembahasan" data-testid="filter-review" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="semua">Semua soal</option><option value="salah">Salah / belum maksimal</option>
            <option value="kosong">Tidak dijawab</option>{S.mode === "simulasi" && <option value="ragu">Ragu-ragu</option>}
          </select></div>
        <div data-testid="review">
          {(() => {
            const items = S.soal.map((s, i) => {
              const b = peta.get(s.bagianId)!, j = S.jawab[i], ok = apakahBenar(b, s, j);
              if (filter === "salah" && (ok || j == null)) return null;
              if (filter === "kosong" && j != null) return null;
              if (filter === "ragu" && !S.ragu[i]) return null;
              const kunciTeks = b.tipePenilaian === "skor_pilihan" && s.skor
                ? "Skor tiap pilihan: " + s.skor.map((v, x) => `${HURUF[x]}=${v}`).join(", ")
                : s.jawaban != null ? `Kunci: ${HURUF[s.jawaban]}. ${s.pilihan[s.jawaban]}` : "";
              return (
                <div className="review" key={s.id} data-testid="review-item">
                  <b className={ok ? "pass" : "fail"}>{i + 1}. {ok ? "✓" : "✗"}</b> <span className="tag">{b.kode}</span> <span className="muted">{s.topik}</span>
                  <div className="q" style={{ margin: "6px 0" }}>{s.teks}</div>
                  <div className="muted">Jawabanmu: {j == null ? "(kosong)" : `${HURUF[j]}. ${s.pilihan[j]}`}{b.tipePenilaian === "skor_pilihan" && j != null ? ` (skor ${s.skor?.[j]})` : ""}<br />{kunciTeks}</div>
                  <div className="exp">{s.pembahasan}{s.sumber && <div className="src muted">Sumber: {s.sumber}</div>}</div>
                </div>
              );
            }).filter(Boolean);
            return items.length ? items : <p className="muted">Tidak ada soal untuk filter ini.</p>;
          })()}
        </div>
      </div>
    </>
  );
}
