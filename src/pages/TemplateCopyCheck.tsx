import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { TemplatesNav } from "./TemplatesHome";
import { COPY_CHECK_RESULTS, countsText, misplacedText, resultLabel, resultTone, splitText, staleNote } from "../lib/copyCheck";
import type { CopyCheckList } from "../types";

// collectibles-hq#326 R16: every live front template's copy check across sets, furthest from normal
// first, then most good copies (the API's one ordering, which "Recheck the templates we have" reuses).
// Stored rows only; "Refresh all" recomputes them in the background (sign-in needed).

const PAGE = 200;

export default function TemplateCopyCheck() {
  const [results, setResults] = useState<string[]>([]);
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState<CopyCheckList | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    setData(null); setErr(null);
    api.copyCheckList({ results, limit: PAGE, offset }).then(setData).catch((e: unknown) => setErr(String(e)));
  }, [results, offset]);

  const toggle = (k: string) => { setOffset(0); setResults(results.includes(k) ? results.filter((x) => x !== k) : [...results, k]); };
  const refreshAll = () => {
    setNote(null);
    api.refreshAllCopyChecks()
      .then((r) => setNote(r.started ? "Refresh started: it takes a few minutes; reload to see new results." : "A refresh is already running."))
      .catch((e: unknown) => setNote(String(e)));
  };
  const counts = data?.counts ?? {};
  const shown = results.length ? results.reduce((n, k) => n + (counts[k] ?? 0), 0) : data?.total ?? 0;
  const rf = data?.refresh;

  return (
    <div className="space-y-3 max-w-6xl">
      <TemplatesNav />
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <h1 className="text-sm font-semibold mr-auto">Copy check: templates whose copies sit off normal</h1>
        {rf && <span className="text-muted">
          {rf.running ? "refreshing now…" : rf.last_full_at ? `last refreshed ${rf.last_full_at.slice(0, 16).replace("T", " ")}` : "not refreshed yet"}
        </span>}
        <button id="cc-refresh-all" onClick={refreshAll} className="rounded border border-border px-2 min-h-[44px] sm:min-h-0 sm:py-0.5 hover:text-accent">Refresh all</button>
      </div>
      {note && <div className="text-xs text-muted break-all">{note}</div>}
      {rf?.error && <div className="text-xs text-amber-300 break-all">Last refresh: {rf.error}</div>}
      <div className="flex flex-wrap gap-1" aria-label="Filter by result">
        {COPY_CHECK_RESULTS.map((k) => (
          <button key={k} id={`cc-filter-${k}`} onClick={() => toggle(k)} aria-pressed={results.includes(k)}
            className={`rounded px-2 min-h-[44px] sm:min-h-0 sm:py-0.5 text-[11px] ${results.includes(k) ? "bg-accent text-bg font-semibold" : "border border-border hover:text-accent"}`}>
            {resultLabel(k)} ({counts[k] ?? 0})</button>
        ))}
      </div>
      {err && <div className="text-red-400 text-xs break-all">{err}</div>}
      {data?.migration_missing && <div className="text-xs text-amber-300">The copy check isn't set up on the server yet (its migration hasn't been applied).</div>}
      {!data ? (!err && <div className="text-xs text-muted">loading…</div>) : (
        <table className="text-xs w-full">
          <thead><tr className="text-muted text-left border-b border-border">
            <th>card</th><th>result</th><th>off normal</th><th>median split (L/R · T/B)</th><th>copies</th></tr></thead>
          <tbody>{data.rows.map((r) => (
            <tr key={r.card_id} id={`cc-row-${r.card_id}`} className="border-b border-[#1c2128] align-top">
              <td className="py-1"><Link to={`/templates/view/${r.card_id}`} className="text-accent hover:underline">{r.card_name ?? `card ${r.card_id}`}</Link>
                <div className="text-[10px] text-muted">{r.set_code} #{r.card_number}{r.mode === "frame" ? " · borderless" : ""}</div></td>
              <td className={resultTone(r.result)}>{resultLabel(r.result)}
                {misplacedText(r.misplaced) && <div className="text-[10px]">{misplacedText(r.misplaced)}</div>}
                {staleNote(r) && <div className="text-[10px] text-muted">lines changed</div>}</td>
              <td className="font-mono">{r.distance_pp != null ? `${r.distance_pp.toFixed(1)} pts` : "–"}</td>
              <td className="font-mono">{r.split ? `${splitText(r.split.lr)} · ${splitText(r.split.tb)}` : "–"}</td>
              <td>{countsText(r)}</td>
            </tr>
          ))}</tbody>
        </table>
      )}
      {data && (
        <div className="flex items-center gap-2 text-xs">
          <button disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))} className="rounded border border-border px-2 min-h-[44px] sm:min-h-0 disabled:opacity-40">← previous</button>
          <span className="text-muted">{shown ? `${offset + 1}–${Math.min(offset + PAGE, shown)} of ${shown}` : "none"}</span>
          <button disabled={offset + PAGE >= shown} onClick={() => setOffset(offset + PAGE)} className="rounded border border-border px-2 min-h-[44px] sm:min-h-0 disabled:opacity-40">next →</button>
        </div>
      )}
      <p className="text-[11px] text-muted">
        A template is judged by its good copies' median against what its design calls normal (50/50 for an even border). "Verified by copies"
        isn't an approval and changes no template; "Unverified" designs wait for you.
      </p>
    </div>
  );
}
