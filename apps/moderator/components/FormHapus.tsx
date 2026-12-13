"use client";

/** `ketik`: bila diisi (data induk tidak kosong), pengguna harus mengetik teks tersebut (slug/kode) untuk melanjutkan. */
export function FormHapus({ aksi, id, label, konfirmasi, ketik }: { aksi: (fd: FormData) => Promise<void>; id: number; label?: string; konfirmasi: string; ketik?: string }) {
  return (
    <form action={aksi} onSubmit={(e) => {
      const form = e.currentTarget;
      if (ketik) {
        const v = prompt(`${konfirmasi}\n\nKetik "${ketik}" untuk melanjutkan:`);
        if (v == null) { e.preventDefault(); return; }
        (form.elements.namedItem("konfirmasi") as HTMLInputElement).value = v.trim();
      } else if (!confirm(konfirmasi)) e.preventDefault();
    }} style={{ display: "inline" }}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="konfirmasi" defaultValue="" />
      <button type="submit" className="danger" data-testid="hapus">{label ?? "Hapus"}</button>
    </form>
  );
}
