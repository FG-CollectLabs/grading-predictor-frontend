import { describe, expect, it } from "vitest";
import { templatePhotoUrl, templateStripUrl } from "../api";
import {
  fixLink,
  gapSums,
  isSizeMismatch,
  navKey,
  navState,
  ratioPair,
  ratioText,
  relearnResultText,
  setByText,
  shouldConfirmBuild,
  sizeCheckText,
  sizeMismatchCount,
} from "./templateView";

// collectibles-hq#226. Contract (spec.md, Changes by repo > grading-predictor-frontend):
//   gapSums({left,right,top,bottom}) -> {lr, tb} to 0.01
//   ratioPair(a, b) -> [52, 48] whole numbers adding to 100; ratioText(a, b) -> "52 / 48"
//   sizeCheckText(sc | undefined) -> {verdict: string, lines: string[]}
//   isSizeMismatch(card) / sizeMismatchCount(cards): a missing size_check is no mismatch
//   navKey({key, target?: {tagName?, isContentEditable?}}) -> "prev" | "next" | null
//   navState(nav | undefined) -> {prevDisabled, nextDisabled, prevLabel, nextLabel}
//   setByText(created_by, actor, ai) -> "person: …" | "AI session: model · session"
//   fixLink(source | null | undefined, cardId) -> {href: string | null, reason: string}
//   shouldConfirmBuild(tpl | null | undefined) -> boolean
//   relearnResultText(result | undefined) -> string
//   templateStripUrl / templatePhotoUrl (api.ts) build the paths authImage loads.

describe("R5 gapSums / ratioPair", () => {
  it("sums the four gaps (3.1 / 2.9 / 4.0 / 3.9)", () => {
    expect(gapSums({ left: 3.1, right: 2.9, top: 4.0, bottom: 3.9 })).toEqual({ lr: 6.0, tb: 7.9 });
  });
  it.each([
    [3.1, 2.9, [52, 48], "52 / 48"],
    [4.0, 3.9, [51, 49], "51 / 49"],
    [3, 3, [50, 50], "50 / 50"],
    [2, 6, [25, 75], "25 / 75"],
  ])("ratio %d : %d", (a, b, pair, text) => {
    expect(ratioPair(a, b)).toEqual(pair);
    expect(ratioText(a, b)).toBe(text);
  });
  it("always adds to 100", () => {
    for (const [a, b] of [[3.33, 3.34], [1.01, 5.99], [2.5, 2.5]]) {
      const [x, y] = ratioPair(a, b);
      expect(x + y).toBe(100);
    }
  });
});

const mismatch = {
  state: "mismatch" as const,
  group: { game: "pokemon", set_code: "s", rarity: "Rare", n: 12 },
  lr: { value: 6.3, median: 6.0, diff: 0.3, off: true },
  tb: { value: 7.9, median: 7.9, diff: 0, off: false },
  tolerance_mm: 0.25,
  min_cards: 5,
};

describe("R8 / R9 sizeCheckText", () => {
  it("absent: not available yet", () => {
    expect(sizeCheckText(undefined).verdict).toMatch(/size check not available yet/i);
  });
  it("mismatch: says so and shows value, median, difference and cards compared", () => {
    const t = sizeCheckText(mismatch);
    expect(t.verdict).toMatch(/size doesn't match/i);
    const all = t.lines.join(" | ");
    for (const s of ["6.30", "6.00", "0.30", "12"]) expect(all).toContain(s);
  });
  it("match: no mismatch wording", () => {
    const t = sizeCheckText({ ...mismatch, state: "match", lr: { value: 6.25, median: 6.0, diff: 0.25, off: false } });
    expect(t.verdict).not.toMatch(/doesn't match/i);
  });
  it("not enough cards", () => {
    const t = sizeCheckText({ state: "not_enough", group: { game: "pokemon", set_code: "s", rarity: "Rare", n: 4 }, tolerance_mm: 0.25, min_cards: 5 });
    expect(t.verdict).toMatch(/not enough cards to compare/i);
  });
  it.each(["not_active", "frame_mode", "no_totals"])("not checked (%s) gives a text", (reason) => {
    expect(sizeCheckText({ state: "not_checked", reason }).verdict.length).toBeGreaterThan(0);
  });
});

describe("R10 sizeMismatchCount", () => {
  const card = (id: number, size_check?: { state: string }) => ({ card_id: id, size_check }) as never;
  it("counts only flagged cards", () => {
    const cards = [card(1, { state: "mismatch" }), card(2, { state: "match" }), card(3, { state: "not_enough" }), card(4)];
    expect(sizeMismatchCount(cards)).toBe(1);
    expect(cards.map(isSizeMismatch)).toEqual([true, false, false, false]);
  });
  it("fields absent from the response: 0, and no throw", () => {
    expect(sizeMismatchCount([card(1), card(2)])).toBe(0);
    expect(sizeMismatchCount([])).toBe(0);
  });
});

describe("R11 navKey", () => {
  it.each([
    [{ key: "ArrowRight" }, "next"],
    [{ key: "ArrowLeft" }, "prev"],
    [{ key: "ArrowUp" }, null],
    [{ key: "a" }, null],
    [{ key: "ArrowRight", target: { tagName: "DIV" } }, "next"],
    [{ key: "ArrowRight", target: { tagName: "INPUT" } }, null],
    [{ key: "ArrowLeft", target: { tagName: "TEXTAREA" } }, null],
    [{ key: "ArrowLeft", target: { tagName: "SELECT" } }, null],
    [{ key: "ArrowRight", target: { tagName: "DIV", isContentEditable: true } }, null],
    [{ key: "ArrowRight", target: null }, "next"],
  ])("%j -> %j", (e, want) => {
    expect(navKey(e as never)).toBe(want);
  });
});

describe("R11 navState", () => {
  it("middle: both enabled", () => {
    const s = navState({ prev: 1, next: 3, index: 2, total: 5 });
    expect(s.prevDisabled).toBe(false);
    expect(s.nextDisabled).toBe(false);
  });
  it("first card: Previous disabled with a visible label", () => {
    const s = navState({ prev: null, next: 3, index: 1, total: 5 });
    expect(s.prevDisabled).toBe(true);
    expect(s.nextDisabled).toBe(false);
    expect(s.prevLabel).toMatch(/first card/i);
  });
  it("last card: Next disabled with a visible label", () => {
    const s = navState({ prev: 1, next: null, index: 5, total: 5 });
    expect(s.nextDisabled).toBe(true);
    expect(s.nextLabel).toMatch(/last card/i);
  });
  it("no nav data: nothing to step to", () => {
    const s = navState(undefined);
    expect(s.prevDisabled && s.nextDisabled).toBe(true);
  });
});

describe("R6 setByText", () => {
  it("a person", () => {
    expect(setByText("user:phil", "person", null)).toMatch(/^person: /);
  });
  it("an AI session", () => {
    expect(setByText("ai_session:sonnet-5:run1", "ai", { model: "sonnet-5", session: "run1" })).toBe("AI session: sonnet-5 · run1");
  });
});

describe("R12 fixLink", () => {
  it("opens the source copy at the front step", () => {
    const f = fixLink({ copy_id: 456 } as never, 7);
    expect(f.href).toBe("/copies/456?station=front&template=7");
  });
  it.each([[null], [undefined]])("no source (%s): no link and a reason", (src) => {
    const f = fixLink(src as never, 7);
    expect(f.href).toBeNull();
    expect(f.reason).toMatch(/source measurement was deleted/i);
  });
});

describe("R13 shouldConfirmBuild", () => {
  it.each([
    [{ mode: "border", status: "active" }, true],
    [{ mode: "border", status: "draft" }, true],
    [{ mode: "frame", status: "active" }, false],
    [null, false],
    [undefined, false],
  ])("%j -> %s", (tpl, want) => {
    expect(shouldConfirmBuild(tpl as never)).toBe(want);
  });
});

describe("R14 / R15 relearnResultText", () => {
  it("nothing sent: nothing said", () => {
    expect(relearnResultText(undefined)).toBe("");
  });
  it("requested", () => {
    expect(relearnResultText({ state: "requested", unseen: [], remeasure_count: 3 } as never)).toMatch(/replaced in a minute or two/i);
  });
  it("lines not seen names each line", () => {
    const t = relearnResultText({ state: "lines_not_seen", unseen: ["top", "left"] } as never);
    expect(t).toMatch(/not replaced/i);
    expect(t).toContain("top, left");
  });
  it("not applicable gives the reason in words", () => {
    expect(relearnResultText({ state: "not_applicable", reason: "not_source_copy", unseen: [] } as never).length).toBeGreaterThan(0);
  });
});

describe("template image paths", () => {
  it("strip: side, copy, m and size", () => {
    const u = templateStripUrl(5, "left", { copy: 9, size: "m" });
    expect(u).toContain("/v1/templates/front/5/strip/left.jpg");
    expect(u).toContain("copy=9");
    expect(u).toContain("size=m");
    expect(templateStripUrl(5, "top", { m: 12 })).toContain("m=12");
    expect(templateStripUrl(5, "bottom")).not.toContain("?");
  });
  it("photo", () => {
    expect(templatePhotoUrl(5)).toContain("/v1/templates/front/5/photo.jpg");
  });
});
