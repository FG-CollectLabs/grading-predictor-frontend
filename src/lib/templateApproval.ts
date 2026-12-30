// Templates › To approve (collectibles-hq#170): the page's logic without React, so it can be tested.
// The server decides tabs and order (R2, R3); this keeps the keys, selection and wording.
import type { ApprovalRow, ApprovalTab, FamilyReportRow, RejectDryRun, TemplateCheckpoint, TestSlot } from "../types";

export const TABS: { id: ApprovalTab; label: string; key: string }[] = [
  { id: "first_of_layout", label: "First of a layout", key: "1" },
  { id: "ai_live", label: "AI-made and live", key: "2" },
  { id: "spot_checks", label: "Random spot checks", key: "3" },
  { id: "failed", label: "Failed checks", key: "4" },
  { id: "approved", label: "Approved", key: "5" },
];

export const BULK_MAX = 50;

export type KeyAction =
  | { kind: "approve" } | { kind: "adjust" } | { kind: "reject" } | { kind: "next" }
  | { kind: "move"; delta: 1 | -1 } | { kind: "tab"; tab: ApprovalTab }
  | { kind: "select" } | { kind: "help" } | { kind: "confirm" } | { kind: "cancel" };

/** The keys listed under `?` (R6). */
export const KEY_HELP: [string, string][] = [
  ["A", "Approve"], ["E", "Adjust, then approve"], ["R", "Reject (with a reason)"], ["N or →", "Next"],
  ["J / ↓", "Next row"], ["K / ↑", "Previous row"], ["1–5", "Switch tab"], ["S", "Select for bulk approve"],
  ["Enter", "Confirm a dialog"], ["Esc", "Cancel"], ["?", "This help"],
];

/** R6: what a key does. In a dialog only Enter / Esc count; while typing (the reason box) only Esc. */
export function keyAction(key: string, ctx: { dialogOpen: boolean; inInput: boolean }): KeyAction | null {
  if (key === "Escape") return ctx.dialogOpen || ctx.inInput ? { kind: "cancel" } : null;
  if (ctx.inInput) return null;
  if (ctx.dialogOpen) return key === "Enter" ? { kind: "confirm" } : null;
  const tab = TABS.find((t) => t.key === key);
  if (tab) return { kind: "tab", tab: tab.id };
  switch (key.length === 1 ? key.toLowerCase() : key) {
    case "a": return { kind: "approve" };
    case "e": return { kind: "adjust" };
    case "r": return { kind: "reject" };
    case "n": case "ArrowRight": return { kind: "next" };
    case "j": case "ArrowDown": return { kind: "move", delta: 1 };
    case "k": case "ArrowUp": return { kind: "move", delta: -1 };
    case "s": return { kind: "select" };
    case "?": return { kind: "help" };
  }
  return null;
}

/** R6: the row in focus after a move; stays on the first / last row. */
export function moveFocus(index: number, delta: number, length: number): number {
  if (length <= 0) return 0;
  return Math.min(length - 1, Math.max(0, index + delta));
}

/** R11: only a row whose family already has your approval, not yet approved itself. */
export function canBulkSelect(row: Pick<ApprovalRow, "family_approved" | "approved_by_phil">): boolean {
  return row.family_approved === true && !row.approved_by_phil;
}

/** R11: tick or untick a row by card id; never more than 50, never a row that can't be bulk approved. */
export function toggleSelect(selected: Set<number>, row: Pick<ApprovalRow, "card_id" | "family_approved" | "approved_by_phil">): Set<number> {
  const out = new Set(selected);
  if (out.has(row.card_id)) {
    out.delete(row.card_id);
    return out;
  }
  if (!canBulkSelect(row) || out.size >= BULK_MAX) return selected;
  out.add(row.card_id);
  return out;
}

/** R4, R17: a test copy's result; anything missing is "not run", never passed. */
export function slotText(slot: Partial<TestSlot> | null | undefined): string {
  switch (slot?.result) {
    case "passed": return "passed";
    case "failed": return slot.failed && slot.failed.length ? `failed: ${slot.failed.join(", ")}` : "failed";
    case "unusable": return slot.error ? `not usable: ${slot.error}` : "not usable";
  }
  return "not run";
}

/** R4, R17: a gap in mm; not computed is "not checked", never 0. */
export function gapText(mm: number | null | undefined): string {
  return typeof mm === "number" && Number.isFinite(mm) ? `${mm.toFixed(2)} mm` : "not checked";
}

function who(by: string): string {
  if (by.startsWith("user:")) return by.slice(5);
  if (by.startsWith("ai_session:")) {
    const [model, session] = by.slice(11).split(":");
    return `AI ${model ?? ""}${session ? ` (${session})` : ""}`.trim();
  }
  return by;
}

/** R5: who and when, or "not checked". */
export function checkpointText(cp: TemplateCheckpoint | null | undefined): string {
  if (!cp || !cp.by) return "not checked";
  const at = cp.at ? new Date(cp.at) : null;
  const when = at && !Number.isNaN(at.getTime()) ? at.toISOString().slice(0, 16).replace("T", " ") : cp.at;
  return `${who(cp.by)}, ${when}`;
}

/** R9: what a reject will do, from the server's dry run. */
export function rejectOutcomeText(dry: Pick<RejectDryRun, "outcome" | "previous_version">): string {
  switch (dry.outcome) {
    case "previous_back":
      return dry.previous_version != null ? `Version ${dry.previous_version} comes back.` : "The previous version comes back.";
    case "needs_template":
      return "No earlier version: the card goes back to needs a template.";
    case "not_live":
      return "Not live: no live template changes and nothing is re-measured.";
  }
  return "";
}

/** R15: how often you disagreed in a family; no answers is never 0%. */
export function rateText(row: Pick<FamilyReportRow, "rate" | "answered" | "disagreed">): string {
  if (row.rate == null || !row.answered) return "no answers";
  return `${row.disagreed} of ${row.answered} disagreed (${Math.round(row.rate * 100)}%)`;
}

/** Who made the version (R4, R19): AI with model and session, engine, a person, or unknown. */
export function makerText(row: Pick<ApprovalRow, "origin" | "origin_source" | "created">): string {
  const c = row.created;
  if (row.origin === "ai") {
    if (row.origin_source === "ai_mark") return "AI (marked by the 2026-12-26 correction)";
    return c?.ai ? `AI ${c.ai.model} (${c.ai.session})` : "AI";
  }
  if (row.origin === "engine") return "engine";
  if (row.origin === "person") return c?.by ? `person: ${who(c.by)}` : "person";
  return "unknown";
}

/** After an action: the row's new state, or removal when it leaves the tab (the cached queue may lag). */
export function applyResult(rows: ApprovalRow[], cardId: number, tab: ApprovalTab, change: Partial<ApprovalRow> | null): ApprovalRow[] {
  return rows.flatMap((r) => {
    if (r.card_id !== cardId) return [r];
    if (!change) return [];
    const next = { ...r, ...change };
    const stays = tab === "approved" ? !!next.approved_by_phil
      : tab === "spot_checks" ? true
      : tab === "ai_live" || tab === "first_of_layout" ? !next.approved_by_phil
      : true;
    return stays ? [next] : [];
  });
}
