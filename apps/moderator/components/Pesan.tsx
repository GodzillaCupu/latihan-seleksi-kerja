const PESAN: Record<string, string> = {
  tersimpan: "Perubahan disimpan.",
  dihapus: "Data dihapus.",
  terbit: "Soal terpilih diterbitkan.",
  konfirmasi: "Penghapusan dibatalkan: teks konfirmasi tidak cocok. Data yang berisi anak hanya bisa dihapus dengan mengetik slug/kode-nya.",
  gagal: "Aksi gagal. Periksa isian atau data terkait.",
};

export function Pesan({ pesan, peringatan }: { pesan?: string; peringatan?: string }) {
  return (
    <>
      {pesan && PESAN[pesan] && <div className={pesan === "gagal" ? "note" : "ok-msg"} role="status" data-testid="pesan">{PESAN[pesan]}</div>}
      {peringatan === "web" && (
        <div className="note" role="alert" data-testid="peringatan-web">
          Tersimpan, tetapi situs publik gagal diberi tahu (WEB_REVALIDATE_URL atau REVALIDATE_SECRET belum benar, atau situs tidak aktif). Cache publik bisa tertunda hingga 1 jam.
        </div>
      )}
    </>
  );
}
