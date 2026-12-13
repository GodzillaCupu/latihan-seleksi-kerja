/** Memberi tahu situs publik agar cache soal diperbarui. Tidak pernah melempar galat. */
export async function revalidateWeb(): Promise<boolean> {
  const url = process.env.WEB_REVALIDATE_URL;
  const rahasia = process.env.REVALIDATE_SECRET;
  if (!url || !rahasia) {
    if (process.env.NODE_ENV === "production") console.warn("WEB_REVALIDATE_URL / REVALIDATE_SECRET belum diatur: cache situs publik tidak diperbarui otomatis.");
    return true; // belum dikonfigurasi (mis. dev lokal): lewati tanpa peringatan di UI
  }
  try {
    const r = await fetch(url, { method: "POST", headers: { "x-revalidate-secret": rahasia }, signal: AbortSignal.timeout(8000) });
    return r.ok;
  } catch { return false; }
}
