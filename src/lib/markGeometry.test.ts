import { describe, expect, it } from "vitest";
import { DEFECTS, fmtMM, rFromDrag, sizeMM, TILE_PX_PER_MM } from "./markGeometry";

// collectibles-hq#60 R10, R11: a circle's size in mm is its diameter, and does
// not depend on how big the tile is drawn.

describe("tile scales (R11)", () => {
  it("corner tiles are 34 px/mm, edge strips 18, the surface tile 12 (#175)", () => expect(TILE_PX_PER_MM).toEqual({ corners: 34, edges: 18, surface: 12 }));
});

describe("a 0.2 mm circle reads 0.2 mm at any zoom (R10, R11)", () => {
  // natural tile width in px, px/mm; display widths from small to large
  it.each([
    ["corner tile", 238, 34],
    ["top edge strip", 954, 18],
    ["side edge strip", 1404, 18],
  ])("%s", (_n, naturalW, ppmm) => {
    for (const displayW of [160, 420, 900]) {
      const pxDiameter = (0.2 * displayW * ppmm) / naturalW;     // what the person drags out, on screen
      const centre = { x: 100, y: 100 };
      const r = rFromDrag(centre, { x: centre.x + pxDiameter / 2, y: centre.y }, displayW);
      expect(Math.abs(sizeMM(r, naturalW, ppmm) - 0.2)).toBeLessThan(0.05);
    }
  });
});

describe("sizeMM is the diameter (R11)", () => {
  it.each([
    [0.05, 238, 34, 0.7],
    [0.1, 954, 18, 10.6],
    [0.5, 238, 34, 7],
  ])("r=%d on %d px at %d px/mm = %d mm", (r, w, ppmm, mm) => expect(sizeMM(r, w, ppmm)).toBeCloseTo(mm, 1));
});

describe("rFromDrag", () => {
  it("is a fraction of the displayed width, from the centre", () => {
    expect(rFromDrag({ x: 0, y: 0 }, { x: 30, y: 40 }, 500)).toBeCloseTo(0.1, 5);
  });
});

describe("fmtMM", () => {
  it.each([[0.42, "0.42"], [1.5, "1.50"], [0.056, "0.056"]])("%d -> %s", (v, s) => expect(fmtMM(v)).toBe(s));
});

describe("DEFECTS (R12)", () => {
  it("corner whitening splits three ways, edge whitening two", () => {
    expect(Object.keys(DEFECTS.corners.whitening).sort()).toEqual(["edge_wear", "nick", "uneven_cut"]);
    expect(Object.keys(DEFECTS.edges.whitening).sort()).toEqual(["edge_wear", "nick"]);
  });
  it.each([
    ["corners", "softening", "soft"], ["corners", "ding_bend", "ding"], ["corners", "foil_chip", "foil_chip"],
    ["edges", "rough_cut", "rough_cut"], ["edges", "dent", "dent"], ["edges", "layer_split", "layer_split"], ["edges", "ink", "ink"],
  ] as const)("%s %s -> %s", (kind, issue, defect) => {
    expect(Object.keys((DEFECTS as never as Record<string, Record<string, Record<string, string>>>)[kind][issue])).toEqual([defect]);
  });
});
