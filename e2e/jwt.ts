import { createHmac } from "node:crypto";

const b64 = (o: object | Buffer) => Buffer.from(o instanceof Buffer ? o : JSON.stringify(o)).toString("base64url");

/** JWT HS256 minimal (tanpa dependensi ESM) untuk membuat cookie sesi moderator di tes. */
export function tandatangani(sub: string, secret: string, { iat = Math.floor(Date.now() / 1000), exp = iat + 3600 }: { iat?: number; exp?: number } = {}): string {
  const isi = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub, iat, exp, iss: "lsk-moderator", aud: "lsk-moderator" })}`;
  return `${isi}.${createHmac("sha256", secret).update(isi).digest("base64url")}`;
}
