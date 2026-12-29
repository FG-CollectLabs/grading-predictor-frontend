import { describe, expect, it } from "vitest";
import { ISSUES, PARTS, defaultCantJudge, marksIncomplete } from "./conditionGrid";
import { isBlindStep, blindForced } from "./blind";
import { DEFECTS, defectsFor, fmtMM, sizeMM, tileWidthPx, TILE_PX_PER_MM } from "./markGeometry";
import type { ConditionMark } from "../types";

// collectibles-hq#175. Pinned names: defaultCantJudge(kind, tier), marksIncomplete(marks),
// blindForced(aiSession) (see tests.md).

describe("surface kind (R1, R3)", () => {
  it("has one part per side and the five issues", () => {
    expect(PARTS.surface).toEqual(["face"]);
    expect(ISSUES.surface.map(([k]) => k)).toEqual(["scratch", "print_line", "dent", "stain", "other"]);
  });
  it("corners and edges are unchanged", () => {
    expect(PARTS.corners).toHaveLength(4);
    expect(PARTS.edges).toHaveLength(4);
    expect(ISSUES.corners.map(([k]) => k)).toEqual(["whitening", "softening", "ding_bend", "foil_chip"]);
    expect(ISSUES.edges.map(([k]) => k)).toEqual(["whitening", "rough_cut", "dent", "layer_split", "ink"]);
  });
});

describe("surface tile geometry (R2)", () => {
  it("744 px wide at 12 px/mm; r 0.05 is 6.2 mm", () => {
    expect(tileWidthPx("surface", "face")).toBe(744);
    expect(TILE_PX_PER_MM.surface).toBe(12);
    expect(sizeMM(0.05, tileWidthPx("surface", "face"), TILE_PX_PER_MM.surface)).toBeCloseTo(6.2, 5);
    expect(fmtMM(6.2)).toBe("6.20");
  });
  it("corner and edge widths are unchanged", () => {
    expect(tileWidthPx("corners", "top_left")).toBe(238);
    expect(tileWidthPx("edges", "left")).toBe(1404);
    expect(tileWidthPx("edges", "top")).toBe(954);
  });
  it("each surface issue is its own defect, and corners / edges keep theirs", () => {
    for (const i of ["scratch", "print_line", "dent", "stain", "other"]) expect(Object.keys(DEFECTS.surface[i as keyof typeof DEFECTS.surface])).toEqual([i]);
    expect(defectsFor("surface", "scratch")).toEqual([["scratch", expect.any(String)]]);
    expect(defectsFor("corners", "whitening").map(([k]) => k)).toEqual(["nick", "edge_wear", "uneven_cut"]);
  });
});

describe("can't judge preselected on tier C only (R8)", () => {
  it.each([
    ["surface", "C", "too_small"],
    ["surface", "A", undefined], ["surface", "B", undefined],
    ["surface", null, undefined], ["surface", undefined, undefined],   // no outline: no default
    ["corners", "C", undefined], ["edges", "C", undefined],            // only Surface is preselected
  ] as const)("%s tier %s -> %s", (kind, tier, want) => expect(defaultCantJudge(kind, tier ?? null)).toBe(want));
});

describe("marks need confidence, photo and origin on every minor / major finding (R5)", () => {
  const base: ConditionMark = { side: "front", kind: "surface", part: "face", issue: "stain", severity: "minor", x: 0.5, y: 0.5, r: 0.05 };
  const full = { ...base, confidence: "high", photo: 4, origin: "on_card" } as ConditionMark;
  it("complete marks are fine", () => expect(marksIncomplete([full])).toEqual([]));
  it.each([
    ["confidence", { confidence: undefined }], ["photo", { photo: undefined }], ["origin", { origin: undefined }],
    ["all three", { confidence: undefined, photo: undefined, origin: undefined }],
  ])("a minor mark missing %s is incomplete", (_n, over) => expect(marksIncomplete([{ ...full, ...over } as ConditionMark])).toHaveLength(1));
  it("a major mark is held to it too; counts only the incomplete ones", () => {
    expect(marksIncomplete([{ ...base, severity: "major" }, full, { ...full, kind: "corners", part: "top_left", issue: "whitening", origin: undefined }])).toHaveLength(2);
  });
  it("an unsure or none mark needs none of them", () => {
    expect(marksIncomplete([{ ...base, severity: "unsure" }, { ...base, severity: "none" }])).toEqual([]);
  });
});

describe("blind covers Surface; an AI session is always blind (R10)", () => {
  it.each([
    [true, "surface", false, true], [true, "surface", true, false], [false, "surface", false, false],
    [true, "corners", false, true], [true, "edges", false, true], [true, "centering", false, false],
  ])("pref=%s step=%s saved=%s -> %s", (pref, step, saved, want) => expect(isBlindStep(pref, step, saved)).toBe(want));
  it("blindForced: on in an AI session, the person's choice otherwise", () => {
    expect(blindForced(true)).toBe(true);
    expect(blindForced(false)).toBe(false);
  });
});
