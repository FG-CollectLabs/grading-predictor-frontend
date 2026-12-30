import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PROFILE_FIELDS } from "./templateProfile";
import { canValidate, keyAction, parseScope, formatScope, progressText, snapLine, statusText, validatedLines } from "./templateWork";

// collectibles-hq#171 (Template work page). Pure logic, no browser, no network.

const cands = [{ n: 1, mm: 2.41, engine: true }, { n: 2, mm: 3.25, engine: false }, { n: 3, mm: 4.05, engine: false }];

describe("snapLine (R5)", () => {
  it.each([
    [3.10, 2], [2.41, 1], [3.54, 2], [3.6, null], [0.5, null], [9, null],
  ])("%d mm -> candidate %s", (mm, n) => {
    const s = snapLine(mm, cands, 0.3);
    expect(s ? s.n : null).toBe(n);
  });
  it("snaps 3.10 to 3.25 mm", () => expect(snapLine(3.1, cands, 0.3)?.mm).toBe(3.25));
  it("no candidates: never invents a line (R6)", () => expect(snapLine(3.1, [], 0.3)).toBeNull());
  it("a tie goes to the lower number", () =>
    expect(snapLine(3.1, [{ n: 1, mm: 3.0, engine: false }, { n: 2, mm: 3.2, engine: false }], 0.3)?.n).toBe(1));
});

describe("progressText (R1)", () => {
  it.each([
    [12, 61, "in this set", "12 of 61 in this set"],
    [1, 5, "in your list", "1 of 5 in your list"],
  ])("%d/%d", (p, t, label, want) => expect(progressText(p, t, label)).toBe(want));
});

describe("scope (R2)", () => {
  it.each([
    ["set:pokemon/sv1", { kind: "set", game: "pokemon", set: "sv1" }],
    ["ids:1,2,3", { kind: "ids", ids: [1, 2, 3] }],
    ["", { kind: "default" }],
  ])("%s", (s, want) => {
    expect(parseScope(s)).toMatchObject(want);
    expect(formatScope(parseScope(s))).toBe(s);
  });
  it.each(["nonsense:1", "ids:", "ids:a,b"])("rejects %s", (s) => expect(parseScope(s)).toBeNull());
});

describe("statusText (R8)", () => {
  it("success reads Saved", () => expect(statusText({ ok: true, action: "save" })).toBe("Saved"));
  it.each([
    ["line_not_on_edge"], ["reason_required"], ["test_failed"], ["family_needs_person"], ["no_edge"], ["held"], ["migration_missing"],
  ])("error %s reads Failed: <plain why>", (code) => {
    const t = statusText({ ok: false, code });
    expect(t.startsWith("Failed: ")).toBe(true);
    expect(t.length).toBeGreaterThan("Failed: ".length + 5);
    expect(t).not.toContain(code); // plain words, not the code
  });
  it("an unknown error still says why", () => expect(statusText({ ok: false, code: "weird", message: "boom" })).toContain("boom"));
});

describe("canValidate (R5, R16)", () => {
  const line = { candidate: 1, mm: 2.41 };
  it("all four sides on candidates and no failed test", () =>
    expect(canValidate({ left: line, right: line, top: line, bottom: line }, undefined)).toBe(true));
  it("a 'no edge here' side blocks validate", () =>
    expect(canValidate({ left: { no_edge: true }, right: line, top: line, bottom: line }, undefined)).toBe(false));
  it("a failed test blocks validate", () =>
    expect(canValidate({ left: line, right: line, top: line, bottom: line }, { passed: false })).toBe(false));
  it("not yet run is not a block", () =>
    expect(canValidate({ left: line, right: line, top: line, bottom: line }, null)).toBe(true));
});

describe("keyAction (R7)", () => {
  it.each([
    ["2", "left", { type: "pick", side: "left", n: 2 }],
    ["s", "left", { type: "save" }],
    ["v", "top", { type: "validate" }],
    ["n", "top", { type: "next" }],
  ])("%s on %s", (k, side, want) => expect(keyAction(k, side)).toMatchObject(want));
  it("other keys do nothing", () => expect(keyAction("x", "left")).toBeNull());
});

describe("validatedLines (R14)", () => {
  it("AI and person validation are two separate lines", () => {
    const l = validatedLines({ version: { ai_validation: { by: "ai_session:m:s", at: "2026-12-01T00:00:00Z" }, approved: null } } as never);
    expect(l.ai).toMatch(/^AI validated/);
    expect(l.person).toMatch(/not checked/);
    expect(l.person).not.toMatch(/^AI/);
  });
  it("nothing recorded reads not checked, never clean", () => {
    const l = validatedLines({ version: null } as never);
    expect(l.ai).toMatch(/not checked/);
    expect(l.person).toMatch(/not checked/);
  });
});

// R7: every profile field has a labelled control with id profile-<field> in the page source.
describe("TemplateWork page source (R7, R8, R9)", () => {
  const src = (() => {
    try { return readFileSync("src/pages/TemplateWork.tsx", "utf8"); } catch { return ""; }
  })();
  it("the page exists", () => expect(src.length).toBeGreaterThan(0));
  it("profile controls are bound by id", () => {
    expect(src).toMatch(/profile-\$\{/); // id={`profile-${f.key}`} over PROFILE_FIELDS
    expect(src).toContain("PROFILE_FIELDS");
    expect(PROFILE_FIELDS.length).toBeGreaterThan(0);
    expect(src).toMatch(/htmlFor=/);
  });
  it.each(["work-next", "work-save", "work-validate", "work-send", "work-send-reason", "work-skip", "work-status",
    "work-howto", "work-other-copy", "work-scope-set", "work-scope-ids"])("has id %s", (id) => expect(src).toContain(id));
  it("status is a role=status line", () => expect(src).toMatch(/role="status"/));
  it("calls go through api.ts, not fetch", () => expect(src).not.toMatch(/\bfetch\(/));
});
