import type { CornerReadingSide } from "../types";

// The Corners step's per-corner readings (GET /v1/copies/{id}/corner-readings).
// null when there's nothing to show, so the step renders as before when the
// route is missing or the side wasn't measured.

export interface CornerRow { label: string; text: string; worst: boolean; notFound: boolean }
export interface CornerReadingView { rows: CornerRow[]; footer: string | null }

export function formatSide(side?: CornerReadingSide | null): CornerReadingView | null {
  const corners = side?.corners ?? [];
  if (corners.length === 0) return null;
  const worst = side?.worst?.name;
  const rows = corners.map((c): CornerRow => {
    const label = c.name.replace(/_/g, " ");
    if (!c.found) {
      const why = (c.flags ?? []).filter((f) => f).join(", ");
      return { label, text: why ? `not found (${why.replace(/_/g, " ")})` : "not found", worst: false, notFound: true };
    }
    const rms = c.roundness_rms_mm != null ? `${c.roundness_rms_mm.toFixed(3)} mm off-round` : "no reading";
    const r = c.radius_mm != null ? ` · r ${c.radius_mm.toFixed(2)} mm` : "";
    return { label, text: rms + r, worst: c.name === worst, notFound: false };
  });
  return { rows, footer: footerText(side) };
}

function footerText(side?: CornerReadingSide | null): string | null {
  const p = side?.photo;
  if (!p || p.px_per_mm == null) return null;
  const tile = p.tile_px_per_mm ?? 34;
  const parts = [`photo ${p.px_per_mm.toFixed(1)} px/mm`];
  if (p.engine_px_per_mm == null) parts.push("below 6 px/mm: corners not read");
  else if (p.engine_px_per_mm < p.px_per_mm) parts.push(`engine reads at ${p.engine_px_per_mm.toFixed(0)} px/mm`);
  const up = p.tile_upsample ?? tile / p.px_per_mm;
  parts.push(`tile ${tile} px/mm, ${up.toFixed(1)}× ${up >= 1 ? "upsampled" : "downsampled"}`);
  return parts.join(" · ");
}
