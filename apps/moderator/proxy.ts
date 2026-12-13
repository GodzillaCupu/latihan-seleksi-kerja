import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESI, bypassAktif, diizinkan, verifikasiToken } from "@/lib/session";

// Penjaga untuk semua halaman dan API kecuali rute autentikasi.
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/login" || pathname.startsWith("/api/auth/")) return NextResponse.next();
  if (bypassAktif()) return NextResponse.next();
  const sesi = await verifikasiToken(req.cookies.get(COOKIE_SESI)?.value);
  if (sesi && diizinkan(sesi.login, sesi.id)) return NextResponse.next(); // allowlist dicek ulang: moderator yang dicabut langsung kehilangan akses
  if (pathname.startsWith("/api/")) return Response.json({ ok: false, pesan: "Tidak diizinkan" }, { status: 401 });
  return NextResponse.redirect(new URL("/login", req.nextUrl));
}

export const config = { matcher: ["/((?!_next/static|_next/image|icon.png|logo.png|pdf.worker.min.mjs).*)"] };
