import type { CantJudgeReason, ConditionMark, ConditionReview, Severity } from "../types";

// The corners / edges grid (ConditionStep). A row nobody set (no AI call, no
// earlier review of yours) is undefined, so no button shows selected, and it
// is saved as unchecked: left out of the findings, never as "none"
// (collectibles-hq#60 R1).

export type Kind = "corners" | "edges" | "surface";
export type Side = "front" | "back";
export type Cell = Severity | undefined;
export type Grid = Partial<Record<Side, Record<string, Record<string, Cell>>>>;
export type SetRows = Partial<Record<Side, Record<string, Record<string, Severity>>>>;

export const SIDES: readonly Side[] = ["front", "back"];
export const PARTS = {
  corners: ["top_left", "top_right", "bottom_right", "bottom_left"],
  edges: ["top", "right", "bottom", "left"],
  surface: ["face"],
} as const;
export const ISSUES = {
  corners: [["whitening", "whitening"], ["softening", "soft / rounded"], ["ding_bend", "ding / bend"], ["foil_chip", "foil chip"]],
  edges: [["whitening", "whitening / chips"], ["rough_cut", "rough cut"], ["dent", "dent"], ["layer_split", "layer split"], ["ink", "ink / touch-up"]],
  surface: [["scratch", "scratch"], ["print_line", "print line"], ["dent", "dent / crease"], ["stain", "stain"], ["other", "other (note)"]],
} as const;

/** collectibles-hq#175 R8: Surface opens with "can't judge: too small" on a tier C side; never on A, B or no tier. */
export function defaultCantJudge(kind: Kind, tier: string | null | undefined): CantJudgeReason | undefined {
  return kind === "surface" && tier === "C" ? "too_small" : undefined;
}

/** R5: a person's minor / major circles missing how sure, the photo or the origin (the site won't save them). */
export function marksIncomplete<M extends Pick<ConditionMark, "severity" | "confidence" | "photo" | "origin">>(marks: M[]): M[] {
  return marks.filter((m) => (m.severity === "minor" || m.severity === "major") && (!m.confidence || !m.photo || !m.origin));
}

function each(kind: Kind, f: (side: Side, part: string, issue: string) => void) {
  for (const side of SIDES) for (const p of PARTS[kind]) for (const [iss] of ISSUES[kind]) f(side, p, iss);
}

/** A person review saved before levels existed: its "none" rows were filled in at save, never checked (R6). */
export function isLegacy(r: ConditionReview | null): boolean {
  return !!r && r.placed_by.startsWith("user:") && r.level !== "full";
}

/** Your earlier review when it has findings for this kind, else the AI's; rows it doesn't set stay unset.
 *  From a legacy review of yours only the flagged rows (minor / major / unsure) load. */
export function initialGrid(kind: Kind, ai: ConditionReview | null, mine: ConditionReview | null): Grid {
  const useMine = !!(mine?.findings?.front?.[kind] || mine?.findings?.back?.[kind]);
  const base = useMine ? mine : ai;
  const dropNone = useMine && isLegacy(mine);
  const g: Grid = {};
  for (const side of SIDES) {
    g[side] = {};
    for (const p of PARTS[kind]) g[side]![p] = {};
  }
  each(kind, (side, p, iss) => {
    const v = base?.findings?.[side]?.[kind]?.[p]?.[iss] as Severity | undefined;
    g[side]![p][iss] = dropNone && v === "none" ? undefined : v;
  });
  return g;
}

export function countUnset(g: Grid, kind: Kind): number {
  let n = 0;
  each(kind, (side, p, iss) => { if (g[side]?.[p]?.[iss] === undefined) n++; });
  return n;
}

/** Rows set to an issue (minor / major / unsure); an unset row is not flagged, and not ok either. */
export function countFlagged(g: Grid, kind: Kind): number {
  let n = 0;
  each(kind, (side, p, iss) => { const v = g[side]?.[p]?.[iss]; if (v !== undefined && v !== "none") n++; });
  return n;
}

/** Same as the AI's call? Every row equal, an unset row only to a row the AI left out (R5). */
export function agreesWithAI(g: Grid, ai: ConditionReview | null, kind: Kind): boolean {
  if (!ai) return false;
  let same = true;
  each(kind, (side, p, iss) => {
    if (g[side]?.[p]?.[iss] !== (ai.findings?.[side]?.[kind]?.[p]?.[iss] ?? undefined)) same = false;
  });
  return same;
}

/** The findings to save: only the rows that were set; a part or side with nothing set is left out (R1). */
export function setRows(g: Grid, kind: Kind): SetRows {
  const out: SetRows = {};
  each(kind, (side, p, iss) => {
    const v = g[side]?.[p]?.[iss];
    if (v === undefined) return;
    const sd = (out[side] ??= {});
    (sd[p] ??= {})[iss] = v;
  });
  return out;
}

/** "All ok": every issue of one side's part set to none (a copy; the input is untouched) (R2). */
export function setPartOk(g: Grid, kind: Kind, side: Side, part: string): Grid {
  const row: Record<string, Cell> = { ...g[side]?.[part] };
  for (const [iss] of ISSUES[kind]) row[iss] = "none";
  return { ...g, [side]: { ...g[side], [part]: row } };
}

/** The backend's clean rule (R3): false if any row is flagged, true when every row on both sides is checked and ok, else null. */
export function cleanOf(g: Grid, kind: Kind): boolean | null {
  if (countFlagged(g, kind) > 0) return false;
  return countUnset(g, kind) === 0 ? true : null;
}

/** Minor / major rows with no circle of the same side, part and issue (R9): "front top left whitening". */
export function missingMarks(g: Grid, marks: Pick<ConditionMark, "side" | "kind" | "part" | "issue">[], kind: Kind): string[] {
  const out: string[] = [];
  each(kind, (side, p, iss) => {
    const v = g[side]?.[p]?.[iss];
    if ((v === "minor" || v === "major") && !marks.some((m) => m.side === side && m.kind === kind && m.part === p && m.issue === iss))
      out.push(`${side} ${p.replace("_", " ")} ${iss.replace("_", " ")}`);
  });
  return out;
}

export function saveLabel(kind: Kind, flagged: number, unset: number): string {
  const left = unset > 0 ? ` (${unset} row${unset === 1 ? "" : "s"} left unchecked)` : "";
  if (flagged > 0) return `Save ${flagged} issue${flagged === 1 ? "" : "s"} → next${left}`;
  return unset > 0 ? `Save → next${left}` : `${kind === "corners" ? "Corners" : kind === "edges" ? "Edges" : "Surface"} ${kind === "surface" ? "is" : "are"} clean → next`;
}
