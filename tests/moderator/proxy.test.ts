import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "../../apps/moderator/proxy";
import { buatToken } from "../../apps/moderator/lib/session";

const req = (path: string, cookie?: string) => new NextRequest("http://localhost:3101" + path, cookie ? { headers: { cookie } } : undefined);

beforeEach(() => {
  vi.stubEnv("SESSION_SECRET", "z".repeat(40));
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("MODERATOR_DEV_BYPASS", "");
  vi.stubEnv("MODERATOR_GITHUB_USERS", "budi");
  vi.stubEnv("MODERATOR_GITHUB_IDS", "42");
});
afterEach(() => vi.unstubAllEnvs());

describe("proxy penjaga moderator", () => {
  it("halaman tanpa sesi dialihkan ke /login", async () => {
    const r = await proxy(req("/soal"));
    expect(r.status).toBe(307);
    expect(new URL(r.headers.get("location")!).pathname).toBe("/login");
  });
  it("API tanpa sesi -> 401 JSON", async () => {
    const r = await proxy(req("/api/apa-saja"));
    expect(r.status).toBe(401);
    expect(await r.json()).toMatchObject({ ok: false });
  });
  it("/login dan /api/auth/* dilewatkan", async () => {
    for (const p of ["/login", "/api/auth/login", "/api/auth/callback"]) {
      const r = await proxy(req(p));
      expect(r.headers.get("location")).toBeNull();
      expect(r.status).toBe(200);
    }
  });
  it("cookie sesi valid dilewatkan; cookie sampah dialihkan", async () => {
    const t = await buatToken("budi");
    expect((await proxy(req("/soal", `lsk_mod=${t}`))).status).toBe(200);
    // moderator yang dicabut dari allowlist: halaman dialihkan, API 401; id numerik tetap sah walau login diganti
    vi.stubEnv("MODERATOR_GITHUB_USERS", "lain");
    expect((await proxy(req("/soal", `lsk_mod=${t}`))).status).toBe(307);
    expect((await proxy(req("/api/x", `lsk_mod=${t}`))).status).toBe(401);
    expect((await proxy(req("/soal", `lsk_mod=${await buatToken("nama-baru", 42)}`))).status).toBe(200);
    vi.stubEnv("MODERATOR_GITHUB_USERS", "budi");
    expect((await proxy(req("/soal", `lsk_mod=${t}x`))).status).toBe(307);
  });
  it("bypass dev melewatkan semuanya, tapi tidak di produksi", async () => {
    vi.stubEnv("MODERATOR_DEV_BYPASS", "1");
    expect((await proxy(req("/soal"))).status).toBe(200);
    vi.stubEnv("NODE_ENV", "production");
    expect((await proxy(req("/soal"))).status).toBe(307);
  });
  it("prefiks mirip '/api/authx' tidak ikut dilewatkan", async () => {
    expect((await proxy(req("/api/authx"))).status).toBe(401);
  });
});
