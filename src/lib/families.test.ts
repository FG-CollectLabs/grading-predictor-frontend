import { describe, expect, it } from "vitest";
import {
  canSaveFamily, dryRunMissing, dryRunQuery, dryRunSaveBody, familyReadError, familySaveError,
  fitText, missingText, mm, mmDiff, offFamilyQuery, rowStateText, saveConfirmText,
} from "./families";
import type { FamilyDryRun } from "../types";

// collectibles-hq#291: Templates > Families. Contract: spec.md, src/lib/families.ts.

const parse = (q: string) => new URLSearchParams(q);
const entries = (q: string) => Array.from(parse(q).entries());

describe("offFamilyQuery (R2, R3, R11)", () => {
  it.each([
    ["default game", { game: "" }, [["game", "pokemon"]]],
    ["riftbound", { game: "riftbound" }, [["game", "riftbound"]]],
    ["set trimmed", { game: "pokemon", set: "  Base Set " }, [["game", "pokemon"], ["set", "Base Set"]]],
    ["blank set left out", { game: "pokemon", set: "   " }, [["game", "pokemon"]]],
    ["undefined set left out", { game: "pokemon" }, [["game", "pokemon"]]],
    ["all true", { game: "pokemon", all: true }, [["game", "pokemon"], ["all", "1"]]],
    ["all false", { game: "pokemon", all: false }, [["game", "pokemon"]]],
    ["set and all", { game: "riftbound", set: "Origins", all: true }, [["game", "riftbound"], ["set", "Origins"], ["all", "1"]]],
  ])("R3 %s", (_n, f, want) => {
    expect(entries(offFamilyQuery(f))).toEqual(want);
  });
  it("R2 encodes spaces (no raw space or ampersand inside a value)", () => {
    const q = offFamilyQuery({ game: "pokemon", set: "A & B Set" });
    expect(q).not.toContain(" ");
    expect(q.split("&")).toHaveLength(2);
    expect(parse(q).get("set")).toBe("A & B Set");
  });
});

describe("dryRunQuery (R5, R11)", () => {
  it.each([
    ["required only", { game: "pokemon", set: "Base Set", name: "Wide" }, [["game", "pokemon"], ["set", "Base Set"], ["name", "Wide"]]],
    ["trimmed", { game: "pokemon", set: " Base Set ", name: " Wide " }, [["game", "pokemon"], ["set", "Base Set"], ["name", "Wide"]]],
    ["blank game", { game: "", set: "S", name: "N" }, [["game", "pokemon"], ["set", "S"], ["name", "N"]]],
    ["blank optionals left out", { game: "pokemon", set: "S", name: "N", rarity: "  ", cardName: "" }, [["game", "pokemon"], ["set", "S"], ["name", "N"]]],
    ["optionals present", { game: "riftbound", set: "S", name: "N", rarity: " Rare ", cardName: " Pika " }, [["game", "riftbound"], ["set", "S"], ["name", "N"], ["rarity", "Rare"], ["card_name", "Pika"]]],
  ])("%s", (_n, f, want) => {
    expect(entries(dryRunQuery(f))).toEqual(want);
  });
  it("encodes & and spaces", () => {
    const q = dryRunQuery({ game: "pokemon", set: "A&B C", name: "x y" });
    expect(q.split("&")).toHaveLength(3);
    expect(parse(q).get("set")).toBe("A&B C");
    expect(parse(q).get("name")).toBe("x y");
  });
});

describe("dryRunSaveBody (R7, R11)", () => {
  it("save true with trimmed values, no blank optionals", () => {
    const b = dryRunSaveBody({ game: "pokemon", set: " S ", name: " N ", rarity: " ", cardName: "" });
    expect(b).toEqual({ game: "pokemon", set: "S", name: "N", save: true });
    expect("rarity" in b).toBe(false);
    expect("card_name" in b).toBe(false);
  });
  it("includes optionals when filled", () => {
    expect(dryRunSaveBody({ game: "riftbound", set: "S", name: "N", rarity: " Rare", cardName: "Pika " }))
      .toEqual({ game: "riftbound", set: "S", name: "N", rarity: "Rare", card_name: "Pika", save: true });
  });
});

describe("dryRunMissing / missingText (R5)", () => {
  it.each([
    ["neither", "S", "N", [], ""],
    ["set only blank", "", "N", ["set"], "Set is needed."],
    ["name only blank", "S", "", ["name"], "Family name is needed."],
    ["both blank", "", "", ["set", "name"], "Set and family name are needed."],
    ["whitespace is blank", "   ", "  ", ["set", "name"], "Set and family name are needed."],
  ])("%s", (_n, set, name, want, text) => {
    const m = dryRunMissing({ game: "pokemon", set, name });
    expect(m).toEqual(want);
    expect(missingText(m)).toBe(text);
  });
});

describe("canSaveFamily (R7, R8)", () => {
  const withProposal: FamilyDryRun = {
    name: "N", game: "pokemon", set: "S",
    proposed: { gaps_mm: {}, lr_mm: 1, tb_mm: 2, from_cards: 3 },
  };
  const noProposal: FamilyDryRun = { name: "N", game: "pokemon", set: "S", proposed: null, reason: "none fit" };
  it.each([
    ["null result", null, null, false, false],
    ["proposed null", noProposal, null, false, false],
    ["proposed missing", { name: "N", game: "pokemon", set: "S" } as FamilyDryRun, null, false, false],
    ["proposal, not saved", withProposal, null, false, true],
    ["already saved", withProposal, 12, false, false],
    ["sending", withProposal, null, true, false],
  ])("%s", (_n, r, id, sending, want) => {
    expect(canSaveFamily(r, id, sending)).toBe(want);
  });
});

describe("rowStateText / fitText (R2, R6)", () => {
  it.each([["off", "off"], ["fits", "fits"], ["not_computed", "not computed"], ["weird", "weird"]])(
    "state %s", (s, want) => expect(rowStateText(s)).toBe(want));
  it.each([[true, "fits"], [false, "doesn't fit"], [null, "not computed"], [undefined, "not computed"]])(
    "fit %s", (f, want) => expect(fitText(f as boolean | null | undefined)).toBe(want));
});

describe("mm / mmDiff (R2, R6)", () => {
  it.each([[1.2, "1.20 mm"], [0, "0.00 mm"], [-0.5, "-0.50 mm"], [null, "—"], [undefined, "—"], [NaN, "—"]])(
    "mm %s", (v, want) => expect(mm(v as number | null | undefined)).toBe(want));
  it.each([[0.31, "+0.31 mm"], [-0.12, "-0.12 mm"], [0, "0.00 mm"], [null, "—"], [undefined, "—"], [NaN, "—"]])(
    "mmDiff %s", (v, want) => expect(mmDiff(v as number | null | undefined)).toBe(want));
});

describe("saveConfirmText (R7)", () => {
  it("names the trimmed family and game", () => {
    const t = saveConfirmText({ game: "pokemon", set: "S", name: "  Wide  " });
    expect(t).toContain('"Wide"');
    expect(t).toContain("Pokémon");
    expect(saveConfirmText({ game: "riftbound", set: "S", name: "N" })).toContain("Riftbound");
  });
});

describe("familyReadError (R4)", () => {
  it.each([[404], [405]])("%s means older API", (s) => {
    expect(familyReadError(s, "x")).toBe(
      "This API doesn't have families yet (it needs the pre-grader update from collectibles-hq#169).");
  });
  it("500 shows message", () => expect(familyReadError(500, "boom")).toBe("boom"));
  it("no status shows message", () => expect(familyReadError(undefined, "network down")).toBe("network down"));
  it("empty message falls back", () => expect(familyReadError(500, "")).toBe("Request failed (500)"));
});

describe("familySaveError (R9)", () => {
  it.each([
    ["family_exists", 409, "family_exists", "a family with this name already exists for pokemon", "a family with this name already exists for pokemon"],
    ["no_proposal", 409, "no_proposal", "no cards fit", "Nothing to save: no cards fit"],
    ["migration_missing", 409, "migration_missing", "run migration 0055", "run migration 0055"],
    ["401", 401, undefined, "unauthorized", "Sign in (top right), or paste the API token under Settings, to save a family."],
    ["403", 403, undefined, "forbidden", "Saving needs a person signed in (or the API token in Settings): forbidden"],
    ["500", 500, undefined, "boom", "boom"],
    ["no status", undefined, undefined, "offline", "offline"],
    ["500 empty", 500, undefined, "", "Save failed (500)"],
  ])("%s", (_n, status, code, msg, want) => {
    expect(familySaveError(status, code, msg)).toBe(want);
  });
});
