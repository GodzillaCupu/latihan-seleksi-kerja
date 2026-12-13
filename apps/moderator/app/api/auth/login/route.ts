import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { COOKIE_STATE } from "@/lib/session";
import { baseUrl } from "@/lib/url";

export async function GET(req: Request) {
  const id = process.env.GITHUB_CLIENT_ID;
  if (!id) return NextResponse.redirect(new URL("/login?galat=konfigurasi", baseUrl(req)));
  const state = randomBytes(24).toString("hex");
  const u = new URL("https://github.com/login/oauth/authorize");
  u.searchParams.set("client_id", id);
  u.searchParams.set("redirect_uri", new URL("/api/auth/callback", baseUrl(req)).toString());
  u.searchParams.set("scope", "read:user");
  u.searchParams.set("state", state);
  const res = NextResponse.redirect(u);
  res.cookies.set(COOKIE_STATE, state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/auth", maxAge: 600 });
  return res;
}
