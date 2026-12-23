// Safe centering saves (collectibles-hq#58): which version a side was loaded at, what a save's
// answer means, and the evidence a person gives each line. Plain functions (no React) so they're
// tested in centeringSave.test.ts.
import type { CenteringMeasurement } from "../types";

export type Evidence = "seen" | "calculated" | "estimated" | "unknown";
export type EdgeKey = "outer" | "left" | "right" | "top" | "bottom";
export type SaveStep = "outer" | "inner" | "both";

/** A save refused because the side was saved meanwhile (409 stale_version). */
export interface CenteringConflict {
  side: string;
  loaded_id: number;
  current_id: number;
  changed: string[];
  set_by: string;
  by: string;
  saved_at: string | null;
  current?: { outer_quad?: number[][] | null; inner_mm?: Record<string, number> | null; status?: string; placed_by?: string };
}

/** The side's current measurement id, as the server picks it: accepted, else the newest proposed,
 * else the newest rejected, with an outline. Every save sends it as `version`. */
export function sideVersion(ms: Pick<CenteringMeasurement, "id" | "side" | "status" | "outer_quad">[], side: string): number | null {
  let best: { id: number; rank: number } | null = null;
  const rank: Record<string, number> = { accepted: 3, proposed: 2, rejected: 1 };
  for (const m of ms) {
    if (m.side !== side || !m.outer_quad || !rank[m.status]) continue;
    const r = rank[m.status];
    if (!best || r > best.rank || (r === best.rank && m.id > best.id)) best = { id: m.id, rank: r };
  }
  return best ? best.id : null;
}

export type SaveOutcome = { kind: "saved" | "not_saved" | "conflict" | "error"; conflict?: CenteringConflict; message: string };

/** What a save's answer (or the error it threw) means. Saved only on `saved === true`. */
export function saveOutcome(x: unknown): SaveOutcome {
  if (x instanceof Error) {
    const e = x as Error & { status?: number; body?: { error?: string; message?: string; conflict?: CenteringConflict } };
    if (e.status === 409 && e.body?.error === "stale_version" && e.body.conflict) {
      return { kind: "conflict", conflict: e.body.conflict, message: e.body.message || conflictText(e.body.conflict) };
    }
    return { kind: "error", message: e.body?.message || e.message || "the save failed" };
  }
  const r = (x ?? {}) as { saved?: unknown; message?: string };
  if (r.saved === true) return { kind: "saved", message: "" };
  return { kind: "not_saved", message: r.message || "Not confirmed as saved: reload to check." };
}

function who(by: string): string {
  const name = by.replace(/^(user|admin_app|relabel):/, "");
  if (name === "admin_app") return "the admin app";
  return name || "someone";
}

const lineName = (e: string) => (e === "outer" ? "outer edge" : `${e} line`);

/** "Saved meanwhile by Phil (AI assistant) at 17:41: outer edge, left line changed." */
export function conflictText(c: CenteringConflict): string {
  const ai = c.set_by === "ai_assistant" ? " (AI assistant)" : "";
  let at = "";
  if (c.saved_at) {
    const d = new Date(c.saved_at);
    if (!Number.isNaN(d.getTime())) at = ` at ${d.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`;
  }
  const what = c.changed?.length ? `${c.changed.map(lineName).join(", ")} changed` : "no line differs from yours, but it's a newer save";
  return `Saved meanwhile by ${who(c.by ?? "")}${ai}${at}: ${what}.`;
}

/** The evidence chip's cycle: seen by default, a click marks a line not visible. */
export const EVIDENCE_CYCLE: Evidence[] = ["seen", "calculated", "estimated", "unknown"];

export function nextEvidence(e: Evidence): Evidence {
  return EVIDENCE_CYCLE[(EVIDENCE_CYCLE.indexOf(e) + 1) % EVIDENCE_CYCLE.length];
}

export const STEP_EDGES: Record<SaveStep, EdgeKey[]> = {
  outer: ["outer"],
  inner: ["left", "right", "top", "bottom"],
  both: ["outer", "left", "right", "top", "bottom"],
};

/** Every line of the step, seen: a person's confirmed line is seen unless they say otherwise. */
export function defaultEvidence(step: SaveStep): Partial<Record<EdgeKey, Evidence>> {
  return Object.fromEntries(STEP_EDGES[step].map((e) => [e, "seen"])) as Partial<Record<EdgeKey, Evidence>>;
}
