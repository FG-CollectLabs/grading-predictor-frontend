// The Golden set page's logic (collectibles-hq#172), kept out of React so it can be tested:
// the keyboard shortcuts, what happens after a choice, the progress rows, "not available yet",
// and where the zoomed strips sit on the straightened card.
import type { GoldenProgress } from "../types";

export type GoldenChoice = "confirm" | "fix" | "cant_see";
export type GoldenKeyAction = GoldenChoice | "toggle_tag";

/** R2: the three choices (and the speckled/holo tag), each with its keys and the hint shown on its button. */
export const KEYS: { action: GoldenKeyAction; keys: string[]; label: string; hint: string }[] = [
  { action: "confirm", keys: ["1", "y"], label: "All lines right, I can see them", hint: "1 / Y" },
  { action: "fix", keys: ["2", "f"], label: "Fix it", hint: "2 / F" },
  { action: "cant_see", keys: ["3", "n"], label: "Can't see every line", hint: "3 / N" },
  { action: "toggle_tag", keys: ["h"], label: "Speckled or holo border", hint: "H" },
];

const BY_KEY = new Map(KEYS.flatMap((k) => k.keys.map((key) => [key, k.action] as const)));

type KeyLike = {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  target?: { tagName?: string; isContentEditable?: boolean } | null;
};

/** The action for a key press, or null: keys typed into a field or pressed with Ctrl / Cmd / Alt do nothing. */
export function choiceForKey(e: KeyLike): GoldenKeyAction | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  const t = e.target;
  if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes((t.tagName ?? "").toUpperCase()))) return null;
  if (!e.key || e.key.length !== 1) return null;
  return BY_KEY.get(e.key.toLowerCase()) ?? null;
}

/** R2, R4: confirm and can't see move on to the next side; fix opens the editor for this one. */
export function nextAfter(choice: GoldenChoice): "next" | "editor" {
  return choice === "fix" ? "editor" : "next";
}

export interface KindRow {
  kind: string;
  label: string;
  side: string;
  confirmed: number;
  target: number;
  testShare: number;
  left: number;
  pct: number; // 0-100, capped
  done: boolean;
}

/** R6: one row per kind: confirmed / target and how far along (capped at 100 %). */
export function kindRows(p: Pick<GoldenProgress, "kinds"> | null | undefined): KindRow[] {
  return (p?.kinds ?? []).map((k) => {
    const target = Math.max(0, k.target ?? 0);
    const confirmed = Math.max(0, k.confirmed ?? 0);
    const pct = target > 0 ? Math.min(100, (100 * confirmed) / target) : confirmed > 0 ? 100 : 0;
    return {
      kind: k.kind, label: k.label ?? k.kind, side: k.side, confirmed, target,
      testShare: k.test_share ?? 0, left: k.candidates_left ?? 0, pct, done: confirmed >= target,
    };
  });
}

/** An older backend (404) or one without the migration (available: false): "Golden set not available yet". */
export function isNotAvailable(x: unknown): boolean {
  if (!x || typeof x !== "object") return false;
  const o = x as { status?: unknown; available?: unknown };
  if (o.status === 404) return true;
  return o.available === false;
}

export interface Rect { x: number; y: number; w: number; h: number }

const CARD_W_MM = 63;
const CARD_H_MM = 88;
const STRIP_EXTRA_MM = 3; // past the inner line, into the art
const CORNER_MM = 8;

const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** R1: in the straightened card (63 x 88 mm at ppmm px per mm), each side strip is the full edge by
 * (its border + 3 mm), and each corner an 8 mm square. The quad only says the photo was straightened. */
export function stripRects(_quad: unknown, inner: { left: number; right: number; top: number; bottom: number }, ppmm: number) {
  const W = r3(CARD_W_MM * ppmm), H = r3(CARD_H_MM * ppmm);
  const d = (mm: number) => r3((mm + STRIP_EXTRA_MM) * ppmm);
  const c = r3(CORNER_MM * ppmm);
  return {
    strips: {
      top: { x: 0, y: 0, w: W, h: d(inner.top) },
      bottom: { x: 0, y: r3(H - d(inner.bottom)), w: W, h: d(inner.bottom) },
      left: { x: 0, y: 0, w: d(inner.left), h: H },
      right: { x: r3(W - d(inner.right)), y: 0, w: d(inner.right), h: H },
    },
    corners: {
      tl: { x: 0, y: 0, w: c, h: c },
      tr: { x: r3(W - c), y: 0, w: c, h: c },
      br: { x: r3(W - c), y: r3(H - c), w: c, h: c },
      bl: { x: 0, y: r3(H - c), w: c, h: c },
    },
  };
}
