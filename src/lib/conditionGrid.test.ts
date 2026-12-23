import { describe, expect, it } from "vitest";
import { agreesWithAI, cleanOf, countFlagged, countUnset, initialGrid, missingMarks, saveLabel, setPartOk, setRows } from "./conditionGrid";
import type { ConditionFindings, ConditionReview, Severity } from "../types";

// R12-R14: unchecked rows must look unchecked. The grid holds Severity | undefined;
// nothing is defaulted to "none" until save.

const CORNER_PARTS = ["top_left", "top_right", "bottom_right", "bottom_left"];
const CORNER_ISSUES = ["whitening", "softening", "ding_bend", "foil_chip"];
const EDGE_PARTS = ["top", "right", "bottom", "left"];
const EDGE_ISSUES = ["whitening", "rough_cut", "dent", "layer_split", "ink"];

function review(by: string, findings: ConditionFindings): ConditionReview {
  return { id: 1, placed_by: by, findings, corners_clean: null, edges_clean: null, photo_ok: true, confidence: 0.8, note: null, created_at: "2026-12-22T00:00:00Z" };
}
// every part/issue of a kind, set to one severity on both sides, then overrides
function full(kind: "corners" | "edges", sev: Severity, over: Record<string, Severity> = {}): ConditionFindings {
  const parts = kind === "corners" ? CORNER_PARTS : EDGE_PARTS, issues = kind === "corners" ? CORNER_ISSUES : EDGE_ISSUES;
  const out: ConditionFindings = {};
  for (const side of ["front", "back"] as const) {
    const g: Record<string, Record<string, Severity>> = {};
    for (const p of parts) { g[p] = {}; for (const i of issues) g[p][i] = over[`${side}.${p}.${i}`] ?? sev; }
    out[side] = { [kind]: g };
  }
  return out;
}
const cell = (g: ReturnType<typeof initialGrid>, side: "front" | "back", p: string, i: string) => g[side]?.[p]?.[i];

describe("initialGrid: nothing is selected until someone or the AI set it (R12, R13)", () => {
  it.each([["corners", 32], ["edges", 40]] as const)("no reviews, %s: every row unset (%i rows)", (kind, rows) => {
    const g = initialGrid(kind, null, null);
    expect(countUnset(g, kind)).toBe(rows);
    expect(countFlagged(g, kind)).toBe(0);
    for (const side of ["front", "back"] as const)
      for (const p of kind === "corners" ? CORNER_PARTS : EDGE_PARTS)
        for (const i of kind === "corners" ? CORNER_ISSUES : EDGE_ISSUES) expect(cell(g, side, p, i)).toBeUndefined();
  });

  it("an AI row at none is set to none (shows ok highlighted); the rest follow the AI", () => {
    const ai = review("ai:test", full("corners", "none", { "front.top_left.whitening": "minor", "back.bottom_right.foil_chip": "major" }));
    const g = initialGrid("corners", ai, null);
    expect(cell(g, "front", "top_right", "softening")).toBe("none");
    expect(cell(g, "front", "top_left", "whitening")).toBe("minor");
    expect(cell(g, "back", "bottom_right", "foil_chip")).toBe("major");
    expect(countUnset(g, "corners")).toBe(0);
    expect(countFlagged(g, "corners")).toBe(2);
  });

  it("an AI review that leaves a row out leaves it unset", () => {
    const f = full("corners", "none");
    delete f.front!.corners!.top_left.whitening;
    const g = initialGrid("corners", review("ai:test", f), null);
    expect(cell(g, "front", "top_left", "whitening")).toBeUndefined();
    expect(countUnset(g, "corners")).toBe(1);
  });

  it("a person's earlier review alone counts as set", () => {
    // level full: a review saved since collectibles-hq#60 (a legacy one's none rows were never checked, R6)
    const mine = { ...review("user:someone", full("corners", "none", { "back.top_left.ding_bend": "unsure" })), level: "full" as const };
    const g = initialGrid("corners", null, mine);
    expect(cell(g, "back", "top_left", "ding_bend")).toBe("unsure");
    expect(cell(g, "front", "top_left", "whitening")).toBe("none");
    expect(countUnset(g, "corners")).toBe(0);
  });

  it("a person's review wins over the AI's when it has findings for this kind; else the AI's are used", () => {
    const ai = review("ai:test", full("corners", "major"));
    const mine = { ...review("user:someone", full("corners", "none")), level: "full" as const };
    expect(cell(initialGrid("corners", ai, mine), "front", "top_left", "whitening")).toBe("none");
    const mineEdgesOnly = review("user:someone", full("edges", "none"));
    expect(cell(initialGrid("corners", ai, mineEdgesOnly), "front", "top_left", "whitening")).toBe("major");
  });

  it("the other kind's findings don't leak in", () => {
    const g = initialGrid("edges", review("ai:test", full("corners", "major")), null);
    expect(countUnset(g, "edges")).toBe(40);
  });
});

describe("counting (R14)", () => {
  it.each([
    ["unset is not flagged", { "front.top_left.whitening": undefined }, 0],
    ["minor and major and unsure are flagged", { "front.top_left.whitening": "minor", "front.top_right.softening": "major", "back.top_left.foil_chip": "unsure" }, 3],
  ] as [string, Record<string, Severity | undefined>, number][])("%s", (_n, over, flagged) => {
    const f = full("corners", "none");
    for (const [k, v] of Object.entries(over)) {
      const [side, p, i] = k.split(".") as ["front" | "back", string, string];
      if (v === undefined) delete f[side]!.corners![p][i]; else f[side]!.corners![p][i] = v;
    }
    const g = initialGrid("corners", review("ai:test", f), null);
    expect(countFlagged(g, "corners")).toBe(flagged);
  });
});

describe("saveLabel: unchecked rows are not saved as ok (R4)", () => {
  it.each([
    ["corners", 0, 0, "Corners are clean → next"],
    ["edges", 0, 0, "Edges are clean → next"],
    ["corners", 1, 0, "Save 1 issue → next"],
    ["corners", 2, 0, "Save 2 issues → next"],
  ] as const)("%s flagged=%i unset=%i: %s", (kind, flagged, unset, label) => {
    expect(saveLabel(kind, flagged, unset)).toBe(label);
  });
  it.each([
    ["corners", 0, 3, "3 rows left unchecked"],
    ["corners", 2, 3, "3 rows left unchecked"],
    ["edges", 0, 1, "1 row left unchecked"],
    ["corners", 0, 32, "32 rows left unchecked"],
  ] as const)("%s flagged=%i unset=%i shows the count", (kind, flagged, unset, extra) => {
    const label = saveLabel(kind, flagged, unset);
    expect(label).toContain(extra);
    expect(label).not.toMatch(/saved as ok/);
  });
  it("with rows unchecked and nothing flagged it does not claim the corners are clean", () => {
    expect(saveLabel("corners", 0, 3)).not.toMatch(/are clean/);
  });
});

describe("an untouched corner stores no findings (R1)", () => {
  it.each([["corners"], ["edges"]] as const)("%s: setRows of an untouched grid is empty", (kind) => {
    const rows = setRows(initialGrid(kind, null, null), kind);
    expect(Object.keys(rows)).toHaveLength(0);
    expect(JSON.stringify(rows)).not.toContain("none");
  });
  it("only the rows that were set are kept; a part with nothing set is left out", () => {
    const f = full("corners", "none");
    for (const p of CORNER_PARTS) for (const i of CORNER_ISSUES) delete f.back!.corners![p][i];
    delete f.front!.corners!.top_right;
    delete f.front!.corners!.bottom_right;
    delete f.front!.corners!.bottom_left;
    for (const i of CORNER_ISSUES.slice(1)) delete f.front!.corners!.top_left[i];
    const rows = setRows(initialGrid("corners", review("ai:test", f), null), "corners");
    expect(rows.back).toBeUndefined();
    expect(rows.front).toEqual({ top_left: { whitening: "none" } });
  });
  it("a row set to minor is kept as minor", () => {
    const g = initialGrid("corners", null, null);
    g.front!.top_left.whitening = "minor";
    expect(setRows(g, "corners")).toEqual({ front: { top_left: { whitening: "minor" } } });
    expect(countUnset(g, "corners")).toBe(31);       // the input isn't mutated
  });
});

describe("setPartOk: the All ok button (R2)", () => {
  it("sets every issue of that one side's part to none, and nothing else", () => {
    const g = setPartOk(initialGrid("corners", null, null), "corners", "front", "top_left");
    for (const i of CORNER_ISSUES) expect(cell(g, "front", "top_left", i)).toBe("none");
    expect(countUnset(g, "corners")).toBe(28);
    expect(cell(g, "back", "top_left", "whitening")).toBeUndefined();
    expect(cell(g, "front", "top_right", "whitening")).toBeUndefined();
  });
  it("edges: all five issues of one part", () => {
    const g = setPartOk(initialGrid("edges", null, null), "edges", "back", "left");
    for (const i of EDGE_ISSUES) expect(cell(g, "back", "left", i)).toBe("none");
    expect(countUnset(g, "edges")).toBe(35);
  });
  it("returns a copy and individual rows can still be set afterwards", () => {
    const g0 = initialGrid("corners", null, null);
    const g = setPartOk(g0, "corners", "front", "top_left");
    expect(countUnset(g0, "corners")).toBe(32);
    g.front!.top_left.whitening = "major";
    expect(countFlagged(g, "corners")).toBe(1);
  });
});

describe("cleanOf matches the backend rule (R3)", () => {
  const all = (kind: "corners" | "edges", over: Record<string, Severity> = {}) => initialGrid(kind, review("user:x", full(kind, "none", over)), null);
  it("nothing set: null", () => expect(cleanOf(initialGrid("corners", null, null), "corners")).toBeNull());
  it("every row checked, none flagged: true", () => {
    expect(cleanOf(all("corners"), "corners")).toBe(true);
    expect(cleanOf(all("edges"), "edges")).toBe(true);
  });
  it.each(["minor", "major", "unsure"] as const)("one row %s: false", (sev) => {
    expect(cleanOf(all("corners", { "front.top_left.whitening": sev }), "corners")).toBe(false);
  });
  it("one row left unset, none flagged: null", () => {
    const f = full("corners", "none");
    delete f.back!.corners!.bottom_left.foil_chip;
    expect(cleanOf(initialGrid("corners", review("user:x", f), null), "corners")).toBeNull();
  });
  it("one row minor and the rest unset: false", () => {
    const g = initialGrid("corners", null, null);
    g.front!.top_left.whitening = "minor";
    expect(cleanOf(g, "corners")).toBe(false);
  });
});

describe("legacy reviews: their none rows were never checked (R6)", () => {
  it("a person review with no level drops none and keeps minor / unsure", () => {
    const mine = review("user:someone", full("corners", "none", { "front.top_left.whitening": "minor", "back.top_right.softening": "unsure" }));
    const g = initialGrid("corners", null, mine);
    expect(cell(g, "front", "top_left", "whitening")).toBe("minor");
    expect(cell(g, "back", "top_right", "softening")).toBe("unsure");
    expect(cell(g, "front", "top_right", "softening")).toBeUndefined();
    expect(countUnset(g, "corners")).toBe(30);
  });
  it("level=legacy behaves the same", () => {
    const mine = { ...review("user:someone", full("corners", "none")), level: "legacy" as const };
    expect(countUnset(initialGrid("corners", null, mine), "corners")).toBe(32);
  });
  it("a full review keeps its none rows", () => {
    const mine = { ...review("user:someone", full("corners", "none")), level: "full" as const };
    expect(countUnset(initialGrid("corners", null, mine), "corners")).toBe(0);
  });
  it("AI none rows still load (the AI reviews are not legacy)", () => {
    expect(countUnset(initialGrid("corners", review("ai:test", full("corners", "none")), null), "corners")).toBe(0);
  });
});

describe("missingMarks: minor / major rows need a circle (R9)", () => {
  const mk = (side: string, part: string, issue: string) => ({ side, kind: "corners", part, issue, x: 0.5, y: 0.5, r: 0.05 });
  it("lists a minor row with no circle; none and unsure need none", () => {
    const g = initialGrid("corners", null, null);
    g.front!.top_left.whitening = "minor";
    g.front!.top_left.softening = "unsure";
    g.front!.top_right.whitening = "none";
    expect(missingMarks(g, [], "corners")).toHaveLength(1);
  });
  it("a circle on the same side, part and issue satisfies it; another part does not", () => {
    const g = initialGrid("corners", null, null);
    g.back!.bottom_left.foil_chip = "major";
    expect(missingMarks(g, [mk("back", "bottom_left", "foil_chip")] as never, "corners")).toHaveLength(0);
    expect(missingMarks(g, [mk("back", "top_left", "foil_chip")] as never, "corners")).toHaveLength(1);
    expect(missingMarks(g, [mk("front", "bottom_left", "foil_chip")] as never, "corners")).toHaveLength(1);
  });
});

describe("agreesWithAI: an unset row is unset, not none (R5)", () => {
  const ai = review("ai:test", full("corners", "none", { "front.top_left.whitening": "minor" }));
  it("same values agree", () => expect(agreesWithAI(initialGrid("corners", ai, null), ai, "corners")).toBe(true));
  it("an unset row where the AI said none differs", () => {
    const f = full("corners", "none", { "front.top_left.whitening": "minor" });
    delete f.back!.corners!.top_left.whitening;
    expect(agreesWithAI(initialGrid("corners", review("user:x", f), null), ai, "corners")).toBe(false);
  });
  it("an unset row where the AI left the row out agrees", () => {
    const f = full("corners", "none", { "front.top_left.whitening": "minor" });
    delete f.back!.corners!.top_left.whitening;
    const aiGap = review("ai:test", f);
    expect(agreesWithAI(initialGrid("corners", review("user:x", f), null), aiGap, "corners")).toBe(true);
  });
  it("an unset row where the AI flagged something differs", () => {
    expect(agreesWithAI(initialGrid("corners", review("user:x", full("corners", "none")), null), ai, "corners")).toBe(false);
  });
  it("no AI review: never agrees", () => expect(agreesWithAI(initialGrid("corners", null, null), null, "corners")).toBe(false));
});
