import { describe, expect, it } from "vitest";
import { agreesWithAI, countFlagged, countUnset, fillUnset, initialGrid, saveLabel } from "./conditionGrid";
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
    const mine = review("user:someone", full("corners", "none", { "back.top_left.ding_bend": "unsure" }));
    const g = initialGrid("corners", null, mine);
    expect(cell(g, "back", "top_left", "ding_bend")).toBe("unsure");
    expect(cell(g, "front", "top_left", "whitening")).toBe("none");
    expect(countUnset(g, "corners")).toBe(0);
  });

  it("a person's review wins over the AI's when it has findings for this kind; else the AI's are used", () => {
    const ai = review("ai:test", full("corners", "major"));
    const mine = review("user:someone", full("corners", "none"));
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
    ["unset counts as ok, not flagged", { "front.top_left.whitening": undefined }, 0],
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

describe("saveLabel (R14)", () => {
  it.each([
    ["corners", 0, 0, "Corners are clean → next", null],
    ["edges", 0, 0, "Edges are clean → next", null],
    ["corners", 1, 0, "Save 1 issue → next", null],
    ["corners", 2, 0, "Save 2 issues → next", null],
    ["corners", 0, 3, "Corners are clean → next", "3 rows unchecked, saved as ok"],
    ["corners", 2, 3, "Save 2 issues → next", "3 rows unchecked, saved as ok"],
    ["edges", 0, 1, "Edges are clean → next", "1 row unchecked, saved as ok"],
    ["corners", 0, 32, "Corners are clean → next", "32 rows unchecked, saved as ok"],
  ] as const)("%s flagged=%i unset=%i", (kind, flagged, unset, base, extra) => {
    const label = saveLabel(kind, flagged, unset);
    expect(label).toContain(base);                 // today's text is kept
    if (extra) expect(label).toContain(extra);
    else expect(label).not.toMatch(/unchecked/);
  });
});

describe("fillUnset: unset rows are stored as ok (R14)", () => {
  it("three untouched rows become none, set rows keep their value", () => {
    const f = full("corners", "none", { "front.top_left.whitening": "major" });
    for (const [s, p, i] of [["front", "top_left", "softening"], ["back", "bottom_left", "foil_chip"], ["back", "top_right", "whitening"]] as const)
      delete f[s]!.corners![p][i];
    const g = initialGrid("corners", review("ai:test", f), null);
    expect(countUnset(g, "corners")).toBe(3);
    expect(saveLabel("corners", countFlagged(g, "corners"), countUnset(g, "corners"))).toContain("3 rows unchecked, saved as ok");
    const saved = fillUnset(g, "corners");
    expect(saved.front!.top_left.softening).toBe("none");
    expect(saved.back!.bottom_left.foil_chip).toBe("none");
    expect(saved.back!.top_right.whitening).toBe("none");
    expect(saved.front!.top_left.whitening).toBe("major");
    expect(countUnset(saved, "corners")).toBe(0);
    expect(countUnset(g, "corners")).toBe(3);      // the input isn't mutated
  });
  it("every cell is a Severity after filling, nothing undefined", () => {
    const saved = fillUnset(initialGrid("edges", null, null), "edges");
    for (const side of ["front", "back"] as const)
      for (const p of EDGE_PARTS) for (const i of EDGE_ISSUES) expect(saved[side]![p][i]).toBe("none");
  });
});

describe("agreesWithAI: unset is compared as none, as that's what is saved", () => {
  const ai = review("ai:test", full("corners", "none", { "front.top_left.whitening": "minor" }));
  it("same values agree", () => expect(agreesWithAI(initialGrid("corners", ai, null), ai, "corners")).toBe(true));
  it("an unset row where the AI said none still agrees", () => {
    const f = full("corners", "none", { "front.top_left.whitening": "minor" });
    delete f.back!.corners!.top_left.whitening;
    const g = initialGrid("corners", review("user:x", f), null);
    expect(agreesWithAI(g, ai, "corners")).toBe(true);
  });
  it("an unset row where the AI flagged something differs", () => {
    const f = full("corners", "none");           // the person never set the front top-left row
    const g = initialGrid("corners", review("user:x", f), null);
    expect(agreesWithAI(g, ai, "corners")).toBe(false);
  });
  it("no AI review: never agrees", () => expect(agreesWithAI(initialGrid("corners", null, null), null, "corners")).toBe(false));
});
