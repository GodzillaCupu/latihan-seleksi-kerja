import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { ambilSesi } from "@/lib/session";

export const metadata: Metadata = {
  title: { default: "Moderator · Latihan Seleksi Kerja", template: "%s · Moderator" },
  robots: { index: false, follow: false, nocache: true },
};

const temaAwal = `try{var t=localStorage.getItem("lsk-theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const sesi = await ambilSesi().catch(() => null);
  return (
    <html lang="id" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: temaAwal }} /></head>
      <body>
        <header className="bar">
          <Link href="/" className="brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="logo" width={32} height={32} />
            <span>Moderator</span>
          </Link>
          {sesi && (
            <nav aria-label="Menu moderator">
              <Link href="/instansi">Instansi</Link>
              <Link href="/paket">Paket</Link>
              <Link href="/bagian">Bagian</Link>
              <Link href="/soal">Soal</Link>
              <Link href="/import">Import PDF</Link>
              <span className="muted" data-testid="pengguna">{sesi.login}</span>
              <form action="/api/auth/logout" method="post"><button type="submit">Keluar</button></form>
            </nav>
          )}
        </header>
        <main className="wrap">{children}</main>
        <footer className="foot muted">
          <p>© 2026 <a href="https://github.com/GodzillaCupu" target="_blank" rel="noopener noreferrer">GodzillaCupu</a> · Panel moderator Latihan Seleksi Kerja</p>
        </footer>
      </body>
    </html>
  );
}
