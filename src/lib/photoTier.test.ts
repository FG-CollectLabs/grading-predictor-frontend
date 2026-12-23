import { describe, expect, it } from "vitest";
import { cleanText, minVisibleMM, tierOf } from "./photoTier";

// collectibles-hq#60 R15, R16, R18

describe("tierOf", () => {
  it.each([
    [17.6, 17.6, "A"], [12, 12, "B"], [8, 8, "C"],
    [17.6, 8, "C"], [8, 17.6, "C"], [17.6, 12, "B"],
    [15, 15, "A"], [10, 10, "B"], [9.99, 9.99, "C"],
  ])("front %d back %d -> %s", (front, back, tier) => expect(tierOf({ front, back })).toBe(tier));
  it("one side measured takes that side's tier", () => {
    expect(tierOf({ back: 12 })).toBe("B");
    expect(tierOf({ front: 17.6 })).toBe("A");
  });
  it("nothing measured: no tier", () => {
    expect(tierOf({})).toBeNull();
    expect(tierOf({ front: undefined, back: undefined })).toBeNull();
  });
});

describe("minVisibleMM", () => {
  it.each([[17.6, 0.17], [12, 0.25], [8, 0.375]])("%d px/mm -> %d mm", (p, mm) => expect(minVisibleMM(p)).toBeCloseTo(mm, 2));
});

describe("cleanText (R18)", () => {
  it("says what clean means", () => expect(cleanText(0.17)).toBe("clean = nothing larger than 0.17 mm"));
});
