import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { actorText, aiHeaders, cleanLabel, endAISession, getAISession, startAISession } from "./aiSession";

// collectibles-hq#168 R2, R4, R5. Contract (from the spec):
// getAISession() -> {token, model, session} | null (localStorage "gp_ai_session");
// startAISession({token, model, session}); endAISession(); cleanLabel(s) mirrors the server;
// aiHeaders() -> {"X-AI-Model","X-AI-Session"} while a session is on, else {};
// actorText(actor, ai, fallbackBy) -> "AI (model, session)" | "Engine" | the person | the old reading.

function fakeStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

beforeEach(() => vi.stubGlobal("localStorage", fakeStorage()));
afterEach(() => vi.unstubAllGlobals());

describe("cleanLabel (same rule as the server)", () => {
  it.each([
    ["sonnet-5", "sonnet-5"],
    ["  run 1  ", "run 1"],
    ["a:b", "ab"],
    ["x".repeat(200), "x".repeat(60)],
    ["", "unknown"],
    ["   ", "unknown"],
    ["mo<del>$", "model"],
    ["a.b_c-d e", "a.b_c-d e"],
  ])("%j -> %j", (raw, want) => {
    expect(cleanLabel(raw)).toBe(want);
  });
});

describe("AI session storage", () => {
  it("is off until started", () => {
    expect(getAISession()).toBeNull();
    expect(aiHeaders()).toEqual({});
  });

  it("start stores the token with cleaned labels; headers follow", () => {
    startAISession({ token: "tok-test", model: "son:net", session: "s1" });
    expect(getAISession()).toEqual({ token: "tok-test", model: "sonnet", session: "s1" });
    expect(aiHeaders()).toEqual({ "X-AI-Model": "sonnet", "X-AI-Session": "s1" });
  });

  it("end removes the token and the headers", () => {
    startAISession({ token: "tok-test", model: "m", session: "s" });
    endAISession();
    expect(getAISession()).toBeNull();
    expect(aiHeaders()).toEqual({});
    expect(localStorage.getItem("gp_ai_session")).toBeNull();
  });
});

describe("actorText (R4)", () => {
  it.each([
    ["ai", { model: "sonnet-5", session: "s1" }, "ai_assistant", "AI (sonnet-5, s1)"],
    ["engine", undefined, "engine", "Engine"],
    ["person", undefined, "user:admin", "admin"],
    ["unknown", undefined, "admin_app:Phil", "Phil"],
  ])("%s", (actor, ai, by, want) => {
    expect(actorText(actor, ai, by)).toBe(want);
  });

  it("keeps the old reading when the backend sends no actor", () => {
    expect(actorText(undefined, undefined, "user:Phil")).toBe("Phil");
    expect(actorText(undefined, undefined, "")).not.toMatch(/AI \(/);
  });
});
