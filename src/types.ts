export interface Card {
  id: number;
  game: string;
  set_code: string;
  set_name: string;
  card_name: string;
  card_number: string;
  created_at: string;
  cert_count: number;
  psa10_count: number;
  psa9_count: number;
  image_url: string | null;
  market_display_key: string | null;
}

export interface CardDetail {
  id: number;
  game: string;
  set_code: string;
  set_name: string;
  card_name: string;
  card_number: string;
  created_at: string;
  image_url: string | null;
  market_display_key: string | null;
}

export interface CertRow {
  id: number;
  card_id: number;
  cert_number: string;
  grader: string;
  grade_received: number | null;
  graded_at: string | null;
  notes: string | null;
  category: CertCategory;
  purpose: CertPurpose;
  created_at: string;
  grade: number | null;
  grade_label: GradeLabel | null;
  source: CopySource;
  source_ref: string | null;
  front_image: string | null;
  back_image: string | null;
  centering_front_lr: number | null;
  centering_front_tb: number | null;
  centering_back_lr: number | null;
  centering_back_tb: number | null;
  surface_front: SurfaceGrade | null;
  surface_back: SurfaceGrade | null;
  corner_tl: CornerGrade | null;
  corner_tr: CornerGrade | null;
  corner_bl: CornerGrade | null;
  corner_br: CornerGrade | null;
  edge_top: EdgeGrade | null;
  edge_bottom: EdgeGrade | null;
  edge_left: EdgeGrade | null;
  edge_right: EdgeGrade | null;
  inspection_source: "manual" | "auto" | null;
}

export interface InspectionRow {
  id: number;
  cert_id: number;
  centering_front_lr: number | null;
  centering_front_tb: number | null;
  centering_front_rotation: number | null;
  centering_back_lr: number | null;
  centering_back_tb: number | null;
  centering_back_rotation: number | null;
  surface_front: SurfaceGrade | null;
  surface_back: SurfaceGrade | null;
  corner_tl: CornerGrade | null;
  corner_tr: CornerGrade | null;
  corner_bl: CornerGrade | null;
  corner_br: CornerGrade | null;
  edge_top: EdgeGrade | null;
  edge_bottom: EdgeGrade | null;
  edge_left: EdgeGrade | null;
  edge_right: EdgeGrade | null;
  notes: string | null;
  source: "manual" | "auto";
  created_at: string;
  corners_defective_cut: number | null;
  corners_major_whitening: number | null;
  corners_minor_whitening: number | null;
  corners_micro_whitening: number | null;
  edges_whitening: number | null;
  surface_dead_pixels: number | null;
  surface_dimples: number | null;
  surface_print_lines: number | null;
}

export interface StatRow {
  centering_bucket: "centered" | "near_centered" | "off_center";
  surface_front: string;
  surface_back: string;
  grade_received: number | null;
  count: number;
}

export type SurfaceGrade = "clean" | "light_scratch" | "heavy_scratch" | "print_line" | "print_dot";
export type CornerGrade = "sharp" | "light_wear" | "heavy_wear";
export type EdgeGrade = "clean" | "light_wear" | "heavy_wear" | "nick";
export type CertCategory = "raw" | "psa9" | "psa10" | "cgc9" | "cgc10" | "bgs9" | "bgs9pt5" | "bgs10" | "graded";
export type GradeLabel = "pristine" | "black_label" | "flawless";
export type CopySource = "manual" | "owned" | "ebay" | "fanatics" | "consigner" | "other";
export type CertPurpose = "analytics" | "grading_tracker" | "buy_and_grade" | "crack_and_regrade" | "backtest";

export interface CertFullDetail {
  id: number;
  card_id: number;
  cert_number: string;
  grader: string;
  grade_received: number | null;
  graded_at: string | null;
  notes: string | null;
  category: CertCategory;
  purpose: CertPurpose;
  created_at: string;
  grade: number | null;
  grade_label: GradeLabel | null;
  source: CopySource;
  source_ref: string | null;
  front_image: string | null;
  back_image: string | null;
}

export interface CreateCardRequest {
  game: string;
  set_code: string;
  set_name: string;
  card_name: string;
  card_number: string;
  image_url?: string;
  market_display_key?: string;
}

export interface CreateCertRequest {
  card_id: number;
  cert_number?: string;
  grader?: string;
  notes?: string;
  category?: CertCategory;
  purpose?: CertPurpose;
  grade?: number | null;
  grade_label?: GradeLabel | null;
  source?: CopySource;
  source_ref?: string | null;
  regrade_of?: number | null;
}

export interface CopyGradeCount {
  grader: string;
  grade: number | null;
  grade_label: GradeLabel | null;
  copies: number;
  both_photos: number;
}

export interface CopiesSummary {
  card_id: number;
  copies: number;
  both_photos: number;
  by_grade: CopyGradeCount[];
}

export interface CreateInspectionRequest {
  centering_front_lr?: number | null;
  centering_front_tb?: number | null;
  centering_front_rotation?: number | null;
  centering_back_lr?: number | null;
  centering_back_tb?: number | null;
  centering_back_rotation?: number | null;
  surface_front?: SurfaceGrade | null;
  surface_back?: SurfaceGrade | null;
  corner_tl?: CornerGrade | null;
  corner_tr?: CornerGrade | null;
  corner_bl?: CornerGrade | null;
  corner_br?: CornerGrade | null;
  edge_top?: EdgeGrade | null;
  edge_bottom?: EdgeGrade | null;
  edge_left?: EdgeGrade | null;
  edge_right?: EdgeGrade | null;
  notes?: string;
  source?: "manual" | "auto";
  corners_defective_cut?: number | null;
  corners_major_whitening?: number | null;
  corners_minor_whitening?: number | null;
  corners_micro_whitening?: number | null;
  edges_whitening?: number | null;
  surface_dead_pixels?: number | null;
  surface_dimples?: number | null;
  surface_print_lines?: number | null;
}

// Market tracker types (from market.futuregadgetlabs.com)
export interface GradedSnapshot {
  company: string;
  grade: string;
  data_source: string;
  week_start_date: string;
  market_price_cents: number | null;
  last_sale_cents: number | null;
  pop_count: number | null;
  pop_total: number | null;
  gem_rate_pct: number | null;
}

export interface GradedMarketData {
  display_key: string;
  snapshots: GradedSnapshot[];
}

export interface GemRateRow {
  company: string;
  grade: string;
  pop_count: number | null;
  pop_total: number | null;
  gem_rate_pct: number | null;
  week: string;
}

export interface GemRateData {
  display_key: string;
  gem_rates: GemRateRow[];
}

// ── Copies browser / triage review ───────────────────────────────────────────

export type TriageStatus = "pending" | "working" | "done" | "needs_ai" | "failed" | "skipped";
export type ReviewVerdict = "ok" | "fixed" | "unusable";

export interface CopyRow {
  id: number;
  card_id: number;
  card_name: string;
  set_name: string;
  card_number: string;
  language: string | null;
  grader: string;
  grade: number | null;
  grade_label: GradeLabel | null;
  cert_number: string;
  source: string;
  source_ref: string | null;
  source_title: string | null;
  triage_status: TriageStatus | null;
  cert_source: "feed" | "qr" | "barcode" | "ai" | "manual" | null;
  flags: string[];
  needs_review: boolean;
  verdict: ReviewVerdict | null;
  reviewed_at: string | null;
  front_image: string | null;
  back_image: string | null;
  card_image?: string | null;
  updated_at: string;
  front_centering: CenteringBrief | null;
  back_centering: CenteringBrief | null;
  bought_at?: string | null;          // raw copies: when it was bought
  bought_price_cents?: number | null;
}

export interface CopyList {
  items: CopyRow[];
  total: number;
  counts?: { needs_review: number; unreviewed: number; reviewed: number; both_photos: number };
  // corners / edges station lists (collectibles-hq#60): each copy's photo tier (absent = none)
  tiers?: Record<string, "A" | "B" | "C">;
  tier_counts?: Partial<Record<"A" | "B" | "C" | "none", number>>;
}

// repeat slabs by back image (backend dedupe_image.go, collectibles-hq#60)
export interface DuplicatePair {
  copy_id: number; duplicate_of: number; distance: number;
  card_id: number; card_name: string; grader: string; grade: number | null; grade_label: string;
}
export interface DuplicateDryRun { enabled: boolean; merges: DuplicatePair[]; candidates: DuplicatePair[]; hashed: number; groups: number }
export interface DuplicateCandidate {
  id: number; copy_id: number; other_id: number; distance: number; status: "open" | "same" | "different";
  created_at: string; decided_by: string | null; decided_at: string | null;
}

export interface CopyPhoto {
  position: number;
  url: string;
  thumb_url: string;
  status: string;
  label: "front" | "back" | "closeup" | "other" | null;
  score: number | null;
  side: "front" | "back" | null;
}

export interface CopyTriage {
  status: TriageStatus;
  front_pos: number | null;
  back_pos: number | null;
  auto_front_pos: number | null;
  auto_back_pos: number | null;
  forced_front_pos: number | null;
  forced_back_pos: number | null;
  cert_source: string | null;
  detail: {
    ai_photos?: { front: number | null; back: number | null; confidence: number; reason: string; model: string; at: string };
    ai_label?: { card_name?: string; card_number?: string; grade?: number | null; grader?: string;
      card_match?: boolean; grade_match?: boolean; grader_match?: boolean; cert_match?: boolean };
    flags?: string[]; photos?: Record<string, { label: string; score: number; front_inliers: number; back_inliers: number } | null>; codes?: { fmt: string; text: string }[]; error?: string } | null;
  attempts: number;
  verdict: ReviewVerdict | null;
  review_tags: string[];
  review_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  updated_at: string;
}

export interface CopyDetail extends CopyRow {
  /** state per factory station: queued | high | medium | low | reviewed | removed | n/a | upstream | reserve */
  stations?: Record<string, string>;
  photos: CopyPhoto[];
  triage: CopyTriage | null;
  card: CardDetail;
}

export interface ReviewRequest {
  verdict: ReviewVerdict;
  front_pos?: number;
  back_pos?: number;
  cert_number?: string;
  tags: string[];
  note: string;
}

// ── Centering (pipeline stage 2) ─────────────────────────────────────────────

export type Quad = [[number, number], [number, number], [number, number], [number, number]];
export type InnerMM = { left: number; right: number; top: number; bottom: number };

export interface CenteringMeasurement {
  id: number;
  image_id: number;
  side: "front" | "back";
  image_sha256: string | null;
  supersedes: number | null;
  outer_quad: Quad | null;
  px_per_mm: number | null;
  inner_mm: InnerMM | null;
  lr_left_pct: number | null;
  tb_top_pct: number | null;
  lr_err_pp: number | null;
  tb_err_pp: number | null;
  rotation_deg: number | null;
  placed_by: string;
  detector_version: string;
  status: "proposed" | "accepted" | "superseded" | "rejected" | "candidate";
  flags: string[];
  tags: string[];
  note: string | null;
  created_at: string;
  /** collectibles-hq#58: who made the row, and per line who set it on what evidence (older backends: absent) */
  set_by?: "engine" | "me" | "ai_assistant";
  edge_review?: Record<string, { set_by: string; evidence: string; by?: string; at?: string; actor?: string; ai_label?: string }> | null;
  corners?: EngineCorner[];
  corner_grades?: CornerGrades;
  /** collectibles-hq#168 (older backends: absent): who saved it, from the token */
  actor?: string;
  ai?: { model: string; session: string } | null;
  /** the inner lines as photo pixels [TL,TR,BR,BL], kept when only the cut moved (R11) */
  art_quad_px?: Quad | null;
  /** lines a person confirmed (R9), and AI lines nobody has confirmed yet */
  person_confirmed?: Record<string, { by: string; at: string }>;
  ai_unconfirmed?: string[];
}
export type CornerName = "top_left" | "top_right" | "bottom_right" | "bottom_left";
export interface EngineCorner {
  name: CornerName; found: boolean; point: [number, number] | null; shift_mm: number; arc: number; quad_arc: number;
  radius_mm: number | null; arc_radius_mm?: number | null; roundness_rms_mm: number | null;
  whitening: number | null; white_spots: number | null; flags: string[];
}
export interface CornerLook { whitening?: "none" | "specks" | "heavy"; shape?: "round" | "off" }
export type CornerGrades = Partial<Record<CornerName, CornerLook>>;

export interface CenteringBrief {
  lr: number | null;
  tb: number | null;
  status: "proposed" | "accepted";
  placed_by: string;
  version: string;
}

export interface CenteringAction {
  action: "accept" | "adjust" | "confirm_outer" | "reject" | "mark";
  base_id: number;
  /** collectibles-hq#58: the side's current measurement id as loaded (a newer one: 409 stale_version) */
  version?: number;
  /** which lines are saved; the others stay as stored */
  step?: "outer" | "inner" | "both";
  set_by?: "me" | "ai_assistant";
  /** per line saved: seen (default) | calculated | estimated | unknown */
  evidence?: Partial<Record<"outer" | "left" | "right" | "top" | "bottom", "seen" | "calculated" | "estimated" | "unknown">>;
  outer_quad?: Quad;
  inner_mm?: InnerMM;
  /** collectibles-hq#168 R11: on an outer save, keep the inner lines where they are on the photo or ask the engine */
  inner_lines?: "keep" | "remeasure";
  tags: string[];
  note: string;
  corner_grades?: CornerGrades;
  /** collectibles-hq#226 R14: a fix of the template's source copy replaces the card's template */
  relearn_template?: boolean;
}

// ── Factory / ingest status ──────────────────────────────────────────────────

export interface IngestStatus {
  enabled: boolean;
  feed_configured?: boolean;
  triage?: Record<string, number>;
  triage_paused?: string;
  triage_last_run?: string;
  centering?: Record<string, number>;
  centering_paused?: string;
  centering_last_run?: string;
  cards_synced?: number;
  catalog_synced_at?: string;
  feed_last_run?: string;
  feed_copies?: number;
  photos?: Record<string, number>;
  photo_bytes?: number;
  photo_budget_bytes?: number;
  free_bytes?: number;
}

export interface VersionFeedback {
  version: string;
  auto: number;
  accepted_as_is: number;
  adjusted: number;
  rejected: number;
  tags: Record<string, number>;
  side_err_mm: Record<"left" | "right" | "top" | "bottom", number | null>;
  outer_err_px: number | null;
  lr_err_pp: number | null;
  tb_err_pp: number | null;
  within_1pp: number | null;
}

export interface FactoryStats {
  listings: { copies: number; feed_copies: number; with_cert: number; cert_sources: Record<string, number>; by_source: Record<string, number> };
  triage: { status: Record<string, number>; needs_review: number; reviewed: Record<string, number>; both_photos: number };
  centering: {
    status: Record<string, number>; current: Record<string, number>; unseeded: number; versions: string[] | null;
    back_templates?: string[]; front_templates?: number;
  };
  feedback: VersionFeedback[];
  references?: { missing: number; missing_copies: number; to_confirm: number };
}

// ── AI operating cost ────────────────────────────────────────────────────────

export interface AIUsageRow {
  day: string;
  machine: string;
  account: string;
  workspace: string;
  model: string;
  purpose: string;   // repo a coding session worked in, or job:<name> for pipeline jobs
  requests: number;
  input_tokens: number;
  output_tokens: number;
  cache_write_5m: number;
  cache_write_1h: number;
  cache_read: number;
  api_cost_usd: number;
}

export interface AIUsageSummary {
  rows: AIUsageRow[];
  subscription_usd_monthly: number;
  month_to_date_api_usd: number;
  last_30_days_api_usd: number;
  month_start: string;
  days_in_month: number;
  day_of_month: number;
  last_updated: string | null;
}

// ── Step-by-step review ──────────────────────────────────────────────────────

export type StepId = "card" | "listing" | "cert" | "photos" | "front_outer" | "front_inner" | "back_outer" | "back_inner" | "corners" | "edges" | "complete";
export type StepDecision = "approved" | "fixed" | "rejected" | "skipped";

export interface ReviewStepState {
  step: StepId;
  decision: StepDecision;
  note: string | null;
  tags: string[];
  decided_by: string;
  decided_at: string;
  /** collectibles-hq#168 (older backends: absent) */
  actor?: string;
  ai?: { model: string; session: string } | null;
}

export interface ReviewEvent {
  id: number;
  cert_id: number;
  step: StepId;
  decision: StepDecision;
  note: string | null;
  tags: string[];
  payload: Record<string, unknown> | null;
  decided_by: string;
  created_at: string;
  /** collectibles-hq#168 (older backends: absent) */
  actor?: string;
  ai?: { model: string; session: string } | null;
  card_name?: string;
  grader?: string;
  grade?: number | null;
  front_image?: string | null;
}

export interface ReviewSteps {
  order: StepId[];
  steps: ReviewStepState[];
  events: ReviewEvent[];
}

// ── Factory stations ─────────────────────────────────────────────────────────

export type StationId = "card" | "grade" | "cert" | "photos" | "front" | "back" | "corners" | "edges";
export type StationState = "upstream" | "queued" | "high" | "medium" | "low" | "reviewed" | "removed" | "n/a" | "scans" | "reserve";

export interface StationStats {
  id: StationId;
  label: string;
  states: Partial<Record<StationState, number>>;
  added_per_day: number;
  processed_per_day: number;
  reviewed_per_day: number;
  /** the AI check that empties this station's queue is paused (Settings › AI jobs) */
  ai_paused?: boolean;
  ai_purpose?: string;
}

// AI job modes (backend ai_modes.go): which purposes may use the worker pool
export interface AIPurposeMode {
  purpose: string; task: string; check: string; label: string; fallback: string;
  /** the most jobs one request for this check queues on a copy */
  jobs_max: number; default_cap: number;
  mode: "run" | "paused"; own_mode: "run" | "paused"; daily_cap: number;
}
export interface SettingChange { key: string; old: SettingValue | null; new: SettingValue | null; by: string | null; at: string }

// ── Reference (stock) images ─────────────────────────────────────────────────

export interface RefQueueItem {
  card_id: number;
  card_name: string;
  set_name: string;
  set_code: string;
  card_number: string;
  language: string | null;
  image_url: string | null;
  image_source: string | null;
  copies: number;
  needs_you: number;
  sample_front: string | null;
}

// ── Analytics & prediction ───────────────────────────────────────────────────

export interface SetSummary {
  set_code: string; set_name: string; language: string; game: string; era: string;
  release_date: string | null; cards: number; copies: number; measured: number; psa10: number; psa9: number; image: string | null;
  /** the set's official logo, when known */
  logo?: string | null;
}
export interface SetCard {
  id: number; card_name: string; card_number: string; rarity: string | null; image_url: string | null;
  copies: number; measured: number; psa10: number; psa9: number; cgc: number; raw: number; market_display_key: string | null;
}
export interface GradeBucket {
  grader: string; grade: string; copies: number; validated: number;
  front_worse_side_q: number[] | null; back_worse_side_q: number[] | null;
}
export interface CardAnalytics {
  card: CardDetail; centering_by_grade: GradeBucket[]; psa_gem_rate?: { pct: number; pop_total: number };
  /** collectibles-hq#226 R2 (older backends: absent); null = no front template */
  template?: { mode: string; status: string; updated_at: string } | null;
}
export interface PredictSide {
  lr: number | null; tb: number | null; err_pp: number; status: string; validated: boolean; flags: string[]; measurement_id: number;
}
export interface GradeOutcome { grade: string; p: number; prior: number; n_eff?: number; copies: number; in_bucket?: number }
export interface GraderPrediction {
  grader: string; model?: string; outcomes: GradeOutcome[]; prior_source: string; centering_cap?: string; note?: string;
  basis?: OddsBasis; population_p?: number; explain?: OddsExplain;
}
// where a card's grade levels come from (backend levelSteps): narrowest group with enough trusted copies
export interface OddsBasis { scope: "card" | "set_rarity" | "set" | "era_rarity" | "era" | "all"; label: string; reviewed: number; measured: number; evidence: number }
export interface OddsExplain {
  top: string; summary: string; percentile?: number; percentile_of?: string;
  axes: { axis: string; measured: string; effect_pp: number; typical?: string; note?: string }[];
}
export type OffCenter = { front_lr: number; front_tb: number; back_lr: number; back_tb: number };
export interface CenteringBacktest {
  n: number; folds: number; auc_top: number; log_loss: number; baseline_log_loss: number;
  reliability: { predicted: number; actual: number; n: number }[]; explanation: string;
}
export interface ObservedBin { lo: number; hi: number; n: number; top: number; rate: number; ci_lo: number; ci_hi: number }
export interface Noticed { centered: number; starts_at: number | null; at: Record<string, number> }
export interface CardPoint {
  copy_id: number; grader: string; grade: string; front_lr: number; front_tb: number; back_lr: number; back_tb: number;
  validated: boolean; plausible: boolean;
}
export interface CardView {
  card: { id: number; card_name: string; card_number: string; set_name: string; set_code: string; image_url: string | null };
  grades: Record<string, Record<string, number>>; measured: number; points: CardPoint[];
  misses: { grader: string; below_top: number; off_center: number; centered_anyway: number }[];
  psa_gem_rate?: { pct: number; pop_total: number };
}
export interface CardHit { id: number; card_name: string; card_number: string; set_name: string; language: string; image_url: string | null; measured: number }
export interface CenteringAnalytics {
  grader: string; status: "ready" | "too_few"; note?: string; as_of: string; graders: Record<string, number>;
  filters: { language: string; era: string; set_code: string; card_id: number };
  card?: CardView;
  classes?: string[]; counts?: Record<string, number>; n?: number; validated?: number; excluded_implausible?: number; pooled?: boolean;
  listing_mix?: Record<string, number>; median_off_center?: OffCenter;
  noticed?: Record<keyof OffCenter, Noticed>;
  observed?: Partial<Record<keyof OffCenter, ObservedBin[]>>;
  grid?: { x: string; y: string; max: number; step?: number; back_off_center: { lr: number; tb: number };
    cells: { p: number[]; observed: Record<string, number> }[][] };
  curves?: Record<keyof OffCenter, number[][]>;
  backtest?: CenteringBacktest | null; notes?: string[];
  corner_curves?: Record<"front" | "back", number[][]>;
  corner_observed?: Partial<Record<"front" | "back", ObservedBin[]>>;
}
export interface CenteringOdds { off_center: OffCenter; predictions: GraderPrediction[] | null; caveats: string[] }
export interface Prediction {
  copy_id: number; card_id: number; status: "measuring" | "ready" | "unmeasurable" | "needs_manual_centering";
  // outlines or border lines badly off (AI outline check, card template): no odds until a person reviews
  centering_check?: { status: "ok" | "needs_manual_centering"; reasons: string[]; sides: Record<string, string[]>; ai_outline: string };
  centering: Partial<Record<"front" | "back", PredictSide>>;
  worse_side?: { front: number; back: number }; off_center?: OffCenter;
  predictions?: GraderPrediction[]; comparables?: Record<string, number>; caveats: string[];
  snapshot?: { id: number; version: number; model_version: string; created_at: string };
  // an in-hand scan (backend remeasure.go): the listing copy it re-measures, listing vs scan
  delta?: {
    of_copy: number; listing_status: string; listing_photo_source?: string; note?: string;
    centering?: Record<string, { listing: number; scan: number; error: number }>;
    psa10?: { listing: number; scan: number; error: number };
  };
  photo_error?: {
    source: string; basis: string; pairs: number; sigma_pp: number[]; applied: boolean; note?: string;
    bias_pp?: number[]; adjusted_off_center?: Record<string, number>; unreviewed?: number; held_out?: number;
  };
}

export interface TemplateTask {
  card_id: number; card_name: string; set_name: string; card_number: string; language: string | null;
  image_url: string | null; copies: number; copy_id: number; flags: string[];
  /** collectibles-hq#168: a template being built from a saved front, or one that failed */
  template_status?: "building" | "failed" | string; template_error?: string | null;
}

export interface AIJob { task: string; purpose: string; what: string; copies: number; outcomes: Record<string, number> }

// ── Hardware ─────────────────────────────────────────────────────────────────

export interface InfraItem {
  id: string; kind: "node" | "lxc" | "qemu" | "storage"; name: string; node: string; status: string;
  cpu_used: number; cpu_max: number; cpu_avg_7d: number; cpu_peak_7d: number;
  mem_used: number; mem_max: number; mem_peak_7d: number; disk_used: number; disk_max: number; disk_growth_per_day: number;
}
export interface InfraSummary {
  as_of: string | null; items: InfraItem[]; totals: Record<string, number>; app: Record<string, number>;
  capacity?: InfraCapacity;
  housekeeping?: { ran_at?: string; last_run?: Record<string, number | string>; totals?: Record<string, number> };
  rent: Record<string, number>; prices: { vcpu: number; gb_ram: number; gb_block: number; gb_bulk: number; source: string };
  actual_usd_monthly: number | null; warnings: string[];
}

export interface InfraCapacityDay {
  day: string; new_listings: number; copies: number; photo_bytes: number; photo_total: number; db_bytes: number | null;
}
export interface InfraCapacity {
  photo_bytes: number; photo_copies: number; bytes_per_copy: number;
  budget_bytes: number | null; free_bytes: number | null; headroom_bytes: number | null;
  photo_bytes_per_day_7d: number; copies_per_day_7d: number; new_listings_per_day_7d: number; new_listings_per_day_30d: number;
  backlog_copies: number; over_cap_copies: number; db_bytes: number; db_bytes_per_day: number | null;
  copies_that_fit: number | null; days_left_at_pace: number | null; days_left_keep_all: number | null;
  steady_bytes_per_day: number; days: InfraCapacityDay[];
}

export type SettingValue = number | boolean | number[] | string;
export interface Setting {
  key: string; group: string; label: string; help: string; kind: "int" | "float" | "bool" | "ids" | "enum"; unit?: string; options?: string[];
  default: SettingValue; min: number; max: number;
  value: SettingValue; is_set: boolean; updated_at: string | null; updated_by: string | null;
}

// raw-copy feedback from the market tracker (backend raw_feedback.go)
export interface RawFeedback {
  id: number; copy_id: number; snapshot_id: number | null; snapshot_version: number | null;
  verdict: "looks_right" | "false_positive" | "false_negative" | "bad_measurement" | "wrong_card" | "unusable_photos";
  issues: string[]; note: string | null; reviewer: string | null; source: string; external_id: string | null;
  source_ref: string | null; listing_id: string | null; market_display_key: string | null;
  odds_shown: { psa10_p?: number; psa10_prior?: number; summary?: string } | null;
  resolution: string | null; resolution_note: string | null; resolved_by: string | null; resolved_at: string | null; created_at: string;
}
export interface RateRow { key: string; judged: number; false_positive: number; false_positive_rate: number }
export interface RawCalibration {
  outcomes: number; brier?: number;
  buckets: { lo: number; hi: number; n: number; predicted: number; actual: number }[];
  feedback: { all: RateRow; by: Record<"issue" | "card" | "err_pp" | "flag", RateRow[]> };
  notes: string[];
}

// corner / edge condition (backend condition.go)
export type Severity = "none" | "minor" | "major" | "unsure";
export type ConditionFindings = Partial<Record<"front" | "back", Partial<Record<"corners" | "edges", Record<string, Record<string, Severity>>>>>>;
export interface ConditionReview {
  id: number; placed_by: string; findings: ConditionFindings; corners_clean: boolean | null; edges_clean: boolean | null;
  photo_ok: boolean | null; confidence: number | null; note: string | null; created_at: string;
  marks?: ConditionMark[];
  // collectibles-hq#60: full = saved with unchecked rows left out; legacy = a person's review from
  // before (its none rows were never checked); null = AI. Optional: older backends don't send them.
  level?: "full" | "legacy" | null;
  blind?: boolean | null;
  px_per_mm?: Partial<Record<"front" | "back", number>> | null;
  min_visible_mm?: Partial<Record<"front" | "back", number>> | null;
}
// GET /v1/copies/{id}/corner-readings (backend corner_readings.go): the corner
// check's per-corner readings from the measurement the odds use. Every field
// optional: the page works before the backend has the route.
export interface CornerReading {
  name: string; found: boolean; roundness_rms_mm?: number | null; radius_mm?: number | null;
  arc_radius_mm?: number | null; arc?: number | null; flags?: string[];
}
export interface CornerReadingPhoto {
  width_px?: number | null; height_px?: number | null;
  px_per_mm?: number | null; engine_px_per_mm?: number | null; tile_px_per_mm?: number; tile_upsample?: number | null;
  min_visible_mm?: number | null;
}
export interface CornerReadingSide {
  measurement_id?: number; status?: string; detector_version?: string; corners_on?: string;
  corners?: CornerReading[]; worst?: { name: string; roundness_rms_mm: number } | null; not_found?: number;
  photo?: CornerReadingPhoto;
}
export interface CornerReadings {
  copy_id?: number; sides?: Partial<Record<"front" | "back", CornerReadingSide>>;
  /** photo sharpness tier from the worse side (collectibles-hq#60); null = no outline */
  tier?: "A" | "B" | "C" | null;
}
// where an issue is: a circle on that part's inspection tile (fractions: x, r of its width, y of its height)
export interface ConditionMark {
  side: "front" | "back"; kind: "corners" | "edges"; part: string; issue?: string; severity?: string;
  x: number; y: number; r: number; note?: string;
  // filled in by the backend (collectibles-hq#60): diameter in mm, curve / straight, and the defect
  size_mm?: number; defect?: string; zone?: "curve" | "straight";
}

// ── batch scans (many loose cards per flatbed sheet) ──
export interface BatchFile { path: string; name: string; kind: "pdf" | "image"; side: string; bytes: number; source?: "photo"; url?: string }
export interface BatchSummary {
  id: number; name: string; status: "uploading" | "pending" | "processing" | "ready" | "failed";
  set_code: string | null; files: BatchFile[]; progress: { pages?: number; sheets?: number; cards_measured?: number } | null;
  warnings: string[] | null; error: string | null; engine: string | null; created_at: string; updated_at: string;
  cards: number; centered?: number; promoted: number;
  /** hand-marked cards (null = found automatically) and what the last run saw per page */
  layout?: BatchLayout | null; pages?: BatchPageInfo[] | null;
}
export type Pt = [number, number];
export type LayoutSide = "front" | "back" | "skip";
export interface BatchLayout { cards: number; pages: { page: number; side: LayoutSide; boxes: { card: number; quad: Pt[] }[] }[] }
export interface BatchPageInfo { page: number; label: string; side: string; preview: string | null; size: [number, number]; boxes: Pt[][]; cards: number[] | null }
export interface BatchSide {
  ok: boolean; crop: string; thumb: string; crop_size: [number, number]; quad: Pt[]; outer: Pt[] | null; inner: Pt[] | null;
  lr: number | null; tb: number | null; lr_err: number | null; tb_err: number | null; corner_offround_mm: number | null;
  flags: string[] | null; row: number; col: number; engine?: string;
  inner_mm?: Partial<Record<keyof InnerMM, number | null>> | null;
  /** the engine's reading, kept when a person adjusted the lines */
  auto?: BatchSide | null; adjusted_by?: string;
}
/** better centered than this share of measured graded copies of one grade */
export interface BatchRank { grade: string; overall: number; front: number; back: number; n: number; of: string }
export type BatchVerdict = "centered" | "borderline" | "off_center" | "front_only" | "back_only" | "unmeasured";
export interface BatchCard {
  id: number; sheet_no: number; pos: number; row: number | null; col: number | null;
  front: BatchSide | null; back: BatchSide | null; card_id: number | null; copy_id: number | null; hidden: boolean; card_name?: string;
  off_center?: Record<string, number>; worse_side?: Record<string, number>; err_pp: number; psa_cap?: string;
  verdict: BatchVerdict; p10?: Record<string, number> | null;
  rank?: BatchRank[] | null; psa_gem_rate?: { pct: number; pop_total: number } | null;
}
export interface BatchSheet {
  id: number; sheet_no: number; front_preview: string | null; back_preview: string | null;
  front_size: [number, number] | null; back_size: [number, number] | null;
  pairing: { layout: string | null; mismatch_mm: number | null } | null; warnings: string[] | null;
}
export interface BatchDetail { batch: BatchSummary; sheets: BatchSheet[]; cards: BatchCard[]; odds_basis: string; notes: string[] }

// ── grader reports (backend reports.go) ──
export interface ReportBin { from: number; to: number; n: number; top: number; p: number; lo: number; hi: number; sparse?: boolean }
export interface DingPoint { k: number; lo: number; hi: number; ratio: string; plateau: number; drop_per_pt: number; n: number; note?: string }
export interface ReportCurve { axis: "front" | "back"; note: string; bins: ReportBin[]; ding?: DingPoint | null }
export interface ReportThesis { core_n: number; core_p: number; near_n: number; near_p: number; diff: number; diff_lo: number; diff_hi: number; verdict: string; detectable: number }
export interface ReportIssue { key: string; label: string; in_9: number; in_10: number; lift: number; n9: number }
export interface ReportCause { key: string; label: string; share: number; n: number }
export interface ReportCard { card_id: number; name: string; number: string; rarity: string; n: number; top: number; p: number; front_median: number; back_median: number; top_9_issue?: string; reviewed: number; checked: number }
export interface ReportRun { at: string; copies: number; reviewed: number; top_copies: number; run_by: string | null;
  headline: { front_ding: DingPoint | null; back_ding: DingPoint | null; front: ReportThesis; back: ReportThesis; front_reviewed_only: ReportThesis } }
export interface AuditCopy { id: number; grade: string; top: boolean; front_off: number; back_off: number; trust: "reviewed" | "engine" | "flagged"; condition_checked: boolean; front_image: string | null; source: string | null }
export interface GraderReport {
  title: string; scope: string; sets: string[]; grader: string; top_grade: string; rarity: string; rarities: string[];
  copies: number; top_copies: number; reviewed: number; median_err_pp: number; summary: string[]; curves: ReportCurve[];
  thesis: { front: ReportThesis; back: ReportThesis; front_reviewed_only: ReportThesis };
  causes: ReportCause[]; issues: ReportIssue[] | null; where: ReportIssue[] | null; checked: [number, number];
  subgrades: ReportCause[] | null; subgrade_n: number; cards: ReportCard[] | null; notes: string[]; generated_at: string; history?: ReportRun[];
}
export interface ReportSet { set_code: string; set_name: string; release_date: string; copies: number; rarities: Record<string, number> }

// what an AI request may spend (backend ai_budget.go): AI runs only on request,
// at most daily_cap Claude jobs a UTC day for the whole app
export interface AIBudget { jobs_max: number; claude_jobs_today: number; daily_cap: number; left: number }

export interface AIRush {
  id: number; copy_id: number; requested_by: string | null; requested_at: string; claimed_at: string | null; done_at: string | null;
  result: Record<string, string> | null; error: string | null; state: "waiting" | "running" | "done" | "failed"; ahead?: number;
}

// ── dataset completion (backend completion.go) ──
export interface GroupCompletion { key: string; label: string; target: number; measured: number; reviewed: number; waiting: number; total: number }
export interface CardCompletion { card_id: number; name: string; number: string; rarity: string | null; raw_usd: number | null; image: string | null;
  groups: GroupCompletion[]; completion: number; measured: number; reviewed: number; waiting: number }
export interface SetCompletion { set_code: string; set_name: string; release_date: string | null; logo: string | null; image: string | null;
  cards: number; groups: number; complete_groups: number; completion: number; measured: number; reviewed: number; waiting: number }
export interface NextStep { kind: "review" | "pipeline" | "supply" | "almost"; title: string; detail: string; link: string }
export interface CompletionResp {
  game: string; computed_at: string; targets: { base: number; top: number; top_min_raw_usd: number };
  sets?: SetCompletion[]; set?: SetCompletion | null; cards?: CardCompletion[]; next: NextStep[] | null;
}

// ── defined card templates (frame templates for borderless cards) ──────────
export type TemplateSides = { left: number; right: number; top: number; bottom: number };
export interface TemplateCopyReading {
  copy_id: number;
  error?: "no_match" | "frame_outside_cut" | "cut_doesnt_fit" | "no_front_photo";
  inliers?: number;
  residual_px?: number | null;
  gaps_mm?: TemplateSides;
  cut_miss_mm?: { lr: number; tb: number };
  cut_fixed?: string | null;
  quad?: Quad;
  shift_x_mm?: number;
  shift_y_mm?: number;
  lr_left_pct?: number;
  tb_top_pct?: number;
  person_gaps_mm?: TemplateSides;
  vs_person_mm?: TemplateSides;
}
export interface TemplateValidation {
  copies: TemplateCopyReading[];
  matched: number;
  median_mm: TemplateSides | null;
  spread_mm: TemplateSides | null;
  cut_fixed?: number;
  cut_doesnt_fit?: number;
  marked?: number;
  marked_used?: number;
}
export interface CardTemplate {
  kind: "front" | "back";
  key: string;
  card_id?: number;
  card_name?: string | null;
  card_number?: string | null;
  set_name?: string | null;
  game?: string | null;
  image_url?: string | null;
  mode: "border" | "frame";
  status: "pending" | "draft" | "active" | "failed";
  reference: { image_id: number; quad?: Quad | null } | null;
  frame_mm: TemplateSides | null;
  nominal_mm: TemplateSides | null;
  nominal_source: "reference" | "median" | "layout" | "manual" | "annotations" | "profile" | null;
  ties?: string[];
  profile_id?: number | null;
  validation_copy_ids: number[];
  validation: TemplateValidation | null;
  label: string | null;
  error: string | null;
  created_by: string;
  updated_at: string;
  /** collectibles-hq#168 (older backends: absent): an AI-made template waits for a person's approval */
  actor?: string;
  ai?: { model: string; session: string } | null;
  approval?: "waiting" | "approved" | "";
  build_state?: "building" | "ready" | "failed";
}
export interface DefineTemplate {
  mode: "frame" | "border";
  reference: { image_id: number; quad?: Quad } | null;
  frame_mm: TemplateSides;
  nominal: "reference" | "median" | "layout" | "manual" | "annotations" | "profile";
  nominal_mm?: TemplateSides;
  ties?: string[];
  profile_id?: number | null;
  validation_copy_ids: number[];
  label?: string;
  by?: string;
}
export interface BorderlessCard {
  id: number; card_name: string; card_number: string; rarity: string | null; image_url: string | null; copies: number; set_name: string;
}
export interface TemplateAnnotation {
  card_id: number; copy_id: number; image_id: number; outer_quad: Quad; gaps_mm: TemplateSides; created_by: string; updated_at: string;
}
export interface ProfileStats { marks: number; lr_total_mm: number; tb_total_mm: number; nominal_mm: TemplateSides; bottom_minus_top_mm: number }
export interface ProfileApplyCard {
  card_id: number;
  card_name: string;
  card_number: string;
  set_code: string;
  rarity: string | null;
  validation_copy_ids?: number[];
  reason?: "active_template" | "has_template" | "no_catalog_image";
}

export interface ProfileApplyResult {
  profile_id: number;
  nominal_mm: Record<string, number>;
  ties: string[];
  defined: ProfileApplyCard[];
  skipped: ProfileApplyCard[];
  dry_run: boolean;
}

export interface LayoutProfile {
  id: number; game: string; name: string; label: string | null; ties: string[]; card_ids: number[]; rarities: string[]; set_codes: string[];
  created_by: string; updated_at: string; pooled: ProfileStats | null; relation?: "member" | "suggested";
  members: { card_id: number; card_name: string; card_number: string; set_name: string; rarity: string | null; marks_stats: ProfileStats | null;
    template_status: string | null; template_nominal_mm: TemplateSides | null }[];
}
export interface SetCoverage {
  set_code: string; set_name: string; release_date: string | null; logo: string | null;
  cards: number; active: number; in_progress: number; frame: number; copies: number; copies_without_template: number;
}
export interface CardCoverage {
  card_id: number; card_name: string; card_number: string; rarity: string | null; image_url: string | null; copies: number;
  template_status: string | null; template_mode: string | null; profile_id: number | null; template_updated_at: string | null;
  review_copy_id: number | null; // the card's least doubtful engine front, to review for its template
  /** collectibles-hq#226 R10 (older backends: absent) */
  template_source_copy_id?: number | null;
  size_check?: TemplateSizeBrief;
  size_group_n?: number;
}

// ── template view (collectibles-hq#226); every field may be missing from an older backend ──
export type TemplateSide = "left" | "right" | "top" | "bottom";
export interface TemplateSizeAxis { value: number; median: number; diff: number; off: boolean }
export interface TemplateSizeCheck {
  state: "match" | "mismatch" | "not_enough" | "not_checked";
  reason?: string;
  group?: { game: string; set_code: string; rarity: string | null; n: number };
  lr?: TemplateSizeAxis;
  tb?: TemplateSizeAxis;
  tolerance_mm?: number;
  min_cards?: number;
}
export interface TemplateSizeBrief { state: string; lr_diff?: number; tb_diff?: number }
export interface TemplateNav { prev: number | null; next: number | null; index: number | null; total: number }
export interface TemplateViewSource {
  measurement_id: number; copy_id: number | null; status: string; private?: boolean;
  inner_mm?: InnerMM | null; has_outline?: boolean;
  edge_review?: Partial<Record<"outer" | "left" | "right" | "top" | "bottom", { evidence?: string }>>;
}
export interface TemplateOtherCopy { copy_id: number; measurement_id: number; status: string; inner_mm: InnerMM | null; measured_at: string }
export interface TemplateRelearnState {
  state: "requested" | "lines_not_seen" | "done" | "failed" | "skipped";
  measurement_id: number; copy_id: number; requested_at?: string | null; unseen?: string[]; reason?: string | null;
}
export interface TemplateView {
  card: { id: number; card_name: string | null; card_number: string | null; set_code: string | null; set_name: string | null; rarity: string | null; game: string | null; image_url: string | null };
  template: {
    mode: "border" | "frame"; status: "pending" | "draft" | "active" | "failed"; created_by: string;
    actor?: string; ai?: { model: string; session: string } | null; approval?: string; build_state?: string;
    updated_at: string; source_measurement_id: number | null; totals_mm?: { lr: number; tb: number } | null; error?: string | null;
  };
  source: TemplateViewSource | null;
  copies_measured?: number;
  other_copies?: TemplateOtherCopy[];
  size_check?: TemplateSizeCheck;
  nav?: TemplateNav;
  relearn?: TemplateRelearnState | null;
  remeasure_count?: number;
}
/** collectibles-hq#265: the card's front template as the copy page's status line reads it (older backends: absent) */
export interface TemplateStatusInfo {
  status: string; // none | pending | draft | active | failed
  build_state?: string;
  error?: string | null;
  approval?: string;
  learn_due?: boolean;
}
export interface TemplateRelearnPreview {
  applies: boolean; reason?: string; card_id: number; remeasure_count: number;
  template: { status: string; mode: string; updated_at: string; source_measurement_id: number | null } | null;
  template_status?: TemplateStatusInfo;
}
/** the save's answer when relearn_template was sent (R14, R15) */
export interface TemplateRelearnResult {
  state: "requested" | "lines_not_seen" | "not_applicable";
  unseen?: string[]; reason?: string; remeasure_count?: number;
}

/** one axis's centering band, as the bigger side of the split (52.5 = 52.5/47.5) */
export interface CenteringBand {
  ok_max: number;
  noticed_max: number;
  level: "card" | "set_rarity" | "set" | "era" | "all" | "riftbound_provisional";
  label: string;
  n: number;
  n_top: number;
  // Riftbound only: the gold frame's shift (mm) that reads as ok_max / noticed_max
  ok_max_shift_mm?: number;
  noticed_max_shift_mm?: number;
}
export type BandTarget = "psa_10" | "cgc_10_or_better" | "cgc_pristine";
export type BandAxis = "front_lr" | "front_tb" | "back_lr" | "back_tb";
// an axis is null when it isn't measured (Riftbound backs)
export type CardBands = Partial<Record<BandTarget, Record<BandAxis, CenteringBand | null>>>;
export interface FrameSides { left: number; right: number; top: number; bottom: number }
/** Riftbound gold-frame layouts: the lines the ratio is read on */
export interface ReferenceFrame {
  line: string;
  nominal_mm: FrameSides;
  outer_edge_mm: FrameSides;
  ratio_rule: string;
}
export interface CardBandsEntry {
  card_id: number;
  market_display_key: string | null;
  bands: CardBands;
  game?: string;
  provisional?: boolean;
  reference_frame?: ReferenceFrame | null;
}
export interface CenteringBandsResponse {
  as_of: string;
  computed_at: string;
  targets: Record<BandTarget, string>;
  cards: Record<string, CardBandsEntry>;
  by_market_key?: Record<string, CardBandsEntry>;
  missing?: string[];
  defaults: CardBands;
  notes: string[];
}

// ── Listing vs scan (backend pairs.go) ───────────────────────────────────────

export type PairAxis = "front_lr" | "front_tb" | "back_lr" | "back_tb";
export type PhotoType = "flatbed_scan" | "phone_photo" | "sleeve" | "toploader" | "other";
export interface PairErrStat { n: number; bias: number; mae: number; rmse: number; sd: number }
export interface SideRead { measurement_id: number; placed_by: string; status: string; lr: number; tb: number; flags?: string[]; tags?: string[] }
export interface PhotoGeom { res_px_per_mm: number; keystone_tb: number; keystone_lr: number; aspect_err: number }
export interface PairRow {
  scan_copy_id: number; listing_copy_id: number; source: string; card_id: number; card_name: string; card_number: string;
  scanned_at: string; status: string;
  error?: Record<PairAxis, number>; first_error?: Record<PairAxis, number>; auto_error?: Record<PairAxis, number>;
  listing?: Record<PairAxis, number>; scan?: Record<PairAxis, number>;
  psa10?: { listing: number; scan: number; error: number };
  outcome?: { grader: string; grade: string; graded_at: string | null; psa10: boolean | null };
  reads?: Record<string, SideRead[]>; geom?: Record<string, PhotoGeom | null>; flags?: string[];
  scan_geom?: Record<string, PhotoGeom | null>; shape_gap?: Record<string, number>;
  photo_type: PhotoType; photo_type_guessed?: boolean; reviewed_at?: string; reviewed_by?: string; note?: string;
  counted: boolean; outlines_accepted: boolean; held_out?: string;
}
export interface PairGroup {
  key: string; n: number; axes: Record<PairAxis, PairErrStat>; first_read?: Record<PairAxis, PairErrStat>;
  auto?: Record<PairAxis, PairErrStat>; psa10_error?: PairErrStat;
}
export interface PairsResp {
  pairs: PairRow[]; total: number; sources: string[]; summary: PairGroup;
  by_month: PairGroup[]; by_source: PairGroup[]; by_photo_type: PairGroup[]; by_resolution: PairGroup[]; by_tilt: PairGroup[]; by_shape: PairGroup[];
  notes: string[];
}
export interface PairDetail {
  pair: PairRow; listing_measurements: CenteringMeasurement[]; scan_measurements: CenteringMeasurement[];
  newer?: number; older?: number; next_unreviewed?: number;
}

// ---- Photo inspection (collectibles-hq#49): started from the tracker's Consigner board ----
// Shown beside the condition steps only; never part of the odds.
export type InspectionVerdict = "skip" | "look_closer" | "cannot_judge" | "no_red_flags";
export interface InspectionFinding {
  side: "front" | "back"; location: string; type: string; severity: "minor" | "major"; confidence: "low" | "medium" | "high";
  seen?: string; could_be?: string | null; other_side?: string; tile_id?: string; box?: [number, number, number, number];
}
export interface InspectionTile {
  id: string; side: "front" | "back" | "peer"; kind: string; position: string; w: number; h: number;
  sheet?: string; x?: number; y?: number; scale_px_per_mm?: number; downscaled?: boolean; peer_copy_id?: number;
}
export interface InspectionCorner { inward_mm?: number | null; angle_deg?: number | null; unreadable?: boolean; why?: string; confidence?: string; peers?: number }
export interface InspectionFeedback {
  id: number; inspection_id: number; copy_id: number; kind: string; finding_index?: number | null; label?: string | null;
  position?: Record<string, unknown> | null; note?: string | null; value?: { grader?: string; grade?: number | string } | null;
  created_by: string; created_at: string;
}
export interface PhotoInspection {
  id: number; copy_id: number; job_id?: number | null; status: "ok" | "failed" | "cannot_judge";
  final_verdict?: InspectionVerdict | null; model_verdict?: InspectionVerdict | null; headline?: string | null; rederived?: boolean;
  model?: string | null; px_per_mm?: Record<string, number> | null; not_sent?: string[] | null; reason?: string | null;
  raw_output?: { verdict: InspectionVerdict; headline: string; findings: InspectionFinding[]; unreadable: { location: string; why: string }[]; look_at_first: string[] } | null;
  tiles?: InspectionTile[] | null;
  measurements?: { sides?: { back?: Record<string, InspectionCorner> }; resolution_too_low?: boolean; typical_peer?: Record<string, number> } | null;
  created_at: string; current?: boolean; feedback?: InspectionFeedback[];
}
export interface CopyInspections { current: PhotoInspection | null; history: PhotoInspection[]; feedback: InspectionFeedback[] }
export interface InspectionFeedbackIn {
  kind: "finding" | "missed" | "outcome" | "grade"; finding_index?: number; label?: "right" | "false_alarm" | "cant_tell";
  position?: { side?: "front" | "back"; tile?: string; x: number; y: number }; note?: string; value?: { grader: string; grade: number | string };
}

// ── AI sessions (collectibles-hq#168) ───────────────────────────────────────
// Who saved something comes from the token; older backends leave these out.

export type ActorKind = "person" | "ai" | "engine" | "unknown";

export interface AILabel {
  model: string;
  session: string;
}

export interface ActorFields {
  actor?: ActorKind | string;
  ai?: AILabel | null;
}

export interface AuthMe {
  caller: string;
  email?: string;
  actor?: string;
  via?: string;
  ai?: AILabel;
}

export interface ConfirmAIResult {
  side: string;
  measurement_id: number;
  would_confirm: string[];
  already_confirmed: string[];
  not_ai: string[];
  applied: boolean;
  added: number;
  golden_set_exclusion_removed?: boolean;
}

export interface AIMarkItem {
  target_kind: string;
  target_id?: number;
  target_key?: string;
  edges?: string[];
  copy_id?: number;
  card_id?: number;
  side?: string;
  already?: boolean;
  summary?: string;
}

export interface AIMarkCandidate extends ActorFields {
  kind: string;
  target_kind: string;
  target_id?: number;
  target_key?: string;
  copy_id?: number;
  card_id?: number;
  side?: string;
  at: string;
  stored_by: string;
  edges?: string[];
  marked: boolean;
}

export interface AIMarkPreset {
  key: string;
  title: string;
  items: AIMarkItem[];
  exclude_copies: number[];
  note: string;
}

export interface AIMarksResult {
  applied: boolean;
  items: AIMarkItem[];
  exclusions: { copy_id: number; already: boolean }[];
  added: number;
  run_key: string;
  unchanged: string;
}

// ── collectibles-hq#172: the golden set (older backends: the routes are missing; without the
// migration progress answers available: false) ──
export type GoldenKindKey = "template" | "no_template" | "hard_contrast" | "uneven_borders" | "speckled_holo" | "riftbound" | "back_en" | "back_ja";
export interface GoldenKindProgress {
  kind: string;
  side: "front" | "back";
  label: string;
  target: number;
  confirmed: number;
  test_share?: number;
  candidates_left?: number;
}
export interface GoldenNamedTest {
  name: string;
  group: "card" | "riftbound" | "expectation";
  card_id?: number;
  copy_id?: number;
  side: "front" | "back";
  expected_mm?: Record<string, number>;
  tol_mm?: number;
  found: boolean;
  confirmed: boolean;
  active: boolean;
}
export interface GoldenProgress {
  available: boolean;
  reason?: string;
  confirmed?: number;
  test_share?: number;
  rest?: number;
  seen_waiting?: number;
  ai_proposals_waiting?: number;
  cant_see?: number;
  kinds?: GoldenKindProgress[];
  named_tests?: GoldenNamedTest[];
  settings?: { target_front: number; target_back: number; test_share: number; min_per_kind: number; min_overall: number; hard_contrast_max?: number };
}
export interface GoldenSide {
  copy_id: number;
  card: { id: number; name: string; number: string; set_code: string; game: string; language: string };
  side: "front" | "back";
  /** the side's current measurement id: sent back with every choice */
  version: number;
  image_id: number;
  image_path: string;
  outer_quad: Quad | null;
  inner_mm: InnerMM | null;
  art_quad_px?: Quad | null;
  px_per_mm: number | null;
  edge_review?: CenteringMeasurement["edge_review"];
  kinds: string[];
  named_test?: string;
  enrolled: boolean;
  test_share?: boolean;
  decision?: { decision: "confirmed" | "cant_see" | "put_back"; by: string; at: string };
  /** a person saw (or confirmed) all five lines */
  person_validated: boolean;
  /** an AI session set or proposed lines: a separate fact, never counted */
  ai_validated: boolean;
  ai_unconfirmed: string[];
  ai_proposal?: { label: string; kind: string | null; at: string } | null;
  seen_before?: boolean;
}
export interface GoldenNext {
  available: boolean;
  reason?: string;
  picked_kind?: string;
  why?: "named" | "seen_before" | "kind";
  side: GoldenSide | null;
}
export interface GoldenCantSeeItem {
  copy_id: number;
  side: "front" | "back";
  by: string;
  at: string;
  card: GoldenSide["card"];
}

// ── collectibles-hq#169: template versions, profile and checkpoints ──────────
/** a profile field: a value only when computed or set; not_computed has none (R2) */
export interface TemplateProfileField {
  value: unknown;
  state: "computed" | "set" | "not_computed";
  by?: string;
}
/** who and when; null = not checked */
export interface TemplateCheckpoint {
  by: string; at: string; actor?: string; ai?: { model: string; session: string } | null;
}
export interface TemplateCheckpoints {
  created: TemplateCheckpoint & { origin?: "engine" | "ai" | "person" | "unknown" };
  auto_checks_passed: TemplateCheckpoint | null;
  ai_validated: TemplateCheckpoint | null;
  approved_by_phil: TemplateCheckpoint | null;
}
export type TemplateVersionStatus = "none" | "building" | "proposed" | "needs_person" | "active" | "retired" | "failed";
export interface TemplateVersion {
  id?: number;
  version: number;
  change: string;
  status: TemplateVersionStatus;
  live?: boolean;
  mode?: string;
  totals_mm?: { lr: number; tb: number } | null;
  ties?: string[];
  family_id?: number | null;
  source_measurement_id?: number | null;
  language?: string | null;
  back_template?: string | null;
  profile?: Record<string, TemplateProfileField>;
  checkpoints?: Partial<TemplateCheckpoints>;
  override?: { by: string; at: string; reason: string } | null;
  test?: { passed?: boolean; reason?: string; ran_at?: string; usable?: number; passed_copies?: number } | null;
  activated_at?: string | null;
  superseded_at?: string | null;
}
export interface TemplateVersions {
  card_id: number;
  status: TemplateVersionStatus;
  versions_stored?: boolean;
  gate_on?: boolean;
  versions: TemplateVersion[];
  remeasure_count?: number;
  live?: { status: string; mode: string; created_by: string; updated_at: string; version_id: number | null } | null;
}
/** a dry run's answer before a template is made live, replaced or retired (R21) */
export interface TemplateDryRun { dry_run: true; remeasure_count: number; action?: string }

// ── collectibles-hq#299: the photo check (a script on the backend, never AI) ──
export type PhotoCheckResult = "good" | "usable" | "poor" | "without_both_sides" | "not_checked";
export interface PhotoCheckCriterion { value: number; grade: string; edge?: string }
export interface SideCheck {
  result: string; reasons: string[]; px_per_mm: number; result_id?: number;
  criteria?: Record<string, PhotoCheckCriterion>;
  photo?: string; // stored photo path (under /v1/images/)
  outer_quad?: number[][]; // the outline it was checked on (TL TR BR BL, photo px)
}
export interface CopyCheck {
  copy_id: number; result: PhotoCheckResult | string; reasons: string[];
  pairing: "both_sides" | "failed" | "not_checked" | string; pairing_reason?: string;
  sides: Partial<Record<"front" | "back", SideCheck>>;
  check_version: string; threshold_stamp: string; min_px_per_mm: number;
}
export interface PhotoCheckMark {
  id: number; dry_run_id: number; copy_id: number; part: "front" | "back" | "pair";
  result_ids: number[]; script_said: string; verdict: "right" | "wrong";
  should_be?: string | null; note?: string | null; marked_by: string; created_at: string;
}
export interface PhotoCheckMarkIn {
  dry_run_id: number; copy_id: number; part: "front" | "back" | "pair";
  verdict: "right" | "wrong"; should_be?: string; note?: string;
}
export interface PhotoCheckDryRun {
  id: number; state: "running" | "done" | "failed"; started_by: string; check_version: string; threshold_stamp: string;
  examined: number; counts: Record<string, number>; error?: string | null; created_at: string; finished_at?: string | null;
}
export interface PhotoCheckPick {
  copy_id: number; group: string; drawn_for: "result" | "seller"; card_name: string;
  check: CopyCheck; marks: Partial<Record<"front" | "back" | "pair", PhotoCheckMark>>;
}
export interface PhotoCheckSuggestion {
  key: string; current: number; suggested: number; rests_on: number; errors_now: number; errors_suggested: number;
}
export interface PhotoCheckSuggestions { marks: number; side_marks: number; suggestions: PhotoCheckSuggestion[]; not_enough: string[] }

// collectibles-hq#291: Templates › Families (GET /v1/templates/off-family, GET|POST /v1/layout-families/dry-run)
export type OffFamilyState = "off" | "fits" | "not_computed";
export interface OffFamilyRow {
  card_id: number;
  card_name?: string | null; card_number?: string | null; set_name?: string | null; rarity?: string | null;
  family_id: number; family_name: string; family_status?: string;
  template_lr_mm?: number | null; template_tb_mm?: number | null;
  family_lr_mm?: number | null; family_tb_mm?: number | null;
  readings?: number;
  diff_lr_mm?: number | null; diff_tb_mm?: number | null; diff_mm?: number | null;
  state: OffFamilyState | string;
  reason?: string;
}
export interface OffFamilyResp {
  rows: OffFamilyRow[]; count?: number; tolerance_mm?: number;
  versions_stored?: boolean; message?: string;
}
export interface FamilyProposal {
  gaps_mm: { left?: number; right?: number; top?: number; bottom?: number };
  lr_mm: number; tb_mm: number; ties?: string[]; from_cards: number; language?: string;
}
export interface FamilyFit {
  card_id: number; card_name?: string | null; card_number?: string | null; rarity?: string | null;
  readings?: number; lr_mm?: number | null; tb_mm?: number | null;
  diff_lr_mm?: number | null; diff_tb_mm?: number | null;
  fits?: boolean | null; reason?: string;
}
export interface FamilyDryRun {
  name: string; game: string; set: string;
  proposed?: FamilyProposal | null; cards?: FamilyFit[];
  tolerance_mm?: number; saved?: boolean; family_id?: number; reason?: string;
}

// ── Template work page (collectibles-hq#171); every field an older backend may leave out is optional ──

export type WorkSide = "left" | "right" | "top" | "bottom";

export interface WorkCandidate { n: number; mm: number; engine: boolean }

/** one side of a draft: a candidate (its number and mm) or "no edge here" */
export interface WorkLine { candidate?: number; mm?: number; no_edge?: boolean }

export interface WorkRow {
  card_id: number; card_name: string; set_code: string; set_name: string; card_number: string; language: string;
  tier: number; tier_label: string; why: string; raw_usd: number | null;
  version?: number; version_status?: string; held_by_me?: boolean; with_person?: boolean;
}

export interface WorkWatchlist { available: boolean; note: string }

export interface WorkQueue {
  items: WorkRow[]; total: number; watchlist?: WorkWatchlist; engine_version?: string;
  migration_missing?: boolean; message?: string; as_of?: string;
}

export interface WorkSource {
  copy_id: number; measurement_id: number; photo_result: string; tier: string; px_per_mm: number;
  blur_px: number | null; glare: number | null; glare_edge?: string; glare_checked: boolean; reason?: string; rank?: number; of?: number;
}

export interface WorkCheckpoint { by: string; at: string; actor?: string }

export interface WorkAIValidation { by: string; at: string; version: number; ref_sha256: string; engine_version: string; valid?: boolean }

export interface WorkVersion {
  id: number; version: number; status: string; built: boolean;
  checkpoints?: Record<string, WorkCheckpoint | null | undefined>;
  test: { passed?: boolean; reason?: string; ran_at?: string; usable?: number; passed_copies?: number } | null;
  test_requested_at?: string | null;
  ai_validation: WorkAIValidation | null;
  approved: WorkCheckpoint | null;
  source_inner_mm?: Partial<Record<WorkSide, number>>;
  stage?: string;
}

export interface WorkTestCopy { copy_id: number; measurement_id: number | null; usable: boolean; passed: boolean; failed: string[]; why?: string }

export interface WorkProfileField { field: string; value: unknown; state: string }

export interface WorkCard {
  card: { id: number; card_name: string; set_code: string; set_name: string; card_number: string; language: string; rarity: string; game: string; image_url: string | null };
  family: { id: number | null; name: string; locked: boolean; lock_reason: string };
  progress: { position: number; total: number; scope_label: string };
  claim: { held_by: string; mine: boolean; expires_at: string } | null;
  source: WorkSource | null;
  excluded_copies: WorkSource[];
  candidates: Record<WorkSide, WorkCandidate[]>;
  proposed: Partial<Record<WorkSide, WorkCandidate | null>>;
  draft: { id: number; copy_id: number; base_measurement_id: number; lines: Partial<Record<WorkSide, WorkLine>>; profile: Record<string, unknown>; by: string; at: string } | null;
  profile_fields: WorkProfileField[];
  version: WorkVersion | null;
  test_copies: WorkTestCopy[];
  strip: { ppmm: Record<string, number>; before_cut_mm: number; depth_mm: number; corner_mm: number };
  watchlist?: WorkWatchlist;
  status_words?: Record<string, string>;
  why?: string;
  with_person?: { at: string; by: string; reason: string };
  note?: string;
  migration_missing?: boolean;
  message?: string;
}

export interface WorkDone { done: true; total: number; message?: string }

export interface WorkValidateResult {
  card_id: number; stage: string; version?: number; status?: string;
  ai_validation?: WorkAIValidation; claim?: { expires_at: string };
}
