import { describe, expect, it } from "vitest";
import developerSrc from "../pages/Developer.tsx?raw";
import type { BandAxis, CenteringBand, CenteringBandsResponse } from "../types";
import { LEVEL, bandLevels, bandTitle, bandTone, formatShift } from "./CenteringBands";

// Riftbound reference lines and provisional centering bands
// (backend docs/changes/2026-12-17-do-we-have-a-consensus-on-how-the-refere).
// A Riftbound card's back axes are null and its front level is
// "riftbound_provisional"; the panel must survive both.

const rbFront: CenteringBand = {
  ok_max: 52.5, noticed_max: 55, level: "riftbound_provisional", label: "provisional, front only",
  n: 5200, n_top: 1400, ok_max_shift_mm: 0.18, noticed_max_shift_mm: 0.35,
};
const pk = (level: CenteringBand["level"], n: number): CenteringBand => ({ ok_max: 53, noticed_max: 55, level, label: level, n, n_top: 40 });

// the response shape a Riftbound card comes back in (type-checked by the build)
export const sample: CenteringBandsResponse = {
  as_of: "2026-12-17T00:00:00Z",
  computed_at: "2026-12-17T00:00:00Z",
  targets: { psa_10: "PSA 10", cgc_10_or_better: "CGC 10 or better", cgc_pristine: "CGC Pristine 10" },
  cards: {
    "9001": {
      card_id: 9001, market_display_key: "riftbound-zz-9001", game: "riftbound", provisional: true,
      reference_frame: {
        line: "centre of the gold frame line",
        nominal_mm: { left: 3.52, right: 3.52, top: 3.56, bottom: 5.39 },
        outer_edge_mm: { left: 3.31, right: 3.32, top: 3.34, bottom: 5.19 },
        ratio_rule: "…",
      },
      bands: { psa_10: { front_lr: rbFront, front_tb: { ...rbFront, noticed_max_shift_mm: 0.36 }, back_lr: null, back_tb: null } },
    },
    "9002": { card_id: 9002, market_display_key: null, game: "riftbound", provisional: true, reference_frame: null, bands: {} },
    "3": { card_id: 3, market_display_key: null, game: "pokemon", provisional: false, bands: {} },
  },
  defaults: {},
  notes: [],
};

describe("LEVEL (R3 level label)", () => {
  it("labels the Riftbound provisional level", () => {
    expect(LEVEL.riftbound_provisional).toBe("provisional (Riftbound)");
  });
  it.each([
    ["card", "this card"], ["set_rarity", "set + rarity"], ["set", "set"], ["era", "era"], ["all", "all copies"],
  ] as const)("keeps the Pokémon label for %s", (level, label) => {
    expect(LEVEL[level]).toBe(label);
  });
});

describe("bandTone / bandTitle with null back axes (R3)", () => {
  it.each([
    [52, "back_lr", "text-emerald-300"],
    [70, "back_tb", "text-amber-300"],
    [80, "back_lr", "text-red-300"],
  ] as [number, BandAxis, string][])("a null band falls back to the fixed bands: %s on %s", (left, axis, tone) => {
    expect(bandTone(left, null, axis)).toBe(tone);
  });
  it("titles a null band as the fixed bands", () => {
    expect(bandTitle(null, "back_lr")).toContain("fixed bands");
  });
  it("names the Riftbound level in the title", () => {
    expect(bandTitle(rbFront, "front_lr")).toContain("provisional (Riftbound)");
    expect(bandTitle(rbFront, "front_lr")).not.toContain("undefined");
  });
  it("colors with the Riftbound front band", () => {
    expect(bandTone(52, rbFront, "front_lr")).toBe("text-emerald-300");
    expect(bandTone(46, rbFront, "front_lr")).toBe("text-amber-300");
    expect(bandTone(56, rbFront, "front_lr")).toBe("text-red-300");
  });
});

describe("bandLevels (the panel's 'from' column, non-null axes only)", () => {
  it.each([
    ["Riftbound: back axes null", { front_lr: rbFront, front_tb: rbFront, back_lr: null, back_tb: null }, ["provisional (Riftbound) (n=5200)"]],
    ["Pokémon: mixed levels, deduplicated", { front_lr: pk("card", 400), front_tb: pk("card", 400), back_lr: pk("set", 900), back_tb: pk("set", 900) }, ["this card (n=400)", "set (n=900)"]],
    ["all null", { front_lr: null, front_tb: null, back_lr: null, back_tb: null }, []],
  ] as [string, Record<BandAxis, CenteringBand | null>, string[]][])("%s", (_name, b, want) => {
    expect(bandLevels(b)).toEqual(want);
  });
});

describe("formatShift (*_shift_mm)", () => {
  it.each([
    [0.35, "0.35"],
    [0.18, "0.18"],
    [0.36, "0.36"],
  ])("shows %s mm", (mm, text) => {
    expect(formatShift(mm)).toContain(text);
    expect(formatShift(mm)).toContain("mm");
  });
  it.each([[undefined], [null]])("shows nothing without a shift (%s)", (mm) => {
    expect(formatShift(mm)).toBe("");
  });
});

// R6: the Developer tab's Riftbound reference lines section
describe("Developer tab: Riftbound reference lines (R6)", () => {
  const i = developerSrc.indexOf('title="Riftbound reference lines"');
  const sec = i < 0 ? "" : developerSrc.slice(i, developerSrc.indexOf("<Section", i + 1) > 0 ? developerSrc.indexOf("<Section", i + 1) : undefined);
  it("has the section", () => {
    expect(i).toBeGreaterThan(-1);
  });
  it.each([
    "gold", "3.52", "3.56", "5.39", "3.31", "3.32", "3.34", "5.19", "7.04", "7.12", "50/50", "64/36", "55/45",
    "provisional", "reference_frame", "ok_max_shift_mm", "noticed_max_shift_mm", "riftbound_provisional", "null",
  ])("mentions %s", (text) => {
    expect(sec).toContain(text);
  });
  it("says the deeper bottom is by design and the limits are front only", () => {
    expect(sec.toLowerCase()).toContain("by design");
    expect(sec.toLowerCase()).toMatch(/front[ -]only/);
  });
});
