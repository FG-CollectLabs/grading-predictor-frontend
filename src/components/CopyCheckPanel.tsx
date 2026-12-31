import { useEffect, useState } from "react";
import { api } from "../api";
import { countsText, misplacedText, mmText, normalText, resultLabel, resultTone, splitText, staleNote } from "../lib/copyCheck";
import type { CopyCheckDetail } from "../types";

// collectibles-hq#326 R14: what this template's copies say. A stored result, read only; Refresh
// recomputes this one card (a sign-in is needed; it changes no template). Hidden on an older backend.
export default function CopyCheckPanel({ cardId }: { cardId: number }) {
  const [d, setD] = useState<CopyCheckDetail | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setD(undefined); setErr(null);
    api.templateCopyCheck(cardId).then(setD);
  }, [cardId]);

  if (d === undefined || d === null) return null;

  const refresh = () => {
    setBusy(true); setErr(null);
    api.refreshTemplateCopyCheck(cardId).then(setD).catch((e: unknown) => setErr(String(e))).finally(() => setBusy(false));
  };
  const m = d.median_mm;
  const adj = d.adjusted;
  return (
    <section id="tpl-copy-check" aria-label="Copy check" className="bg-surface border border-border rounded-md p-3 text-xs space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold">Copy check:</span>
        <span id="tpl-copy-check-result" className={`font-semibold ${resultTone(d.result)}`}>{resultLabel(d.result)}</span>
        {d.misplaced && d.misplaced.length > 0 && <span className="text-red-400">({misplacedText(d.misplaced)})</span>}
        <button onClick={refresh} disabled={busy} className="ml-auto rounded border border-border px-2 min-h-[44px] sm:min-h-0 sm:py-0.5 hover:text-accent disabled:opacity-40">
          {busy ? "Refreshing…" : "Refresh"}</button>
      </div>
      {staleNote(d) && <div className="text-amber-300">{staleNote(d)}</div>}
      {d.stored === false && <div className="text-muted">Not refreshed yet: the background refresh runs every 6 hours.</div>}
      <div>{countsText(d)}{d.distance_pp != null && <span className="text-muted"> · {d.distance_pp.toFixed(1)} points from normal</span>}</div>
      {m && <div className="font-mono">median gaps: left {mmText(m.left)} · right {mmText(m.right)} · top {mmText(m.top)} · bottom {mmText(m.bottom)}</div>}
      {d.split && <div className="font-mono">median split: left/right {splitText(d.split.lr)} · top/bottom {splitText(d.split.tb)}</div>}
      {adj && (adj.lr != null || adj.tb != null) && (
        <div className="font-mono">adjusted for the design: left/right {splitText(adj.lr)} · top/bottom {splitText(adj.tb)}</div>
      )}
      <div>normal left/right: {normalText(d.normal?.lr)}</div>
      <div>normal top/bottom: {normalText(d.normal?.tb)}</div>
      {d.reason && d.result === "unverified" && <div className="text-muted">why: {d.reason.replace(/_/g, " ")}</div>}
      <div className="text-muted">
        Last refreshed: {d.refreshed_at ? d.refreshed_at.slice(0, 16).replace("T", " ") : "never"}. "Verified by copies" isn't an approval and changes no template.
      </div>
      {err && <div className="text-red-400 break-all">{err}</div>}
    </section>
  );
}
