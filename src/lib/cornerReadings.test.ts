import { describe, expect, it } from "vitest";
import { formatSide } from "./cornerReadings";
import type { CornerReadingSide } from "../types";

// R10: the Corners step's per-corner readings. A missing / empty side gives null,
// so nothing is rendered when the route is absent or returns {}.

const found = (name: string, rms: number, radius: number) => ({ name, found: true, roundness_rms_mm: rms, radius_mm: radius, arc_radius_mm: 2.97, arc: 0.9, flags: [] as string[] });

const side: CornerReadingSide = {
  corners: [
    found("top_left", 0.031, 2.95),
    found("top_right", 0.044, 3.01),
    { name: "bottom_right", found: false, arc: 0.2, arc_radius_mm: 2.5, flags: ["no_arc"] },
    found("bottom_left", 0.02, 2.99),
  ],
  worst: { name: "top_right", roundness_rms_mm: 0.044 },
  not_found: 1,
  photo: { width_px: 1200, height_px: 1600, px_per_mm: 14.2, engine_px_per_mm: 14.2, tile_px_per_mm: 34, tile_upsample: 2.39 },
};

describe("formatSide: nothing to show", () => {
  it.each([
    ["undefined", undefined],
    ["an empty object", {}],
    ["no corners", { corners: [] }],
  ] as [string, CornerReadingSide | undefined][])("%s -> null", (_n, s) => {
    expect(formatSide(s)).toBeNull();
  });
});

describe("formatSide: three found and one not (R8/R10)", () => {
  const out = formatSide(side)!;
  it("one row per corner, in order", () => {
    expect(out.rows.map((r) => r.label)).toEqual(["top left", "top right", "bottom right", "bottom left"]);
  });
  it("found corners show value and radius", () => {
    expect(out.rows[0].text).toContain("0.031 mm");
    expect(out.rows[0].text).toContain("r 2.95 mm");
    expect(out.rows[3].text).toContain("0.02");
  });
  it("only the worst found corner is marked", () => {
    expect(out.rows.map((r) => r.worst)).toEqual([false, true, false, false]);
  });
  it("the not-found corner is shown as not found, not as a value", () => {
    expect(out.rows[2].notFound).toBe(true);
    expect(out.rows[2].text).toContain("not found");
    expect(out.rows[2].text).not.toMatch(/\d\.\d+ mm/);
    expect(out.rows.filter((r) => r.notFound)).toHaveLength(1);
    expect(out.rows[2].worst).toBe(false);
  });
  it("footer: the photo's real px/mm and the tile's upsampling", () => {
    expect(out.footer).toContain("14.2 px/mm");
    expect(out.footer).toContain("34 px/mm");
    expect(out.footer).toContain("2.4×");
  });
});

describe("formatSide: edge cases", () => {
  it("no found corner: nothing marked worst", () => {
    const s: CornerReadingSide = { corners: side.corners!.map((c) => ({ ...c, found: false, roundness_rms_mm: undefined })), worst: null, not_found: 4, photo: side.photo };
    const out = formatSide(s)!;
    expect(out.rows.every((r) => r.notFound && !r.worst)).toBe(true);
  });
  it("below 6 px/mm: says the corners were not read", () => {
    const s: CornerReadingSide = { ...side, photo: { px_per_mm: 4.5, engine_px_per_mm: null, tile_px_per_mm: 34, tile_upsample: 7.6 } };
    expect(formatSide(s)!.footer).toContain("below 6 px/mm");
  });
  it("a missing photo block still renders the corners", () => {
    const out = formatSide({ ...side, photo: undefined })!;
    expect(out.rows).toHaveLength(4);
  });
});
