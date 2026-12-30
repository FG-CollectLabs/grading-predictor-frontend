// collectibles-hq#299: the photo check's dry-run page logic, kept free of React so it can be tested.
// The check itself runs on the backend (a script, no AI); this only groups, counts and words its answers.

export type PickGroup = "good" | "usable" | "poor" | "without_both_sides" | "not_checked" | "tcgben21";

export const PICK_GROUPS: PickGroup[] = ["good", "usable", "poor", "without_both_sides", "not_checked", "tcgben21"];

export const GROUP_LABEL: Record<PickGroup, string> = {
  good: "Good",
  usable: "Usable",
  poor: "Poor",
  without_both_sides: "Without both sides",
  not_checked: "Not checked",
  tcgben21: "tcgben21",
};

export const RESULT_LABEL: Record<string, string> = {
  good: "good",
  usable: "usable",
  poor: "poor",
  without_both_sides: "without both sides",
  not_checked: "not checked",
  both_sides: "both sides",
  failed: "not a front and a back",
};

export const RESULT_CLASS: Record<string, string> = {
  good: "text-green-400",
  usable: "text-yellow-300",
  poor: "text-red-400",
  without_both_sides: "text-red-300",
  not_checked: "text-muted",
};

/** The picks by group, each group in the order drawn; picks drawn for the seller go to "tcgben21". */
export function groupPicks<T extends { group: string; drawn_for: string }>(picks: T[]): Record<PickGroup, T[]> {
  const out = Object.fromEntries(PICK_GROUPS.map((g) => [g, [] as T[]])) as Record<PickGroup, T[]>;
  for (const p of picks) {
    const g = (p.drawn_for === "seller" ? "tcgben21" : p.group) as PickGroup;
    (out[g] ?? (out[g] = [])).push(p);
  }
  return out;
}

/** The newest mark (highest id) per copy and part: marks are append-only. */
export function latestMarks<T extends { id: number; copy_id: number; part: string }>(marks: T[]): T[] {
  const by = new Map<string, T>();
  for (const m of marks) {
    const k = `${m.copy_id}:${m.part}`;
    const prev = by.get(k);
    if (!prev || m.id > prev.id) by.set(k, m);
  }
  return [...by.values()];
}

/** How many picks have at least one mark. */
export function markProgress(picks: { marks?: Record<string, unknown> | null }[]): { marked: number; total: number } {
  let marked = 0;
  for (const p of picks) {
    const m = p.marks ?? {};
    if (m.front || m.back || m.pair) marked++;
  }
  return { marked, total: picks.length };
}

const CUTOFF: Record<string, { label: string; unit: string }> = {
  ppmm_good: { label: "Card size good from", unit: " px/mm" },
  ppmm_poor: { label: "Card size poor below", unit: " px/mm" },
  sharp_good_px: { label: "Edge blur good up to", unit: " px" },
  sharp_poor_px: { label: "Edge blur poor above", unit: " px" },
  glare_usable_share: { label: "Glare on an edge usable from", unit: "" },
  glare_poor_share: { label: "Glare on an edge poor from", unit: "" },
  tilt_usable_deg: { label: "Tilt good up to", unit: "°" },
  tilt_poor_deg: { label: "Tilt poor above", unit: "°" },
  enlarge_usable_x: { label: "Enlarged usable from", unit: "×" },
  enlarge_poor_x: { label: "Enlarged poor from", unit: "×" },
  corner_margin_mm: { label: "Corner near the border under", unit: " mm" },
};

/** The plain name of a cut-off setting key. */
export function cutoffLabel(key: string): string {
  return CUTOFF[key.replace(/^photo_check\./, "")]?.label ?? key;
}

/** One suggestion as the panel says it: "Card size poor below: 7 → 7.8 px/mm, from 64 marks". */
export function formatSuggestion(s: { key: string; current: number; suggested: number; rests_on: number }): string {
  const d = CUTOFF[s.key.replace(/^photo_check\./, "")] ?? { label: s.key, unit: "" };
  const n = (v: number) => String(Math.round(v * 1000) / 1000);
  return `${d.label}: ${n(s.current)} → ${n(s.suggested)}${d.unit}, from ${s.rests_on} mark${s.rests_on === 1 ? "" : "s"}`;
}

/** The choices for "what it should have been" on a side or the pair. */
export function shouldBeChoices(part: string): string[] {
  return part === "pair" ? ["both_sides", "without_both_sides"] : ["good", "usable", "poor"];
}
