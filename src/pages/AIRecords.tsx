import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { actorText } from "../lib/aiSession";
import type { AIMarkCandidate, AIMarkItem, AIMarkPreset, AIMarksResult } from "../types";

// collectibles-hq#168 R17/R18: mark saves an AI session made under a person's name. Marks are new rows:
// no measurement, template or review is edited, and a dry run comes first. Applying needs Google sign-in.

const itemKey = (i: { target_kind: string; target_id?: number; target_key?: string }) => `${i.target_kind}:${i.target_id ?? i.target_key ?? ""}`;

function toItem(r: AIMarkCandidate): AIMarkItem {
  return { target_kind: r.target_kind, target_id: r.target_id, target_key: r.target_key };
}

export default function AIRecords() {
  const [since, setSince] = useState("2026-12-22");
  const [until, setUntil] = useState("2026-12-24");
  const [rows, setRows] = useState<AIMarkCandidate[] | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [presets, setPresets] = useState<AIMarkPreset[]>([]);
  const [picked, setPicked] = useState<Record<string, AIMarkItem>>({});
  const [exclude, setExclude] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const [dry, setDry] = useState<AIMarksResult | null>(null);
  const [done, setDone] = useState<AIMarksResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setErr(null);
    setRows(null);
    api.aiMarkCandidates(`${since}T00:00:00Z`, `${until}T00:00:00Z`)
      .then((r) => { setRows(r.rows ?? []); setTruncated(r.truncated); })
      .catch((e: unknown) => setErr(String((e as Error).message ?? e)));
  };
  useEffect(() => load(), []);
  useEffect(() => { api.aiMarkPresets().then((r) => setPresets(r.presets ?? [])).catch(() => setPresets([])); }, []);

  // any change to what's picked needs a fresh dry run before Apply
  const changed = () => { setDry(null); setDone(null); };
  const toggle = (r: AIMarkCandidate) => {
    changed();
    setPicked((p) => {
      const k = itemKey(r);
      const n = { ...p };
      if (n[k]) delete n[k]; else n[k] = toItem(r);
      return n;
    });
  };
  const usePreset = (p: AIMarkPreset) => {
    changed();
    setPicked(Object.fromEntries(p.items.map((i) => [itemKey(i), { target_kind: i.target_kind, target_id: i.target_id, target_key: i.target_key, edges: i.edges }])));
    setExclude(p.exclude_copies ?? []);
    setNote(p.note ?? "");
  };

  const run = async (apply: boolean) => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api.postAIMarks({ items: Object.values(picked), exclude_copies: exclude, note, apply });
      if (apply) { setDone(r); setDry(null); load(); } else setDry(r);
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const n = Object.keys(picked).length;
  return (
    <div className="max-w-5xl space-y-4 text-xs">
      <div>
        <Link to="/settings" className="text-muted hover:text-accent">← Settings</Link>
        <h1 className="text-lg font-semibold mt-1">AI records</h1>
        <p className="text-muted mt-1">
          Mark saves an AI session made under a person's name (before AI sessions had their own token). A mark is a new row:
          nothing stored is changed or deleted. Marked lines stop counting for the golden set and tuning until a person
          confirms them. Dry run first; Apply needs Google sign-in.
        </p>
      </div>

      {presets.map((p) => (
        <div key={p.key} className="bg-surface border border-border rounded p-2 flex flex-wrap items-center gap-2">
          <span className="font-semibold">{p.title}</span>
          <span className="text-muted">{p.items.length} item{p.items.length === 1 ? "" : "s"}{p.exclude_copies?.length ? `, leaves copy ${p.exclude_copies.join(", ")} out of the golden set` : ""}</span>
          <button onClick={() => usePreset(p)} className="ml-auto border border-accent/40 text-accent rounded px-2 py-1">Use this</button>
        </div>
      ))}

      <div className="bg-surface border border-border rounded p-2 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">Saves stored under a person's name</span>
          <label htmlFor="ai-records-since" className="text-muted">from</label>
          <input id="ai-records-since" type="date" value={since} onChange={(e) => setSince(e.target.value)} className="bg-bg border border-border rounded px-1 py-0.5" />
          <label htmlFor="ai-records-until" className="text-muted">until</label>
          <input id="ai-records-until" type="date" value={until} onChange={(e) => setUntil(e.target.value)} className="bg-bg border border-border rounded px-1 py-0.5" />
          <button onClick={load} className="border border-border rounded px-2 py-0.5 hover:border-accent">List</button>
          {truncated && <span className="text-yellow">more than shown: narrow the window</span>}
        </div>
        {rows === null && !err && <div className="text-muted">loading…</div>}
        {rows && rows.length === 0 && <div className="text-muted">No saves in this window.</div>}
        {rows && rows.length > 0 && (
          <table className="w-full">
            <thead className="text-muted text-left">
              <tr><th /><th>When</th><th>What</th><th>Copy / card</th><th>Stored as</th><th>Lines</th><th>Marked</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const k = itemKey(r);
                return (
                  <tr key={k} className="border-t border-border">
                    <td><input type="checkbox" aria-label={`mark ${k}`} disabled={r.marked} checked={!!picked[k]} onChange={() => toggle(r)} /></td>
                    <td>{new Date(r.at).toLocaleString()}</td>
                    <td>{r.kind}{r.side ? ` (${r.side})` : ""}</td>
                    <td>{r.copy_id ? <Link className="text-accent" to={`/copies/${r.copy_id}`}>copy {r.copy_id}</Link> : r.card_id ? `card ${r.card_id}` : r.target_key ?? ""}</td>
                    <td>{actorText(r.actor, r.ai, r.stored_by)}</td>
                    <td>{r.edges?.join(", ") ?? ""}</td>
                    <td>{r.marked ? "yes" : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="bg-surface border border-border rounded p-2 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{n} picked</span>
          <label htmlFor="ai-records-exclude" className="text-muted">leave out of the golden set (copy ids)</label>
          <input id="ai-records-exclude" value={exclude.join(", ")} onChange={(e) => { changed(); setExclude(e.target.value.split(/[\s,]+/).map(Number).filter((x) => Number.isInteger(x) && x > 0)); }}
            className="bg-bg border border-border rounded px-1 py-0.5 w-40" />
          <label htmlFor="ai-records-note" className="text-muted">note</label>
          <input id="ai-records-note" value={note} onChange={(e) => { changed(); setNote(e.target.value); }} className="bg-bg border border-border rounded px-1 py-0.5 flex-1 min-w-40" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button id="ai-records-dry-run" disabled={busy || (n === 0 && exclude.length === 0)} onClick={() => void run(false)}
            className="border border-accent/40 text-accent rounded px-2 py-1 disabled:opacity-40">Dry run</button>
          <button id="ai-records-apply" disabled={busy || !dry} onClick={() => void run(true)}
            className="border border-yellow/50 text-yellow rounded px-2 py-1 disabled:opacity-40">Apply</button>
          {!dry && <span className="text-muted">Apply unlocks after a dry run of exactly this selection.</span>}
        </div>
        {dry && <MarksResult r={dry} title="Would add" />}
        {done && <MarksResult r={done} title={`Applied: ${done.added} new row${done.added === 1 ? "" : "s"}`} />}
        {err && <div className="text-red-400" role="status">{err}</div>}
      </div>
    </div>
  );
}

function MarksResult({ r, title }: { r: AIMarksResult; title: string }) {
  return (
    <div className="border border-border rounded p-2 space-y-1">
      <div className="font-semibold">{title}</div>
      <ul className="list-disc ml-4">
        {r.items.map((i) => (
          <li key={itemKey(i)} className={i.already ? "text-muted" : ""}>
            {i.summary || itemKey(i)}{i.edges?.length ? ` (${i.edges.join(", ")})` : ""}{i.already ? ": already marked" : ""}
          </li>
        ))}
        {r.exclusions.map((x) => (
          <li key={`x${x.copy_id}`} className={x.already ? "text-muted" : ""}>copy {x.copy_id} left out of the golden set{x.already ? ": already" : ""}</li>
        ))}
      </ul>
      <div className="text-muted">{r.unchanged}</div>
    </div>
  );
}
