// Blind mode on the Corners and Edges steps (collectibles-hq#60 R19, R20):
// until the review is saved nothing on screen names the grade, so the labels
// aren't anchored to it.

const PREF = "pg.blindMode";

/** On unless switched off. */
export function blindPref(): boolean {
  try {
    return localStorage.getItem(PREF) !== "off";
  } catch {
    return true;
  }
}

export function setBlindPref(on: boolean) {
  try {
    localStorage.setItem(PREF, on ? "on" : "off");
  } catch { /* no storage: stays on */ }
}

export const BLIND_STEPS = ["corners", "edges", "surface"] as const;

export function isBlindStep(pref: boolean, step: string, saved: boolean): boolean {
  return pref && (BLIND_STEPS as readonly string[]).includes(step) && !saved;
}

/** collectibles-hq#175 R10: nothing turns blind off in an AI session (the switch isn't shown there). */
export function blindForced(aiSession: boolean): boolean {
  return aiSession;
}

// what may stay in the URL: none of these can reveal a grade
const KEEP = new Set(["station", "state", "tier", "sort", "qk"]);
const STORE = "pg.queue.";

function newKey(): string {
  const a = new Uint32Array(2);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(a);
  else { a[0] = Math.random() * 2 ** 32; a[1] = Math.random() * 2 ** 32; }
  return a[0].toString(36) + a[1].toString(36);
}

/** The queue's filters that could name the grade (grade, grader, label, search, card…) move to
 *  sessionStorage behind a fresh key; the URL keeps only station, state, tier, sort and that key. */
export function sanitizeQueue(search: string): { url: string; stored?: string } {
  const p = new URLSearchParams(search.replace(/^\?/, ""));
  const keep = new URLSearchParams(), hidden = new URLSearchParams();
  p.forEach((v, k) => (KEEP.has(k) ? keep : hidden).append(k, v));
  if ([...hidden.keys()].length === 0) return { url: keep.toString() ? `?${keep}` : "" };
  const prev = keep.get("qk");
  if (prev) { // already sanitized once: fold the old hidden filters in
    new URLSearchParams(readStore(prev)).forEach((v, k) => { if (!hidden.has(k)) hidden.append(k, v); });
  }
  const qk = newKey();
  const stored = hidden.toString();
  try { sessionStorage.setItem(STORE + qk, stored); } catch { /* no storage: the list just loses those filters */ }
  keep.set("qk", qk);
  return { url: `?${keep}`, stored };
}

function readStore(qk: string): string {
  try { return sessionStorage.getItem(STORE + qk) ?? ""; } catch { return ""; }
}

/** The full list query for a (possibly sanitized) search: the hidden filters put back, qk dropped. */
export function queueParams(search: string): string {
  const p = new URLSearchParams(search.replace(/^\?/, ""));
  const qk = p.get("qk");
  if (qk) {
    p.delete("qk");
    new URLSearchParams(readStore(qk)).forEach((v, k) => { if (!p.has(k)) p.append(k, v); });
  }
  return p.toString();
}

const SIDES = ["front", "back"] as const;
const PARTS = {
  corners: ["top_left", "top_right", "bottom_right", "bottom_left"],
  edges: ["top", "right", "bottom", "left"],
  surface: ["face"],
} as const;

// mulberry32: a small seeded generator, so the order holds while you work on a copy
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The side x part tiles in a random order for this seed (R20): 8 for corners / edges, 2 for surface. */
export function shuffledParts(seed: number, kind: "corners" | "edges" | "surface"): { side: "front" | "back"; part: string }[] {
  const out: { side: "front" | "back"; part: string }[] = [];
  for (const side of SIDES) for (const part of PARTS[kind]) out.push({ side, part });
  const r = rng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A per-session number mixed into the tile order seed. */
export function sessionSeed(): number {
  try {
    let s = sessionStorage.getItem("pg.blindSeed");
    if (!s) { s = String(Math.floor(Math.random() * 2 ** 31)); sessionStorage.setItem("pg.blindSeed", s); }
    return Number(s);
  } catch {
    return 1;
  }
}
