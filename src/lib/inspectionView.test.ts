import { describe, expect, it } from "vitest";
import type { InspectionFeedback, PhotoInspection } from "../types";
import { circleFor, findingLabel, findingsFor, isKind, measuredText, sheetsFor, tileFor, unreadableFor, VERDICT_LABEL } from "./inspectionView";

const insp: Pick<PhotoInspection, "raw_output" | "measurements" | "tiles"> = {
  raw_output: {
    verdict: "skip", headline: "h", look_at_first: [],
    findings: [
      { side: "back", location: "corner_top_left", type: "flat_cut", severity: "major", confidence: "high", tile_id: "back_corner_close_top_left", box: [0.1, 0.1, 0.3, 0.3] },
      { side: "back", location: "edge_bottom", type: "chip", severity: "minor", confidence: "medium" },
      { side: "front", location: "surface", type: "scratch", severity: "minor", confidence: "low" },
    ],
    unreadable: [{ location: "back_edge_top", why: "glare" }, { location: "back corner bottom-right", why: "glare" }],
  },
  measurements: { sides: { back: { bottom_right: { unreadable: true, why: "glare" }, bottom_left: { unreadable: true, why: "no border" }, top_left: { inward_mm: 0.31, angle_deg: 45, confidence: "normal" } } } },
  tiles: [
    { id: "back_corner_close_top_left", side: "back", kind: "corner_close", position: "top_left", w: 360, h: 360, sheet: "back_corners", x: 0, y: 0 },
    { id: "back_corner_top_left", side: "back", kind: "corner", position: "top_left", w: 360, h: 360, sheet: "back_corners", x: 0, y: 0 },
    { id: "back_edge_bottom_1", side: "back", kind: "edge", position: "bottom_1", w: 945, h: 180, sheet: "back_edges_tb", x: 0, y: 0 },
    { id: "front_edge_top_1", side: "front", kind: "edge", position: "top_1", w: 945, h: 180, sheet: "front_edges_tb", x: 0, y: 0 },
  ],
};

describe("inspection panel", () => {
  it("never says clean", () => {
    expect(Object.values(VERDICT_LABEL).join(" ").toLowerCase()).not.toMatch(/clean|\bok\b|good/);
  });
  it.each([["corner_top_left", "corners", true], ["back edge bottom", "edges", true], ["edge_top", "corners", false], ["surface", "edges", false]] as const)(
    "isKind(%s, %s)", (loc, kind, want) => expect(isKind(loc, kind)).toBe(want));
  it("splits findings by step, keeping their index", () => {
    expect(findingsFor(insp, "corners").map((x) => x.i)).toEqual([0]);
    expect(findingsFor(insp, "edges").map((x) => x.i)).toEqual([1]);
    expect(findingsFor(null, "edges")).toEqual([]);
  });
  it("lists unreadable areas (model and measurement), never as fine", () => {
    expect(unreadableFor(insp, "corners")).toEqual([
      { location: "back corner bottom-right", why: "glare" }, { location: "back corner bottom-left", why: "no border" },
    ]);
    expect(unreadableFor(insp, "edges")).toEqual([{ location: "back edge top", why: "glare" }]);
  });
  it("sheets, back first", () => {
    expect(sheetsFor(insp.tiles, "corners")).toEqual(["back_corners"]);
    expect(sheetsFor(insp.tiles, "edges")).toEqual(["back_edges_tb", "front_edges_tb"]);
  });
  it("tiles for findings", () => {
    const fs = insp.raw_output!.findings;
    expect(tileFor(insp.tiles, fs[0])?.id).toBe("back_corner_close_top_left");
    expect(tileFor(insp.tiles, { ...fs[0], tile_id: undefined })?.id).toBe("back_corner_top_left");
    expect(tileFor(insp.tiles, fs[1])?.id).toBe("back_edge_bottom_1");
    expect(tileFor(insp.tiles, fs[2])).toBeUndefined();
  });
  it("circle", () => {
    const c = circleFor([0.1, 0.1, 0.3, 0.3], { w: 360, h: 360 })!;
    expect(c.cx).toBeCloseTo(72);
    expect(c.r).toBeCloseTo(42);
  });
  it("latest finding label", () => {
    const fb = (id: number, label: string, at: string): InspectionFeedback => ({ id, inspection_id: 3, copy_id: 1, kind: "finding", finding_index: 0, label, created_by: "p", created_at: at });
    expect(findingLabel([fb(1, "right", "2026-12-01"), fb(2, "false_alarm", "2026-12-02")], 3, 0)).toBe("false_alarm");
    expect(findingLabel([], 3, 0)).toBeUndefined();
  });
  it.each([
    [{ inward_mm: 0.31, angle_deg: 45, confidence: "normal" }, "0.31 mm in at 45° (vs peers)"],
    [{ inward_mm: 0.05, angle_deg: 12, confidence: "low" }, "0.05 mm in at 12° (vs an ideal corner: few peers)"],
    [{ unreadable: true, why: "glare" }, "unreadable (glare)"],
    [undefined, ""],
  ])("measuredText %#", (m, want) => expect(measuredText(m)).toBe(want));
});
