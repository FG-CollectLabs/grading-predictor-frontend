import { describe, expect, it } from "vitest";
import { fmtRange, fmtRate, verdictLabel } from "./defects";
import { reasonCandidateText, showReasonPicker } from "./reason";

// collectibles-hq#175 R13, R16, R17. Pinned names (see tests.md):
//   defects.ts: verdictLabel(verdict), fmtRate(rate), fmtRange(low, high)
//   reason.ts:  reasonCandidateText(candidate), showReasonPicker({ grade_is_9, revealed })

describe("verdict labels (R17)", () => {
  it.each([
    ["explains_9", "Explains a 9"], ["no_difference", "No difference seen"],
    ["too_few", "Too few to tell"], ["not_reviewed", "Not reviewed yet"],
  ])("%s -> %s", (v, label) => expect(verdictLabel(v)).toBe(label));
});

describe("rate and range formatting (R16)", () => {
  it.each([[0.4, "40%"], [0.1, "10%"], [0, "0%"], [1, "100%"], [3 / 7, "43%"]])("rate %s -> %s", (r, s) => expect(fmtRate(r)).toBe(s));
  it("a range", () => expect(fmtRange(0.3094, 0.498)).toBe("31%–50%"));
  it("no copies reviewed: a dash, never NaN", () => {
    expect(fmtRate(null)).toBe("–");
    expect(fmtRange(null, null)).toBe("–");
  });
});

describe("reason picker (R13)", () => {
  it("lists a finding with side, kind, issue, part and size", () =>
    expect(reasonCandidateText({ review_id: 1, side: "front", kind: "surface", part: "face", issue: "scratch", size_mm: 2.4 }))
      .toBe("front · surface · scratch · face · 2.4 mm"));
  it("underscores read as spaces", () =>
    expect(reasonCandidateText({ review_id: 1, side: "back", kind: "corners", part: "top_left", issue: "ding_bend", size_mm: 0.35 }))
      .toBe("back · corners · ding bend · top left · 0.35 mm"));
  it.each([
    [true, true, true],
    [false, true, false],     // graded other than 9: no picker
    [true, false, false],     // not revealed yet: nothing
    [false, false, false],
  ])("grade_is_9=%s revealed=%s -> %s", (g9, rev, want) => expect(showReasonPicker({ grade_is_9: g9, revealed: rev })).toBe(want));
});
