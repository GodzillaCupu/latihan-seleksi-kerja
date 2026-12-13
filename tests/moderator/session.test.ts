import { SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (k: string) => (jar.has(k) ? { name: k, value: jar.get(k)! } : undefined) }) }));

const SECRET = "x".repeat(40);
const S = () => import("../../apps/moderator/lib/session");

beforeEach(() => {
  jar.clear();
  vi.stubEnv("SESSION_SECRET", SECRET);
  vi.stubEnv("MODERATOR_GITHUB_USERS", "GodzillaCupu, Budi ,, ani");
  vi.stubEnv("MODERATOR_DEV_BYPASS", "");
});
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

describe("daftarModerator", () => {
  it("memangkas spasi, huruf kecil, buang kosong", async () => {
    expect((await S()).daftarModerator()).toEqual(["godzillacupu", "budi", "ani"]);
  });
  it("env kosong/tidak ada -> daftar kosong", async () => {
    vi.stubEnv("MODERATOR_GITHUB_USERS", "");
    expect((await S()).daftarModerator()).toEqual([]);
  });
});

describe("JWT sesi", () => {
  it("tanda tangan lalu verifikasi mengembalikan login", async () => {
    const { buatToken, verifikasiToken } = await S();
    expect(await verifikasiToken(await buatToken("GodzillaCupu"))).toEqual({ login: "GodzillaCupu" });
  });
  it("token kosong / sampah / dipalsukan ditolak", async () => {
    const { buatToken, verifikasiToken } = await S();
    expect(await verifikasiToken(undefined)).toBeNull();
    expect(await verifikasiToken("")).toBeNull();
    expect(await verifikasiToken("a.b.c")).toBeNull();
    const t = await buatToken("budi");
    const [h, p, sig] = t.split(".");
    const palsu = Buffer.from(JSON.stringify({ sub: "admin", exp: 9999999999 })).toString("base64url");
    expect(await verifikasiToken(`${h}.${palsu}.${sig}`)).toBeNull();
  });
  it("token bertanda tangan kunci lain ditolak", async () => {
    const { verifikasiToken } = await S();
    const t = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setIssuer("lsk-moderator").setAudience("lsk-moderator").setSubject("budi").setExpirationTime("1h").sign(new TextEncoder().encode("y".repeat(40)));
    expect(await verifikasiToken(t)).toBeNull();
  });
  it("algoritma none ditolak", async () => {
    const { verifikasiToken } = await S();
    const b = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    expect(await verifikasiToken(`${b({ alg: "none", typ: "JWT" })}.${b({ sub: "budi" })}.`)).toBeNull();
  });
  it("token tanpa sub ditolak", async () => {
    const { verifikasiToken } = await S();
    const t = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(new TextEncoder().encode(SECRET));
    expect(await verifikasiToken(t)).toBeNull();
  });
  it("kedaluwarsa setelah 7 hari", async () => {
    const { buatToken, verifikasiToken } = await S();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const t = await buatToken("budi");
    vi.setSystemTime(new Date("2026-01-07T23:00:00Z"));
    expect(await verifikasiToken(t)).toEqual({ login: "budi" });
    vi.setSystemTime(new Date("2026-01-08T00:00:01Z"));
    expect(await verifikasiToken(t)).toBeNull();
  });
  it("SESSION_SECRET pendek (<32) membuat buatToken melempar", async () => {
    vi.stubEnv("SESSION_SECRET", "pendek");
    await expect((await S()).buatToken("budi")).rejects.toThrow(/SESSION_SECRET/);
  });
  it("verifikasi dengan secret pendek tidak melempar, mengembalikan null", async () => {
    const { buatToken, verifikasiToken } = await S();
    const t = await buatToken("budi");
    vi.stubEnv("SESSION_SECRET", "pendek");
    expect(await verifikasiToken(t)).toBeNull();
  });
});

describe("ambilSesi / allowlist", () => {
  it("login GitHub dicocokkan tanpa peka huruf besar/kecil", async () => {
    const { buatToken, ambilSesi, COOKIE_SESI } = await S();
    jar.set(COOKIE_SESI, await buatToken("GODZILLACUPU"));
    expect(await ambilSesi()).toEqual({ login: "GODZILLACUPU" });
  });
  it("login valid tapi tidak ada di allowlist ditolak (mis. dicabut setelah token terbit)", async () => {
    const { buatToken, ambilSesi, wajibSesi, COOKIE_SESI } = await S();
    jar.set(COOKIE_SESI, await buatToken("orang-lain"));
    expect(await ambilSesi()).toBeNull();
    await expect(wajibSesi()).rejects.toThrow("Tidak diizinkan");
  });
  it("tanpa cookie -> null", async () => {
    expect(await (await S()).ambilSesi()).toBeNull();
  });
  it("allowlist kosong menolak semua", async () => {
    vi.stubEnv("MODERATOR_GITHUB_USERS", "");
    const { buatToken, ambilSesi, COOKIE_SESI } = await S();
    jar.set(COOKIE_SESI, await buatToken("budi"));
    expect(await ambilSesi()).toBeNull();
  });
});

describe("dev bypass", () => {
  it("aktif hanya bila NODE_ENV != production dan flag '1'", async () => {
    const { bypassAktif, ambilSesi } = await S();
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("MODERATOR_DEV_BYPASS", "1");
    expect(bypassAktif()).toBe(true);
    expect(await ambilSesi()).toEqual({ login: "dev" });
  });
  it("ditolak saat NODE_ENV=production walau flag diset", async () => {
    const { bypassAktif, ambilSesi } = await S();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("MODERATOR_DEV_BYPASS", "1");
    expect(bypassAktif()).toBe(false);
    expect(await ambilSesi()).toBeNull();
  });
  it.each(["", "0", "true", "yes", "1 "])("flag %j tidak mengaktifkan bypass", async (v) => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("MODERATOR_DEV_BYPASS", v);
    expect((await S()).bypassAktif()).toBe(false);
  });
});

describe("opsiCookieSesi", () => {
  it("httpOnly, sameSite lax, secure hanya di produksi, 7 hari", async () => {
    const { opsiCookieSesi } = await S();
    vi.stubEnv("NODE_ENV", "production");
    expect(opsiCookieSesi()).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 604800 });
    vi.stubEnv("NODE_ENV", "development");
    expect(opsiCookieSesi().secure).toBe(false);
  });
});
