import { describe, expect, it } from "vitest";
import {
  TABS,
  canBulkSelect,
  checkpointText,
  gapText,
  keyAction,
  moveFocus,
  rateText,
  rejectOutcomeText,
  slotText,
  toggleSelect,
} from "./templateApproval";

// Acceptance tests for collectibles-hq#170 (Templates > To approve), written before the build.
// Contract from the spec: src/lib/templateApproval.ts exports TABS, keyAction(key, {dialogOpen, inInput}),
// moveFocus(index, delta, length), canBulkSelect(row), toggleSelect(selected: Set<number> of card ids, row) -> Set,
// slotText(slot), gapText(mm|null), checkpointText(cp|null), rejectOutcomeText(dry), rateText(row).

const none = { dialogOpen: false, inInput: false };

describe("TABS (R1)", () => {
  it("has the five tabs in order, keyed 1-5", () => {
    expect(TABS.map((t) => t.id)).toEqual(["first_of_layout", "ai_live", "spot_checks", "failed", "approved"]);
    expect(TABS.map((t) => t.key)).toEqual(["1", "2", "3", "4", "5"]);
    expect(TABS.map((t) => t.label)).toEqual([
      "First of a layout", "AI-made and live", "Random spot checks", "Failed checks", "Approved",
    ]);
  });
});

describe("keyAction (R6)", () => {
  it("maps the action keys, case-insensitively, to four different actions", () => {
    const a = keyAction("a", none), e = keyAction("e", none), r = keyAction("r", none), n = keyAction("n", none);
    for (const x of [a, e, r, n]) expect(x).toBeTruthy();
    expect(new Set([a, e, r, n]).size).toBe(4);
    expect(keyAction("A", none)).toEqual(a);
    expect(keyAction("E", none)).toEqual(e);
    expect(keyAction("R", none)).toEqual(r);
    expect(keyAction("N", none)).toEqual(n);
  });
  it("ArrowRight is Next too", () => {
    expect(keyAction("ArrowRight", none)).toEqual(keyAction("n", none));
  });
  it("J/K and the arrows move between rows", () => {
    expect(keyAction("j", none)).toEqual(keyAction("ArrowDown", none));
    expect(keyAction("k", none)).toEqual(keyAction("ArrowUp", none));
    expect(keyAction("j", none)).toBeTruthy();
    expect(keyAction("j", none)).not.toEqual(keyAction("k", none));
  });
  it.each(["1", "2", "3", "4", "5"])("%s switches tabs", (k) => {
    expect(keyAction(k, none)).toBeTruthy();
  });
  it("the five tab keys are five different actions", () => {
    expect(new Set(["1", "2", "3", "4", "5"].map((k) => JSON.stringify(keyAction(k, none)))).size).toBe(5);
  });
  it("S selects and ? opens help", () => {
    expect(keyAction("s", none)).toBeTruthy();
    expect(keyAction("?", none)).toBeTruthy();
    expect(keyAction("s", none)).not.toEqual(keyAction("?", none));
  });
  it("an unknown key does nothing", () => {
    expect(keyAction("x", none)).toBeNull();
    expect(keyAction("F5", none)).toBeNull();
  });
  it("in a dialog: Enter confirms, Escape cancels, row keys are ignored", () => {
    const d = { dialogOpen: true, inInput: false };
    expect(keyAction("Enter", d)).toBeTruthy();
    expect(keyAction("Escape", d)).toBeTruthy();
    expect(keyAction("Enter", d)).not.toEqual(keyAction("Escape", d));
    for (const k of ["a", "e", "r", "n", "j", "k", "s", "1", "ArrowRight"]) expect(keyAction(k, d)).toBeNull();
  });
  it("Enter and Escape do nothing outside a dialog", () => {
    expect(keyAction("Enter", none)).toBeNull();
  });
  it("typing in an input (the reason box) never triggers an action, but Escape can still cancel", () => {
    const i = { dialogOpen: true, inInput: true };
    for (const k of ["a", "e", "r", "n", "j", "k", "s", "1", "?"]) expect(keyAction(k, i)).toBeNull();
    expect(keyAction("Escape", i)).toBeTruthy();
    const i2 = { dialogOpen: false, inInput: true };
    for (const k of ["a", "r", "n", "1"]) expect(keyAction(k, i2)).toBeNull();
  });
});

describe("moveFocus (R6)", () => {
  it.each([
    [0, 1, 5, 1],
    [4, 1, 5, 4], // stays on the last row
    [0, -1, 5, 0], // stays on the first row
    [3, -1, 5, 2],
    [0, 1, 0, 0], // empty list
    [0, 1, 1, 0],
  ])("moveFocus(%i, %i, %i) = %i", (i, d, len, want) => {
    expect(moveFocus(i, d, len)).toBe(want);
  });
});

describe("bulk select (R11, R20)", () => {
  it.each([
    ["family approved, not approved by Phil", { family_approved: true, approved_by_phil: null }, true],
    ["family not approved", { family_approved: false, approved_by_phil: null }, false],
    ["already approved by Phil", { family_approved: true, approved_by_phil: { by: "user:x", at: "2026-12-01T00:00:00Z" } }, false],
    ["older backend (field missing)", {}, false],
  ] as const)("canBulkSelect: %s", (_n, row, want) => {
    expect(canBulkSelect(row as never)).toBe(want);
  });

  it("toggleSelect adds, removes and refuses the 51st", () => {
    const ok = { card_id: 1, family_approved: true, approved_by_phil: null };
    let sel = toggleSelect(new Set<number>(), ok as never);
    expect([...sel]).toEqual([1]);
    sel = toggleSelect(sel, ok as never);
    expect(sel.size).toBe(0);
    let full = new Set<number>();
    for (let i = 1; i <= 50; i++) full = toggleSelect(full, { card_id: i, family_approved: true, approved_by_phil: null } as never);
    expect(full.size).toBe(50);
    const over = toggleSelect(full, { card_id: 51, family_approved: true, approved_by_phil: null } as never);
    expect(over.size).toBe(50);
    expect(over.has(51)).toBe(false);
    // removing still works at 50
    expect(toggleSelect(full, { card_id: 7, family_approved: true, approved_by_phil: null } as never).size).toBe(49);
  });
  it("toggleSelect refuses a row in an unapproved family", () => {
    const bad = { card_id: 9, family_approved: false, approved_by_phil: null };
    expect(toggleSelect(new Set<number>(), bad as never).size).toBe(0);
  });
});

describe("slotText (R4, R17)", () => {
  it("never reads a missing result as passed", () => {
    expect(slotText({ copy_id: null, result: "not_run" } as never)).toBe("not run");
    expect(slotText({ result: "not_run" } as never)).not.toMatch(/passed/i);
  });
  it.each([
    [{ copy_id: 1, result: "passed" }, /^passed/i],
    [{ copy_id: 1, result: "unusable", error: "blurry" }, /not usable/i],
  ])("%j", (slot, re) => {
    expect(slotText(slot as never)).toMatch(re);
  });
  it("failed says what failed", () => {
    expect(slotText({ copy_id: 1, result: "failed", failed: ["line_off_edge"] } as never)).toMatch(/failed.*line_off_edge/i);
  });
});

describe("gapText (R4, R17)", () => {
  it("null/undefined is 'not checked', never 0", () => {
    expect(gapText(null)).toBe("not checked");
    expect(gapText(undefined as never)).toBe("not checked");
    expect(gapText(null)).not.toMatch(/0/);
  });
  it("a measured gap shows mm; a real 0 is a number", () => {
    expect(gapText(2.1)).toContain("2.1");
    expect(gapText(2.1)).toContain("mm");
    expect(gapText(0)).toMatch(/^0/);
  });
});

describe("checkpointText (R5, R17)", () => {
  it("null is 'not checked'", () => {
    expect(checkpointText(null)).toBe("not checked");
    expect(checkpointText(undefined as never)).toBe("not checked");
  });
  it("shows who and when", () => {
    const t = checkpointText({ by: "user:person@example.com", at: "2026-12-26T10:00:00Z", actor: "person" } as never);
    expect(t).toContain("person@example.com");
    expect(t).toContain("2026");
    expect(t).not.toBe("not checked");
  });
});

describe("rejectOutcomeText (R9)", () => {
  it("says which will happen", () => {
    expect(rejectOutcomeText({ outcome: "previous_back", previous_version: 2 } as never)).toMatch(/version 2 comes back/i);
    expect(rejectOutcomeText({ outcome: "needs_template" } as never)).toMatch(/needs a template/i);
    expect(rejectOutcomeText({ outcome: "not_live" } as never)).toMatch(/not live.*nothing is re-measured/i);
  });
});

describe("rateText (R15)", () => {
  it("no answers is not 0%", () => {
    const t = rateText({ family_id: 2, answered: 0, disagreed: 0, rate: null } as never);
    expect(t).toBe("no answers");
  });
  it("shows 1 of 4 as 25%", () => {
    const t = rateText({ family_id: 1, answered: 4, disagreed: 1, rate: 0.25 } as never);
    expect(t).toContain("25%");
    expect(t).toContain("1 of 4");
  });
});
