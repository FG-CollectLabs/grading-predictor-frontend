import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { blindPref, isBlindStep, queueParams, sanitizeQueue, setBlindPref, shuffledParts } from "./blind";

// collectibles-hq#60 R19, R20. The node environment has no storage: a tiny shim.
function shim() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear() };
}
const g = globalThis as unknown as Record<string, unknown>;
beforeEach(() => { g.localStorage = shim(); g.sessionStorage = shim(); });
afterEach(() => { delete g.localStorage; delete g.sessionStorage; });

describe("blind preference (R19)", () => {
  it("defaults to on", () => expect(blindPref()).toBe(true));
  it("can be switched off and on again", () => {
    setBlindPref(false);
    expect(blindPref()).toBe(false);
    setBlindPref(true);
    expect(blindPref()).toBe(true);
  });
});

describe("isBlindStep", () => {
  it.each([
    [true, "corners", false, true], [true, "edges", false, true],
    [true, "corners", true, false],          // saved: the grade is revealed
    [false, "corners", false, false],        // switched off
    [true, "centering", false, false],       // only corners and edges
  ])("pref=%s step=%s saved=%s -> %s", (pref, step, saved, want) => expect(isBlindStep(pref, step, saved)).toBe(want));
});

describe("sanitizeQueue keeps the grade out of the URL (R19)", () => {
  const search = "?station=corners&state=queued&tier=A&grade=10&grader=PSA&label=pristine&q=Charizard&card_id=7";
  it("only station, state, tier, sort and qk stay", () => {
    const { url } = sanitizeQueue(search);
    const p = new URLSearchParams(url.replace(/^\?/, ""));
    expect([...p.keys()].sort()).toEqual(["qk", "state", "station", "tier"]);
    // the key's value is random base 36 and may contain "10" by chance: look for leaks in the rest
    const shown = url.replace(/qk=[^&]*/, "qk=");
    for (const bad of ["grade", "grader", "label", "q=", "card_id", "10", "PSA", "pristine", "Charizard"]) expect(shown).not.toContain(bad);
  });
  it("queueParams puts the hidden filters back", () => {
    const { url } = sanitizeQueue(search);
    const back = new URLSearchParams(queueParams(url));
    expect(back.get("grade")).toBe("10");
    expect(back.get("grader")).toBe("PSA");
    expect(back.get("label")).toBe("pristine");
    expect(back.get("q")).toBe("Charizard");
    expect(back.get("card_id")).toBe("7");
    expect(back.get("tier")).toBe("A");
  });
  it("a fresh key each time", () => {
    const k = (u: string) => new URLSearchParams(u.replace(/^\?/, "")).get("qk");
    expect(k(sanitizeQueue(search).url)).not.toBe(k(sanitizeQueue(search).url));
  });
  it("nothing hidden: nothing stored, URL unchanged in content", () => {
    const { url, stored } = sanitizeQueue("?station=edges&tier=B");
    expect(stored).toBeUndefined();
    expect(url).toContain("station=edges");
  });
});

describe("shuffledParts (R20)", () => {
  const key = (l: { side: string; part: string }[]) => l.map((x) => `${x.side}.${x.part}`);
  it.each([["corners"], ["edges"]] as const)("%s: a permutation of the 8 side x part tiles", (kind) => {
    const l = shuffledParts(1, kind);
    expect(l).toHaveLength(8);
    expect(new Set(key(l)).size).toBe(8);
    expect(new Set(l.map((x) => x.side))).toEqual(new Set(["front", "back"]));
  });
  it("stable for one seed", () => expect(key(shuffledParts(42, "corners"))).toEqual(key(shuffledParts(42, "corners"))));
  it("different across seeds", () => {
    const orders = new Set([1, 2, 3, 4, 5, 6].map((s) => key(shuffledParts(s, "corners")).join()));
    expect(orders.size).toBeGreaterThan(1);
  });
});
