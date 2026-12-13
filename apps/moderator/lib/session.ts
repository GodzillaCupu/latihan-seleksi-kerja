import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const COOKIE_SESI = "lsk_mod";
export const COOKIE_STATE = "lsk_oauth_state";
const TUJUH_HARI = 7 * 24 * 3600;

const ISS = "lsk-moderator";
const AUD = "lsk-moderator";

export interface Sesi { login: string; id?: number }

export const bypassAktif = () => process.env.NODE_ENV !== "production" && process.env.MODERATOR_DEV_BYPASS === "1";

function kunci(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET belum diatur (minimal 32 karakter)");
  return new TextEncoder().encode(s);
}

export async function buatToken(login: string, id?: number): Promise<string> {
  return new SignJWT(id != null ? { uid: id } : {}).setProtectedHeader({ alg: "HS256" }).setIssuer(ISS).setAudience(AUD).setSubject(login).setIssuedAt().setExpirationTime(`${TUJUH_HARI}s`).sign(kunci());
}

export async function verifikasiToken(token: string | undefined): Promise<Sesi | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, kunci(), { algorithms: ["HS256"], issuer: ISS, audience: AUD });
    if (!payload.sub) return null;
    return typeof payload.uid === "number" ? { login: payload.sub, id: payload.uid } : { login: payload.sub };
  } catch { return null; }
}

export const opsiCookieSesi = () => ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: TUJUH_HARI });

export function daftarModerator(): string[] {
  return (process.env.MODERATOR_GITHUB_USERS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
}

export function daftarIdModerator(): number[] {
  return (process.env.MODERATOR_GITHUB_IDS ?? "").split(",").map((x) => Number(x.trim())).filter((n) => Number.isInteger(n) && n > 0);
}

/** Diizinkan bila id GitHub ada di MODERATOR_GITHUB_IDS (disarankan: login bisa didaftarkan ulang orang lain) atau login ada di MODERATOR_GITHUB_USERS. */
export function diizinkan(login: string, id?: number): boolean {
  if (id != null && daftarIdModerator().includes(id)) return true;
  return daftarModerator().includes(login.toLowerCase());
}

/** Sesi aktif (cek ulang di setiap server action / route handler). */
export async function ambilSesi(): Promise<Sesi | null> {
  if (bypassAktif()) return { login: "dev" };
  const s = await verifikasiToken((await cookies()).get(COOKIE_SESI)?.value);
  if (!s || !diizinkan(s.login, s.id)) return null;
  return s;
}

export async function wajibSesi(): Promise<Sesi> {
  const s = await ambilSesi();
  if (!s) throw new Error("Tidak diizinkan");
  return s;
}
