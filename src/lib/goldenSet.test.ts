import { describe, expect, it } from "vitest";
import { choiceForKey, isNotAvailable, kindRows, nextAfter, stripRects } from "./goldenSet";

// collectibles-hq#172 R2, R5, R6 and the "not available yet" criterion. Contract pinned (see tests.md):
// choiceForKey({key, ctrlKey?, metaKey?, altKey?, target?: {tagName?, isContentEditable?}})
//   -> "confirm" | "fix" | "cant_see" | "toggle_tag" | null
// kindRows(progress) -> [{kind, label, side, confirmed, target, pct (0-100, capped), done}]
// isNotAvailable(errOrProgress) -> boolean
// stripRects(quad, inner, ppmm) -> {strips: {left,right,top,bottom}, corners: {tl,tr,br,bl}}, each {x,y,w,h}
//   in the straightened card (63 x 88 mm, ppmm px per mm): a side strip is the full edge by (border + 3 mm);
//   a corner is an 8 mm square.
// nextAfter(choice) -> "next" (confirm, cant_see) | "editor" (fix)

const ev = (key: string, extra: Record<string, unknown> = {}) => ({ key, ...extra });

describe("choiceForKey (R2)", () => {
  it.each([
    ["1", "confirm"], ["y", "confirm"], ["Y", "confirm"],
    ["2", "fix"], ["f", "fix"],
    ["3", "cant_see"], ["n", "cant_see"],
    ["h", "toggle_tag"],
    ["x", null], ["4", null], ["Enter", null], [" ", null],
  ])("%j -> %j", (key, want) => {
    expect(choiceForKey(ev(key))).toBe(want);
  });

  it.each([["ctrlKey"], ["metaKey"], ["altKey"]])("ignores %s", (mod) => {
    expect(choiceForKey(ev("1", { [mod]: true }))).toBeNull();
    expect(choiceForKey(ev("y", { [mod]: true }))).toBeNull();
  });

  it.each([["INPUT"], ["TEXTAREA"], ["SELECT"]])("ignores keys typed in a %s", (tagName) => {
    expect(choiceForKey(ev("1", { target: { tagName } }))).toBeNull();
    expect(choiceForKey(ev("n", { target: { tagName } }))).toBeNull();
  });

  it("ignores keys typed in an editable element", () => {
    expect(choiceForKey(ev("y", { target: { tagName: "DIV", isContentEditable: true } }))).toBeNull();
  });

  it("works on a plain element", () => {
    expect(choiceForKey(ev("2", { target: { tagName: "BODY" } }))).toBe("fix");
  });
});

describe("nextAfter (R2, R4)", () => {
  it.each([["confirm", "next"], ["cant_see", "next"], ["fix", "editor"]])("%s -> %s", (c, want) => {
    expect(nextAfter(c as "confirm" | "fix" | "cant_see")).toBe(want);
  });
});

describe("kindRows (R6)", () => {
  const progress = {
    available: true,
    kinds: [
      { kind: "template", side: "front", label: "With a template", target: 150, confirmed: 30 },
      { kind: "riftbound", side: "front", label: "Riftbound", target: 150, confirmed: 200 },
      { kind: "back_en", side: "back", label: "Back, English", target: 60, confirmed: 60 },
      { kind: "speckled_holo", side: "front", label: "Speckled or holo", target: 150, confirmed: 0 },
      { kind: "weird", side: "front", label: "Zero target", target: 0, confirmed: 5 },
    ],
  };

  it("gives confirmed / target and a percentage", () => {
    const rows = kindRows(progress as never);
    const t = rows.find((r) => r.kind === "template")!;
    expect(t).toMatchObject({ label: "With a template", confirmed: 30, target: 150, done: false });
    expect(t.pct).toBeCloseTo(20, 5);
  });

  it("caps the percentage at 100 and marks it done", () => {
    const r = kindRows(progress as never).find((x) => x.kind === "riftbound")!;
    expect(r.pct).toBe(100);
    expect(r.done).toBe(true);
  });

  it("is done exactly at target", () => {
    const r = kindRows(progress as never).find((x) => x.kind === "back_en")!;
    expect(r.pct).toBe(100);
    expect(r.done).toBe(true);
  });

  it("shows an untagged kind at 0", () => {
    const r = kindRows(progress as never).find((x) => x.kind === "speckled_holo")!;
    expect(r.pct).toBe(0);
    expect(r.done).toBe(false);
  });

  it("does not divide by a zero target", () => {
    const r = kindRows(progress as never).find((x) => x.kind === "weird")!;
    expect(Number.isFinite(r.pct)).toBe(true);
    expect(r.pct).toBeGreaterThanOrEqual(0);
    expect(r.pct).toBeLessThanOrEqual(100);
  });

  it("keeps every kind, and handles a progress with no kinds", () => {
    expect(kindRows(progress as never)).toHaveLength(5);
    expect(kindRows({ available: true } as never)).toEqual([]);
    expect(kindRows({ available: true, kinds: [] } as never)).toEqual([]);
  });
});

describe("isNotAvailable (older backend or no migration)", () => {
  it.each([
    [{ status: 404, message: "not found" }, true],
    [Object.assign(new Error("not found"), { status: 404 }), true],
    [{ available: false, reason: "migration_missing" }, true],
    [{ available: true, confirmed: 3, kinds: [] }, false],
    [{ available: true, confirmed: 0, test_share: 0, rest: 0, kinds: [] }, false], // empty, not missing
    [Object.assign(new Error("boom"), { status: 500 }), false],
    [Object.assign(new Error("sign in"), { status: 403 }), false],
    [null, false],
  ])("%j -> %s", (x, want) => {
    expect(isNotAvailable(x as never)).toBe(want);
  });
});

describe("stripRects", () => {
  const quad = [[100, 100], [730, 100], [730, 980], [100, 980]];
  const inner = { left: 3, right: 3.5, top: 3, bottom: 4 };
  const r = stripRects(quad, inner, 10);

  it("each side strip is the full edge by (border + 3 mm)", () => {
    expect(r.strips.top).toMatchObject({ x: 0, y: 0, w: 630, h: 60 });
    expect(r.strips.bottom).toMatchObject({ x: 0, y: 880 - 70, w: 630, h: 70 });
    expect(r.strips.left).toMatchObject({ x: 0, y: 0, w: 60, h: 880 });
    expect(r.strips.right).toMatchObject({ x: 630 - 65, y: 0, w: 65, h: 880 });
  });

  it("the four corners are 8 mm squares at the card's corners", () => {
    expect(r.corners.tl).toMatchObject({ x: 0, y: 0, w: 80, h: 80 });
    expect(r.corners.tr).toMatchObject({ x: 550, y: 0, w: 80, h: 80 });
    expect(r.corners.br).toMatchObject({ x: 550, y: 800, w: 80, h: 80 });
    expect(r.corners.bl).toMatchObject({ x: 0, y: 800, w: 80, h: 80 });
  });

  it("scales with px per mm", () => {
    const r2 = stripRects(quad, inner, 20);
    expect(r2.strips.top.w).toBe(1260);
    expect(r2.strips.top.h).toBe(120);
    expect(r2.corners.tl.w).toBe(160);
  });
});
