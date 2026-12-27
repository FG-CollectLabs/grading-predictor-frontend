import { describe, expect, it } from "vitest";
import { conflictText, defaultEdgeSaveMode, saveOutcome, saveStatusText } from "./centeringSave";

// collectibles-hq#168 R11, R14, R4. Contract (from the spec):
// defaultEdgeSaveMode(row) -> "keep" if any inner line's set_by isn't "engine", else "remeasure";
// saveStatusText(outcome) -> "Saved" | "Failed: <why>"; conflictText names an AI actor.

const er = (by: Record<string, string>) =>
  Object.fromEntries(Object.entries(by).map(([k, v]) => [k, { set_by: v, evidence: "seen" }]));

describe("defaultEdgeSaveMode (R11)", () => {
  it.each([
    ["engine-set lines", { outer: "engine", left: "engine", right: "engine", top: "engine", bottom: "engine" }, "remeasure"],
    ["a person set one line", { outer: "engine", left: "me", right: "engine", top: "engine", bottom: "engine" }, "keep"],
    ["the AI set the lines", { outer: "ai_assistant", left: "ai_assistant", right: "ai_assistant", top: "ai_assistant", bottom: "ai_assistant" }, "keep"],
    ["the outer edge alone isn't an inner line", { outer: "me", left: "engine", right: "engine", top: "engine", bottom: "engine" }, "remeasure"],
  ])("%s", (_n, by, want) => {
    expect(defaultEdgeSaveMode({ edge_review: er(by) } as never)).toBe(want);
  });

  it("no edge_review at all: the lines are the engine's", () => {
    expect(defaultEdgeSaveMode({ edge_review: null } as never)).toBe("remeasure");
  });
});

describe("saveStatusText (R14)", () => {
  it("says Saved", () => {
    expect(saveStatusText({ kind: "saved", message: "" })).toBe("Saved");
  });
  it.each([
    [{ kind: "not_saved", message: "not written" }, "Failed: not written"],
    [{ kind: "error", message: "boom" }, "Failed: boom"],
  ])("%j", (o, want) => {
    expect(saveStatusText(o as never)).toBe(want);
  });
});

describe("conflictText with an AI actor (R4)", () => {
  const c = { side: "front", loaded_id: 1, current_id: 2, changed: ["outer"], set_by: "ai_assistant", by: "ai_session:sonnet-5:s1",
    saved_at: "2026-12-22T22:41:07Z", actor: "ai", ai: { model: "sonnet-5", session: "s1" } };
  it("reads AI (model, session)", () => {
    expect(conflictText(c as never)).toContain("AI (sonnet-5, s1)");
  });
  it("still reads for an old conflict without actor", () => {
    const { actor: _a, ai: _b, ...old } = c;
    expect(conflictText({ ...old, set_by: "me", by: "admin_app:Phil" } as never)).toContain("Phil");
  });
  it("saveOutcome still returns a conflict for 409 stale_version", () => {
    const e = Object.assign(new Error("409"), { status: 409, body: { error: "stale_version", message: "", conflict: c } });
    expect(saveOutcome(e).kind).toBe("conflict");
  });
});
