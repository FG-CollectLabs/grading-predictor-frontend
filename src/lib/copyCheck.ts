// The copy check (collectibles-hq#326): templates with a misplaced line, found from many copies' medians.
// Plain functions for the template view, the set page, the cross-set list, the copy page and Settings.
import type { AxisNormal, CopyMisplaced, DesignCentering } from "../types";

/** the six results, in the backend's order of precedence */
export const COPY_CHECK_RESULTS = ["size_mismatch", "not_enough", "unverified", "misplaced", "slightly_off", "verified"] as const;

const LABELS: Record<string, string> = {
  size_mismatch: "Size doesn't match",
  not_enough: "Not enough copies",
  unverified: "Unverified",
  misplaced: "Line looks misplaced",
  slightly_off: "Slightly off",
  verified: "Verified by copies",
};

const TONES: Record<string, string> = {
  size_mismatch: "text-red-400",
  not_enough: "text-muted",
  unverified: "text-amber-300",
  misplaced: "text-red-400",
  slightly_off: "text-amber-300",
  verified: "text-green-400",
};

export function resultLabel(key: string | null | undefined): string {
  return (key && LABELS[key]) || "Not checked yet";
}

export function resultTone(key: string | null | undefined): string {
  return (key && TONES[key]) || "text-muted";
}

/** a left / top share as "51.2/48.8" */
export function splitText(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "–";
  return `${v.toFixed(1)}/${(100 - v).toFixed(1)}`;
}

export function mmText(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "–";
  return `${v.toFixed(2)} mm`;
}

const short = (v: number) => String(Number(v.toFixed(2)));

/** what the design calls normal on one axis, and where that was confirmed from (R6, R7, R14) */
export function normalText(n: AxisNormal | null | undefined): string {
  if (!n) return "–";
  if (n.kind === "even") return "50/50 (even design)";
  if (n.state !== "confirmed") return "unverified: waiting for Phil";
  const nom = n.nominal_mm ? `nominal ${short(n.nominal_mm[0])}/${short(n.nominal_mm[1])} mm` : "nominal";
  const by =
    n.source === "annotations" ? `${n.detail?.annotations ?? 3} hand-placed copies`
      : n.source === "official_image" ? "the official image"
        : n.source === "family" ? "a verified template in the same layout"
          : n.source ?? "?";
  return `${nom}, confirmed by ${by}`;
}

export function misplacedText(list: CopyMisplaced[] | null | undefined): string {
  return (list ?? []).map((m) => m.text).filter(Boolean).join("; ");
}

export function countsText(c: { good_copies?: number; sellers?: number }): string {
  const n = c.good_copies ?? 0;
  const s = c.sellers ?? 0;
  return `${n} ${n === 1 ? "copy" : "copies"} from ${s} ${s === 1 ? "seller" : "sellers"}`;
}

/** R23: a row computed for lines that have changed since */
export function staleNote(r: { stale?: boolean }): string {
  return r.stale ? "The template's lines changed: waiting for copies measured with the new lines." : "";
}

type Filterable = { card_id?: number; result?: string | null; copy_check?: { result?: string } | null };

/** rows whose result is one of keys (none: every row), in the order given */
export function filterRows<T extends Filterable>(rows: T[], keys: readonly string[]): T[] {
  if (!keys.length) return rows;
  return rows.filter((r) => {
    const k = r.result ?? r.copy_check?.result;
    return k != null && keys.includes(k);
  });
}

export type MmById = Record<string, number>;
export type ParseResult = { ok: true; value: MmById } | { ok: false; error: string };

/** "12=5.2, 14=4.8" -> {"12": 5.2, "14": 4.8}: the borderless width per layout setting (R20) */
export function parseMmById(text: string, min = 1, max = 20): ParseResult {
  const value: MmById = {};
  for (const raw of text.split(",")) {
    const part = raw.trim();
    if (!part) continue;
    const m = /^(\S+?)\s*=\s*(\S*)$/.exec(part);
    if (!m) return { ok: false, error: `"${part}": write layout id = mm` };
    const [, id, mm] = m;
    if (!/^[1-9]\d*$/.test(id)) return { ok: false, error: `"${id}" isn't a layout id` };
    const v = Number(mm);
    if (mm === "" || !Number.isFinite(v)) return { ok: false, error: `layout ${id}: "${mm}" isn't a number` };
    if (v < min || v > max) return { ok: false, error: `layout ${id}: between ${min} and ${max} mm` };
    if (id in value) return { ok: false, error: `layout ${id} is listed twice` };
    value[id] = v;
  }
  return { ok: true, value };
}

export function formatMmById(v: MmById | null | undefined): string {
  return Object.keys(v ?? {})
    .sort((a, b) => Number(a) - Number(b))
    .map((k) => `${k}=${(v as MmById)[k]}`)
    .join(", ");
}

/** the copy page's plain split and design-adjusted score (R18, R19); adjusted null while the normal is unverified */
export function designCenteringView(dc: DesignCentering | null | undefined): {
  plain: { lr: string; tb: string };
  adjusted: { lr: string; tb: string } | null;
} | null {
  if (!dc || !dc.plain) return null;
  return {
    plain: { lr: splitText(dc.plain.lr), tb: splitText(dc.plain.tb) },
    adjusted: dc.adjusted ? { lr: splitText(dc.adjusted.lr), tb: splitText(dc.adjusted.tb) } : null,
  };
}
