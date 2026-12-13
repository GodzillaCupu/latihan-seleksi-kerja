import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { revalidateWeb } from "../../apps/moderator/lib/revalidate";
import { baseUrl } from "../../apps/moderator/lib/url";

beforeEach(() => { vi.stubEnv("WEB_REVALIDATE_URL", "http://web.test/api/revalidate"); vi.stubEnv("REVALIDATE_SECRET", "rahasia"); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("revalidateWeb", () => {
  it("belum dikonfigurasi -> true tanpa fetch", async () => {
    vi.stubEnv("WEB_REVALIDATE_URL", "");
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    expect(await revalidateWeb()).toBe(true);
    expect(f).not.toHaveBeenCalled();
  });
  it("mengirim POST dengan header rahasia", async () => {
    const f = vi.fn().mockResolvedValue({ ok: true }); vi.stubGlobal("fetch", f);
    expect(await revalidateWeb()).toBe(true);
    expect(f).toHaveBeenCalledWith("http://web.test/api/revalidate", expect.objectContaining({ method: "POST", headers: { "x-revalidate-secret": "rahasia" } }));
  });
  it("respons 401 -> false", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    expect(await revalidateWeb()).toBe(false);
  });
  it("jaringan gagal -> false, tidak melempar", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    expect(await revalidateWeb()).toBe(false);
  });
});

describe("baseUrl", () => {
  it("memakai MODERATOR_BASE_URL bila ada, selain itu origin request", () => {
    vi.stubEnv("MODERATOR_BASE_URL", "");
    expect(baseUrl(new Request("http://a.test:3001/x?y=1"))).toBe("http://a.test:3001");
    vi.stubEnv("MODERATOR_BASE_URL", "https://mod.example");
    expect(baseUrl(new Request("http://a.test/x"))).toBe("https://mod.example");
  });
});
