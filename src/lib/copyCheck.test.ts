import { describe, expect, it } from "vitest";
import { templateOfficialImageUrl } from "../api";
import {
  COPY_CHECK_RESULTS,
  countsText,
  designCenteringView,
  filterRows,
  formatMmById,
  misplacedText,
  mmText,
  normalText,
  parseMmById,
  resultLabel,
  resultTone,
  splitText,
  staleNote,
} from "./copyCheck";

// collectibles-hq#326 (copy check). Contract (spec.md, Changes by repo > grading-predictor-frontend), made
// concrete in tests.md. Plain functions, no React or network:
//   COPY_CHECK_RESULTS: result keys in precedence order
//   resultLabel(key) / resultTone(key) -> string ("tone" is a non-empty colour token per result)
//   splitText(51.23) -> "51.2/48.8"; null/undefined -> a placeholder without "NaN"
//   mmText(3.456) -> "3.46 mm"
//   normalText(axis) with axis = {kind, state, source?, nominal_mm?: [a, b], detail?: {annotations?}}
//   misplacedText(list) / countsText({good_copies, sellers}) / filterRows(rows, keys) / staleNote(row)
//   parseMmById("12=5.2, 14=4.8") -> {ok, value | error}; formatMmById(obj) -> "12=5.2, 14=4.8"
//   designCenteringView(dc | null) -> {plain: {lr, tb}, adjusted: {lr, tb} | null} | null (R18/R19)
//   templateOfficialImageUrl(cardId, size) (api.ts)

describe("results: labels and order (R10)", () => {
  it("lists the six results in precedence order", () => {
    expect(COPY_CHECK_RESULTS).toEqual(["size_mismatch", "not_enough", "unverified", "misplaced", "slightly_off", "verified"]);
  });
  it.each([
    ["size_mismatch", "Size doesn't match"],
    ["not_enough", "Not enough copies"],
    ["unverified", "Unverified"],
    ["misplaced", "Line looks misplaced"],
    ["slightly_off", "Slightly off"],
    ["verified", "Verified by copies"],
  ])("%s reads %s", (key, label) => {
    expect(resultLabel(key)).toBe(label);
    expect(resultTone(key)).toBeTruthy();
  });
  it("never calls a verified result AI validated or approved (R12)", () => {
    expect(resultLabel("verified").toLowerCase()).not.toMatch(/ai|approved|validated/);
  });
});

describe("splitText / mmText (R1, R14)", () => {
  it.each([
    [51.23, "51.2/48.8"],
    [50, "50.0/50.0"],
    [48.04, "48.0/52.0"],
    [55.14, "55.1/44.9"],
  ])("%s -> %s", (v, text) => expect(splitText(v)).toBe(text));
  it("shows a placeholder, not NaN, with no value", () => {
    for (const v of [null, undefined]) expect(splitText(v as never)).not.toMatch(/NaN|undefined|null/);
  });
  it("mm to two decimals", () => expect(mmText(3.456)).toBe("3.46 mm"));
});

describe("normalText (R6, R7, R14)", () => {
  it("even design", () => {
    expect(normalText({ kind: "even", state: "confirmed", source: "even_rule" })).toBe("50/50 (even design)");
  });
  it("unverified waits for Phil", () => {
    expect(normalText({ kind: "uneven", state: "unverified", nominal_mm: [2.1, 3.9] })).toBe("unverified: waiting for Phil");
  });
  it.each([
    ["annotations", { annotations: 3 }, "3 hand-placed"],
    ["official_image", undefined, "official image"],
    ["family", undefined, "layout"],
  ])("confirmed by %s", (source, detail, part) => {
    const t = normalText({ kind: "uneven", state: "confirmed", source, nominal_mm: [2.1, 3.9], detail } as never);
    expect(t).toContain("nominal 2.1/3.9 mm");
    expect(t.toLowerCase()).toContain(part);
  });
});

describe("misplacedText / countsText / staleNote", () => {
  it("names each line", () => {
    expect(misplacedText([{ axis: "tb", text: "top line too low", sure: true }] as never)).toBe("top line too low");
    expect(misplacedText([{ axis: "tb", text: "top line too low, or bottom line too high", sure: false }] as never)).toBe(
      "top line too low, or bottom line too high",
    );
    expect(misplacedText([])).toBe("");
    expect(misplacedText(undefined as never)).toBe("");
  });
  it("counts", () => {
    expect(countsText({ good_copies: 40, sellers: 8 })).toBe("40 copies from 8 sellers");
    expect(countsText({ good_copies: 1, sellers: 1 })).toBe("1 copy from 1 seller");
  });
  it("a stale row says the lines changed (R23)", () => {
    expect(staleNote({ stale: true })).not.toBe("");
    expect(staleNote({ stale: false })).toBe("");
    expect(staleNote({})).toBe("");
  });
});

describe("filterRows (R15, R16)", () => {
  const rows = [
    { card_id: 1, result: "misplaced" },
    { card_id: 2, result: "verified" },
    { card_id: 3, result: "misplaced" },
    { card_id: 4, result: "size_mismatch" },
  ];
  it("no filter keeps every row in the API's order", () => expect(filterRows(rows as never, []).map((r) => r.card_id)).toEqual([1, 2, 3, 4]));
  it("one or several results", () => {
    expect(filterRows(rows as never, ["misplaced"]).map((r) => r.card_id)).toEqual([1, 3]);
    expect(filterRows(rows as never, ["verified", "size_mismatch"]).map((r) => r.card_id)).toEqual([2, 4]);
  });
  it("a row with no copy_check result (backend not deployed) is not dropped by no filter", () => {
    expect(filterRows([{ card_id: 9 }] as never, [])).toHaveLength(1);
  });
});

describe("mm_by_id setting (R13, R20)", () => {
  it("parses", () => {
    expect(parseMmById("12=5.2, 14=4.8")).toEqual({ ok: true, value: { "12": 5.2, "14": 4.8 } });
    expect(parseMmById("")).toEqual({ ok: true, value: {} });
  });
  it("round trips, sorted by id", () => {
    const v = { "14": 4.8, "12": 5.2 };
    expect(formatMmById(v)).toBe("12=5.2, 14=4.8");
    const back = parseMmById(formatMmById(v));
    expect(back).toEqual({ ok: true, value: v });
  });
  it.each(["abc=5", "12", "12=", "12=x", "0=5", "-3=5", "12=0.5", "12=25", "12=5, 12=6", "1.5=5"])("rejects %s", (text) => {
    const r = parseMmById(text);
    expect(r.ok).toBe(false);
    expect((r as { error: string }).error).toBeTruthy();
  });
});

describe("designCenteringView (R18, R19)", () => {
  it("shows both when adjusted is present", () => {
    const v = designCenteringView({ plain: { lr: 53.1, tb: 58 }, adjusted: { lr: 53.1, tb: 51.2 } } as never);
    expect(v?.plain).toEqual({ lr: "53.1/46.9", tb: "58.0/42.0" });
    expect(v?.adjusted).toEqual({ lr: "53.1/46.9", tb: "51.2/48.8" });
  });
  it("hides the adjusted score while normal is unverified", () => {
    const v = designCenteringView({ plain: { lr: 53.1, tb: 58 }, adjusted: null } as never);
    expect(v?.adjusted).toBeNull();
    expect(v?.plain.tb).toBe("58.0/42.0");
  });
  it("hides everything when the call failed or there is no reading", () => {
    expect(designCenteringView(null)).toBeNull();
    expect(designCenteringView({ plain: null, adjusted: null } as never)).toBeNull();
  });
});

describe("api paths (R17)", () => {
  it("the official image with the lines", () => {
    expect(templateOfficialImageUrl(5, "m")).toContain("/v1/templates/front/5/official.jpg");
    expect(templateOfficialImageUrl(5, "m")).toContain("size=m");
  });
});
