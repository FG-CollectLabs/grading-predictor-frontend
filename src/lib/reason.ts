import type { ReasonCandidate } from "../types";
import { fmtMM } from "./markGeometry";

// "Likely reason" for a 9 (collectibles-hq#175 R13): offered after the reveal, for a copy graded 9 only.

const words = (s: string) => s.replace(/_/g, " ");

/** "front · surface · scratch · face · 2.4 mm" */
export function reasonCandidateText(c: ReasonCandidate): string {
  const size = c.size_mm != null ? ` · ${Number(c.size_mm.toFixed(3))} mm` : "";
  return `${c.side} · ${c.kind} · ${words(c.issue)} · ${words(c.part)}${size}`;
}

export function showReasonPicker(s: { grade_is_9: boolean; revealed: boolean } | null | undefined): boolean {
  return !!s && s.grade_is_9 && s.revealed;
}

export const sameCandidate = (a: ReasonCandidate, b: ReasonCandidate) =>
  a.review_id === b.review_id && a.side === b.side && a.kind === b.kind && a.part === b.part && a.issue === b.issue;

export { fmtMM };
