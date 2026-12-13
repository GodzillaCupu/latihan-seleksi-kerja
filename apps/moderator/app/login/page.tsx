export const dynamic = "force-dynamic";

const PESAN: Record<string, string> = {
  ditolak: "Akun GitHub kamu tidak terdaftar sebagai moderator.",
  state: "Sesi login tidak valid atau kedaluwarsa. Coba lagi.",
  token: "GitHub menolak permintaan login. Coba lagi.",
  gagal: "Gagal menghubungi GitHub. Coba lagi.",
  konfigurasi: "Login GitHub belum dikonfigurasi (GITHUB_CLIENT_ID).",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ galat?: string }> }) {
  const { galat } = await searchParams;
  return (
    <div className="card" style={{ maxWidth: 420, margin: "40px auto" }}>
      <h1>Masuk moderator</h1>
      <p className="muted">Panel ini khusus moderator. Masuk dengan akun GitHub yang terdaftar.</p>
      {galat && <p className="note" role="alert">{PESAN[galat] ?? "Login gagal."}</p>}
      <a className="btn primary" href="/api/auth/login" data-testid="login-github">Masuk dengan GitHub</a>
    </div>
  );
}
