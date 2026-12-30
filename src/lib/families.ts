import type { FamilyDryRun } from "../types";

// collectibles-hq#291: Templates › Families. The logic of the off-family list and the layout
// family dry run, kept out of the page so it can be tested.

export type FamilyGame = "pokemon" | "riftbound";
export interface OffFamilyFilter { game: FamilyGame | string; set?: string; all?: boolean }
export interface DryRunForm { game: FamilyGame | string; set: string; name: string; rarity?: string; cardName?: string }

const GAME_LABELS: Record<string, string> = { pokemon: "Pokémon", riftbound: "Riftbound" };

const clean = (s: string | undefined) => (s ?? "").trim();
const gameOf = (g: string) => clean(g) || "pokemon";

export function offFamilyQuery(f: OffFamilyFilter): string {
  const q = new URLSearchParams();
  q.set("game", gameOf(f.game));
  const set = clean(f.set);
  if (set) q.set("set", set);
  if (f.all) q.set("all", "1");
  return q.toString();
}

export function dryRunQuery(f: DryRunForm): string {
  const q = new URLSearchParams();
  q.set("game", gameOf(f.game));
  q.set("set", clean(f.set));
  q.set("name", clean(f.name));
  const rarity = clean(f.rarity), cardName = clean(f.cardName);
  if (rarity) q.set("rarity", rarity);
  if (cardName) q.set("card_name", cardName);
  return q.toString();
}

export function dryRunSaveBody(f: DryRunForm): { game: string; set: string; name: string; rarity?: string; card_name?: string; save: true } {
  const b: { game: string; set: string; name: string; rarity?: string; card_name?: string; save: true } =
    { game: gameOf(f.game), set: clean(f.set), name: clean(f.name), save: true };
  const rarity = clean(f.rarity), cardName = clean(f.cardName);
  if (rarity) b.rarity = rarity;
  if (cardName) b.card_name = cardName;
  return b;
}

export function dryRunMissing(f: DryRunForm): ("set" | "name")[] {
  const out: ("set" | "name")[] = [];
  if (!clean(f.set)) out.push("set");
  if (!clean(f.name)) out.push("name");
  return out;
}

export function missingText(m: ("set" | "name")[]): string {
  const set = m.includes("set"), name = m.includes("name");
  if (set && name) return "Set and family name are needed.";
  if (set) return "Set is needed.";
  if (name) return "Family name is needed.";
  return "";
}

// a saved result can't be saved again: Save must always match the inputs on screen (R8)
export function canSaveFamily(result: FamilyDryRun | null, savedId: number | null, sending: boolean): boolean {
  return result != null && result.proposed != null && savedId == null && !sending;
}

export function rowStateText(state: string): string {
  return state === "not_computed" ? "not computed" : state;
}

export function fitText(fits: boolean | null | undefined): string {
  if (fits === true) return "fits";
  if (fits === false) return "doesn't fit";
  return "not computed";
}

const missing = (v: number | null | undefined): v is null | undefined => v == null || Number.isNaN(v);

export function mm(v: number | null | undefined): string {
  return missing(v) ? "—" : `${v.toFixed(2)} mm`;
}

export function mmDiff(v: number | null | undefined): string {
  if (missing(v)) return "—";
  const s = v.toFixed(2);
  return `${v > 0 && s !== "0.00" ? "+" : ""}${s === "-0.00" ? "0.00" : s} mm`;
}

export function gameLabel(game: string): string {
  return GAME_LABELS[gameOf(game)] ?? game;
}

export function saveConfirmText(f: DryRunForm): string {
  return `Save a proposed family named "${clean(f.name)}" for ${gameLabel(f.game)}? It measures nothing and changes no template.`;
}

export function familyReadError(status: number | undefined, message: string): string {
  if (status === 404 || status === 405) {
    return "This API doesn't have families yet (it needs the pre-grader update from collectibles-hq#169).";
  }
  return message || `Request failed (${status ?? "no answer"})`;
}

export function familySaveError(status: number | undefined, code: string | undefined, message: string): string {
  if (status === 409 && code === "no_proposal") return `Nothing to save: ${message}`;
  if (status === 401) return "Sign in (top right), or paste the API token under Settings, to save a family.";
  if (status === 403) return `Saving needs a person signed in (or the API token in Settings): ${message}`;
  return message || `Save failed (${status ?? "no answer"})`;
}
