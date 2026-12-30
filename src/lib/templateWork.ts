// Template work page (collectibles-hq#171): the page's logic without React (tested in
// templateWork.test.ts). The backend applies the same rules (template_work_rules.go); the page
// snaps first so what it sends is already on a candidate.

import type { WorkCandidate, WorkCard, WorkLine, WorkSide } from "../types";

export const WORK_SIDES: WorkSide[] = ["left", "right", "top", "bottom"];
export const WORK_CORNERS = ["top_left", "top_right", "bottom_right", "bottom_left"] as const;
export type WorkCorner = (typeof WORK_CORNERS)[number];

/** R5: a typed or dragged line snaps to a candidate this close (mm) */
export const SNAP_MM = 0.3;

/** R5: the nearest candidate within tol; ties go to the lower number; no candidates never give a line (R6) */
export function snapLine(mm: number, cands: WorkCandidate[], tol = SNAP_MM): WorkCandidate | null {
  let best: WorkCandidate | null = null;
  let bestD = Infinity;
  for (const c of cands) {
    const d = Math.abs(c.mm - mm);
    if (d > tol + 1e-9) continue;
    if (d < bestD - 1e-9 || (Math.abs(d - bestD) <= 1e-9 && best && c.n < best.n)) {
      best = c;
      bestD = d;
    }
  }
  return best;
}

/** R1: "12 of 61 in this set" */
export function progressText(position: number, total: number, label: string): string {
  return `${position} of ${total} ${label}`.trim();
}

// ── scope (R2) ──────────────────────────────────────────────────────────

export type Scope = { kind: "default" } | { kind: "set"; game: string; set: string } | { kind: "ids"; ids: number[] };

/** "set:pokemon/sv1", "ids:1,2,3" or "" (the default order); null when it isn't one of those */
export function parseScope(s: string): Scope | null {
  const t = s.trim();
  if (!t) return { kind: "default" };
  const i = t.indexOf(":");
  if (i < 0) return null;
  const kind = t.slice(0, i), rest = t.slice(i + 1);
  if (kind === "set") {
    const j = rest.indexOf("/");
    const game = rest.slice(0, j).trim(), set = rest.slice(j + 1).trim();
    if (j < 0 || !game || !set) return null;
    return { kind: "set", game, set };
  }
  if (kind === "ids") {
    const parts = rest.split(",").map((x) => x.trim()).filter(Boolean);
    if (!parts.length || parts.length > 500) return null;
    const ids = parts.map(Number);
    if (ids.some((n) => !Number.isInteger(n) || n <= 0)) return null;
    return { kind: "ids", ids };
  }
  return null;
}

export function formatScope(s: Scope | null): string {
  if (!s || s.kind === "default") return "";
  if (s.kind === "set") return `set:${s.game}/${s.set}`;
  return `ids:${s.ids.join(",")}`;
}

// ── status (R8) ─────────────────────────────────────────────────────────

const ERROR_TEXT: Record<string, string> = {
  line_not_on_edge: "a line isn't on an edge the detector found: pick a numbered candidate",
  reason_required: "say why a person should look",
  test_failed: "the test on other copies failed, so it can't be validated",
  family_needs_person: "this layout family needs a person again: send the card to a person",
  no_edge: `a side is "no edge here": send the card to a person instead`,
  held: "someone else holds this card",
  on_hold: "this card was skipped and comes back later",
  not_holder: "you don't hold this card any more: open it again",
  migration_missing: "the server needs its database update first (ask Phil)",
  stale_source: "the source photo changed: reload the card",
  stale_draft: "save the draft again first",
  save_conflict: "the copy's lines changed meanwhile: reload the card",
  no_more_copies: "there is no other usable copy",
  bad_profile: "a profile field has a value it can't take",
  bad_scope: "that scope isn't a set or a list of card ids",
  google_sign_in_required: "only a person signed in with Google can do this",
  ai_label_missing: "the AI session needs its model and run name",
};

export interface ActionResult {
  ok: boolean;
  action?: "save" | "validate" | "send" | "skip" | "next" | "source" | "approve";
  stage?: string;
  code?: string;
  message?: string;
}

/** R8: "Saved" (or the action's own word) on success, "Failed: <plain why>" on a refusal */
export function statusText(r: ActionResult): string {
  if (!r.ok) {
    const why = (r.code && ERROR_TEXT[r.code]) || r.message || "something went wrong";
    return `Failed: ${why}`;
  }
  switch (r.action) {
    case "validate":
      switch (r.stage) {
        case "building": return "Building: Validate again once it's built";
        case "testing": return "Testing: not checked yet";
        case "validated": return "AI validated";
        case "approve": return "Test passed: approve it to validate";
        case "done": return "Already validated";
      }
      return "Validated";
    case "send": return "Sent to a person";
    case "skip": return "Skipped";
    case "next": return "Opened";
    case "source": return "Other copy: unsaved lines cleared";
    case "approve": return "Approved (person validated)";
  }
  return "Saved";
}

// ── validate (R5, R16) ──────────────────────────────────────────────────

/** Validate is allowed with every side on a candidate and no failed test (not yet run is fine) */
export function canValidate(lines: Partial<Record<WorkSide, WorkLine>>, test: { passed?: boolean } | null | undefined): boolean {
  for (const s of WORK_SIDES) {
    const l = lines[s];
    if (!l || l.no_edge || typeof l.mm !== "number") return false;
  }
  if (test && test.passed === false) return false;
  return true;
}

// ── keys (R7) ───────────────────────────────────────────────────────────

export type KeyAction =
  | { type: "pick"; side: WorkSide; n: number }
  | { type: "save" } | { type: "validate" } | { type: "next" };

/** 1-9 pick a candidate on the focused side; S saves, V validates, N opens the next card */
export function keyAction(key: string, focused: WorkSide | string | null): KeyAction | null {
  if (/^[1-9]$/.test(key) && focused && (WORK_SIDES as string[]).includes(focused)) return { type: "pick", side: focused as WorkSide, n: Number(key) };
  switch (key.toLowerCase()) {
    case "s": return { type: "save" };
    case "v": return { type: "validate" };
    case "n": return { type: "next" };
  }
  return null;
}

// ── validation lines (R14, R15) ─────────────────────────────────────────

/** AI and person validation as two separate lines; nothing recorded reads "not checked" */
export function validatedLines(card: Pick<WorkCard, "version">): { ai: string; person: string } {
  const v = card.version;
  const ai = v?.ai_validation && v.ai_validation.valid !== false
    ? `AI validated: ${v.ai_validation.by}, ${v.ai_validation.at}` : "AI validated: not checked";
  const person = v?.approved ? `Person validated: ${v.approved.by}, ${v.approved.at}` : "Person validated: not checked";
  return { ai, person };
}

// ── drawing (R3) ────────────────────────────────────────────────────────

export interface StripGeom { ppmm: number; before: number; depth: number; corner: number }

/** a line's offset in a side strip's pixels (across the strip), from its mm from the cut */
export function stripPx(side: WorkSide, mm: number, g: StripGeom): number {
  const inward = side === "left" || side === "top";
  return Math.round((inward ? g.before + mm : g.depth - mm) * g.ppmm);
}

/** a line's offset in a corner's pixels, for the corner's two sides */
export function cornerPx(_corner: WorkCorner, side: WorkSide, mm: number, g: StripGeom): number {
  const inward = side === "left" || side === "top";
  return Math.round((inward ? g.before + mm : g.corner - mm) * g.ppmm);
}

/** the two sides a corner shows */
export function cornerSides(c: WorkCorner): [WorkSide, WorkSide] {
  const [v, h] = c.split("_") as [WorkSide, WorkSide];
  return [h, v];
}

/** the numbered candidates of a side as strip ticks */
export function candidateTicks(side: WorkSide, cands: WorkCandidate[], g: StripGeom): { n: number; px: number; engine: boolean }[] {
  return cands.map((c) => ({ n: c.n, px: stripPx(side, c.mm, g), engine: c.engine }));
}

/** a drag position in strip pixels back to mm from the cut */
export function pxToMM(side: WorkSide, px: number, g: StripGeom): number {
  const inward = side === "left" || side === "top";
  const v = px / g.ppmm;
  return Math.round((inward ? v - g.before : g.depth - v) * 100) / 100;
}

/** the lines a page starts from, as draft lines */
export function startLines(card: Pick<WorkCard, "proposed">): Record<WorkSide, WorkLine> {
  const out = {} as Record<WorkSide, WorkLine>;
  for (const s of WORK_SIDES) {
    const c = card.proposed?.[s];
    out[s] = c ? { candidate: c.n, mm: c.mm } : { no_edge: true };
  }
  return out;
}

/** a side's state in words */
export function sideText(l: WorkLine | undefined): string {
  if (!l || l.no_edge || typeof l.mm !== "number") return "no edge here";
  return `on candidate ${l.candidate} (${l.mm.toFixed(2)} mm)`;
}
