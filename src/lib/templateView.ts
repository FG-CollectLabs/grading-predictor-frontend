// The template view's logic without React (collectibles-hq#226), so it can be tested.
import type { CardCoverage, InnerMM, TemplateNav, TemplateRelearnResult, TemplateRelearnState, TemplateSizeCheck, TemplateViewSource } from "../types";

const r2 = (v: number) => Math.round(v * 100) / 100;
const mm = (v: number) => v.toFixed(2);

/** R5: left+right and top+bottom, to 0.01 mm */
export function gapSums(inner: InnerMM): { lr: number; tb: number } {
  return { lr: r2(inner.left + inner.right), tb: r2(inner.top + inner.bottom) };
}

/** R5: the split as whole numbers that add up to 100 (3.1 : 2.9 -> [52, 48]) */
export function ratioPair(a: number, b: number): [number, number] {
  if (!(a + b > 0)) return [50, 50];
  const x = Math.round((100 * a) / (a + b));
  return [x, 100 - x];
}

export function ratioText(a: number, b: number): string {
  const [x, y] = ratioPair(a, b);
  return `${x} / ${y}`;
}

const NOT_CHECKED: Record<string, string> = {
  not_active: "Size not checked: only active templates are checked.",
  frame_mode: "Size not checked: frame templates aren't part of the size check.",
  no_totals: "Size not checked: this template has no left+right / top+bottom totals.",
};

const signed = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "") + mm(Math.abs(v));

/** R8, R9: the size check's verdict and its numbers as text */
export function sizeCheckText(sc: TemplateSizeCheck | undefined | null): { verdict: string; lines: string[] } {
  if (!sc) return { verdict: "Size check not available yet.", lines: [] };
  const n = sc.group?.n ?? 0;
  const groupName = sc.group ? `same set and rarity (${sc.group.rarity ?? "no rarity"})` : "same set and rarity";
  switch (sc.state) {
    case "not_checked":
      return { verdict: NOT_CHECKED[sc.reason ?? ""] ?? "Size not checked.", lines: [] };
    case "not_enough":
      return {
        verdict: "Not enough cards to compare.",
        lines: [`${n} card${n === 1 ? "" : "s"} in the ${groupName} group; ${sc.min_cards ?? 5} needed.`],
      };
  }
  const axis = (name: string, a: TemplateSizeCheck["lr"]) =>
    a ? `${name}: this ${mm(a.value)} mm, median ${mm(a.median)} mm, difference ${signed(a.diff)} mm${a.off ? " (off)" : ""}` : `${name}: not available`;
  const lines = [axis("left+right", sc.lr), axis("top+bottom", sc.tb),
    `${n} cards compared (${groupName}); more than ${mm(sc.tolerance_mm ?? 0.25)} mm from the median is flagged.`];
  return { verdict: sc.state === "mismatch" ? "Size doesn't match." : "Size matches its group.", lines };
}

/** R10: a card the size check flags; a missing size_check (older backend) is no mismatch */
export function isSizeMismatch(c: Pick<CardCoverage, "size_check">): boolean {
  return c?.size_check?.state === "mismatch";
}

export function sizeMismatchCount(cards: Pick<CardCoverage, "size_check">[]): number {
  return (cards ?? []).filter(isSizeMismatch).length;
}

type KeyLike = { key: string; target?: { tagName?: string; isContentEditable?: boolean } | null };

/** R11: the arrow keys step through the set, but not while typing in a field */
export function navKey(e: KeyLike): "prev" | "next" | null {
  const t = e.target;
  if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes((t.tagName ?? "").toUpperCase()))) return null;
  if (e.key === "ArrowRight") return "next";
  if (e.key === "ArrowLeft") return "prev";
  return null;
}

/** R11: the Previous / Next buttons, disabled with a visible label at the ends */
export function navState(nav: TemplateNav | undefined | null) {
  const inList = nav?.index != null;
  const prevDisabled = nav?.prev == null;
  const nextDisabled = nav?.next == null;
  return {
    prevDisabled,
    nextDisabled,
    prevLabel: !prevDisabled ? "Previous" : inList ? "First card" : "Not in the set list",
    nextLabel: !nextDisabled ? "Next" : inList ? "Last card" : "Not in the set list",
    position: inList ? `${nav!.index} of ${nav!.total}` : "",
  };
}

/** R6: who set the template */
export function setByText(createdBy: string, actor: string | undefined, ai: { model: string; session: string } | null | undefined): string {
  if (ai || actor === "ai") {
    const a = ai ?? { model: "unknown", session: "unknown" };
    return `AI session: ${a.model} · ${a.session}`;
  }
  if (actor === "engine") return `engine: ${createdBy}`;
  return `person: ${createdBy.replace(/^user:/, "")}`;
}

/** R12: the Fix control opens the source copy at the front centering step */
export function fixLink(source: Pick<TemplateViewSource, "copy_id"> | null | undefined, cardId: number): { href: string | null; reason: string } {
  if (!source || source.copy_id == null) {
    return { href: null, reason: "This template's source measurement was deleted: there is nothing to fix from." };
  }
  return { href: `/copies/${source.copy_id}?station=front&template=${cardId}`, reason: "" };
}

/** R13: building in the borderless editor would replace a border template */
export function shouldConfirmBuild(tpl: { mode?: string; status?: string } | null | undefined): boolean {
  return tpl?.mode === "border";
}

const RELEARN_REASON: Record<string, string> = {
  ai_session: "an AI session's save doesn't replace a template",
  admin_app: "a save from the admin app doesn't replace a template",
  action: "only an accept or a fix replaces the template",
  not_front: "only a front save replaces the template",
  not_source_copy: "this copy isn't the template's source copy",
  no_active_border_template: "the card has no active border template",
};

/** R14, R15: what the save did about the card's template */
export function relearnResultText(r: TemplateRelearnResult | undefined | null): string {
  if (!r) return "";
  switch (r.state) {
    case "requested":
      return `The template will be replaced in a minute or two${r.remeasure_count != null ? `; ${r.remeasure_count} copies will be re-measured` : ""}.`;
    case "lines_not_seen":
      return `Saved, but the template was not replaced: not marked seen: ${(r.unseen ?? []).join(", ")}.`;
    default:
      return `Template not replaced: ${RELEARN_REASON[r.reason ?? ""] ?? r.reason ?? "it doesn't apply here"}.`;
  }
}

/** the newest relearn request on the card, as the view shows it */
export function relearnStateText(r: TemplateRelearnState | null | undefined): string {
  if (!r) return "";
  switch (r.state) {
    case "requested":
      return `Replacing the template from copy ${r.copy_id}'s fix (waiting for the engine).`;
    case "done":
      return `Replaced from copy ${r.copy_id}'s fix.`;
    case "lines_not_seen":
      return `Copy ${r.copy_id}'s fix didn't replace the template: not marked seen: ${(r.unseen ?? []).join(", ")}.`;
    case "failed":
      return `Replacing from copy ${r.copy_id}'s fix failed: ${r.reason ?? "unknown reason"}. The old template is still in use.`;
    case "skipped":
      return `Copy ${r.copy_id}'s fix was not used: ${r.reason ?? "skipped"}.`;
  }
  return "";
}
