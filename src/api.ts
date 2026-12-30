import type {
  ProfileApplyResult,
  CopyInspections, InspectionFeedback, InspectionFeedbackIn,
  PairsResp, PairDetail, PhotoType,
  BatchDetail, BatchLayout, GraderReport, ReportSet, AuditCopy, AIBudget, AIRush, CompletionResp, InnerMM, Quad, BatchSummary, CenteringAnalytics, CenteringOdds, CardHit, SettingValue, RawFeedback, RawCalibration, ConditionReview, ConditionFindings, ConditionMark, CornerReadings, DuplicateDryRun, DuplicateCandidate,
  Card,
  CardDetail,
  CertRow,
  CertFullDetail,
  CertCategory,
  CertPurpose,
  InspectionRow,
  StatRow,
  CreateCardRequest,
  CreateCertRequest,
  CreateInspectionRequest,
  GradedMarketData,
  GemRateData,
  CopiesSummary,
  CopyList,
  CopyDetail,
  ReviewRequest,
  CenteringMeasurement,
  CardTemplate,
  SetCoverage,
  CardCoverage,
  TemplateAnnotation,
  LayoutProfile,
  DefineTemplate,
  BorderlessCard,
  CenteringAction,
  IngestStatus,
  FactoryStats,
  AIUsageSummary,
  StationStats,
  AIPurposeMode,
  SettingChange,
  RefQueueItem,
  TemplateTask,
  AIJob,
  SetSummary,
  SetCard,
  CardAnalytics,
  Prediction,
  ReviewSteps,
  ReviewEvent,
  StepId,
  StepDecision,
  InfraSummary,
  Setting,
  CenteringBandsResponse,
} from "./types";

import type { AIMarkItem, AIMarkCandidate, AIMarkPreset, AIMarksResult, AuthMe, ConfirmAIResult } from "./types";
import type { TemplateRelearnPreview, TemplateRelearnResult, TemplateSide, TemplateView, TemplateVersions } from "./types";
import type { WorkCard, WorkDone, WorkLine, WorkQueue, WorkSide, WorkValidateResult } from "./types";
import type { GoldenCantSeeItem, GoldenNext, GoldenProgress, GoldenSide } from "./types";
import type { FamilyDryRun, OffFamilyResp } from "./types";
import { dryRunQuery, dryRunSaveBody, offFamilyQuery, type DryRunForm, type OffFamilyFilter } from "./lib/families";
import type { PhotoCheckDryRun, PhotoCheckMark, PhotoCheckMarkIn, PhotoCheckPick, PhotoCheckSuggestions } from "./types";

/** collectibles-hq#169 R21: a dry run, or the count it showed */
export interface TemplateCountBody { dry_run?: boolean; confirm_count?: number; override_reason?: string }
/** the same as query parameters (DELETE carries no body) */
export function templateCountQuery(b: TemplateCountBody): string {
  const q = new URLSearchParams();
  if (b.dry_run) q.set("dry_run", "1");
  if (b.confirm_count != null) q.set("confirm_count", String(b.confirm_count));
  return q.toString();
}
import { authReady, idToken } from "./lib/auth";
import { aiHeaders, getAISession } from "./lib/aiSession";

const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8084";

export interface TemplateImageOpts { copy?: number; m?: number; size?: "s" | "m" | "l" }
function templateImageQuery(opts: TemplateImageOpts): string {
  const p = new URLSearchParams();
  if (opts.copy != null) p.set("copy", String(opts.copy));
  if (opts.m != null) p.set("m", String(opts.m));
  if (opts.size) p.set("size", opts.size);
  const q = p.toString();
  return q ? `?${q}` : "";
}
/** collectibles-hq#226 R4: the API path of one zoomed side of a template's source photo (or another copy's) */
export function templateStripUrl(cardId: number, side: TemplateSide, opts: TemplateImageOpts = {}): string {
  return `/v1/templates/front/${cardId}/strip/${side}.jpg${templateImageQuery(opts)}`;
}
/** collectibles-hq#226 R3: the API path of the straightened card with its cut and lines */
/** collectibles-hq#171: a side strip or corner of a front measurement, cut drawn, no inner line (the page draws them) */
export function workStripUrl(cardId: number, side: WorkSide, m: number, size: "s" | "m" | "l" = "l"): string {
  return `${BASE}/v1/template-work/cards/${cardId}/strip/${side}.jpg?m=${m}&size=${size}`;
}
export function workCornerUrl(cardId: number, corner: string, m: number, size: "s" | "m" | "l" = "l"): string {
  return `${BASE}/v1/template-work/cards/${cardId}/corner/${corner}.jpg?m=${m}&size=${size}`;
}

export function templatePhotoUrl(cardId: number, opts: Omit<TemplateImageOpts, "size"> = {}): string {
  return `/v1/templates/front/${cardId}/photo.jpg${templateImageQuery(opts)}`;
}
// The admin token is entered once per browser (Settings → API token) and kept
// in localStorage; it is no longer built into the site, which anyone can read.
// VITE_API_TOKEN is a fallback only while the old build secret still exists.
const BUILD_TOKEN = import.meta.env.VITE_API_TOKEN ?? "";
const TOKEN_KEY = "gp_api_token";
export function getToken(): string {
  try { return cleanToken(localStorage.getItem(TOKEN_KEY) || "") || BUILD_TOKEN; } catch { return BUILD_TOKEN; }
}
export function setToken(t: string) {
  try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch { /* storage blocked */ }
}
// a pasted token, cleaned: a whole env line ("ADMIN_API_TOKEN=..."), quotes,
// "Bearer " and whitespace are all stripped
export function cleanToken(raw: string): string {
  return raw.trim().replace(/^export\s+/, "").replace(/^[A-Z_]+=/, "").replace(/^Bearer\s+/i, "").replace(/^["']|["']$/g, "").trim();
}
// does the API accept this token? (an auth-only read)
export async function checkToken(t: string): Promise<boolean | null> {
  try {
    const res = await fetch(`${BASE}/v1/predict/changed?since=${encodeURIComponent(new Date().toISOString().slice(0, 19) + "Z")}&limit=1`,
      { headers: { Authorization: `Bearer ${t}` } });
    return res.status === 401 ? false : res.ok ? true : null;
  } catch { return null; }
}
// what a failed write says: a rejected token points at Settings
/** An API refusal: the message to show, plus the status and body (e.g. a 409 stale_version's conflict). */
export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

function apiError(status: number, err: unknown, fallback: string): Error {
  if (status === 401) return new ApiError("Not signed in: use Sign in (top right), or paste the API token under Settings", status, err);
  if (status === 403 && (err as { error?: string }).error === "google_sign_in_required") {
    // collectibles-hq#168: an AI session (or the admin token) can't do this; a person signs in with Google
    const ai = getAISession() ? " End the AI session first (Settings › AI session)." : "";
    return new ApiError(`Sign in with Google to do this: the AI session and the admin token can't.${ai}`, status, err);
  }
  if (status === 403) return new ApiError((err as { message?: string }).message ?? "This Google account isn't allowed", status, err);
  return new ApiError((err as { message?: string }).message ?? fallback, status, err);
}
const MARKET_BASE = import.meta.env.VITE_MARKET_API_URL ?? "https://market.futuregadgetlabs.com";

/** URL of a stored photo (a path under the API's image directory). */
export function imageUrl(path: string): string {
  const base = import.meta.env.VITE_GCS_PUBLIC_BASE || `${BASE}/v1/images`;
  return `${base}/${path}`;
}

// An AI session's token alone while one is on (collectibles-hq#168: never the saved admin token, the
// build fallback or a Google sign-in, so the AI's work can't be saved as a person's); else the
// signed-in Google account (any device) first, else this browser's saved token.
async function bearer(): Promise<string> {
  const ai = getAISession();
  if (ai) return ai.token;
  await authReady();
  return (await idToken()) || getToken();
}
async function authHeaders(): Promise<Record<string, string>> {
  const t = await bearer();
  return t ? { Authorization: `Bearer ${t}`, ...aiHeaders() } : {};
}
// does the API take this AI token? (who it reads as; null = didn't answer; "labels" = the server
// refused a blank model or run name, collectibles-hq#265 R11)
export async function checkAIToken(t: string, model: string, session: string): Promise<AuthMe | false | null | "labels"> {
  try {
    const res = await fetch(`${BASE}/v1/auth/me`, { headers: { Authorization: `Bearer ${t}`, "X-AI-Model": model, "X-AI-Session": session } });
    if (res.status === 401) return false;
    if (res.status === 400) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      return err.error === "ai_label_missing" ? "labels" : null;
    }
    if (!res.ok) return null;
    const me = (await res.json()) as AuthMe;
    // only the AI session's own token: an admin token pasted here would save the AI's work as Phil's
    return me.caller === "ai_session" ? me : false;
  } catch { return null; }
}

// every GET carries the token when there is one: in-hand scans (private
// copies) are only shown to a token holder
async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { headers: await authHeaders() });
  if (!res.ok) throw new Error(`GET ${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

// a GET whose failure keeps the status (ApiError), for pages that tell "not there yet" (404) apart
async function getStatus<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { headers: await authHeaders() });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw apiError(res.status, err, `GET ${path}: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

// GET with the admin token (endpoints that show reviewer details)
async function getAuthed<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { headers: await authHeaders() });
  if (!res.ok) throw new Error(`GET ${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw apiError(res.status, err, `POST ${path}: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

async function send<T>(method: "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...(await authHeaders()) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw apiError(res.status, err, `${method} ${path}: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

async function patch<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw apiError(res.status, err, `PATCH ${path}: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

async function marketGet<T>(path: string): Promise<T> {
  const res = await fetch(`${MARKET_BASE}${path}`);
  if (!res.ok) throw new Error(`market GET ${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

const authImageCache = new Map<string, Promise<string>>();

export const api = {
  listCards: () => get<Card[]>("/v1/cards"),
  getCard: (id: number) => get<CardDetail>(`/v1/cards/${id}`),
  getCardStats: (id: number) => get<StatRow[]>(`/v1/cards/${id}/stats`),
  listCertsForCard: (id: number) => get<CertRow[]>(`/v1/cards/${id}/certs`),
  createCard: (req: CreateCardRequest) => post<CardDetail>("/v1/cards", req),
  patchCard: (id: number, req: CreateCardRequest) => patch<CardDetail>(`/v1/cards/${id}`, req),
  getSettings: () => get<{ settings: Setting[] }>(`/v1/settings`),
  saveSettings: (changes: Record<string, SettingValue | null>) => patch<{ settings: Setting[] }>(`/v1/settings`, changes),
  /** recent Settings changes (admin): key prefix, newest first */
  getSettingsLog: (key = "", limit = 30) => get<{ changes: SettingChange[] }>(`/v1/settings/log?key=${encodeURIComponent(key)}&limit=${limit}`),
  deleteCard: async (id: number) => {
    const res = await fetch(`${BASE}/v1/cards/${id}`, {
      method: "DELETE",
      headers: await authHeaders(),
    });
    if (!res.ok) throw new Error(`DELETE /v1/cards/${id}: ${res.status}`);
  },
  uploadCardImage: async (cardId: number, file: File) => {
    const form = new FormData();
    form.append("image", file);
    const res = await fetch(`${BASE}/v1/cards/${cardId}/image`, {
      method: "POST",
      headers: await authHeaders(),
      body: form,
    });
    if (!res.ok) throw new Error(`card image upload: ${res.status}`);
    return res.json();
  },

  checkCertNumber: (certNumber: string) =>
    get<{ exists: boolean; cert_id?: number; card_id?: number; grader?: string; category?: string }>(`/v1/certs/check?cert_number=${encodeURIComponent(certNumber)}`),
  createCert: (req: CreateCertRequest) => post<{ id: number; cert_number: string }>("/v1/certs", req),
  /** The card linked to a market-tracker display_key, or null when none is. */
  getCardByMarketKey: async (key: string): Promise<CardDetail | null> => {
    const res = await fetch(`${BASE}/v1/cards/by-market-key?key=${encodeURIComponent(key)}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`GET by-market-key: ${res.status}`);
    return res.json() as Promise<CardDetail>;
  },
  getCopies: (cardId: number) => get<CopiesSummary>(`/v1/cards/${cardId}/copies`),
  getCert: (id: number) => get<CertFullDetail>(`/v1/certs/${id}`),
  deleteCert: async (id: number) => {
    const res = await fetch(`${BASE}/v1/certs/${id}`, {
      method: "DELETE",
      headers: await authHeaders(),
    });
    if (!res.ok) throw new Error(`DELETE /v1/certs/${id}: ${res.status}`);
  },
  patchCert: (id: number, req: {
    cert_number: string; grader: string; notes: string;
    category: string; purpose: string;
    grade_received?: number | null; graded_at?: string;
  }) => patch<{ id: number; cert_number: string; grader: string; notes: string | null; category: CertCategory; purpose: CertPurpose; grade_received: number | null; graded_at: string | null }>(`/v1/certs/${id}`, req),

  setCertGrade: (id: number, grade: number, graded_at?: string) =>
    patch<{ id: number }>(`/v1/certs/${id}/grade`, { grade, graded_at }),

  uploadCertImage: async (certId: number, side: "front" | "back", file: File) => {
    const form = new FormData();
    form.append("side", side);
    form.append("image", file);
    const res = await fetch(`${BASE}/v1/certs/${certId}/images`, {
      method: "POST",
      headers: await authHeaders(),
      body: form,
    });
    if (!res.ok) throw new Error(`image upload: ${res.status}`);
    return res.json();
  },

  /** A grader's scan by its address (PSA's scan host only; fetched by the API at full size). */
  uploadCertImageFromUrl: (certId: number, side: "front" | "back", url: string) =>
    post<unknown>(`/v1/certs/${certId}/images/from-url`, { side, url }),

  createInspection: (certId: number, req: CreateInspectionRequest) =>
    post<InspectionRow>(`/v1/certs/${certId}/inspections`, req),
  listInspections: (certId: number) => get<InspectionRow[]>(`/v1/certs/${certId}/inspections`),

  getIngestStatus: () => get<IngestStatus>("/v1/ingest/status"),
  getFactory: () => get<FactoryStats>("/v1/factory"),
  getCompletion: (game: string, set = "", fresh = false) =>
    get<CompletionResp>(`/v1/analytics/completion?game=${game}${set ? `&set=${encodeURIComponent(set)}` : ""}${fresh ? "&fresh=1" : ""}`),
  getSets: (language: string, game = "pokemon") =>
    get<{ sets: SetSummary[]; languages: Record<string, number>; eras: string[]; as_of: string }>(`/v1/analytics/sets?game=${game}${language ? `&language=${language}` : ""}`),
  getSetCards: (code: string, language: string) =>
    get<{ cards: SetCard[] }>(`/v1/analytics/sets/${encodeURIComponent(code)}/cards?language=${language}`),
  getCardAnalytics: (id: number) => get<CardAnalytics>(`/v1/analytics/cards/${id}`),
  getCenteringAnalytics: (p: URLSearchParams) => get<CenteringAnalytics>(`/v1/analytics/centering?${p.toString()}`),
  // batch scans (factory/batch)
  listBatches: () => getAuthed<{ batches: BatchSummary[] }>("/v1/batch-scans"),
  getBatch: (id: number) => getAuthed<BatchDetail>(`/v1/batch-scans/${id}`),
  createBatch: (name: string, setCode: string) => post<{ id: number }>("/v1/batch-scans", { name, set_code: setCode }),
  startBatch: (id: number) => post<{ id: number }>(`/v1/batch-scans/${id}/start`, {}),
  promoteBatchCard: (id: number, cid: number, cardId: number) =>
    post<{ copy_id: number }>(`/v1/batch-scans/${id}/cards/${cid}/promote`, { card_id: cardId }),
  swapBatchBack: (id: number, cid: number, other: number) => post<unknown>(`/v1/batch-scans/${id}/cards/${cid}/swap-back`, { with: other }),
  hideBatchCard: (id: number, cid: number, hidden: boolean) => patch<unknown>(`/v1/batch-scans/${id}/cards/${cid}`, { hidden }),
  /** name the card without pre-grading it (0 clears): odds use its own gem rate */
  nameBatchCard: (id: number, cid: number, cardId: number) => patch<unknown>(`/v1/batch-scans/${id}/cards/${cid}`, { card_id: cardId }),
  adjustBatchCentering: (id: number, cid: number, side: "front" | "back", outer_quad: Quad, inner_mm: InnerMM) =>
    post<unknown>(`/v1/batch-scans/${id}/cards/${cid}/centering`, { side, outer_quad, inner_mm }),
  resetBatchCentering: (id: number, cid: number, side: "front" | "back") =>
    post<unknown>(`/v1/batch-scans/${id}/cards/${cid}/centering`, { side, reset: true }),
  /** mark the cards by hand (start: measure right away) */
  putBatchLayout: async (id: number, layout: BatchLayout, start: boolean) => {
    const res = await fetch(`${BASE}/v1/batch-scans/${id}/layout`, {
      method: "PUT", headers: { "Content-Type": "application/json", ...(await authHeaders()) }, body: JSON.stringify({ ...layout, start }),
    });
    if (!res.ok) throw apiError(res.status, await res.json().catch(() => ({})), `PUT layout: ${res.status}`);
  },
  /** back to finding the cards automatically */
  deleteBatchLayout: async (id: number) => {
    const res = await fetch(`${BASE}/v1/batch-scans/${id}/layout`, { method: "DELETE", headers: await authHeaders() });
    if (!res.ok) throw apiError(res.status, await res.json().catch(() => ({})), `DELETE layout: ${res.status}`);
  },
  deleteBatch: async (id: number) => {
    const res = await fetch(`${BASE}/v1/batch-scans/${id}`, { method: "DELETE", headers: await authHeaders() });
    if (!res.ok) throw apiError(res.status, await res.json().catch(() => ({})), `DELETE batch: ${res.status}`);
  },
  // one file per request (Cloudflare refuses bodies over 100 MB); progress 0..1
  /** Quick scan: the API downloads a photo dragged off a web page (its URL). */
  addBatchURL: (id: number, url: string, side = "auto") => post<unknown>(`/v1/batch-scans/${id}/url`, { url, side }),
  uploadBatchFile: (id: number, file: File, side: string, onProgress: (f: number) => void, source?: "photo") =>
    bearer().then((t) => new Promise<void>((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open("POST", `${BASE}/v1/batch-scans/${id}/files`);
      if (t) x.setRequestHeader("Authorization", `Bearer ${t}`);
      x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
      x.onload = () => {
        if (x.status < 300) { resolve(); return; }
        let msg = `upload: ${x.status}`;
        try { msg = JSON.parse(x.responseText).message || msg; } catch { /* not JSON */ }
        reject(x.status === 401 ? apiError(401, {}, msg) : new Error(msg));
      };
      x.onerror = () => reject(new Error("upload failed (network)"));
      const form = new FormData();
      form.append("side", side);
      if (source) form.append("source", source);
      form.append("file", file);
      x.send(form);
    })),
  searchCards: (q: string) => get<{ cards: CardHit[] }>(`/v1/analytics/card-search?q=${encodeURIComponent(q)}`),
  reportSets: (grader: string) => get<{ sets: ReportSet[]; in_print_since: string }>(`/v1/reports/sets?grader=${grader}`),
  getReport: (scope: string, grader: string, rarity: string, fresh = false) =>
    get<GraderReport>(`${scope === "in-print" ? "/v1/reports/in-print" : `/v1/reports/sets/${encodeURIComponent(scope)}`}?grader=${grader}&rarity=${encodeURIComponent(rarity)}${fresh ? "&fresh=1" : ""}`),
  reportCardCopies: (cardId: number, grader: string) =>
    get<{ copies: AuditCopy[]; top_grade: string }>(`/v1/reports/cards/${cardId}/copies?grader=${grader}`),
  getCenteringOdds: (p: URLSearchParams) => get<CenteringOdds>(`/v1/analytics/centering/odds?${p.toString()}`),
  getPrediction: (copyId: number) => get<Prediction>(`/v1/predict/${copyId}`),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  inventoryResults: () => get<{ copies: any[]; summary: any[]; notes: string[] }>("/v1/analytics/inventory-results"),
  listPairs: (q: { since?: string; source?: string; photo_type?: string; reviewed?: "yes" | "no"; counted?: "yes" | "no" } = {}) => {
    const p = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]);
    return get<PairsResp>(`/v1/pairs${p.size ? `?${p}` : ""}`);
  },
  getPair: (scanCopyId: number) => get<PairDetail>(`/v1/pairs/${scanCopyId}`),
  putPairReview: (scanCopyId: number, body: { reviewed?: boolean; note?: string; photo_type?: PhotoType | ""; reviewer?: string }) =>
    send<{ saved: boolean }>("PUT", `/v1/pairs/${scanCopyId}/review`, body),
  rectifiedUrl: (copyId: number, side: "front" | "back", m?: number) =>
    `${BASE}/v1/copies/${copyId}/rectified/${side}.jpg${m ? `?m=${m}` : ""}`,
  getPhotoError: () => get<{ groups: { source: string; pairs: number; axes: Record<string, { n: number; bias: number; mae: number; rmse: number }>; corners: { n: number; bias: number; mae: number; rmse: number } | null }[]; recent: { scan_copy_id: number; listing_copy_id: number; source: string; error_pp: Record<string, number>; at: string }[] | null; min_pairs: number; notes: string[] }>("/v1/analytics/photo-error"),
  predict: async (cardId: number, front: File, back: File) => {
    const form = new FormData();
    form.append("card_id", String(cardId));
    form.append("front", front);
    form.append("back", back);
    const res = await fetch(`${BASE}/v1/predict`, { method: "POST", headers: await authHeaders(), body: form });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw apiError(res.status, err, `predict: ${res.status}`);
    }
    return res.json() as Promise<{ copy_id: number; status: string }>;
  },
  getAIJobs: () => get<{ jobs: AIJob[] }>("/v1/ai-jobs"),
  getInfra: () => get<InfraSummary>("/v1/infra"),
  getTemplateQueue: (offset = 0, limit = 50) =>
    get<{ items: TemplateTask[]; total: number; as_of: string }>(`/v1/template-queue?limit=${limit}&offset=${offset}`),
  getReferenceQueue: (state: "missing" | "to_confirm", offset = 0) =>
    get<{ items: RefQueueItem[]; total: number }>(`/v1/reference-queue?state=${state}&limit=50&offset=${offset}`),
  setReference: (cardId: number, body: { confirm?: boolean; reject?: boolean }) =>
    post<{ result: string; requeued: number }>(`/v1/cards/${cardId}/reference`, body),
  uploadReference: async (cardId: number, file: File) => {
    const form = new FormData();
    form.append("image", file);
    const res = await fetch(`${BASE}/v1/cards/${cardId}/reference`, { method: "POST", headers: await authHeaders(), body: form });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw apiError(res.status, err, `upload: ${res.status}`);
    }
    return res.json() as Promise<{ result: string; requeued: number }>;
  },
  getStations: (fresh = false) => get<{ stations: StationStats[]; as_of?: string; ai_mode?: "run" | "paused"; ai_purposes?: AIPurposeMode[] }>(`/v1/factory/stations${fresh ? "?fresh=1" : ""}`),
  /** One decision for many copies at a station (same records as reviewing them one by one). */
  bulkReview: (req: { station: string; action: "approve" | "reject" | "remove"; ids: number[]; note?: string; reason?: string }) =>
    post<{ result: string; done: number; skipped: number }>("/v1/copies/bulk-review", req),
  getAIUsage: (days = 45) => get<AIUsageSummary>(`/v1/ai-usage?days=${days}`),
  listCopies: (params: URLSearchParams) => get<CopyList>(`/v1/copies?${params.toString()}`),
  getCopy: (id: number) => get<CopyDetail>(`/v1/copies/${id}`),
  reviewCopy: (id: number, req: ReviewRequest) => post<CopyDetail>(`/v1/copies/${id}/review`, req),
  gradeCorrection: (id: number, g: { grader: string; grade: number; grade_label: string; note: string }) =>
    post<ReviewSteps>(`/v1/copies/${id}/grade-correction`, g),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  reviewPriority: (fresh = false) => get<{ as_of: string; report: any }>(`/v1/review-priority${fresh ? "?fresh=1" : ""}`),
  listFeedback: (p: URLSearchParams) => getAuthed<{ feedback: RawFeedback[] }>(`/v1/feedback?${p.toString()}`),
  resolveFeedback: (fid: number, resolution: string, note = "") =>
    post<RawFeedback>(`/v1/feedback/${fid}/resolve`, { resolution, note }),
  datasetTag: (id: number, tag: "training" | "evaluation" | null) => post<{ dataset_tag: string | null }>(`/v1/copies/${id}/dataset-tag`, { tag }),
  rawCalibration: () => get<RawCalibration>(`/v1/raw-calibration`),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  autoActions: () => get<{ categories: any[] }>(`/v1/auto-actions`),
  restoreCopy: (id: number, note = "") => post<{ restored: boolean }>(`/v1/copies/${id}/restore`, { note }),
  /** blind: nothing that can reveal the grade (no AI reviews, no notes) */
  getCondition: (id: number, opts?: { blind?: boolean }) => get<{ reviews: ConditionReview[]; issues: Record<string, Record<string, boolean>>; parts: Record<string, Record<string, boolean>>; blind?: boolean }>(`/v1/copies/${id}/condition${opts?.blind ? "?blind=1" : ""}`),
  /** per-corner readings (off-round, radius, worst corner, the photo's px/mm) */
  getCornerReadings: (id: number) => get<CornerReadings>(`/v1/copies/${id}/corner-readings`),
  postCondition: (id: number, body: { by: "user"; findings: ConditionFindings; photo_ok?: boolean; note?: string; marks?: ConditionMark[]; blind?: boolean }) =>
    post<{ id: number; corners_clean: boolean | null; edges_clean: boolean | null }>(`/v1/copies/${id}/condition`, body),
  // repeat slabs by back image
  duplicateDryRun: () => get<DuplicateDryRun>(`/v1/duplicates/image-dry-run`),
  duplicateCandidates: (status: "open" | "same" | "different" | "all" = "open") => get<{ candidates: DuplicateCandidate[] }>(`/v1/duplicates/candidates?status=${status}`),
  decideDuplicate: (id: number, decision: "same" | "different") => post<{ id: number; status: string }>(`/v1/duplicates/candidates/${id}`, { decision }),
  /** an image from an API path that needs the sign-in (private copies such
   * as in-hand scans answer 404 without it, and <img> can't send it): fetched
   * with auth, returned as a local object URL; cached per URL */
  authImage: (url: string): Promise<string> => {
    let p = authImageCache.get(url);
    if (!p) {
      p = (async () => {
        const res = await fetch(url, { headers: await authHeaders() });
        if (!res.ok) throw new Error(`image ${res.status}`);
        return URL.createObjectURL(await res.blob());
      })();
      p.catch(() => authImageCache.delete(url));
      authImageCache.set(url, p);
    }
    return p;
  },
  /** photo inspection (collectibles-hq#49): the copy's current inspection, its history and Phil's feedback */
  getPhotoInspection: (copyId: number) => get<CopyInspections>(`/v1/photo-inspection/copies/${copyId}`),
  postInspectionFeedback: (inspectionId: number, body: InspectionFeedbackIn) =>
    post<InspectionFeedback>(`/v1/photo-inspection/${inspectionId}/feedback`, body),
  /** a stored inspection sheet (needs the sign-in: use with AuthImg / authImage) */
  inspectionFileUrl: (inspectionId: number, name: string) => `${BASE}/v1/photo-inspection/${inspectionId}/file/${encodeURIComponent(name)}`,
  inspectUrl: (id: number, side: "front" | "back", v: number | string = "") => `${BASE}/v1/copies/${id}/inspect/${side}.jpg?v=${v}`,
  /** one corner tile or edge strip of a side's inspection sheet */
  inspectPartUrl: (id: number, side: "front" | "back", part: string, v: number | string = "") =>
    `${BASE}/v1/copies/${id}/inspect/${side}.jpg?part=${part}&v=${v}`,
  /** every AI check on this copy now (the AI jobs service queues it for the worker pool within a minute) */
  requestAIRush: (id: number) => post<AIRush>(`/v1/copies/${id}/ai-rush`, {}),
  getAIRush: (id: number) => get<{ request: AIRush | null; status?: { paused?: string[]; limit_reached?: boolean }; budget?: AIBudget }>(`/v1/copies/${id}/ai-rush`),
  markBought: (id: number, bought: boolean, priceCents?: number) =>
    post<CopyDetail>(`/v1/copies/${id}/bought`, { bought, price_cents: priceCents }),
  rotatePhoto: (id: number, side: "front" | "back", degrees: 90 | 180 | 270) =>
    post<{ rotated: number }>(`/v1/copies/${id}/photos/${side}/rotate`, { degrees }),
  reevaluate: (id: number, note = "") => post<{ result: string; cleared_steps: number }>(`/v1/copies/${id}/reevaluate`, { note }),
  getSteps: (id: number) => get<ReviewSteps>(`/v1/copies/${id}/steps`),
  postStep: (id: number, req: { step: StepId; decision: StepDecision; note?: string; tags?: string[]; payload?: Record<string, unknown> }) =>
    post<ReviewSteps>(`/v1/copies/${id}/steps`, req),
  getReviewHistory: (limit = 100, offset = 0) => get<{ events: ReviewEvent[] }>(`/v1/review-history?limit=${limit}&offset=${offset}`),
  getCentering: (id: number) => get<{ measurements: CenteringMeasurement[] }>(`/v1/copies/${id}/centering`),
  // defined card templates (frame templates for borderless cards)
  centeringBands: (cardIds: number[]) => get<CenteringBandsResponse>(`/v1/centering/bands?card_ids=${cardIds.join(",")}`),
  templateCoverage: (game: string) => get<{ total: SetCoverage; sets: SetCoverage[] }>(`/v1/templates/coverage?game=${encodeURIComponent(game)}`),
  templateSetCoverage: (game: string, set: string) =>
    get<{ cards: CardCoverage[] }>(`/v1/templates/coverage?game=${encodeURIComponent(game)}&set=${encodeURIComponent(set)}`).then((r) => r.cards),
  listTemplates: (p: Record<string, string>) =>
    get<{ templates: CardTemplate[]; count: number }>(`/v1/templates?${new URLSearchParams(p).toString()}`),
  /** which cards of a game have which front template (key = card id) */
  templatesSlim: (game: string) =>
    get<{ templates: { key: string; mode: string; status: string }[] }>(`/v1/templates?slim=1&game=${encodeURIComponent(game)}`).then((r) => r.templates),
  putTemplate: (cardId: number, body: DefineTemplate) => send<CardTemplate>("PUT", `/v1/templates/front/${cardId}`, body),
  /** collectibles-hq#169 R21: send {dry_run: true} first for the re-measure count, then {confirm_count} */
  activateTemplate: (cardId: number, body: TemplateCountBody = {}) =>
    post<{ status: string; remeasuring?: number; remeasure_count?: number; dry_run?: boolean }>(`/v1/templates/front/${cardId}/activate`, body),
  deactivateTemplate: (cardId: number, body: TemplateCountBody = {}) =>
    post<{ remeasuring?: number; remeasure_count?: number; dry_run?: boolean }>(`/v1/templates/front/${cardId}/deactivate`, body),
  deleteTemplate: (cardId: number, body: TemplateCountBody = {}) =>
    send<{ deleted?: boolean; remeasuring?: number; remeasure_count?: number; dry_run?: boolean }>("DELETE", `/v1/templates/front/${cardId}?${templateCountQuery(body)}`),
  retireTemplate: (cardId: number, body: TemplateCountBody & { reason?: string } = {}) =>
    post<{ remeasuring?: number; remeasure_count?: number; dry_run?: boolean; live_status?: string }>(`/v1/templates/front/${cardId}/retire`, body),
  // collectibles-hq#171: the Template work page. Writes take the caller's name from the token.
  workQueue: (scope: string, limit = 100) =>
    getStatus<WorkQueue>(`/v1/template-work/queue?scope=${encodeURIComponent(scope)}&limit=${limit}`),
  workNext: (body: { scope: string; since: string; after?: number }) => post<WorkCard | WorkDone>(`/v1/template-work/next`, body),
  workOpen: (cardId: number, body: { scope: string; since: string }) => post<WorkCard>(`/v1/template-work/cards/${cardId}/open`, body),
  workCard: (cardId: number, scope: string, since: string) =>
    getStatus<WorkCard>(`/v1/template-work/cards/${cardId}?scope=${encodeURIComponent(scope)}&since=${encodeURIComponent(since)}`),
  workSource: (cardId: number, body: { next?: boolean; copy_id?: number; scope: string; since: string }) =>
    post<WorkCard>(`/v1/template-work/cards/${cardId}/source`, body),
  workDraft: (cardId: number, body: { copy_id: number; base_measurement_id: number; lines: Record<WorkSide, WorkLine>; profile: Record<string, unknown> }) =>
    post<{ draft_id: number; lines: Record<WorkSide, WorkLine>; claim: { expires_at: string } }>(`/v1/template-work/cards/${cardId}/draft`, body),
  workValidate: (cardId: number, draftId: number) => post<WorkValidateResult>(`/v1/template-work/cards/${cardId}/validate`, { draft_id: draftId }),
  workSend: (cardId: number, reason: string, draftId?: number) =>
    post<{ status: string }>(`/v1/template-work/cards/${cardId}/send-to-person`, { reason, draft_id: draftId }),
  workSkip: (cardId: number, note?: string) => post<{ status: string; hold_until: string }>(`/v1/template-work/cards/${cardId}/skip`, { note }),
  /** collectibles-hq#169: a person's approval of a version (Google sign-in); {dry_run: true} first for the re-measure count */
  approveTemplateVersion: (cardId: number, version: number, body: TemplateCountBody = {}) =>
    post<{ remeasure_count?: number; remeasuring?: number; dry_run?: boolean; status?: string }>(`/v1/templates/front/${cardId}/versions/${version}/approve`, body),
  /** versions, checkpoints and profile; null on an older backend (no such route) */
  templateVersions: (cardId: number) =>
    get<TemplateVersions>(`/v1/templates/front/${cardId}/versions`).catch(() => null),
  listProfiles: (p: Record<string, string>) => get<{ profiles: LayoutProfile[] }>(`/v1/layout-profiles?${new URLSearchParams(p).toString()}`),
  putProfile: (body: { id?: number; game: string; name: string; label?: string; ties: string[]; card_ids: number[]; rarities: string[]; set_codes: string[]; by?: string }) =>
    send<LayoutProfile>("PUT", `/v1/layout-profiles`, body),
  deleteProfile: (id: number) => send<{ deleted: boolean }>("DELETE", `/v1/layout-profiles/${id}`),
  /** draft frame templates (catalog render as reference, the pooled nominal) for every card the profile covers */
  applyProfile: (id: number, body: { set_codes?: string[]; rarities?: string[]; card_ids?: number[]; copies_per_card?: number; replace_drafts?: boolean; dry_run?: boolean; by?: string }) =>
    post<ProfileApplyResult>(`/v1/layout-profiles/${id}/apply`, body),
  listAnnotations: (cardId: number) => get<{ annotations: TemplateAnnotation[] }>(`/v1/templates/front/${cardId}/annotations`),
  putAnnotation: (cardId: number, copyId: number, body: { image_id: number; outer_quad: Quad; gaps_mm: InnerMM; by?: string }) =>
    send<{ saved: boolean }>("PUT", `/v1/templates/front/${cardId}/annotations/${copyId}`, body),
  deleteAnnotation: (cardId: number, copyId: number) => send<{ deleted: boolean }>("DELETE", `/v1/templates/front/${cardId}/annotations/${copyId}`),
  /** a game's cards with the most copies: where a frame template does the most */
  borderlessCandidates: async (game: "riftbound" | "pokemon" = "riftbound"): Promise<BorderlessCard[]> => {
    const comp = await get<{ sets: { set_code: string; set_name: string }[] }>(`/v1/analytics/completion?game=${game}`);
    const lists = await Promise.all(comp.sets.map((s) =>
      get<{ cards: { id: number; card_name: string; card_number: string; rarity: string | null; image_url: string | null; copies: number }[] }>(
        `/v1/analytics/sets/${encodeURIComponent(s.set_code)}/cards`).then((r) => r.cards.map((c) => ({ ...c, set_name: s.set_name })))
        .catch(() => [])));
    return lists.flat().filter((c) => c.copies > 0).sort((a, b) => b.copies - a.copies);
  },
  /** saved: true only when the write read back (collectibles-hq#58); a 409 stale_version throws an ApiError with the conflict */
  postCentering: (id: number, req: CenteringAction) =>
    post<{ id: number; measurements: CenteringMeasurement[]; saved?: boolean; version?: number; awaiting_engine?: boolean; message?: string; inner_lines?: "kept" | "remeasured" | ""; template_relearn?: TemplateRelearnResult }>(`/v1/copies/${id}/centering`, req),
  /** collectibles-hq#291: templates off their layout family's frame size; a 404 (older API) keeps its status */
  offFamilyTemplates: (f: OffFamilyFilter) => getStatus<OffFamilyResp>(`/v1/templates/off-family?${offFamilyQuery(f)}`),
  /** propose a layout family for a set and list which cards fit; writes nothing */
  familyDryRun: (f: DryRunForm) => getStatus<FamilyDryRun>(`/v1/layout-families/dry-run?${dryRunQuery(f)}`),
  /** the same dry run, saved as a proposed family (needs a sign-in) */
  saveFamilyDryRun: (f: DryRunForm) => post<FamilyDryRun>(`/v1/layout-families/dry-run`, dryRunSaveBody(f)),
  /** collectibles-hq#226: the template view (read only) and its images, loaded with authImage */
  templateView: (cardId: number) => get<TemplateView>(`/v1/templates/front/${cardId}/view`),
  templateStripSrc: (cardId: number, side: TemplateSide, opts: TemplateImageOpts = {}) => `${BASE}${templateStripUrl(cardId, side, opts)}`,
  templatePhotoSrc: (cardId: number, opts: TemplateImageOpts = {}) => `${BASE}${templatePhotoUrl(cardId, opts)}`,
  /** would a front fix on this copy replace the card's template, and how many readings get re-measured (R14) */
  copyTemplateRelearn: (copyId: number) => get<TemplateRelearnPreview>(`/v1/copies/${copyId}/template-relearn`),

  /** who this browser's requests read as (collectibles-hq#168) */
  authMe: () => getAuthed<AuthMe>("/v1/auth/me"),
  checkAIToken,
  /** R9: a person confirms an AI session's lines (Google sign-in only); a dry run unless apply */
  confirmAILines: (copyId: number, body: { side: string; version: number; edges?: string[]; apply: boolean }) =>
    post<ConfirmAIResult>(`/v1/copies/${copyId}/centering/confirm-ai`, body),
  /** R17: saves in a window stored under a person's name (read only) */
  aiMarkCandidates: (since?: string, until?: string) => {
    const q = new URLSearchParams();
    if (since) q.set("since", since);
    if (until) q.set("until", until);
    return getAuthed<{ rows: AIMarkCandidate[]; truncated: boolean; since: string; until: string }>(`/v1/ai-marks/candidates?${q.toString()}`);
  },
  aiMarkPresets: () => getAuthed<{ presets: AIMarkPreset[] }>("/v1/ai-marks/presets"),
  /** R17/R18: mark rows as an AI's (Google sign-in only); a dry run unless apply */
  postAIMarks: (body: { items: AIMarkItem[]; exclude_copies?: number[]; note?: string; apply: boolean }) =>
    post<AIMarksResult>("/v1/ai-marks", body),

  // collectibles-hq#172: the golden set. Confirm, can't see, put back and tags need a Google sign-in.
  goldenProgress: () => getStatus<GoldenProgress>("/v1/golden-set/progress"),
  goldenNext: (kind?: string) => getStatus<GoldenNext>(`/v1/golden-set/next${kind ? `?kind=${encodeURIComponent(kind)}` : ""}`),
  goldenSide: (copyId: number, side: string) =>
    getStatus<{ available: boolean; side: GoldenSide }>(`/v1/golden-set/sides/${copyId}/${encodeURIComponent(side)}`),
  goldenConfirm: (body: { copy_id: number; side: string; version: number }) =>
    post<{ confirmed: boolean; via: string[]; test_share: boolean; kinds: string[]; version: number }>("/v1/golden-set/confirm", body),
  goldenCantSee: (body: { copy_id: number; side: string; version: number; note?: string }) =>
    post<{ stored: boolean }>("/v1/golden-set/cant-see", body),
  goldenPutBack: (body: { copy_id: number; side: string }) => post<{ stored: boolean }>("/v1/golden-set/put-back", body),
  goldenCantSeeList: () => getStatus<{ available: boolean; items: GoldenCantSeeItem[] }>("/v1/golden-set/cant-see?limit=50"),
  goldenTag: (body: { copy_id: number; side: string; kind: "speckled_holo"; remove?: boolean }) =>
    post<{ kinds: string[] }>("/v1/golden-set/tags", body),

  // collectibles-hq#299: the photo check's dry run. Marks need a Google sign-in; suggestions are never applied.
  photoCheckDryRuns: () => getStatus<{ runs: PhotoCheckDryRun[] }>("/v1/photo-check/dry-runs"),
  photoCheckDryRun: (id: number) => getStatus<{ run: PhotoCheckDryRun; picks: PhotoCheckPick[] }>(`/v1/photo-check/dry-runs/${id}`),
  startPhotoCheckDryRun: () => post<{ id: number; state: string }>("/v1/photo-check/dry-runs", {}),
  postPhotoCheckMark: (body: PhotoCheckMarkIn) => post<PhotoCheckMark>("/v1/photo-check/marks", body),
  photoCheckSuggestions: (runId?: number) =>
    getStatus<PhotoCheckSuggestions>(`/v1/photo-check/suggestions${runId ? `?dry_run_id=${runId}` : ""}`),

  // Market tracker (read-only, no auth needed)
  getGradedMarket: (displayKey: string) =>
    marketGet<GradedMarketData>(`/v1/cards/${encodeURIComponent(displayKey)}/graded`),
  getGemRate: (displayKey: string) =>
    marketGet<GemRateData>(`/v1/cards/${encodeURIComponent(displayKey)}/gem-rate`),
};
