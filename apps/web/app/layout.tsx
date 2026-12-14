import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { ThemeToggle } from "@/components/ThemeToggle";
import { DonasiDialog } from "@/components/DonasiDialog";

export const metadata: Metadata = {
  title: { default: "Latihan Seleksi Kerja", template: "%s · Latihan Seleksi Kerja" },
  description: "Latihan soal seleksi kerja gratis tanpa login: CPNS (SKD, SKB), tes kemampuan umum, dan lainnya. Simulasi CAT dengan timer dan pembahasan.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

const temaAwal = `try{var t=localStorage.getItem("lsk-theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: temaAwal }} /></head>
      <body>
        <header className="bar">
          <Link href="/" className="brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="logo" width={32} height={32} />
            <span>Latihan Seleksi Kerja</span>
          </Link>
          <div className="right">
            <DonasiDialog />
            <ThemeToggle />
          </div>
        </header>
        <main className="wrap">{children}</main>
        <footer className="foot muted">
          <p>Soal latihan buatan kontributor, bukan soal asli instansi.</p>
          <p>© 2026 <a href="https://github.com/GodzillaCupu" target="_blank" rel="noopener noreferrer">GodzillaCupu</a> · Kode MIT · Soal CC BY 4.0 · Kontak: <a href="mailto:prasetyo.djufri@gmail.com"> Developer</a></p>
        </footer>
      </body>
    </html>
  );
}
