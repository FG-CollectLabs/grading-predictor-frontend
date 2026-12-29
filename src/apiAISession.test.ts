import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./api";
import { endAISession, startAISession } from "./lib/aiSession";

// collectibles-hq#168 R5. While an AI session is on, every request carries only the AI token (never a
// saved admin token or a build fallback) plus the two label headers; with it off, nothing changes.
// A 403 google_sign_in_required reads as a sign-in message.

function fakeStorage(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

let calls: { url: string; headers: Record<string, string> }[];
function stubFetch(status = 200, body: unknown = { caller: "ai_session", actor: "ai", firebase_enabled: false, firebase: null }) {
  calls = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: { headers?: Record<string, string> }) => {
    calls.push({ url: String(url), headers: init?.headers ?? {} });
    return { ok: status < 400, status, json: async () => body, text: async () => JSON.stringify(body) };
  }));
}

beforeEach(() => vi.stubGlobal("localStorage", fakeStorage({ gp_api_token: "saved-admin-token" })));
afterEach(() => { vi.unstubAllGlobals(); });

describe("bearer while an AI session is on", () => {
  it("sends the AI token and labels, not the saved admin token", async () => {
    stubFetch();
    startAISession({ token: "ai-token-test", model: "sonnet-5", session: "s1" });
    await api.authMe().catch(() => undefined);
    const withAuth = calls.filter((c) => c.headers.Authorization);
    expect(withAuth.length).toBeGreaterThan(0);
    for (const c of withAuth) {
      expect(c.headers.Authorization).toBe("Bearer ai-token-test");
      expect(c.headers["X-AI-Model"]).toBe("sonnet-5");
      expect(c.headers["X-AI-Session"]).toBe("s1");
    }
    expect(JSON.stringify(calls)).not.toContain("saved-admin-token");
  });

  it("after End session, the saved token is used again and no label headers go out", async () => {
    stubFetch();
    startAISession({ token: "ai-token-test", model: "m", session: "s" });
    endAISession();
    await api.authMe().catch(() => undefined);
    const c = calls.find((x) => x.headers.Authorization);
    expect(c?.headers.Authorization).toBe("Bearer saved-admin-token");
    expect(c?.headers["X-AI-Model"]).toBeUndefined();
  });
});

describe("refusals", () => {
  it("403 google_sign_in_required tells the user to sign in with Google", async () => {
    stubFetch(403, { error: "google_sign_in_required", message: "sign in with Google to do this" });
    await expect(api.confirmAILines(5, { side: "front", version: 1, apply: true })).rejects.toThrow(/Sign in with Google/i);
  });
});

describe("new calls exist (R9, R17, R18)", () => {
  it.each(["authMe", "confirmAILines", "aiMarkCandidates", "aiMarkPresets", "postAIMarks", "checkAIToken"])("%s", (name) => {
    expect(typeof (api as unknown as Record<string, unknown>)[name]).toBe("function");
  });
});

// collectibles-hq#265 R11: the token check answers "labels" when the server refuses a blank label.
import { checkAIToken } from "./api";

describe("checkAIToken (R11)", () => {
  it("returns 'labels' on 400 ai_label_missing", async () => {
    stubFetch(400, { error: "ai_label_missing", message: "AI session saves need a model and a run name" });
    expect(await checkAIToken("ai-token-test", "", "")).toBe("labels");
  });
  it("still returns the identity for a good token with labels", async () => {
    stubFetch(200, { caller: "ai_session", actor: "ai", ai: { model: "m", session: "s" } });
    expect(await checkAIToken("ai-token-test", "m", "s")).toMatchObject({ caller: "ai_session" });
  });
  it("401 stays false", async () => {
    stubFetch(401, { error: "unauthorized" });
    expect(await checkAIToken("bad", "m", "s")).toBe(false);
  });
});
