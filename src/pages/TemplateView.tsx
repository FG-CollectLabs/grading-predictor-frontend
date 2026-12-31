import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import AuthImg from "../components/AuthImg";
import CopyCheckPanel from "../components/CopyCheckPanel";
import TemplateProfilePanel from "../components/TemplateProfilePanel";
import { fixLink, gapSums, navKey, navState, ratioText, relearnStateText, setByText, sizeCheckText } from "../lib/templateView";
import type { InnerMM, TemplateView as TV } from "../types";

// collectibles-hq#226: a read-only view of a card's front template. Opens directly by address;
// one request plus the pictures, and nothing is saved, measured or sent to AI from here.
// #169 adds its profile and checkpoint sections below the existing ones.

const btn = "min-h-[44px] min-w-[44px] rounded border border-border px-3 text-xs hover:text-accent disabled:opacity-40 disabled:hover:text-inherit";

export default function TemplateView() {
  const { cardId: raw } = useParams<{ cardId: string }>();
  const cardId = Number(raw);
  const navigate = useNavigate();
  const [v, setV] = useState<TV | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    setV(null); setErr(null); setMissing(false);
    api.templateView(cardId).then(setV).catch((e: unknown) => {
      if (/: 404$/.test(e instanceof Error ? e.message : String(e))) setMissing(true);
      else setErr(String(e));
    });
  }, [cardId]);

  const nav = navState(v?.nav);
  const go = useCallback((to: number | null | undefined) => { if (to != null) navigate(`/templates/view/${to}`); }, [navigate]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = navKey({ key: e.key, target: e.target as HTMLElement | null });
      if (k === "prev") go(v?.nav?.prev);
      if (k === "next") go(v?.nav?.next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [v, go]);

  if (err) return <div className="text-red-400 py-12 text-center text-sm break-all">{err}</div>;
  if (missing) return (
    <div className="py-12 text-center text-sm text-muted space-y-2">
      <div id="tpl-view-missing">Template view not available yet: this card has no template, or the API doesn't have the view.</div>
      <Link to={`/cards/${cardId}`} className="text-accent hover:underline">open the card →</Link>
    </div>
  );
  if (!v) return <div className="text-muted py-12 text-center text-sm">Loading…</div>;

  const c = v.card, t = v.template, src = v.source;
  const inner = src?.inner_mm ?? null;
  const fix = fixLink(src, cardId);
  const size = sizeCheckText(v.size_check);
  const relearn = relearnStateText(v.relearn);
  const game = c.game ?? "pokemon";

  return (
    <div className="space-y-4 max-w-5xl">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <Link to={`/templates?game=${game}`} className="hover:text-accent">Templates</Link><span className="text-border">/</span>
        {c.set_code && <><Link to={`/templates/set/${game}/${encodeURIComponent(c.set_code)}`} className="hover:text-accent">{c.set_name ?? c.set_code}</Link><span className="text-border">/</span></>}
        <span className="text-[#e6edf3]">{c.card_name}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-lg font-semibold mr-auto">{c.card_name} <span className="text-muted text-sm font-normal">#{c.card_number}{c.rarity ? ` · ${c.rarity}` : ""}</span></h1>
        <button id="tpl-view-prev" aria-label={`Previous card with a template: ${nav.prevLabel}`} className={btn} disabled={nav.prevDisabled} onClick={() => go(v.nav?.prev)}>
          ← {nav.prevLabel}</button>
        {nav.position && <span className="text-xs text-muted" id="tpl-view-position">{nav.position}</span>}
        <button id="tpl-view-next" aria-label={`Next card with a template: ${nav.nextLabel}`} className={btn} disabled={nav.nextDisabled} onClick={() => go(v.nav?.next)}>
          {nav.nextLabel} →</button>
        {fix.href
          ? <Link id="tpl-view-fix" aria-label="Fix: open the source copy at the front centering step" to={fix.href}
              className={`${btn} inline-flex items-center bg-accent text-bg font-semibold hover:text-bg`}>Fix</Link>
          : <span id="tpl-view-fix" aria-label="Fix not available" className="text-xs text-amber-300">{fix.reason}</span>}
      </div>

      <section className="bg-surface border border-border rounded-md p-3 text-xs grid gap-1 sm:grid-cols-2" aria-label="Template facts">
        <div>Status: <span id="tpl-status" aria-label="template status and mode">{t.status} ({t.mode})</span>
          {t.approval === "waiting" && <span className="text-amber-300"> · waiting for a person's approval</span>}</div>
        <div>Set by: <span id="tpl-set-by" aria-label="who set the template">{setByText(t.created_by, t.actor, t.ai)}</span></div>
        <div>When: <span id="tpl-updated-at" aria-label="when the template was set">{t.updated_at.slice(0, 16).replace("T", " ")}</span></div>
        <div>Source copy: {src?.copy_id != null
          ? <Link id="tpl-source-copy" aria-label="source copy" to={`/copies/${src.copy_id}`} className="text-accent hover:underline">copy {src.copy_id}</Link>
          : <span id="tpl-source-copy" aria-label="source copy">{src?.private ? "a private scan (sign in to see it)" : "none (deleted)"}</span>}</div>
        <div><span id="tpl-copies-measured" aria-label="copies measured with this template">{v.copies_measured ?? "?"} copies measured with it</span></div>
        {v.remeasure_count != null && <div className="text-muted">A replacement would re-measure {v.remeasure_count} copies.</div>}
        {t.error && <div className="text-red-400 sm:col-span-2">{t.error}</div>}
        {relearn && <div id="tpl-relearn-status" aria-label="template replacement" className={v.relearn?.state === "failed" ? "text-red-400 sm:col-span-2" : "text-amber-300 sm:col-span-2"}>{relearn}</div>}
      </section>

      <TemplateProfilePanel cardId={cardId} fallbackStatus={t.status} />

      {inner ? <Gaps inner={inner} /> : <div className="text-xs text-muted">No gaps to show: the template has no source measurement.</div>}

      <SizeCheckBox verdict={size.verdict} lines={size.lines} mismatch={v.size_check?.state === "mismatch"} />

      <CopyCheckPanel cardId={cardId} />

      <p className="text-[11px] text-muted" id="tpl-legend">
        <span className="font-semibold" style={{ color: "#ff00ff" }}>magenta</span> = the cut (card edge) ·{" "}
        <span className="font-semibold" style={{ color: "#00e6ff" }}>cyan</span> = the template's line. Drawn from the source copy's saved measurement.
      </p>

      {src && !src.private && src.has_outline !== false ? (
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="shrink-0 flex gap-2">
            <figure className="text-center">
              <AuthImg src={api.templatePhotoSrc(cardId)} alt="the source photo, straightened, with the cut and the four lines" className="w-full max-w-[12rem] sm:max-w-xs rounded border border-border" fallback="photo unavailable" />
              <figcaption className="text-[10px] text-muted">source photo</figcaption>
            </figure>
            {/* collectibles-hq#326 R17: the same lines on the official image, beside the photo they were learned from */}
            <figure id="tpl-official" className="text-center">
              <AuthImg src={api.templateOfficialSrc(cardId, "m")} alt="the official image with the template's four lines" className="w-full max-w-[12rem] sm:max-w-xs rounded border border-border" fallback="no official image" />
              <figcaption className="text-[10px] text-muted">official image</figcaption>
            </figure>
          </div>
          <Strips cardId={cardId} size="l" prefix="tpl-strip" />
        </div>
      ) : <div className="text-xs text-muted">No source photo to show.</div>}

      <section className="space-y-2" aria-label="Other copies measured with this template">
        <div className="text-sm font-semibold">Other copies measured with it</div>
        {(v.other_copies ?? []).length === 0 && <div className="text-xs text-muted">None yet.</div>}
        {(v.other_copies ?? []).map((o) => (
          <div key={o.copy_id} id={`tpl-other-${o.copy_id}`} className="bg-surface border border-border rounded-md p-2 space-y-2">
            <div className="text-xs"><Link to={`/copies/${o.copy_id}`} className="text-accent hover:underline">copy {o.copy_id}</Link>
              <span className="text-muted"> · {o.status}</span>
              {o.inner_mm && <span className="font-mono"> · left {o.inner_mm.left.toFixed(2)} · right {o.inner_mm.right.toFixed(2)} · top {o.inner_mm.top.toFixed(2)} · bottom {o.inner_mm.bottom.toFixed(2)} mm</span>}</div>
            <Strips cardId={cardId} size="m" copy={o.copy_id} prefix={`tpl-other-${o.copy_id}-strip`} />
          </div>
        ))}
      </section>
    </div>
  );
}

function Gaps({ inner }: { inner: InnerMM }) {
  const s = gapSums(inner);
  return (
    <section className="bg-surface border border-border rounded-md p-3 text-xs grid gap-1 grid-cols-2 sm:grid-cols-4" aria-label="Gaps of the source copy">
      {(["left", "right", "top", "bottom"] as const).map((k) => (
        <div key={k}>{k}: <span id={`tpl-gap-${k}`} aria-label={`${k} gap in mm`} className="font-mono">{inner[k].toFixed(2)} mm</span></div>
      ))}
      <div>left+right: <span id="tpl-sum-lr" aria-label="left plus right in mm" className="font-mono">{s.lr.toFixed(2)} mm</span></div>
      <div>top+bottom: <span id="tpl-sum-tb" aria-label="top plus bottom in mm" className="font-mono">{s.tb.toFixed(2)} mm</span></div>
      <div>left:right <span id="tpl-ratio-lr" aria-label="left to right ratio" className="font-mono">{ratioText(inner.left, inner.right)}</span></div>
      <div>top:bottom <span id="tpl-ratio-tb" aria-label="top to bottom ratio" className="font-mono">{ratioText(inner.top, inner.bottom)}</span></div>
    </section>
  );
}

function SizeCheckBox({ verdict, lines, mismatch }: { verdict: string; lines: string[]; mismatch: boolean }) {
  return (
    <section id="tpl-size-check" aria-label="Size check" className={`border rounded-md p-3 text-xs space-y-1 ${mismatch ? "border-red-400" : "border-border bg-surface"}`}>
      <div className={`font-semibold ${mismatch ? "text-red-400" : ""}`}>{verdict}</div>
      {lines.map((l) => <div key={l} className="font-mono break-words">{l}</div>)}
      <div id="tpl-size-disclaimer" className="text-muted">This check compares sizes only; it can't catch every wrong line.</div>
    </section>
  );
}

function Strips({ cardId, size, copy, prefix }: { cardId: number; size: "s" | "m" | "l"; copy?: number; prefix: string }) {
  const tall = size === "l" ? "h-[28rem]" : size === "m" ? "h-56" : "h-20";
  const wide = size === "l" ? "w-[28rem]" : size === "m" ? "w-56" : "w-20";
  return (
    <div className="flex flex-col gap-2 sm:flex-row min-w-0">
      <div className="flex gap-2 overflow-x-auto">
        {(["left", "right"] as const).map((s) => (
          <figure key={s} id={`${prefix}-${s}`} className="shrink-0 text-center">
            <AuthImg src={api.templateStripSrc(cardId, s, { copy, size })} alt={`${s} side, zoomed`} className={`${tall} w-auto rounded border border-border`} fallback="no strip" />
            <figcaption className="text-[10px] text-muted">{s}</figcaption>
          </figure>
        ))}
      </div>
      <div className="flex flex-col gap-2 overflow-x-auto min-w-0">
        {(["top", "bottom"] as const).map((s) => (
          <figure key={s} id={`${prefix}-${s}`} className="shrink-0">
            <AuthImg src={api.templateStripSrc(cardId, s, { copy, size })} alt={`${s} side, zoomed`} className={`${wide} max-w-none h-auto rounded border border-border`} fallback="no strip" />
            <figcaption className="text-[10px] text-muted">{s}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

