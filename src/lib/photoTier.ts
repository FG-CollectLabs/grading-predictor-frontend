// Photo sharpness (collectibles-hq#60 R15, R16, R18): the same rule as the
// backend (corner_readings.go photoTier). px/mm = outline height / 88 mm.

export type Tier = "A" | "B" | "C";

/** The worse measured side's tier; null when no side has an outline. */
export function tierOf(pxPerMM: { front?: number | null; back?: number | null }): Tier | null {
  const vals = [pxPerMM.front, pxPerMM.back].filter((v): v is number => typeof v === "number" && v > 0);
  if (!vals.length) return null;
  const worst = Math.min(...vals);
  return worst >= 15 ? "A" : worst >= 10 ? "B" : "C";
}

/** The smallest thing the photo shows (3 px), in mm. */
export function minVisibleMM(ppmm: number): number {
  return Math.round((3 / ppmm) * 1000) / 1000;
}

export function cleanText(minVisible: number): string {
  return `clean = nothing larger than ${+minVisible.toFixed(3)} mm`;
}

export const TIER_HINT: Record<Tier, string> = {
  A: "sharp: shows 0.2 mm",
  B: "shows 0.2-0.3 mm",
  C: "coarse: over 0.3 mm, not used for condition",
};
