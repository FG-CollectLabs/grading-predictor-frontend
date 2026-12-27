// Exact border gaps (collectibles-hq#168 R11, R13, R14). Quads are [TL, TR, BR, BL] in photo pixels;
// the card is 63 x 88 mm. The cut (outer quad) maps to the card rectangle by a homography, so a tilted
// or skewed photo still reads in millimetres. Plain functions, tested in edgeGaps.test.ts.

export type Quad = number[][];
export type Edge = "left" | "right" | "top" | "bottom";
export type Gaps = Record<Edge, number>;

const W = 63;
const H = 88;

/** Solve A x = b (8 x 8) by Gaussian elimination with partial pivoting. */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c] || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / d;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[n] / (r[i] || 1e-12));
}

/** The homography taking src[i] to dst[i] (4 points each). */
function homography(src: Quad, dst: Quad): number[] {
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i];
    const [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  return [...solve(A, b), 1];
}

function apply(h: number[], [x, y]: number[]): number[] {
  const w = h[6] * x + h[7] * y + h[8];
  return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
}

const CARD: Quad = [[0, 0], [W, 0], [W, H], [0, H]];

/** Mean mm from the cut to the art line on each side, through the quad's mapping. */
export function gapsOf(quad: Quad, art: Quad): Gaps {
  const h = homography(quad, CARD);
  const [tl, tr, br, bl] = art.map((p) => apply(h, p));
  return {
    left: (tl[0] + bl[0]) / 2,
    right: W - (tr[0] + br[0]) / 2,
    top: (tl[1] + tr[1]) / 2,
    bottom: H - (bl[1] + br[1]) / 2,
  };
}

// the corners an edge owns, and the corner each slides away from (along the neighbouring edge)
const EDGE_CORNERS: Record<Edge, [number, number][]> = {
  left: [[0, 1], [3, 2]],
  right: [[1, 0], [2, 3]],
  top: [[0, 3], [1, 2]],
  bottom: [[3, 0], [2, 1]],
};

function stretched(quad: Quad, edge: Edge, s: number): Quad {
  const out = quad.map((p) => p);
  for (const [c, anchor] of EDGE_CORNERS[edge]) {
    const a = quad[anchor];
    out[c] = [a[0] + (quad[c][0] - a[0]) * s, a[1] + (quad[c][1] - a[1]) * s];
  }
  return out;
}

/** The quad with one edge's two corners slid along their neighbouring edges so that edge's gap reads
 * `mm`. The art line and the other two corners don't move. */
export function moveEdgeToGap(quad: Quad, art: Quad, edge: Edge, mm: number): Quad {
  const f = (s: number) => gapsOf(stretched(quad, edge, s), art)[edge] - mm;
  // the gap grows as the edge moves out (s > 1); widen the bracket until it holds the answer
  let lo = 0.9;
  let hi = 1.1;
  for (let i = 0; i < 40 && f(lo) > 0; i++) lo = 1 - (1 - lo) * 1.5;
  for (let i = 0; i < 40 && f(hi) < 0; i++) hi = 1 + (hi - 1) * 1.5;
  for (let i = 0; i < 100 && hi - lo > 1e-12; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < 0) lo = mid;
    else hi = mid;
  }
  const out = stretched(quad, edge, (lo + hi) / 2);
  // untouched corners stay the same arrays' values exactly
  return out.map((p) => [...p]);
}

/** Keep the inner lines where they are on the photo when the cut moves (R13): the art stays on the
 * same pixels; the gaps are read again through the new cut. */
export function keepLines(_oldQuad: Quad, oldArt: Quad, newQuad: Quad): { art: Quad; inner_mm: Gaps } {
  const art = oldArt.map((p) => [...p]);
  return { art, inner_mm: gapsOf(newQuad, art) };
}

/** The art line for given gaps through the cut (to draw the inner lines when the server sent none). */
export function artFromGaps(quad: Quad, g: Gaps): Quad {
  const h = homography(CARD, quad);
  return [[g.left, g.top], [W - g.right, g.top], [W - g.right, H - g.bottom], [g.left, H - g.bottom]].map((p) => apply(h, p));
}
