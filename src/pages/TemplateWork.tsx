import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api, ApiError, workCornerUrl, workStripUrl } from "../api";
import { getAISession } from "../lib/aiSession";
import { PROFILE_FIELDS } from "../lib/templateProfile";
import {
  WORK_CORNERS, WORK_SIDES, canValidate, candidateTicks, cornerPx, cornerSides, formatScope, keyAction, parseScope, progressText,
  pxToMM, sideText, snapLine, startLines, statusText, stripPx, validatedLines, type ActionResult, type Scope, type StripGeom, type WorkCorner,
} from "../lib/templateWork";
import type { WorkCard, WorkLine, WorkSide } from "../types";
import { TemplatesNav } from "./TemplatesHome";

// collectibles-hq#171: one card at a time, for a person or an AI session. Opening a card claims it;
// each side's line is one of the numbered edges the engine's detector found on the source photo
// (typed or dragged lines snap to the nearest within 0.3 mm, else "no edge here"). Validate builds
// the version, runs the test on other copies, then records the AI mark (an AI session) or offers
// Approve (a person). Every action is a button, a typed value or a key; nothing needs a mouse.

const ENUMS: Record<string, string[]> = {
  type: ["printed_border", "frame_line", "borderless"],
  texture: ["plain", "speckled", "holo"],
  contrast_left: ["easy", "hard", "no_color"], contrast_right: ["easy", "hard", "no_color"],
  contrast_top: ["easy", "hard", "no_color"], contrast_bottom: ["easy", "hard", "no_color"],
};

function errResult(e: unknown, action: ActionResult["action"]): ActionResult {
  if (e instanceof ApiError) {
    const b = (e.body ?? {}) as { error?: string; message?: string };
    return { ok: false, action, code: b.error, message: b.message ?? e.message };
  }
  return { ok: false, action, message: String((e as Error)?.message ?? e) };
}

/** a profile value as the text in its control */
function fieldInput(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "object" && v && "hex" in v) return String((v as { hex: string }).hex);
  return String(v);
}

/** the control's text as a profile value (null = not set) */
function fieldValue(key: string, s: string): unknown {
  const t = s.trim();
  if (!t) return null;
  if (key.startsWith("gap_") || key === "family") return Number(t);
  if (key === "ties") return t.split(",").map((x) => x.trim()).filter(Boolean);
  if (key.startsWith("border_color_") || key.startsWith("art_color_")) return { hex: t };
  return t;
}

export default function TemplateWork() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const q = new URLSearchParams(search);
  const [scope, setScope] = useState<Scope>(() => parseScope(q.get("scope") ?? (q.get("ids") ? `ids:${q.get("ids")}` : "")) ?? { kind: "default" });
  const [setInput, setSetInput] = useState(scope.kind === "set" ? `${scope.game}/${scope.set}` : "");
  const [idsInput, setIdsInput] = useState(scope.kind === "ids" ? scope.ids.join(",") : "");
  const since = useRef(new Date().toISOString().slice(0, 19) + "Z");
  const [card, setCard] = useState<WorkCard | null>(null);
  const [lines, setLines] = useState<Record<WorkSide, WorkLine>>({ left: {}, right: {}, top: {}, bottom: {} });
  const [typed, setTyped] = useState<Record<WorkSide, string>>({ left: "", right: "", top: "", bottom: "" });
  const [profile, setProfile] = useState<Record<string, string>>({});
  const [draftId, setDraftId] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<string>("");
  const [held, setHeld] = useState<{ by: string; until: string; next: number | null } | null>(null);
  const [done, setDone] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState<WorkSide | null>("left");
  const isAI = !!getAISession();
  const scopeStr = formatScope(scope);

  const show = useCallback((c: WorkCard) => {
    setCard(c);
    setDone("");
    setHeld(null);
    setLines(startLines(c));
    setTyped({ left: "", right: "", top: "", bottom: "" });
    const p: Record<string, string> = {};
    for (const f of c.profile_fields ?? []) p[f.field] = fieldInput(f.value);
    setProfile(p);
    setDraftId(c.draft?.id ?? null);
    navigate(`/templates/work?${new URLSearchParams({ ...(scopeStr ? { scope: scopeStr } : {}), card: String(c.card.id) })}`, { replace: true });
  }, [navigate, scopeStr]);

  const act = useCallback(async (action: ActionResult["action"], f: () => Promise<ActionResult | void>) => {
    setBusy(true);
    try {
      const r = await f();
      if (r) setStatus(statusText(r));
    } catch (e) {
      setStatus(statusText(errResult(e, action)));
    } finally {
      setBusy(false);
    }
  }, []);

  const next = useCallback(() => act("next", async () => {
    const r = await api.workNext({ scope: scopeStr, since: since.current, after: card?.card.id });
    if ("done" in r) {
      setCard(null);
      setDone(`No free card left ${scope.kind === "default" ? "" : "in this scope"} (${r.total} still to work, held by others or waiting).`);
      return { ok: true, action: "next" };
    }
    show(r);
    return { ok: true, action: "next" };
  }), [act, card, scope.kind, scopeStr, show]);

  const open = useCallback((id: number) => act("next", async () => {
    try {
      show(await api.workOpen(id, { scope: scopeStr, since: since.current }));
      return { ok: true, action: "next" };
    } catch (e) {
      const b = e instanceof ApiError ? (e.body as { error?: string; held_by?: string; expires_at?: string; next_free?: number | null }) : null;
      if (b?.error === "held") {
        setHeld({ by: b.held_by ?? "", until: b.expires_at ?? "", next: b.next_free ?? null });
        setCard(await api.workCard(id, scopeStr, since.current).catch(() => null));
      }
      throw e;
    }
  }), [act, scopeStr, show]);

  useEffect(() => {
    const id = Number(q.get("card"));
    if (id > 0) open(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const geom = useMemo<StripGeom | null>(() => card ? {
    ppmm: card.strip?.ppmm?.l ?? 16, before: card.strip?.before_cut_mm ?? 2, depth: card.strip?.depth_mm ?? 10, corner: card.strip?.corner_mm ?? 8,
  } : null, [card]);

  const pick = (side: WorkSide, n: number) => {
    const c = card?.candidates[side]?.find((x) => x.n === n);
    if (c) setLines((l) => ({ ...l, [side]: { candidate: c.n, mm: c.mm } }));
  };
  const setMM = (side: WorkSide, mm: number) => {
    const c = snapLine(mm, card?.candidates[side] ?? []);
    setLines((l) => ({ ...l, [side]: c ? { candidate: c.n, mm: c.mm } : { no_edge: true } }));
    setTyped((t) => ({ ...t, [side]: "" }));
  };

  const profileBody = () => {
    const out: Record<string, unknown> = {};
    for (const f of PROFILE_FIELDS) {
      const v = fieldValue(f.key, profile[f.key] ?? "");
      const was = card?.profile_fields.find((x) => x.field === f.key);
      if (v !== null && fieldInput(was?.value) !== (profile[f.key] ?? "")) out[f.key] = v;
    }
    return out;
  };

  const save = () => act("save", async () => {
    if (!card?.source) return { ok: false, message: "no usable copy: send it to a person" };
    const r = await api.workDraft(card.card.id, { copy_id: card.source.copy_id, base_measurement_id: card.source.measurement_id, lines, profile: profileBody() });
    setDraftId(r.draft_id);
    return { ok: true, action: "save" };
  });

  const validate = () => act("validate", async () => {
    if (!card) return;
    let id = draftId;
    if (!id && card.source) {
      const r = await api.workDraft(card.card.id, { copy_id: card.source.copy_id, base_measurement_id: card.source.measurement_id, lines, profile: profileBody() });
      id = r.draft_id;
      setDraftId(id);
    }
    if (!id) return { ok: false, message: "save a draft first" };
    const r = await api.workValidate(card.card.id, id);
    const fresh = await api.workCard(card.card.id, scopeStr, since.current).catch(() => null);
    if (fresh) setCard(fresh);
    return { ok: true, action: "validate", stage: r.stage };
  });

  const approve = () => act("approve", async () => {
    if (!card?.version) return;
    const dry = await api.approveTemplateVersion(card.card.id, card.version.version, { dry_run: true });
    const n = dry.remeasure_count ?? 0;
    if (!window.confirm(`Approve version ${card.version.version}? ${n} reading(s) will be measured again.`)) return { ok: false, message: "not approved" };
    await api.approveTemplateVersion(card.card.id, card.version.version, { confirm_count: n });
    const fresh = await api.workCard(card.card.id, scopeStr, since.current).catch(() => null);
    if (fresh) setCard(fresh);
    return { ok: true, action: "approve" };
  });

  const sendToPerson = () => act("send", async () => {
    if (!card) return;
    if (!reason.trim()) return { ok: false, code: "reason_required" };
    await api.workSend(card.card.id, reason, draftId ?? undefined);
    setReason("");
    return { ok: true, action: "send" };
  });

  const skip = () => act("skip", async () => {
    if (!card) return;
    await api.workSkip(card.card.id);
    return { ok: true, action: "skip" };
  });

  const otherCopy = () => act("source", async () => {
    if (!card) return;
    show(await api.workSource(card.card.id, { next: true, scope: scopeStr, since: since.current }));
    return { ok: true, action: "source" };
  });

  const applyScope = (s: Scope | null) => {
    if (!s) { setStatus(statusText({ ok: false, code: "bad_scope" })); return; }
    setScope(s);
    setCard(null);
  };

  // R7: the keys (not while typing in a box)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (busy || e.ctrlKey || e.metaKey || e.altKey || ["INPUT", "SELECT", "TEXTAREA"].includes(t.tagName)) return;
      const a = keyAction(e.key, focused);
      if (!a) return;
      e.preventDefault();
      if (a.type === "pick") pick(a.side, a.n);
      else if (a.type === "save") save();
      else if (a.type === "validate") validate();
      else next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const v = card?.version ?? null;
  const vl = card ? validatedLines(card) : null;
  const readOnly = !!card?.migration_missing || !card?.claim?.mine;
  const validateOK = canValidate(lines, v?.test ?? null) && !(isAI && card?.family.locked);

  return (
    <div className="space-y-4">
      <TemplatesNav />
      <div className="flex flex-wrap items-end gap-3">
        <h1 className="text-lg font-semibold">Template work</h1>
        <label htmlFor="work-scope-set" className="text-xs text-muted">Set (game/code)
          <input id="work-scope-set" className="ml-1 rounded border border-border bg-surface px-2 py-1 text-sm" placeholder="pokemon/sv1"
            value={setInput} onChange={(e) => setSetInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") applyScope(parseScope(setInput.trim() ? `set:${setInput.trim()}` : "")); }} />
        </label>
        <label htmlFor="work-scope-ids" className="text-xs text-muted">or card ids
          <input id="work-scope-ids" className="ml-1 rounded border border-border bg-surface px-2 py-1 text-sm" placeholder="12,34,56"
            value={idsInput} onChange={(e) => setIdsInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") applyScope(parseScope(idsInput.trim() ? `ids:${idsInput.trim()}` : "")); }} />
        </label>
        <button type="button" className="rounded border border-border px-2 py-1 text-xs" onClick={() => { setSetInput(""); setIdsInput(""); applyScope({ kind: "default" }); }}>
          Default order
        </button>
        <button id="work-next" type="button" disabled={busy} className="rounded bg-accent px-3 py-1 text-sm font-semibold text-bg disabled:opacity-50" onClick={next}>
          Next card (N)
        </button>
      </div>

      <div id="work-status" role="status" aria-live="polite" className={`text-sm ${status.startsWith("Failed") ? "text-red-400" : "text-emerald-400"}`}>
        {status}
      </div>

      <details id="work-howto" open={isAI} className="rounded border border-border bg-surface p-3 text-xs">
        <summary className="cursor-pointer font-semibold">How to work this page</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Choose a scope (<code>#work-scope-set</code> or <code>#work-scope-ids</code>, Enter), or leave the default order, then press <code>#work-next</code> (key N). The card is yours for the claim time; someone else opening it sees who holds it.</li>
          <li>For each side, read the numbered candidates under its strip (the edges the detector found, mm from the cut). Click one (<code>#cand-left-2</code>), or focus the side and press 1–9, or type mm in <code>#line-left</code> and press Enter: it snaps to the nearest candidate within 0.3 mm, else the side reads "no edge here".</li>
          <li>Set the profile fields (<code>#profile-type</code>, <code>#profile-gap_left</code>, …) where you can tell; leave the rest empty (not computed).</li>
          <li>Save draft (<code>#work-save</code>, key S). Validate (<code>#work-validate</code>, key V): the first press builds the version ("Building"), the next asks for the test on 5 other copies ("Testing: not checked"), and once the test has passed it records "AI validated" (an AI session) or offers Approve (a person, <code>#work-approve</code>). A failed test or a "no edge here" side can't be validated.</li>
          <li>If the lines can't be placed, write why in <code>#work-send-reason</code> and press Send to a person (<code>#work-send</code>). Skip (<code>#work-skip</code>) brings the card back in a day.</li>
          <li><code>#work-status</code> says what the last action did: "Saved", "Building…", "Testing: not checked yet", "AI validated", "Sent to a person", "Skipped", or "Failed: why". It stays until the next action.</li>
        </ol>
        <p className="mt-2 text-muted">An AI session can't approve or reject templates, confirm golden-set sides or change settings (those are a person's), can't validate in a family that needs a person, and sees the strips only as pictures: the candidate numbers and mm are text, so it can work without reading the image. Dragging needs a mouse; the candidate buttons and the mm box do the same.</p>
      </details>

      {done && <p className="text-sm text-muted">{done}</p>}
      {held && (
        <p className="text-sm text-amber-300">
          Held by {held.by} until {held.until}.{" "}
          {held.next ? <button type="button" className="underline" onClick={() => open(held.next!)}>Open the next free card ({held.next})</button> : "No other card is free."}
        </p>
      )}
      {card?.migration_missing && <p className="text-sm text-amber-300">{card.message || "needs migration 0060"}: read only.</p>}
      {card?.watchlist && !card.watchlist.available && <p className="text-xs text-muted">{card.watchlist.note || "watchlist unavailable"}</p>}

      {card && geom && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h2 className="text-base font-semibold">{card.card.card_name}</h2>
            <span className="text-sm text-muted">{card.card.set_name} · #{card.card.card_number} · {card.card.language || "?"}</span>
            <span className="text-sm text-muted">Family: {card.family.name || "none"}{card.family.locked && <b className="ml-1 text-amber-300">needs a person</b>}</span>
            <span className="text-sm">{progressText(card.progress.position, card.progress.total, card.progress.scope_label)}</span>
            {card.claim && <span className="text-xs text-muted">{card.claim.mine ? "held by you" : `held by ${card.claim.held_by}`} until {new Date(card.claim.expires_at).toLocaleTimeString()}</span>}
          </div>
          {card.with_person && <p className="text-xs text-amber-300">Sent to a person by {card.with_person.by}: {card.with_person.reason}</p>}
          {card.note && <p className="text-xs text-muted">{card.note}</p>}

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {card.source ? (
              <span>Source photo: copy {card.source.copy_id} (#{card.source.rank} of {card.source.of}) · {card.source.photo_result} · tier {card.source.tier || "?"} · {card.source.px_per_mm} px/mm
                · blur {card.source.blur_px ?? "not checked"} px · glare {card.source.glare_checked && card.source.glare != null ? `${Math.round(card.source.glare * 100)}%` : "not checked"}</span>
            ) : <span>No usable source copy.</span>}
            <button id="work-other-copy" type="button" disabled={busy || readOnly} className="rounded border border-border px-2 py-1 disabled:opacity-50" onClick={otherCopy}>Try another copy</button>
            {card.excluded_copies.length > 0 && <span className="text-muted">Left out: {card.excluded_copies.map((c) => `copy ${c.copy_id} (${c.reason})`).join(", ")}</span>}
          </div>

          {card.source && (
            <div className="grid gap-4 md:grid-cols-2">
              {WORK_SIDES.map((side) => {
                const cands = card.candidates[side] ?? [];
                const l = lines[side];
                const vertical = side === "left" || side === "right";
                const ticks = candidateTicks(side, cands, geom);
                const chosen = typeof l.mm === "number" ? stripPx(side, l.mm, geom) : null;
                return (
                  <section key={side} className={`rounded border p-2 ${focused === side ? "border-accent" : "border-border"}`} onFocus={() => setFocused(side)}>
                    <h3 className="mb-1 text-sm font-semibold capitalize">{side} · <span className="font-normal">{sideText(l)}</span></h3>
                    <div className="relative max-h-72 overflow-auto">
                      <div className="relative inline-block cursor-crosshair"
                        onMouseUp={(e) => {
                          if (readOnly) return;
                          const r = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
                          setMM(side, pxToMM(side, vertical ? e.clientX - r.left : e.clientY - r.top, geom));
                        }}>
                        <img src={workStripUrl(card.card.id, side, card.source!.measurement_id)} alt={`${side} strip`} draggable={false}
                          className={vertical ? "h-[1472px] max-w-none" : "w-[1040px] max-w-none"} />
                        <svg className="pointer-events-none absolute inset-0 h-full w-full">
                          {ticks.map((t) => vertical
                            ? <g key={t.n}><line x1={t.px} x2={t.px} y1={0} y2="100%" stroke={t.engine ? "#facc15" : "#94a3b8"} strokeDasharray="4 6" /><text x={t.px + 2} y={14} fill="#facc15" fontSize="12">{t.n}</text></g>
                            : <g key={t.n}><line y1={t.px} y2={t.px} x1={0} x2="100%" stroke={t.engine ? "#facc15" : "#94a3b8"} strokeDasharray="4 6" /><text y={t.px - 2} x={4} fill="#facc15" fontSize="12">{t.n}</text></g>)}
                          {chosen !== null && (vertical
                            ? <line x1={chosen} x2={chosen} y1={0} y2="100%" stroke="#00e6ff" strokeWidth={2} />
                            : <line y1={chosen} y2={chosen} x1={0} x2="100%" stroke="#00e6ff" strokeWidth={2} />)}
                        </svg>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1 text-xs">
                      {cands.length === 0 && <span className="text-muted">no detector reading on this side</span>}
                      {cands.map((c) => (
                        <button key={c.n} id={`cand-${side}-${c.n}`} type="button" disabled={readOnly}
                          className={`rounded border px-2 py-1 ${l.candidate === c.n ? "border-accent bg-accent text-bg" : "border-border"}`}
                          onClick={() => pick(side, c.n)}>
                          {c.n} · {c.mm.toFixed(2)} mm{c.engine ? " (engine)" : ""}
                        </button>
                      ))}
                      <label htmlFor={`line-${side}`} className="ml-2">mm
                        <input id={`line-${side}`} inputMode="decimal" disabled={readOnly} className="ml-1 w-20 rounded border border-border bg-surface px-1 py-0.5"
                          value={typed[side]} onChange={(e) => setTyped((t) => ({ ...t, [side]: e.target.value }))}
                          onKeyDown={(e) => { if (e.key === "Enter" && typed[side].trim()) setMM(side, Number(typed[side])); }}
                          onBlur={() => { if (typed[side].trim()) setMM(side, Number(typed[side])); }} />
                      </label>
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          {card.source && (
            <div className="flex flex-wrap gap-3">
              {WORK_CORNERS.map((c: WorkCorner) => {
                const [h, vv] = cornerSides(c);
                const lh = lines[h], lv = lines[vv];
                return (
                  <figure key={c} className="relative inline-block">
                    <img src={workCornerUrl(card.card.id, c, card.source!.measurement_id)} alt={`${c.replace("_", " ")} corner`} className="h-40 w-40" />
                    <svg className="pointer-events-none absolute inset-0 h-40 w-40" viewBox={`0 0 ${(geom.before + geom.corner) * geom.ppmm} ${(geom.before + geom.corner) * geom.ppmm}`}>
                      {typeof lh.mm === "number" && <line x1={cornerPx(c, h, lh.mm, geom)} x2={cornerPx(c, h, lh.mm, geom)} y1={0} y2="100%" stroke="#00e6ff" strokeWidth={3} />}
                      {typeof lv.mm === "number" && <line y1={cornerPx(c, vv, lv.mm, geom)} y2={cornerPx(c, vv, lv.mm, geom)} x1={0} x2="100%" stroke="#00e6ff" strokeWidth={3} />}
                    </svg>
                    <figcaption className="text-center text-xs text-muted">{c.replace("_", " ")}</figcaption>
                  </figure>
                );
              })}
            </div>
          )}

          <fieldset className="grid gap-2 rounded border border-border p-3 text-xs sm:grid-cols-2 lg:grid-cols-3" disabled={readOnly}>
            <legend className="px-1 text-sm font-semibold">Profile</legend>
            {PROFILE_FIELDS.map((f) => {
              const state = card.profile_fields.find((x) => x.field === f.key)?.state ?? "not_computed";
              return (
                <div key={f.key} className="flex items-center gap-2">
                  <label htmlFor={`profile-${f.key}`} className="w-40 shrink-0">{f.label}</label>
                  {ENUMS[f.key] ? (
                    <select id={`profile-${f.key}`} className="rounded border border-border bg-surface px-1 py-0.5"
                      value={profile[f.key] ?? ""} onChange={(e) => setProfile((p) => ({ ...p, [f.key]: e.target.value }))}>
                      <option value="">not computed</option>
                      {ENUMS[f.key].map((o) => <option key={o} value={o}>{o.replace("_", " ")}</option>)}
                    </select>
                  ) : (
                    <input id={`profile-${f.key}`} className="w-full rounded border border-border bg-surface px-1 py-0.5"
                      placeholder={state === "not_computed" ? "not computed" : ""} inputMode={f.key.startsWith("gap_") || f.key === "family" ? "decimal" : "text"}
                      value={profile[f.key] ?? ""} onChange={(e) => setProfile((p) => ({ ...p, [f.key]: e.target.value }))} />
                  )}
                </div>
              );
            })}
          </fieldset>

          <div className="flex flex-wrap items-center gap-2">
            <button id="work-save" type="button" disabled={busy || readOnly} className="rounded border border-border px-3 py-1 text-sm disabled:opacity-50" onClick={save}>Save draft (S)</button>
            <button id="work-validate" type="button" disabled={busy || readOnly || !validateOK} className="rounded bg-accent px-3 py-1 text-sm font-semibold text-bg disabled:opacity-50" onClick={validate}>Validate (V)</button>
            {!isAI && v?.stage === "stamp" && (
              <button id="work-approve" type="button" disabled={busy} className="rounded bg-emerald-600 px-3 py-1 text-sm font-semibold text-bg disabled:opacity-50" onClick={approve}>Approve</button>
            )}
            <label htmlFor="work-send-reason" className="ml-4 text-xs">Why a person should look
              <input id="work-send-reason" className="ml-1 w-64 rounded border border-border bg-surface px-1 py-0.5 text-sm" maxLength={500}
                disabled={readOnly} value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
            <button id="work-send" type="button" disabled={busy || readOnly} className="rounded border border-border px-3 py-1 text-sm disabled:opacity-50" onClick={sendToPerson}>Send to a person</button>
            <button id="work-skip" type="button" disabled={busy || readOnly} className="rounded border border-border px-3 py-1 text-sm disabled:opacity-50" onClick={skip}>Skip</button>
          </div>

          <div className="space-y-1 text-xs">
            {vl && <p>{vl.ai}</p>}
            {vl && <p>{vl.person}</p>}
            {v ? (
              <p>Version {v.version}: {v.status}{v.built ? "" : " (building)"} · test: {v.test?.ran_at ? (v.test.passed ? "passed" : `failed (${v.test.reason ?? ""})`) : "not checked"}</p>
            ) : <p>No template version yet.</p>}
          </div>

          {card.test_copies.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Copies tested</h3>
              {card.test_copies.map((tc) => (
                <div key={tc.copy_id} className="flex flex-wrap items-center gap-2 text-xs">
                  <span className={tc.passed ? "text-emerald-400" : "text-red-400"}>copy {tc.copy_id}: {tc.usable ? (tc.passed ? "passed" : `failed (${tc.failed.join(", ")})`) : `not usable (${tc.why ?? ""})`}</span>
                  {tc.measurement_id && WORK_SIDES.map((s) => (
                    <img key={s} src={workStripUrl(card.card.id, s, tc.measurement_id!, "s")} alt={`copy ${tc.copy_id} ${s}`} className="max-h-24" />
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
