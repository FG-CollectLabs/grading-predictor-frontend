import { describe, expect, it } from "vitest";
import { cornerPx, cornerSides, pxToMM, startLines, stripPx } from "./templateWork";

// collectibles-hq#171 R3: where the page draws a line on a strip or corner, and back from a drag.
const g = { ppmm: 16, before: 2, depth: 10, corner: 8 };

describe("strip geometry", () => {
  it.each([
    ["left", 3, 80], ["top", 3, 80], ["right", 3, 112], ["bottom", 3, 112],
  ] as const)("%s %d mm -> %d px", (side, mm, px) => expect(stripPx(side, mm, g)).toBe(px));
  it.each(["left", "right", "top", "bottom"] as const)("%s: a drag maps back to the same mm", (side) =>
    expect(pxToMM(side, stripPx(side, 3.25, g), g)).toBe(3.25));
  it("corners show their two sides", () => {
    expect(cornerSides("top_left")).toEqual(["left", "top"]);
    expect(cornerSides("bottom_right")).toEqual(["right", "bottom"]);
    expect(cornerPx("bottom_right", "right", 3, g)).toBe(80);
    expect(cornerPx("top_left", "left", 3, g)).toBe(80);
  });
  it("a side without a proposed line starts as no edge", () =>
    expect(startLines({ proposed: { left: { n: 1, mm: 2.4, engine: true } } })).toMatchObject({ left: { candidate: 1, mm: 2.4 }, right: { no_edge: true } }));
});
