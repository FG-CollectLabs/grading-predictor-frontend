import { describe, expect, it } from "vitest";
import { conflictText, defaultEvidence, EVIDENCE_CYCLE, nextEvidence, saveOutcome, sideVersion } from "./centeringSave";

// collectibles-hq#58. Pure logic behind the 4a-5b step editor's safe saves.
// Contract (from the spec): sideVersion(ms, side) -> id | null; saveOutcome(resOrError) ->
// {kind, conflict?, message}; a thrown error carries `status` and `body` (ApiError).

const q = [[0, 0], [1, 0], [1, 1], [0, 1]];
const m = (id: number, status: string, side = "front", outline = true) => ({ id, side, status, outer_quad: outline ? q : null });

// R3: the version is the side's current row: accepted -> proposed -> rejected, with an outline.
describe("sideVersion", () => {
  it.each([
    ["accepted beats a newer proposed", [m(1, "accepted"), m(2, "proposed")], 1],
    ["newest accepted", [m(1, "accepted"), m(3, "accepted")], 3],
    ["proposed when nothing is accepted", [m(1, "superseded"), m(4, "proposed")], 4],
    ["rejected last", [m(1, "superseded"), m(5, "rejected")], 5],
    ["proposed beats rejected", [m(5, "rejected"), m(4, "proposed")], 4],
    ["rows without an outline don't count", [m(7, "accepted", "front", false), m(6, "proposed")], 6],
    ["the other side is ignored", [m(8, "accepted", "back")], null],
    ["none", [], null],
  ])("%s", (_n, ms, want) => {
    expect(sideVersion(ms as never, "front")).toBe(want);
  });
});

const err = (status: number, body: unknown) => Object.assign(new Error(`${status}`), { status, body });
const conflict = { side: "front", loaded_id: 120, current_id: 131, changed: ["outer", "left"], set_by: "ai_assistant", by: "admin_app:Phil", saved_at: "2026-12-22T22:41:07Z" };

// R6: "saved" only when the server says saved === true.
describe("saveOutcome", () => {
  it.each([
    ["saved true", { id: 1, saved: true }, "saved"],
    ["saved false", { id: 1, saved: false, message: "not written" }, "not_saved"],
    ["saved missing", { id: 1, measurements: [] }, "not_saved"],
    ["saved is a string", { id: 1, saved: "true" }, "not_saved"],
    ["409 stale_version", err(409, { error: "stale_version", message: "reload it", conflict }), "conflict"],
    ["500", err(500, { error: "db_error", message: "boom" }), "error"],
    ["network error", new Error("Failed to fetch"), "error"],
  ])("%s", (_n, input, kind) => {
    expect(saveOutcome(input as never).kind).toBe(kind);
  });
  it("carries the conflict and a message", () => {
    const o = saveOutcome(err(409, { error: "stale_version", message: "reload it", conflict }) as never);
    expect(o.conflict?.current_id).toBe(131);
    expect(o.message).toBeTruthy();
  });
  it("a 409 that is not stale_version is an error, not a conflict", () => {
    expect(saveOutcome(err(409, { error: "something_else", message: "x" }) as never).kind).toBe("error");
  });
});

// R4, R5: what changed, who, when.
describe("conflictText", () => {
  it("names who, the AI assistant label and the changed lines", () => {
    const t = conflictText(conflict as never);
    expect(t).toMatch(/Saved meanwhile/);
    expect(t).toMatch(/Phil/);
    expect(t).toMatch(/AI assistant/);
    expect(t).toMatch(/outer edge/);
    expect(t).toMatch(/left line/);
  });
  it("a person's save has no AI label", () => {
    expect(conflictText({ ...conflict, set_by: "me", changed: ["top"] } as never)).not.toMatch(/AI assistant/);
  });
});

// R9: seen by default; the chip cycles calculated -> estimated -> unknown -> seen.
describe("evidence", () => {
  it("cycle", () => {
    expect(EVIDENCE_CYCLE).toEqual(["seen", "calculated", "estimated", "unknown"]);
    expect(nextEvidence("seen")).toBe("calculated");
    expect(nextEvidence("calculated")).toBe("estimated");
    expect(nextEvidence("estimated")).toBe("unknown");
    expect(nextEvidence("unknown")).toBe("seen");
  });
  it.each([
    ["outer", ["outer"]],
    ["inner", ["left", "right", "top", "bottom"]],
  ])("defaultEvidence(%s) is seen for every line of the step", (step, keys) => {
    const d = defaultEvidence(step as never);
    expect(Object.keys(d).sort()).toEqual([...keys].sort());
    expect(Object.values(d).every((v) => v === "seen")).toBe(true);
  });
});
