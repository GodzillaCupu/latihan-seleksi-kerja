"use client";
import { useId, useRef } from "react";
import { SAWERIA_QR, SAWERIA_URL } from "@/lib/config";

/** Tombol + dialog donasi Saweria. Tidak menampilkan apa pun bila NEXT_PUBLIC_SAWERIA_URL kosong. */
export function DonasiDialog({ varian = "header" }: { varian?: "header" | "hasil" }) {
  const ref = useRef<HTMLDialogElement>(null);
  const judulId = useId();
  if (!SAWERIA_URL) return null;
  const hasil = varian === "hasil";
  return (
    <>
      <button type="button" className={hasil ? "donate-trigger" : "btn donate"} data-testid={hasil ? "donasi-hasil" : "donasi"} onClick={() => ref.current?.showModal()}>
        {hasil ? "Dukung lewat Saweria" : "☕ Dukung"}
      </button>
      <dialog ref={ref} className="donasi" aria-labelledby={judulId} data-testid={hasil ? "donasi-dialog-hasil" : "donasi-dialog"}
        onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <h2 id={judulId}>Dukung Latihan Seleksi Kerja</h2>
        <p>Dukunganmu membantu membayar biaya server dan database, supaya platform ini tetap gratis untuk semua.</p>
        {SAWERIA_QR && (
          <div className="donasi-qr" data-testid="donasi-qr">
            <div className="qr-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={SAWERIA_QR} alt="Kode QR Saweria GodzillaCupu" width={220} height={220} />
            </div>
            <p className="muted">Scan dengan kamera HP atau aplikasi e-wallet</p>
          </div>
        )}
        <div className="row">
          <a className="btn primary" href={SAWERIA_URL} target="_blank" rel="noopener noreferrer" data-testid="donasi-link">Buka Saweria</a>
          <button type="button" data-testid="donasi-tutup" onClick={() => ref.current?.close()}>Tutup</button>
        </div>
      </dialog>
    </>
  );
}
