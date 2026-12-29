// The Defects page's text (collectibles-hq#175 R16, R17): the backend decides the
// verdict; these only word it and format rates and ranges.

const VERDICT: Record<string, string> = {
  explains_9: "Explains a 9",
  no_difference: "No difference seen",
  too_few: "Too few to tell",
  not_reviewed: "Not reviewed yet",
};

export function verdictLabel(v: string): string {
  return VERDICT[v] ?? v;
}

/** 0.4 -> "40%"; no copies reviewed (null) -> "–". */
export function fmtRate(r: number | null | undefined): string {
  return r == null || Number.isNaN(r) ? "–" : `${Math.round(r * 100)}%`;
}

/** The 95% range: "31%–50%", or "–". */
export function fmtRange(lo: number | null | undefined, hi: number | null | undefined): string {
  return lo == null || hi == null ? "–" : `${fmtRate(lo)}–${fmtRate(hi)}`;
}

export const SOURCE_LABEL: Record<string, string> = {
  person: "Person reviews (full, blind)",
  ai_session: "AI session reviews (blind)",
  ai_check: "AI check (corners and edges)",
};

export const EXCLUDED_LABEL: Record<string, string> = {
  legacy: "person reviews from before unchecked rows were kept (legacy)",
  not_blind: "reviews not made blind",
  ai_before_verified: "AI checks from before the prompt was verified grade-free",
  other_grade: "reviews of other graders or grades (only PSA 10 and PSA 9 are compared)",
};
