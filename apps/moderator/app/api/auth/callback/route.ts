import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { COOKIE_SESI, COOKIE_STATE, buatToken, diizinkan, opsiCookieSesi } from "@/lib/session";
import { baseUrl } from "@/lib/url";

const h = (s: string) => createHash("sha256").update(s).digest();

export async function GET(req: Request) {
  const base = baseUrl(req);
  const galat = (k: string) => {
    const r = NextResponse.redirect(new URL(`/login?galat=${k}`, base));
    r.cookies.delete({ name: COOKIE_STATE, path: "/api/auth" });
    return r;
  };
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state") ?? "";
  const cookieState = /(?:^|;\s*)lsk_oauth_state=([^;]+)/.exec(req.headers.get("cookie") ?? "")?.[1] ?? "";
  if (!code || !cookieState || !timingSafeEqual(h(state), h(cookieState))) return galat("state");
  try {
    const tr = await fetch("https://github.com/login/oauth/access_token", {
      signal: AbortSignal.timeout(10_000),
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: process.env.GITHUB_CLIENT_ID, client_secret: process.env.GITHUB_CLIENT_SECRET, code, redirect_uri: new URL("/api/auth/callback", base).toString() }),
    });
    const tj = (await tr.json()) as { access_token?: string };
    if (!tj.access_token) return galat("token");
    const ur = await fetch("https://api.github.com/user", { signal: AbortSignal.timeout(10_000), headers: { Authorization: `Bearer ${tj.access_token}`, Accept: "application/vnd.github+json", "User-Agent": "latihan-seleksi-kerja" } });
    const user = (await ur.json()) as { login?: string; id?: number };
    if (!user.login) return galat("token");
    if (!diizinkan(user.login, user.id)) return galat("ditolak");
    const res = NextResponse.redirect(new URL("/", base));
    res.cookies.set(COOKIE_SESI, await buatToken(user.login, typeof user.id === "number" ? user.id : undefined), opsiCookieSesi());
    res.cookies.delete({ name: COOKIE_STATE, path: "/api/auth" });
    return res;
  } catch {
    return galat("gagal");
  }
}
