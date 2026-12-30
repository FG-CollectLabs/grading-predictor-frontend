import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, ApiError } from "../api";
import AuthImg from "../components/AuthImg";
import { getAISession } from "../lib/aiSession";
import {
  BULK_MAX, KEY_HELP, TABS, applyResult, canBulkSelect, checkpointText, gapText, keyAction, makerText, moveFocus,
  rateText, rejectOutcomeText, slotText, toggleSelect,
} from "../lib/templateApproval";
import { ratioText } from "../lib/templateView";
import type { ApprovalQueue, ApprovalRow, ApprovalTab, BulkApproveResult, RejectDryRun, TemplateSide } from "../types";
import { TemplatesNav } from "./TemplatesHome";

// collectibles-hq#170: Templates › To approve. The server sorts the rows into tabs and orders them
// (R2, R3); this page shows them, and approves, adjusts or rejects through the existing writes,
// with only the keyboard if wanted (R6). An AI session sees everything but can only add notes (R12).

const SIDES: TemplateSide[] = ["left", "right", "top", "bottom"];

type Dialog =
  | { kind: "help" }
  | { kind: "approve"; row: ApprovalRow; count: number; override: boolean; reason: string; error: string; busy: boolean }
  | { kind: "reject"; row: ApprovalRow; dry: RejectDryRun | null; reason: string; error: string; busy: boolean }
  | { kind: "bulk"; rows: ApprovalRow[]; count: number | null; result: BulkApproveResult | null; error: string; busy: boolean };

function errCode(e: unknown): string | undefined {
  return e instanceof ApiError ? (e.body as { error?: string } | null)?.error : undefined;
}
function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function Slots({ row }: { row: ApprovalRow }) {
  const slots = row.test?.slots?.length ? row.test.slots : Array.from({ length: 5 }, () => ({ copy_id: null, result: "not_run" as const }));
  return (
    <div className="space-y-1">
      <div className="text-[11px] text-muted">
        Test on 5 copies: {row.test?.stage === "build" ? `failed to build${row.test.reason ? ` (${row.test.reason})` : ""}`
          : !row.test?.ran ? "not run" : row.test.passed ? "passed" : `didn't pass${row.test.reason ? ` (${row.test.reason})` : ""}`}
      </div>
      <ol className="grid grid-cols-1 sm:grid-cols-5 gap-1 text-[11px]">
        {slots.map((s, i) => (
          <li key={i} className={`rounded border px-1.5 py-1 break-words ${s.result === "passed" ? "border-emerald-500/50 text-emerald-300"
            : s.result === "failed" ? "border-red-400/50 text-red-300" : "border-border text-muted"}`}>
            <span className="text-muted">{i + 1}{s.copy_id != null ? ` · copy ${s.copy_id}` : ""}: </span>{slotText(s)}
          </li>
        ))}
      </ol>
    </div>
  );
}

function Row({ row, focused, selected, canAct, onFocus, onSelect, onApprove, onAdjust, onReject, onNext, onNote }: {
  row: ApprovalRow; focused: boolean; selected: boolean; canAct: boolean;
  onFocus: () => void; onSelect: () => void; onApprove: () => void; onAdjust: () => void; onReject: () => void; onNext: () => void;
  onNote: (text: string) => Promise<void>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState("");
  const [noteErr, setNoteErr] = useState("");
  useEffect(() => { if (focused) ref.current?.scrollIntoView({ block: "nearest" }); }, [focused]);
  const g = row.gaps_mm;
  const m = row.source_measurement_id ?? undefined;
  const lr = g && g.left != null && g.right != null ? ratioText(g.left, g.right) : "not checked";
  const tb = g && g.top != null && g.bottom != null ? ratioText(g.top, g.bottom) : "not checked";
  const submitNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    try {
      await onNote(note.trim());
      setNote("");
      setNoteErr("");
    } catch (x) {
      setNoteErr(errText(x));
    }
  };
  const btn = "min-h-[44px] rounded px-3 text-sm disabled:opacity-40";
  return (
    <div ref={ref} onClick={onFocus} id={`approval-row-${row.card_id}`}
      className={`rounded border p-3 space-y-2 ${focused ? "border-accent bg-surface" : "border-border"}`}>
      <div className="flex flex-wrap items-start gap-2">
        <label className="flex items-center min-h-[44px] min-w-[44px] justify-center" title={canBulkSelect(row) ? "select for bulk approve (S)" : "bulk approve needs a family you've approved"}>
          <input type="checkbox" aria-label="select for bulk approve" checked={selected} disabled={!canBulkSelect(row) || !canAct}
            onChange={onSelect} className="h-5 w-5" />
        </label>
        <div className="flex-1 min-w-0">
          <Link to={`/templates/view/${row.card_id}`} className="font-semibold hover:text-accent break-words">{row.card_name || `card ${row.card_id}`}</Link>
          <div className="text-xs text-muted break-words">
            {row.set_name}{row.card_number ? ` · #${row.card_number}` : ""} · card {row.card_id} · version {row.version} ({row.status}{row.live ? ", live" : ""})
          </div>
          {row.spot_check && (
            <div className="text-xs text-amber-300">Spot check: you {row.spot_check.answer === "agree" ? "agreed" : "disagreed"} ({checkpointText(row.spot_check)})</div>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] gap-3">
        <div>
          {m ? <AuthImg src={api.templatePhotoSrc(row.card_id, { m })} alt="the reference photo with its lines" className="w-full max-w-[14rem] rounded border border-border" fallback="photo unavailable" />
            : <div className="text-xs text-muted">no source photo</div>}
        </div>
        <div className="space-y-2 min-w-0">
          <div className="grid grid-cols-2 gap-1">
            {SIDES.map((s) => (
              <figure key={s} className="min-w-0">
                {m ? <AuthImg src={api.templateStripSrc(row.card_id, s, { m, size: "s" })} alt={`${s} side, zoomed`} className="w-full max-h-24 object-contain rounded border border-border" fallback="—" />
                  : <div className="text-[11px] text-muted">no strip</div>}
                <figcaption className="text-[11px] text-muted">{s}: {gapText(g?.[s])}</figcaption>
              </figure>
            ))}
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5 text-xs">
            <div><dt className="inline text-muted">Left : right </dt><dd className="inline">{lr}</dd></div>
            <div><dt className="inline text-muted">Top : bottom </dt><dd className="inline">{tb}</dd></div>
            <div><dt className="inline text-muted">Made by </dt><dd className="inline">{makerText(row)}</dd></div>
            <div><dt className="inline text-muted">Layout family </dt><dd className="inline">{row.family ? row.family.name || `family ${row.family.id}` : "no family"}{row.first_of_layout ? " (first of its layout)" : ""}</dd></div>
            <div><dt className="inline text-muted">Copies affected </dt><dd className="inline">{row.copies_affected}</dd></div>
            <div><dt className="inline text-muted">AI validated </dt><dd className="inline">{checkpointText(row.ai_validated)}</dd></div>
            <div><dt className="inline text-muted">Approved by you </dt><dd className="inline">{checkpointText(row.approved_by_phil)}</dd></div>
          </dl>
          <Slots row={row} />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${btn} bg-emerald-600 text-white`} disabled={!canAct || !!row.approved_by_phil} onClick={onApprove}>Approve (A)</button>
        <button type="button" className={`${btn} border border-border`} disabled={!canAct || row.source_copy_id == null} onClick={onAdjust}>Adjust (E)</button>
        <button type="button" className={`${btn} bg-red-700 text-white`} disabled={!canAct} onClick={onReject}>Reject (R)</button>
        <button type="button" className={`${btn} border border-border`} onClick={onNext}>Next (N)</button>
      </div>
      <div className="space-y-1">
        {row.notes?.map((n) => (
          <div key={n.id} className="text-xs break-words">
            <span className="text-muted">{checkpointText(n)}{n.version != null ? ` · v${n.version}` : ""}: </span>{n.text}
          </div>
        ))}
        <form onSubmit={submitNote} className="flex gap-2">
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="Add a note"
            className="flex-1 min-w-0 rounded border border-border bg-bg px-2 py-1 text-xs" />
          <button type="submit" className="rounded border border-border px-2 text-xs min-h-[36px]" disabled={!note.trim()}>Add note</button>
        </form>
        {noteErr && <div className="text-xs text-red-300">{noteErr}</div>}
      </div>
    </div>
  );
}

export default function TemplateApprovals() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const tab = (TABS.find((t) => t.id === params.get("tab"))?.id ?? "first_of_layout") as ApprovalTab;
  const [data, setData] = useState<ApprovalQueue | null>(null);
  const [rows, setRows] = useState<ApprovalRow[]>([]);
  const [focus, setFocus] = useState(0);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const isAI = !!getAISession();
  const canAct = !isAI;
  const focusCard = Number(params.get("card")) || null;

  const load = useCallback(async (keepRows = false) => {
    try {
      const q = await api.templateApproval(tab);
      setData(q);
      if (!keepRows) {
        setRows(q.items);
        const i = focusCard ? q.items.findIndex((r) => r.card_id === focusCard) : -1;
        setFocus(i >= 0 ? i : 0);
      }
      setErr("");
    } catch (e) {
      setErr(e instanceof ApiError && (e.status === 404 || e.status === 405) ? "This page needs a newer API (the approval queue isn't there yet)." : errText(e));
    } finally {
      setLoading(false);
    }
  }, [tab, focusCard]);
  useEffect(() => { setLoading(true); setSelected(new Set()); load(); }, [load]);

  const row = rows[focus] as ApprovalRow | undefined;
  const setTab = (t: ApprovalTab) => setParams({ tab: t });
  const next = () => setFocus((i) => moveFocus(i, 1, rows.length));
  // the queue is cached on the server: apply the result here, refresh the counts a little later
  const done = (cardId: number, change: Partial<ApprovalRow> | null, text: string) => {
    setRows((rs) => applyResult(rs, cardId, tab, change));
    setSelected((s) => { const o = new Set(s); o.delete(cardId); return o; });
    setMsg(text);
    window.setTimeout(() => load(true), 2500);
  };

  const approve = async (r: ApprovalRow) => {
    if (!canAct) return;
    setMsg("");
    try {
      const dry = await api.approveTemplateVersion(r.card_id, r.version, { dry_run: true });
      if (dry.action === "approve_only") {
        const res = await api.approveTemplateVersion(r.card_id, r.version, {});
        done(r.card_id, { approved_by_phil: res.checkpoints?.approved_by_phil ?? { by: "you", at: new Date().toISOString() }, spot_check: res.spot_check ?? r.spot_check },
          `Approved card ${r.card_id} version ${r.version}.`);
        return;
      }
      setDialog({ kind: "approve", row: r, count: dry.remeasure_count ?? 0, override: false, reason: "", error: "", busy: false });
    } catch (e) {
      if (errCode(e) === "override_reason_required") {
        setDialog({ kind: "approve", row: r, count: r.copies_affected, override: true, reason: "", error: "The test didn't pass: give a reason to approve it anyway.", busy: false });
        return;
      }
      setMsg(errText(e));
    }
  };

  const confirmApprove = async (d: Extract<Dialog, { kind: "approve" }>) => {
    if (d.override && !d.reason.trim()) { setDialog({ ...d, error: "A reason is needed." }); return; }
    setDialog({ ...d, busy: true, error: "" });
    try {
      let count = d.count;
      if (d.override) {
        const dry = await api.approveTemplateVersion(d.row.card_id, d.row.version, { dry_run: true, override_reason: d.reason });
        count = dry.remeasure_count ?? 0;
      }
      const res = await api.approveTemplateVersion(d.row.card_id, d.row.version,
        { confirm_count: count, ...(d.override ? { override_reason: d.reason } : {}) });
      setDialog(null);
      done(d.row.card_id, { approved_by_phil: res.checkpoints?.approved_by_phil ?? { by: "you", at: new Date().toISOString() }, live: true, status: res.status ?? d.row.status },
        `Approved card ${d.row.card_id} version ${d.row.version}${res.remeasuring ? `: ${res.remeasuring} copies are re-measured` : ""}.`);
    } catch (e) {
      if (errCode(e) === "count_mismatch") {
        const dry = await api.approveTemplateVersion(d.row.card_id, d.row.version, { dry_run: true, ...(d.override ? { override_reason: d.reason } : {}) }).catch(() => null);
        setDialog({ ...d, busy: false, count: dry?.remeasure_count ?? d.count, error: "The number of copies to re-measure changed: check it again." });
        return;
      }
      setDialog({ ...d, busy: false, error: errText(e) });
    }
  };

  const reject = async (r: ApprovalRow) => {
    if (!canAct) return;
    setMsg("");
    setDialog({ kind: "reject", row: r, dry: null, reason: "", error: "", busy: false });
    try {
      const dry = await api.rejectTemplateWithReason({ card_id: r.card_id, version: r.version, reason: "dry run", dry_run: true });
      setDialog((d) => (d && d.kind === "reject" && d.row.card_id === r.card_id ? { ...d, dry } : d));
    } catch (e) {
      setDialog((d) => (d && d.kind === "reject" ? { ...d, error: errText(e) } : d));
    }
  };

  const confirmReject = async (d: Extract<Dialog, { kind: "reject" }>) => {
    if (!d.reason.trim()) { setDialog({ ...d, error: "Say why: a reason is needed." }); return; }
    if (!d.dry) return;
    setDialog({ ...d, busy: true, error: "" });
    try {
      const res = await api.rejectTemplateWithReason({ card_id: d.row.card_id, version: d.row.version, reason: d.reason.trim(),
        ...(d.dry.outcome === "not_live" ? {} : { confirm_count: d.dry.remeasure_count ?? 0 }) });
      setDialog(null);
      done(d.row.card_id, null, `Rejected card ${d.row.card_id} version ${d.row.version}. ${rejectOutcomeText(res)}`);
    } catch (e) {
      if (errCode(e) === "count_mismatch") {
        const dry = await api.rejectTemplateWithReason({ card_id: d.row.card_id, version: d.row.version, reason: d.reason || "dry run", dry_run: true }).catch(() => null);
        setDialog({ ...d, busy: false, dry: dry ?? d.dry, error: "The number of copies to re-measure changed: check it again." });
        return;
      }
      setDialog({ ...d, busy: false, error: errText(e) });
    }
  };

  const adjust = (r: ApprovalRow) => {
    if (!canAct || r.source_copy_id == null) return;
    navigate(`/copies/${r.source_copy_id}?station=front&queue=approve&card=${r.card_id}&version=${r.version}&live=${r.live ? 1 : 0}&tab=${tab}`);
  };

  const bulk = async () => {
    const chosen = rows.filter((r) => selected.has(r.card_id));
    if (!chosen.length || !canAct) return;
    setDialog({ kind: "bulk", rows: chosen, count: null, result: null, error: "", busy: true });
    try {
      const dry = await api.bulkApproveTemplates({ items: chosen.map((r) => ({ card_id: r.card_id, version: r.version })), dry_run: true });
      setDialog({ kind: "bulk", rows: chosen, count: dry.remeasure_count ?? 0, result: dry, error: "", busy: false });
    } catch (e) {
      setDialog({ kind: "bulk", rows: chosen, count: null, result: null, error: errText(e), busy: false });
    }
  };

  const confirmBulk = async (d: Extract<Dialog, { kind: "bulk" }>) => {
    if (d.count == null) return;
    if (d.result?.results) { setDialog(null); return; }
    setDialog({ ...d, busy: true, error: "" });
    try {
      const res = await api.bulkApproveTemplates({ items: d.rows.map((r) => ({ card_id: r.card_id, version: r.version })), confirm_count: d.count });
      setDialog({ ...d, busy: false, result: res });
      for (const x of res.results ?? []) {
        if (x.approved) setRows((rs) => applyResult(rs, x.card_id, tab, { approved_by_phil: { by: "you", at: new Date().toISOString() } }));
      }
      setSelected(new Set());
      window.setTimeout(() => load(true), 2500);
    } catch (e) {
      if (errCode(e) === "count_mismatch") {
        const dry = await api.bulkApproveTemplates({ items: d.rows.map((r) => ({ card_id: r.card_id, version: r.version })), dry_run: true }).catch(() => null);
        setDialog({ ...d, busy: false, count: dry?.remeasure_count ?? d.count, error: "The number of copies to re-measure changed: check it again." });
        return;
      }
      setDialog({ ...d, busy: false, error: errText(e) });
    }
  };

  const confirmDialog = () => {
    if (!dialog) return;
    if (dialog.kind === "approve" && !dialog.busy) confirmApprove(dialog);
    else if (dialog.kind === "reject" && !dialog.busy) confirmReject(dialog);
    else if (dialog.kind === "bulk" && !dialog.busy) confirmBulk(dialog);
    else if (dialog.kind === "help") setDialog(null);
  };

  const addNote = async (r: ApprovalRow, text: string) => {
    const res = await api.addTemplateNote({ card_id: r.card_id, version: r.version, text });
    setRows((rs) => rs.map((x) => (x.card_id === r.card_id ? { ...x, notes: [...(x.notes ?? []), res.note] } : x)));
  };

  // R6: the keyboard
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    const inInput = !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
    const a = keyAction(e.key, { dialogOpen: !!dialog, inInput });
    if (!a) return;
    e.preventDefault();
    switch (a.kind) {
      case "cancel": if (dialog) setDialog(null); else (t as HTMLElement | null)?.blur?.(); return;
      case "confirm": confirmDialog(); return;
      case "tab": setTab(a.tab); return;
      case "move": setFocus((i) => moveFocus(i, a.delta, rows.length)); return;
      case "next": next(); return;
      case "help": setDialog({ kind: "help" }); return;
      case "select": if (row && canAct) setSelected((s) => toggleSelect(s, row)); return;
      case "approve": if (row && !row.approved_by_phil) approve(row); return;
      case "adjust": if (row) adjust(row); return;
      case "reject": if (row) reject(row); return;
    }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const counts = data?.counts;
  return (
    <div className="space-y-3 max-w-5xl overflow-x-hidden">
      <TemplatesNav />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-lg font-semibold">To approve</h1>
        <button type="button" className="text-xs text-accent" onClick={() => setDialog({ kind: "help" })}>Keys (?)</button>
      </div>
      {isAI && (
        <div role="note" className="text-xs border border-amber-300/50 text-amber-300 rounded px-2 py-1.5">
          Signed in as an AI session: only a person signed in with Google can approve, adjust or reject. You can add notes.
        </div>
      )}
      <div className="flex gap-1 overflow-x-auto whitespace-nowrap border-b border-border pb-1" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={t.id === tab} onClick={() => setTab(t.id)}
            className={`shrink-0 min-h-[44px] rounded px-3 text-sm ${t.id === tab ? "bg-accent text-bg font-semibold" : "text-muted hover:text-[#e6edf3]"}`}>
            {t.label} <span className="opacity-70">({counts ? counts[t.id] ?? 0 : "…"})</span>
          </button>
        ))}
      </div>
      {data?.migration_missing && <div className="text-xs text-amber-300">{data.message}</div>}
      {err && <div className="text-sm text-red-300">{err}</div>}
      {msg && <div role="status" className="text-sm text-emerald-300">{msg}</div>}
      {params.get("adjusted") && <div role="status" className="text-xs text-muted">Saved. The new version shows here once it's built, ready to approve.</div>}
      {params.get("adjust_error") && <div className="text-xs text-red-300">The fix was saved, but the new version couldn't be proposed: {params.get("adjust_error")}</div>}

      {tab === "spot_checks" && data && (
        <section className="space-y-1">
          <h2 className="text-sm font-semibold">How often you disagreed, by layout family</h2>
          {data.spot_check_pct === 0 && <div className="text-xs text-muted">Spot checks are off (Settings › Centering › Template spot checks).</div>}
          {data.family_report.length === 0 ? <div className="text-xs text-muted">No family has your approval yet.</div> : (
            <ul className="text-xs space-y-0.5">
              {data.family_report.map((f) => (
                <li key={f.family_id}>{f.family_name || `family ${f.family_id}`}: {rateText(f)}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {canAct && selected.size > 0 && (
        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded border border-border bg-surface p-2 text-sm">
          <span>{selected.size} selected (at most {BULK_MAX})</span>
          <button type="button" className="min-h-[44px] rounded bg-emerald-600 px-3 text-white" onClick={bulk}>Approve {selected.size} selected</button>
          <button type="button" className="min-h-[44px] rounded border border-border px-3" onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      )}

      {loading ? <div className="text-sm text-muted">Loading…</div> : rows.length === 0 && !err ? (
        <div className="text-sm text-muted">Nothing here.</div>
      ) : (
        <div className="space-y-3">
          {rows.map((r, i) => (
            <Row key={`${r.card_id}-${r.version}`} row={r} focused={i === focus} selected={selected.has(r.card_id)} canAct={canAct}
              onFocus={() => setFocus(i)} onSelect={() => setSelected((s) => toggleSelect(s, r))}
              onApprove={() => { setFocus(i); approve(r); }} onAdjust={() => adjust(r)} onReject={() => { setFocus(i); reject(r); }}
              onNext={() => setFocus(moveFocus(i, 1, rows.length))} onNote={(text) => addNote(r, text)} />
          ))}
          {data && data.total > rows.length && <div className="text-xs text-muted">Showing the first {rows.length} of {data.total}.</div>}
        </div>
      )}

      {dialog && (
        <div className="fixed inset-0 z-20 flex items-end sm:items-center justify-center bg-black/60 p-2" onClick={() => setDialog(null)}>
          <div role="dialog" aria-modal="true" className="w-full max-w-md rounded border border-border bg-bg p-4 space-y-3 text-sm" onClick={(e) => e.stopPropagation()}>
            {dialog.kind === "help" && (
              <>
                <h2 className="font-semibold">Keys</h2>
                <ul className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
                  {KEY_HELP.map(([k, l]) => (<li key={k} className="contents"><span className="font-mono text-accent">{k}</span><span>{l}</span></li>))}
                </ul>
                <button type="button" className="min-h-[44px] rounded border border-border px-3" onClick={() => setDialog(null)}>Close (Esc)</button>
              </>
            )}
            {dialog.kind === "approve" && (
              <form onSubmit={(e) => { e.preventDefault(); confirmApprove(dialog); }} className="space-y-3">
                <h2 className="font-semibold">Approve card {dialog.row.card_id}, version {dialog.row.version}?</h2>
                <p>This version goes live: <b>{dialog.count}</b> copies will be re-measured.</p>
                {dialog.override && (
                  <input autoFocus value={dialog.reason} onChange={(e) => setDialog({ ...dialog, reason: e.target.value })}
                    placeholder="Why approve it although the test didn't pass" className="w-full rounded border border-border bg-bg px-2 py-2" />
                )}
                {dialog.error && <div className="text-red-300">{dialog.error}</div>}
                <div className="flex gap-2">
                  <button type="submit" autoFocus={!dialog.override} disabled={dialog.busy} className="min-h-[44px] rounded bg-emerald-600 px-3 text-white">Approve, re-measure {dialog.count} (Enter)</button>
                  <button type="button" className="min-h-[44px] rounded border border-border px-3" onClick={() => setDialog(null)}>Cancel (Esc)</button>
                </div>
              </form>
            )}
            {dialog.kind === "reject" && (
              <form onSubmit={(e) => { e.preventDefault(); confirmReject(dialog); }} className="space-y-3">
                <h2 className="font-semibold">Reject card {dialog.row.card_id}, version {dialog.row.version}?</h2>
                <p>{dialog.dry ? rejectOutcomeText(dialog.dry) : "Checking what happens…"}
                  {dialog.dry && dialog.dry.outcome !== "not_live" && <> <b>{dialog.dry.remeasure_count ?? 0}</b> copies will be re-measured.</>}</p>
                <input autoFocus value={dialog.reason} onChange={(e) => setDialog({ ...dialog, reason: e.target.value })}
                  placeholder="Why (required)" className="w-full rounded border border-border bg-bg px-2 py-2" />
                {dialog.error && <div className="text-red-300">{dialog.error}</div>}
                <div className="flex gap-2">
                  <button type="submit" disabled={dialog.busy || !dialog.dry || !dialog.reason.trim()} className="min-h-[44px] rounded bg-red-700 px-3 text-white disabled:opacity-40">Reject (Enter)</button>
                  <button type="button" className="min-h-[44px] rounded border border-border px-3" onClick={() => setDialog(null)}>Cancel (Esc)</button>
                </div>
              </form>
            )}
            {dialog.kind === "bulk" && (
              <div className="space-y-3">
                <h2 className="font-semibold">Approve {dialog.rows.length} templates?</h2>
                {dialog.result?.results ? (
                  <>
                    <p>{dialog.result.approved} approved, {dialog.result.refused} not.</p>
                    <ul className="text-xs space-y-0.5 max-h-60 overflow-y-auto">
                      {dialog.result.results.map((x) => (
                        <li key={`${x.card_id}-${x.version}`}>card {x.card_id} v{x.version}: {x.approved ? "approved" : `not approved (${x.message || x.code})`}</li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <>
                    <p>{dialog.count == null ? "Checking…" : <>Each is approved as its own approval; <b>{dialog.count}</b> copies will be re-measured in all.</>}</p>
                    {dialog.result?.rows?.filter((x) => x.code).map((x) => (
                      <div key={`${x.card_id}-${x.version}`} className="text-xs text-amber-300">card {x.card_id}: {x.message || x.code}</div>
                    ))}
                  </>
                )}
                {dialog.error && <div className="text-red-300">{dialog.error}</div>}
                <div className="flex gap-2">
                  <button type="button" autoFocus disabled={dialog.busy || dialog.count == null} onClick={() => confirmBulk(dialog)}
                    className="min-h-[44px] rounded bg-emerald-600 px-3 text-white disabled:opacity-40">{dialog.result?.results ? "Done (Enter)" : "Approve (Enter)"}</button>
                  <button type="button" className="min-h-[44px] rounded border border-border px-3" onClick={() => setDialog(null)}>Close (Esc)</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
