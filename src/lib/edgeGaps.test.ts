import { describe, expect, it } from "vitest";
import { gapsOf, keepLines, moveEdgeToGap } from "./edgeGaps";

// collectibles-hq#168 R13, R14. Contract (from the spec), quads are [TL,TR,BR,BL] photo px, card 63 x 88 mm:
// gapsOf(quad, art) -> {left,right,top,bottom} mm from the cut to the art line through the quad's mapping;
// moveEdgeToGap(quad, art, edge, mm) -> new quad whose gap on that edge is mm (+-0.001), art fixed;
// keepLines(oldQuad, oldArt, newQuad) -> {art, inner_mm}.

type Q = number[][];
const rot = (7 * Math.PI) / 180;
function tilted(): Q {
  return [[0, 0], [630, 0], [630, 880], [0, 880]].map(([x, y]) => {
    const xs = x * (1 + 0.00003 * y);
    return [200 + xs * Math.cos(rot) - y * Math.sin(rot), 150 + xs * Math.sin(rot) + y * Math.cos(rot)];
  });
}

// the art line for given gaps, by bilinear-free inverse: use gapsOf's partner via a straight card
function straight(): { quad: Q; art: Q } {
  const quad = [[100, 100], [730, 100], [730, 980], [100, 980]]; // 10 px/mm
  const art = [[130, 130], [700, 130], [700, 950], [130, 950]];  // 3 mm on every side
  return { quad, art };
}

describe("gapsOf", () => {
  it("reads 3 mm on a straight card", () => {
    const { quad, art } = straight();
    const g = gapsOf(quad, art);
    for (const k of ["left", "right", "top", "bottom"] as const) expect(g[k]).toBeCloseTo(3, 2);
  });
});

describe("moveEdgeToGap", () => {
  it.each([
    ["left", 1.2],
    ["right", 4.5],
    ["top", 2.25],
    ["bottom", 0.8],
  ] as const)("typing %s = %f mm moves the corners so the gap reads that", (edge, mm) => {
    const { quad, art } = straight();
    const moved = moveEdgeToGap(quad, art, edge, mm);
    expect(gapsOf(moved, art)[edge]).toBeCloseTo(mm, 3);
    expect(moved).not.toEqual(quad);
  });

  it("works on a tilted card and leaves the art line alone", () => {
    const quad = tilted();
    const art = quad.map(([x, y], i) => [x + (i === 0 || i === 3 ? 31 : -31), y + (i < 2 ? 31 : -31)]);
    const artBefore = JSON.stringify(art);
    const moved = moveEdgeToGap(quad, art, "left", 1.2);
    expect(gapsOf(moved, art).left).toBeCloseTo(1.2, 3);
    expect(JSON.stringify(art)).toBe(artBefore);
  });

  it("only changes the corners of that edge", () => {
    const { quad, art } = straight();
    const moved = moveEdgeToGap(quad, art, "left", 1.2);
    expect(moved[1]).toEqual(quad[1]);
    expect(moved[2]).toEqual(quad[2]);
  });
});

describe("keepLines (R13)", () => {
  it("keeps the art on the same photo pixels after a corner moves on a tilted card", () => {
    const quad = tilted();
    const art = quad.map(([x, y], i) => [x + (i === 0 || i === 3 ? 31 : -31), y + (i < 2 ? 31 : -31)]);
    const moved = quad.map((p) => [...p]);
    moved[2] = [moved[2][0] + 15, moved[2][1] + 6];
    const out = keepLines(quad, art, moved);
    out.art.forEach((p: number[], i: number) => {
      expect(Math.hypot(p[0] - art[i][0], p[1] - art[i][1])).toBeLessThanOrEqual(0.5);
    });
    const g = gapsOf(moved, out.art);
    for (const k of ["left", "right", "top", "bottom"] as const) expect(out.inner_mm[k]).toBeCloseTo(g[k], 2);
  });
});
