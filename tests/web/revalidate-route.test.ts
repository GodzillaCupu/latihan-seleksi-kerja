import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const revalidateTag = vi.fn();
vi.mock("next/cache", () => ({ unstable_cache: <T>(fn: T) => fn, revalidateTag: (...a: unknown[]) => revalidateTag(...a) }));

const post = (secret?: string) => new Request("http://localhost/api/revalidate", { method: "POST", headers: secret === undefined ? {} : { "x-revalidate-secret": secret } });
const route = () => import("../../apps/web/app/api/revalidate/route");

beforeEach(() => { revalidateTag.mockClear(); vi.stubEnv("REVALIDATE_SECRET", "s3cret-value"); });
afterEach(() => vi.unstubAllEnvs());

describe("POST /api/revalidate", () => {
  it("rahasia benar -> 200 dan tag 'soal' direvalidasi", async () => {
    const r = await (await route()).POST(post("s3cret-value"));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true });
    expect(revalidateTag).toHaveBeenCalledWith("soal", { expire: 0 });
  });
  it.each([[undefined], [""], ["salah"], ["S3CRET-VALUE"]])("rahasia %j -> 401", async (h) => {
    const r = await (await route()).POST(post(h));
    expect(r.status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
  it("REVALIDATE_SECRET tidak diset -> selalu 401 (termasuk header kosong)", async () => {
    vi.stubEnv("REVALIDATE_SECRET", "");
    expect((await (await route()).POST(post(""))).status).toBe(401);
    expect((await (await route()).POST(post("apa-saja"))).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
  it("hanya mengekspor POST (GET tidak ada)", async () => {
    expect(Object.keys(await route()).sort()).toEqual(["POST"]);
  });
});
