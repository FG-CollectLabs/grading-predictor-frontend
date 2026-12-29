import type { TemplateCheckpoint, TemplateProfileField, TemplateVersion, TemplateVersions } from "../types";

// collectibles-hq#169 R24: the card template's read-only profile view. Plain functions (tested in
// templateProfile.test.ts); the view works on an older backend that sends none of these fields.

/** the profile's fields in display order, with labels (the backend's profileFields) */
export const PROFILE_FIELDS: { key: string; label: string }[] = [
  { key: "type", label: "Type" },
  { key: "gap_left", label: "Gap left" }, { key: "gap_right", label: "Gap right" },
  { key: "gap_top", label: "Gap top" }, { key: "gap_bottom", label: "Gap bottom" },
  { key: "ties", label: "Ties" },
  { key: "border_color_left", label: "Border colour left" }, { key: "border_color_right", label: "Border colour right" },
  { key: "border_color_top", label: "Border colour top" }, { key: "border_color_bottom", label: "Border colour bottom" },
  { key: "texture", label: "Border texture" },
  { key: "art_color_left", label: "Art colour left" }, { key: "art_color_right", label: "Art colour right" },
  { key: "art_color_top", label: "Art colour top" }, { key: "art_color_bottom", label: "Art colour bottom" },
  { key: "contrast_left", label: "Contrast left" }, { key: "contrast_right", label: "Contrast right" },
  { key: "contrast_top", label: "Contrast top" }, { key: "contrast_bottom", label: "Contrast bottom" },
  { key: "family", label: "Layout family" },
  { key: "language", label: "Language" },
  { key: "back_template", label: "Back template" },
];

export const NOT_COMPUTED = "not computed";
export const NOT_CHECKED = "not checked";

const TYPE_TEXT: Record<string, string> = { printed_border: "printed border", frame_line: "frame line", borderless: "borderless" };
const CONTRAST_TEXT: Record<string, string> = { easy: "easy", hard: "hard", no_color: "no colour difference" };

/** one field as text: "not computed" when it's missing, not computed, or has no value (never a default) */
export function fieldText(key: string, f: TemplateProfileField | null | undefined): string {
  if (!f || f.state === "not_computed" || f.value === null || f.value === undefined) return NOT_COMPUTED;
  const v = f.value;
  let s: string;
  if (key.startsWith("gap_") && typeof v === "number") s = `${v.toFixed(2)} mm`;
  else if (key === "ties" && Array.isArray(v)) s = v.length ? v.join(", ") : "none hold";
  else if ((key.startsWith("border_color_") || key.startsWith("art_color_")) && typeof v === "object" && v !== null && "hex" in v) {
    const c = v as { hex: string; tol?: number };
    s = c.tol != null ? `${c.hex} (± ΔE ${c.tol})` : c.hex;
  } else if (key === "type" && typeof v === "string") s = TYPE_TEXT[v] ?? v;
  else if (key.startsWith("contrast_") && typeof v === "string") s = CONTRAST_TEXT[v] ?? v;
  else if (key === "family" && typeof v === "number") s = `family ${v}`;
  else s = String(v);
  return f.state === "set" ? `${s} (set${f.by ? ` by ${f.by}` : ""})` : s;
}

/** a colour swatch's CSS colour, or null */
export function swatch(f: TemplateProfileField | null | undefined): string | null {
  if (!f || f.state === "not_computed" || typeof f.value !== "object" || f.value === null) return null;
  const hex = (f.value as { hex?: unknown }).hex;
  return typeof hex === "string" && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : null;
}

function byText(c: TemplateCheckpoint): string {
  if (c.ai) return `AI session ${c.ai.model}${c.ai.session ? ` · ${c.ai.session}` : ""}`;
  return c.by.replace(/^user:/, "");
}

/** a checkpoint as text: who and when, or "not checked" */
export function checkpointText(c: TemplateCheckpoint | null | undefined): string {
  if (!c || !c.by || !c.at) return NOT_CHECKED;
  return `${byText(c)}, ${c.at.slice(0, 16).replace("T", " ")}`;
}

export const CHECKPOINTS: { key: "created" | "auto_checks_passed" | "ai_validated" | "approved_by_phil"; label: string }[] = [
  { key: "created", label: "Created" },
  { key: "auto_checks_passed", label: "Automatic checks passed" },
  { key: "ai_validated", label: "AI validated" },
  { key: "approved_by_phil", label: "Approved by Phil" },
];

const STATUS_TEXT: Record<string, string> = {
  none: "no template", building: "building", proposed: "proposed", needs_person: "needs a person",
  active: "active", retired: "retired", failed: "failed",
};

export function statusText(s: string | null | undefined): string {
  return s ? STATUS_TEXT[s] ?? s : "unknown";
}

export interface ProfileView {
  status: string;
  version: TemplateVersion | null;
  rows: { key: string; label: string; text: string; color: string | null }[];
  checkpoints: { key: string; label: string; text: string }[];
  remeasureCount: number | null;
  versionText: string;
  stored: boolean;
}

/** the version to show: the live one, else the newest */
export function shownVersion(r: TemplateVersions | null | undefined): TemplateVersion | null {
  const vs = r?.versions ?? [];
  return vs.find((v) => v.live) ?? vs[0] ?? null;
}

/** everything the panel shows, safe on a missing or partial response (an older backend) */
export function profileFromResponse(r: TemplateVersions | null | undefined, fallbackStatus?: string): ProfileView {
  const v = shownVersion(r);
  const prof = v?.profile ?? {};
  const created = v?.checkpoints?.created;
  return {
    status: statusText(r?.status ?? fallbackStatus ?? "none"),
    version: v,
    rows: PROFILE_FIELDS.map((f) => ({ key: f.key, label: f.label, text: fieldText(f.key, prof[f.key]), color: swatch(prof[f.key]) })),
    checkpoints: CHECKPOINTS.map((c) => ({ key: c.key, label: c.label, text: checkpointText(v?.checkpoints?.[c.key] ?? null) })),
    remeasureCount: typeof r?.remeasure_count === "number" ? r.remeasure_count : null,
    versionText: v ? `version ${v.version}${created?.by ? `, set by ${created.ai ? byText(created) : created.by.replace(/^user:/, "")}` : ""}${created?.origin === "unknown" ? " (origin unknown)" : ""}` : "no version",
    stored: r?.versions_stored ?? false,
  };
}

/** the confirm text before a change that re-measures copies (R21) */
export function remeasureConfirmText(what: string, n: number): string {
  return n === 0 ? `${what}: no unreviewed copies are re-measured. Go ahead?`
    : `${what}: ${n} unreviewed ${n === 1 ? "copy is" : "copies are"} measured again. Accepted measurements are kept. Go ahead?`;
}
