import type { ConditionReview, Severity } from "../types";

// The corners / edges grid (ConditionStep). A row nobody set (no AI call, no
// earlier review of yours) is undefined, so no button shows selected; it is
// only stored as "none" (ok) when you save.

export type Kind = "corners" | "edges";
export type Side = "front" | "back";
export type Cell = Severity | undefined;
export type Grid = Partial<Record<Side, Record<string, Record<string, Cell>>>>;
export type FilledGrid = Partial<Record<Side, Record<string, Record<string, Severity>>>>;

export const SIDES: readonly Side[] = ["front", "back"];
export const PARTS = {
  corners: ["top_left", "top_right", "bottom_right", "bottom_left"],
  edges: ["top", "right", "bottom", "left"],
} as const;
export const ISSUES = {
  corners: [["whitening", "whitening"], ["softening", "soft / rounded"], ["ding_bend", "ding / bend"], ["foil_chip", "foil chip"]],
  edges: [["whitening", "whitening / chips"], ["rough_cut", "rough cut"], ["dent", "dent"], ["layer_split", "layer split"], ["ink", "ink / touch-up"]],
} as const;

function each(kind: Kind, f: (side: Side, part: string, issue: string) => void) {
  for (const side of SIDES) for (const p of PARTS[kind]) for (const [iss] of ISSUES[kind]) f(side, p, iss);
}

/** Your earlier review when it has findings for this kind, else the AI's; rows it doesn't set stay unset. */
export function initialGrid(kind: Kind, ai: ConditionReview | null, mine: ConditionReview | null): Grid {
  const base = (mine?.findings?.front?.[kind] || mine?.findings?.back?.[kind]) ? mine : ai;
  const g: Grid = {};
  for (const side of SIDES) {
    g[side] = {};
    for (const p of PARTS[kind]) g[side]![p] = {};
  }
  each(kind, (side, p, iss) => { g[side]![p][iss] = base?.findings?.[side]?.[kind]?.[p]?.[iss]; });
  return g;
}

export function countUnset(g: Grid, kind: Kind): number {
  let n = 0;
  each(kind, (side, p, iss) => { if (g[side]?.[p]?.[iss] === undefined) n++; });
  return n;
}

/** Rows set to an issue (minor / major / unsure); unset counts as ok. */
export function countFlagged(g: Grid, kind: Kind): number {
  let n = 0;
  each(kind, (side, p, iss) => { if ((g[side]?.[p]?.[iss] ?? "none") !== "none") n++; });
  return n;
}

/** Same as the AI's call? Unset compares as "none", which is what is saved. */
export function agreesWithAI(g: Grid, ai: ConditionReview | null, kind: Kind): boolean {
  if (!ai) return false;
  let same = true;
  each(kind, (side, p, iss) => {
    if ((g[side]?.[p]?.[iss] ?? "none") !== (ai.findings?.[side]?.[kind]?.[p]?.[iss] ?? "none")) same = false;
  });
  return same;
}

/** The grid to save: unset rows become "none" (a copy; the input is untouched). */
export function fillUnset(g: Grid, kind: Kind): FilledGrid {
  const out: FilledGrid = {};
  for (const side of SIDES) {
    out[side] = {};
    for (const p of PARTS[kind]) out[side]![p] = {};
  }
  each(kind, (side, p, iss) => { out[side]![p][iss] = g[side]?.[p]?.[iss] ?? "none"; });
  return out;
}

export function saveLabel(kind: Kind, flagged: number, unset: number): string {
  const base = flagged === 0 ? `${kind === "corners" ? "Corners" : "Edges"} are clean → next` : `Save ${flagged} issue${flagged === 1 ? "" : "s"} → next`;
  return unset > 0 ? `${base} (${unset} row${unset === 1 ? "" : "s"} unchecked, saved as ok)` : base;
}
