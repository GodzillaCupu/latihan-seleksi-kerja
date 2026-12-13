import { NextResponse } from "next/server";
import { COOKIE_SESI } from "@/lib/session";
import { baseUrl } from "@/lib/url";

export async function POST(req: Request) {
  const res = NextResponse.redirect(new URL("/login", baseUrl(req)), 303);
  res.cookies.delete(COOKIE_SESI);
  return res;
}
