import type { InspectionFeedback, InspectionFinding, InspectionTile, InspectionVerdict, PhotoInspection } from "../types";

// Photo inspection on the copy page (collectibles-hq#49 R40): the parts of the
// Corners and Edges steps' inspection panel that are plain logic. The
// inspection is shown beside the checklist only; it never sets a row or the odds.

// never "Clean", "OK" or "Good" (R35)
export const VERDICT_LABEL: Record<InspectionVerdict, string> = {
  skip: "Skip", look_closer: "Look closer", cannot_judge: "Can't judge", no_red_flags: "No red flags visible",
};

export type StepKind = "corners" | "edges";

// isKind: does a finding's (or unreadable area's) place belong to this step?
export function isKind(location: string, kind: StepKind): boolean {
  const l = location.toLowerCase();
  return kind === "corners" ? l.includes("corner") : l.includes("edge");
}

// findingsFor: this step's findings, with their index in the answer (feedback is by index).
export function findingsFor(insp: Pick<PhotoInspection, "raw_output"> | null | undefined, kind: StepKind): { f: InspectionFinding; i: number }[] {
  return (insp?.raw_output?.findings ?? []).map((f, i) => ({ f, i })).filter(({ f }) => isKind(f.location, kind));
}

// unreadableFor: this step's unreadable areas, the model's and the measured
// back corners', never shown as fine (R39).
export function unreadableFor(insp: Pick<PhotoInspection, "raw_output" | "measurements"> | null | undefined, kind: StepKind): { location: string; why: string }[] {
  const out = (insp?.raw_output?.unreadable ?? []).filter((u) => isKind(u.location, kind)).map((u) => ({ location: placeText(u.location), why: u.why }));
  if (kind === "corners") {
    for (const [c, m] of Object.entries(insp?.measurements?.sides?.back ?? {})) {
      const loc = `back corner ${placeText(c)}`;
      if (m.unreadable && !out.some((o) => o.location.toLowerCase() === loc)) out.push({ location: loc, why: m.why ?? "the measurement couldn't read it" });
    }
  }
  return out;
}

// sheetsFor: the stored sheets this step shows, back first.
export function sheetsFor(tiles: InspectionTile[] | null | undefined, kind: StepKind): string[] {
  const want = kind === "corners" ? ["back_corners", "front_corners", "peer_corners"] : ["back_edges_tb", "back_edges_lr", "front_edges_tb", "front_edges_lr"];
  const have = new Set((tiles ?? []).map((t) => t.sheet).filter(Boolean));
  return want.filter((s) => have.has(s));
}

export function placeText(loc: string): string {
  return loc.replace(/_/g, " ").replace(/\b(top|bottom) (left|right)\b/g, "$1-$2").trim();
}

// tileFor: a finding's tile (by id), else that side's corner or edge tile at the place.
export function tileFor(tiles: InspectionTile[] | null | undefined, f: Pick<InspectionFinding, "tile_id" | "side" | "location">): InspectionTile | undefined {
  const ts = tiles ?? [];
  const byId = f.tile_id ? ts.find((t) => t.id === f.tile_id) : undefined;
  if (byId) return byId;
  const corner = /(top|bottom)_(left|right)/.exec(f.location);
  if (corner) return ts.find((t) => t.side === f.side && t.kind === "corner" && t.position === corner[0]);
  const edge = /edge_(top|bottom|left|right)/.exec(f.location);
  if (edge) return ts.find((t) => t.side === f.side && t.kind === "edge" && t.position.startsWith(edge[1]));
  return undefined;
}

// circleFor: the box (fractions of the tile) as a circle in displayed pixels.
export function circleFor(box: [number, number, number, number] | undefined, tile: Pick<InspectionTile, "w" | "h">, scale = 1): { cx: number; cy: number; r: number } | null {
  if (!box || box.length !== 4) return null;
  const [x0, y0, x1, y1] = box.map((v) => Math.min(1, Math.max(0, v)));
  const w = tile.w * scale, h = tile.h * scale;
  const r = Math.max(Math.abs(x1 - x0) * w, Math.abs(y1 - y0) * h) / 2 + 6 * scale;
  return { cx: ((x0 + x1) / 2) * w, cy: ((y0 + y1) / 2) * h, r: Math.max(r, 10 * scale) };
}

// findingLabel: the latest Right / False alarm / Can't tell for a finding (R42).
export function findingLabel(feedback: InspectionFeedback[] | undefined, inspectionId: number, index: number): string | undefined {
  const f = (feedback ?? []).filter((x) => x.kind === "finding" && x.inspection_id === inspectionId && x.finding_index === index);
  f.sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id);
  return f.length ? f[f.length - 1].label ?? undefined : undefined;
}

// measuredText: a back corner's measurement for the corners step.
export function measuredText(m?: { inward_mm?: number | null; angle_deg?: number | null; unreadable?: boolean; why?: string; confidence?: string }): string {
  if (!m) return "";
  if (m.unreadable) return `unreadable (${m.why ?? "no reading"})`;
  if (m.inward_mm == null) return "";
  return `${m.inward_mm.toFixed(2)} mm in at ${m.angle_deg}°${m.confidence === "low" ? " (vs an ideal corner: few peers)" : " (vs peers)"}`;
}
