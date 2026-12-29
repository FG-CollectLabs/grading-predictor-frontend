// Circles on the corner tiles and edge strips (collectibles-hq#60 R10-R12).
// A circle is stored as fractions of its tile (x, r of the width, y of the
// height); its size in mm is the diameter at the tile's own scale, so it
// doesn't depend on how big the tile is drawn. The backend stores the same
// value (condition.go markSizeMM); this copy is for showing it while dragging.

export const TILE_PX_PER_MM = { corners: 34, edges: 18, surface: 12 } as const;

type Kind = keyof typeof TILE_PX_PER_MM;

/** The tiles' natural widths in px (inspect.go), for when the image hasn't loaded yet. */
export function tileWidthPx(kind: Kind, part: string): number {
  if (kind === "surface") return 744; // the card face 0.5 mm inside the cut (collectibles-hq#175)
  if (kind === "corners") return 238;
  return part === "left" || part === "right" ? 1404 : 954;
}

/** Diameter in mm of a circle of radius r (fraction of the tile width). */
export function sizeMM(r: number, tileWidthPx: number, pxPerMM: number): number {
  return (2 * r * tileWidthPx) / pxPerMM;
}

/** Radius as a fraction of the displayed width, from the centre to the pointer. */
export function rFromDrag(centre: { x: number; y: number }, point: { x: number; y: number }, displayWidthPx: number): number {
  return Math.hypot(point.x - centre.x, point.y - centre.y) / displayWidthPx;
}

export function fmtMM(mm: number): string {
  return mm < 0.1 ? mm.toFixed(3) : mm.toFixed(2);
}

/** What a mark of each issue can be (backend conditionDefects). Whitening is the person's choice. */
export const DEFECTS = {
  corners: {
    whitening: { nick: "nick", edge_wear: "edge wear", uneven_cut: "uneven cut" },
    softening: { soft: "soft" }, ding_bend: { ding: "ding" }, foil_chip: { foil_chip: "foil chip" },
  },
  edges: {
    whitening: { nick: "nick", edge_wear: "edge wear" },
    rough_cut: { rough_cut: "rough cut" }, dent: { dent: "dent" }, layer_split: { layer_split: "layer split" }, ink: { ink: "ink" },
  },
  surface: {
    scratch: { scratch: "scratch" }, print_line: { print_line: "print line" }, dent: { dent: "dent" }, stain: { stain: "stain" }, other: { other: "other" },
  },
} as const;

/** The defects a mark of this issue can be: one = filled in, several = the person picks. */
export function defectsFor(kind: Kind, issue: string | undefined): [string, string][] {
  const d = (DEFECTS[kind] as Record<string, Record<string, string>>)[issue ?? ""];
  return d ? Object.entries(d) : [];
}
