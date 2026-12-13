import { timingSafeEqual, createHash } from "node:crypto";
import { revalidateTag } from "next/cache";
import { TAG_SOAL } from "@/lib/data";

const hash = (s: string) => createHash("sha256").update(s).digest();

export async function POST(req: Request) {
  const rahasia = process.env.REVALIDATE_SECRET;
  const kiriman = req.headers.get("x-revalidate-secret") ?? "";
  if (!rahasia || !timingSafeEqual(hash(rahasia), hash(kiriman))) {
    return Response.json({ ok: false, pesan: "Tidak diizinkan" }, { status: 401 });
  }
  revalidateTag(TAG_SOAL, { expire: 0 });
  return Response.json({ ok: true });
}
