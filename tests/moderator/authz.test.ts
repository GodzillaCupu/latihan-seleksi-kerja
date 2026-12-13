import { SignJWT } from "jose";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (k: string) => (jar.has(k) ? { name: k, value: jar.get(k)! } : undefined) }) }));

const SECRET = "s".repeat(40);
const S = () => import("../../apps/moderator/lib/session");
const P = () => import("../../apps/moderator/proxy");
const req = (path: string, token?: string) => new NextRequest("http://localhost:3101" + path, token ? { headers: { cookie: `lsk_mod=${token}` } } : undefined);
const kunci = () => new TextEncoder().encode(SECRET);

beforeEach(() => {
  jar.clear();
  vi.stubEnv("SESSION_SECRET", SECRET);
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("MODERATOR_DEV_BYPASS", "");
  vi.stubEnv("MODERATOR_GITHUB_USERS", "alice");
  vi.stubEnv("MODERATOR_GITHUB_IDS", "");
});
afterEach(() => vi.unstubAllEnvs());

describe("proxy menegakkan allowlist", () => {
  it("login di allowlist lolos; setelah dicabut langsung ditolak (token sama)", async () => {
    const { buatToken } = await S();
    const { proxy } = await P();
    const t = await buatToken("Alice");
    expect((await proxy(req("/soal", t))).status).toBe(200);
    vi.stubEnv("MODERATOR_GITHUB_USERS", "bob");
    const r = await proxy(req("/soal", t));
    expect(r.status).toBe(307);
    expect((await proxy(req("/api/x", t))).status).toBe(401);
  });
  it("id GitHub di MODERATOR_GITHUB_IDS diterima walau login berubah", async () => {
    const { buatToken } = await S();
    const { proxy } = await P();
    vi.stubEnv("MODERATOR_GITHUB_USERS", "");
    vi.stubEnv("MODERATOR_GITHUB_IDS", "42, 77");
    expect((await proxy(req("/soal", await buatToken("nama-baru", 42)))).status).toBe(200);
    expect((await proxy(req("/soal", await buatToken("nama-baru", 43)))).status).toBe(307);
    expect((await proxy(req("/soal", await buatToken("nama-baru")))).status).toBe(307);
  });
  it("id dicabut dari daftar -> ditolak, walau login lama masih ada di USERS = tetap diterima lewat login", async () => {
    const { buatToken, diizinkan } = await S();
    vi.stubEnv("MODERATOR_GITHUB_IDS", "42");
    expect(diizinkan("x", 42)).toBe(true);
    vi.stubEnv("MODERATOR_GITHUB_IDS", "99");
    expect(diizinkan("x", 42)).toBe(false);
    expect(diizinkan("alice", 42)).toBe(true);
    expect(await buatToken("alice", 42)).toBeTruthy();
  });
  it("IDS berisi sampah (abc, 0, -1, 1.5) diabaikan", async () => {
    const { daftarIdModerator } = await S();
    vi.stubEnv("MODERATOR_GITHUB_IDS", "abc,0,-1,1.5, 7 ,");
    expect(daftarIdModerator()).toEqual([7]);
  });
});

describe("JWT iss/aud", () => {
  it("token HS256 valid tapi tanpa iss/aud 'lsk-moderator' ditolak", async () => {
    const { verifikasiToken } = await S();
    const polos = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject("alice").setExpirationTime("1h").sign(kunci());
    expect(await verifikasiToken(polos)).toBeNull();
    const salah = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setIssuer("lain").setAudience("lsk-moderator").setSubject("alice").setExpirationTime("1h").sign(kunci());
    expect(await verifikasiToken(salah)).toBeNull();
    const aud = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setIssuer("lsk-moderator").setAudience("lain").setSubject("alice").setExpirationTime("1h").sign(kunci());
    expect(await verifikasiToken(aud)).toBeNull();
    const ok = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setIssuer("lsk-moderator").setAudience("lsk-moderator").setSubject("alice").setExpirationTime("1h").sign(kunci());
    expect(await verifikasiToken(ok)).toEqual({ login: "alice" });
  });
  it("id ikut tersimpan di token dan terbaca; uid non-angka diabaikan", async () => {
    const { buatToken, verifikasiToken } = await S();
    expect(await verifikasiToken(await buatToken("alice", 5))).toEqual({ login: "alice", id: 5 });
    const aneh = await new SignJWT({ uid: "5" }).setProtectedHeader({ alg: "HS256" }).setIssuer("lsk-moderator").setAudience("lsk-moderator").setSubject("alice").setExpirationTime("1h").sign(kunci());
    expect(await verifikasiToken(aneh)).toEqual({ login: "alice" });
  });
  it("ambilSesi memakai id: login dicabut tapi id masih terdaftar -> diterima", async () => {
    const { buatToken, ambilSesi, COOKIE_SESI } = await S();
    vi.stubEnv("MODERATOR_GITHUB_USERS", "");
    vi.stubEnv("MODERATOR_GITHUB_IDS", "5");
    jar.set(COOKIE_SESI, await buatToken("apa-saja", 5));
    expect(await ambilSesi()).toMatchObject({ id: 5 });
    vi.stubEnv("MODERATOR_GITHUB_IDS", "6");
    expect(await ambilSesi()).toBeNull();
  });
});
