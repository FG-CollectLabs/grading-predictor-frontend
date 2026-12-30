import { describe, expect, it } from "vitest";
import { formatSuggestion, groupPicks, latestMarks, markProgress } from "./photoCheck";

// Acceptance tests for collectibles-hq#299 (check photos by script): the dry-run page's logic, R15-R17.
// Contract (from the spec; the shapes are the API's JSON):
// groupPicks(picks) -> Record<group, pick[]> keeping each group's order; groups are the pick's `group`
//   ("good" | "usable" | "poor" | "without_both_sides" | "not_checked") and "tcgben21" for picks drawn_for "seller".
// latestMarks(marks) -> the newest mark (highest id) per copy_id + part.
// markProgress(picks) -> {marked, total}: a pick is marked once any of its marks.front/back/pair is set.
// formatSuggestion(s) -> the panel's line, from {key, current, suggested, rests_on}.

const pick = (copy_id: number, group: string, drawn_for: "result" | "seller" = "result", marks: Record<string, unknown> = {}) => ({
  copy_id, group, drawn_for, card_name: "Test card", photos: {}, check: { result: group, reasons: [] }, marks,
});

describe("groupPicks (R15)", () => {
  it("splits picks into their groups, seller picks into tcgben21, order kept", () => {
    const g = groupPicks([pick(1, "good"), pick(2, "poor"), pick(3, "good"), pick(4, "poor", "seller"), pick(5, "without_both_sides")]);
    expect(g.good.map((p) => p.copy_id)).toEqual([1, 3]);
    expect(g.poor.map((p) => p.copy_id)).toEqual([2]);
    expect(g.without_both_sides.map((p) => p.copy_id)).toEqual([5]);
    expect(g.tcgben21.map((p) => p.copy_id)).toEqual([4]);
  });
  it("gives an empty list for a group with nothing", () => {
    expect(groupPicks([]).good ?? []).toEqual([]);
  });
});

describe("latestMarks (R16: append-only, the newest counts)", () => {
  it("keeps the highest id per copy and part", () => {
    const out = latestMarks([
      { id: 1, copy_id: 7, part: "front", verdict: "right" },
      { id: 4, copy_id: 7, part: "front", verdict: "wrong", should_be: "poor" },
      { id: 2, copy_id: 7, part: "back", verdict: "right" },
      { id: 3, copy_id: 8, part: "front", verdict: "right" },
    ]);
    expect(out).toHaveLength(3);
    const f7 = out.find((m) => m.copy_id === 7 && m.part === "front");
    expect(f7).toMatchObject({ id: 4, verdict: "wrong", should_be: "poor" });
  });
});

describe("markProgress", () => {
  it.each([
    [[], 0, 0],
    [[pick(1, "good"), pick(2, "good")], 0, 2],
    [[pick(1, "good", "result", { front: { verdict: "right" } }), pick(2, "good")], 1, 2],
    [[pick(1, "good", "result", { pair: { verdict: "wrong" } }), pick(2, "good", "result", { back: { verdict: "right" } })], 2, 2],
  ])("%#", (picks, marked, total) => {
    expect(markProgress(picks as never)).toEqual({ marked, total });
  });
});

describe("formatSuggestion (R17: numbers and how many marks they rest on)", () => {
  it("says the card-size cut-off and the marks behind it", () => {
    expect(formatSuggestion({ key: "photo_check.ppmm_poor", current: 7, suggested: 7.8, rests_on: 64 })).toBe(
      "Card size poor below: 7 → 7.8 px/mm, from 64 marks",
    );
  });
  it("names the rest of the cut-offs by what they are", () => {
    expect(formatSuggestion({ key: "photo_check.tilt_poor_deg", current: 12, suggested: 14, rests_on: 11 })).toMatch(/tilt/i);
    expect(formatSuggestion({ key: "photo_check.glare_poor_share", current: 0.15, suggested: 0.2, rests_on: 20 })).toMatch(/glare/i);
  });
  it("says one mark in the singular", () => {
    expect(formatSuggestion({ key: "photo_check.ppmm_poor", current: 7, suggested: 7.5, rests_on: 1 })).toMatch(/from 1 mark$/);
  });
});
