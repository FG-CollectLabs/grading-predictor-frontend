import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError, imageUrl } from "../api";
import {
  formatSuggestion, cutoffLabel, GROUP_LABEL, groupPicks, markProgress, PICK_GROUPS, RESULT_CLASS, RESULT_LABEL, shouldBeChoices,
  type PickGroup,
} from "../lib/photoCheck";
import type { PhotoCheckDryRun, PhotoCheckPick, PhotoCheckSuggestions, SideCheck } from "../types";

// collectibles-hq#299: the photo check's dry run. A script (no AI) grades each copy's photos; here a
// person draws copies of each result, marks the script right or wrong, and sees what thresholds the
// marks suggest. Marks sit beside the results and never change them; suggestions are never applied.

function errText(e: unknown): string {
  if (e instanceof ApiError && e.status === 404) return "The backend doesn't have the photo check yet.";
  if (e instanceof ApiError && (e.body as { error?: string })?.error === "migration_missing") return "The photo check needs migration 0056 on the database.";
  return String((e as Error)?.message ?? e);
}

export default function PhotoCheck() {
  const [runs, setRuns] = useState<PhotoCheckDryRun[]>([]);
  const [runId, setRunId] = useState<number | null>(null);
  const [run, setRun] = useState<PhotoCheckDryRun | null>(null);
  const [picks, setPicks] = useState<PhotoCheckPick[]>([]);
  const [tab, setTab] = useState<PickGroup>("good");
  const [sugg, setSugg] = useState<PhotoCheckSuggestions | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const loadRuns = useCallback(async () => {
    try {
      const r = await api.photoCheckDryRuns();
      setRuns(r.runs);
      setRunId((cur) => cur ?? r.runs[0]?.id ?? null);
    } catch (e) { setMsg(errText(e)); }
  }, []);
  const loadRun = useCallback(async (id: number) => {
    try {
      const r = await api.photoCheckDryRun(id);
      setRun(r.run);
      setPicks(r.picks);
      setSugg(await api.photoCheckSuggestions(id));
    } catch (e) { setMsg(errText(e)); }
  }, []);

  useEffect(() => { void loadRuns(); }, [loadRuns]);
  useEffect(() => { if (runId) void loadRun(runId); }, [runId, loadRun]);
  // a running draw: look again every few seconds
  useEffect(() => {
    if (run?.state !== "running" || !runId) return;
    const t = setInterval(() => { void loadRun(runId); }, 4000);
    return () => clearInterval(t);
  }, [run?.state, runId, loadRun]);

  const start = async () => {
    setBusy(true);
    setMsg("");
    try {
      const r = await api.startPhotoCheckDryRun();
      setRunId(r.id);
      await loadRuns();
    } catch (e) { setMsg(errText(e)); } finally { setBusy(false); }
  };

  const groups = useMemo(() => groupPicks(picks), [picks]);
  const progress = markProgress(picks);

  const mark = async (p: PhotoCheckPick, part: "front" | "back" | "pair", verdict: "right" | "wrong", shouldBe?: string, note?: string) => {
    if (!runId) return;
    try {
      const m = await api.postPhotoCheckMark({ dry_run_id: runId, copy_id: p.copy_id, part, verdict, should_be: shouldBe, note });
      setPicks((ps) => ps.map((x) => (x.copy_id === p.copy_id ? { ...x, marks: { ...x.marks, [part]: m } } : x)));
      setSugg(await api.photoCheckSuggestions(runId));
    } catch (e) { setMsg(errText(e)); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-lg font-semibold">Photo check: dry run</h1>
        <button onClick={start} disabled={busy || run?.state === "running"}
          className="rounded border border-accent px-3 py-1 text-xs text-accent disabled:opacity-40">Start dry run</button>
        {runs.length > 0 && (
          <select value={runId ?? ""} onChange={(e) => setRunId(Number(e.target.value))} className="rounded border border-border bg-surface px-2 py-1 text-xs">
            {runs.map((r) => <option key={r.id} value={r.id}>Run {r.id} · {r.state} · {new Date(r.created_at).toLocaleString()}</option>)}
          </select>
        )}
        <Link to="/settings" className="text-xs text-muted underline">Settings › Photo check</Link>
      </div>
      <p className="text-xs text-muted">A script, no AI, grades each copy's photos. A run draws up to 50 copies of each result (and up to 30 of tcgben21's) without skipping anything. Mark each side and the pair right or wrong; marks never change a result or a setting.</p>
      {msg && <p className="text-xs text-red-400">{msg}</p>}
      {run && (
        <p className="text-xs text-muted">
          Run {run.id}: {run.state}{run.state === "running" ? "…" : ""} · {run.examined} copies looked at · {progress.marked} of {progress.total} marked
          {run.error ? ` · ${run.error}` : ""}
        </p>
      )}
      {sugg && (
        <section className="rounded-md border border-border bg-surface p-3 text-xs">
          <h2 className="mb-1 text-sm font-semibold">Suggested thresholds</h2>
          {sugg.suggestions.length === 0 && <p className="text-muted">Not enough marks yet.</p>}
          <ul className="space-y-0.5">
            {sugg.suggestions.map((s) => (
              <li key={s.key}>{formatSuggestion(s)} <span className="text-muted">({s.errors_now} disagree now, {s.errors_suggested} with this)</span></li>
            ))}
          </ul>
          {sugg.not_enough.length > 0 && <p className="mt-1 text-muted">Not enough marks yet: {sugg.not_enough.map(cutoffLabel).join(", ")}.</p>}
          <p className="mt-1 text-muted">Nothing is applied from here: change a value in Settings if you agree.</p>
        </section>
      )}
      {picks.length > 0 && (
        <>
          <nav className="flex flex-wrap gap-1">
            {PICK_GROUPS.map((g) => (
              <button key={g} onClick={() => setTab(g)}
                className={`rounded px-3 py-1 text-xs ${tab === g ? "bg-accent text-bg font-semibold" : "text-muted hover:text-[#e6edf3]"}`}>
                {GROUP_LABEL[g]} ({groups[g].length})
              </button>
            ))}
          </nav>
          <div className="space-y-3">
            {groups[tab].map((p) => <PickCard key={p.copy_id} pick={p} onMark={mark} />)}
            {groups[tab].length === 0 && <p className="text-xs text-muted">None drawn.</p>}
          </div>
        </>
      )}
    </div>
  );
}

function Photo({ side }: { side?: SideCheck }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  if (!side?.photo) return <div className="flex h-48 w-36 items-center justify-center rounded border border-border text-xs text-muted">no photo</div>;
  const q = side.outer_quad;
  return (
    <div className="relative inline-block">
      <img src={imageUrl(side.photo)} alt="" className="max-h-80 rounded border border-border"
        onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
      {size && q && q.length === 4 && (
        <svg viewBox={`0 0 ${size.w} ${size.h}`} className="pointer-events-none absolute inset-0 h-full w-full">
          <polygon points={q.map((p) => p.join(",")).join(" ")} fill="none" stroke="magenta" strokeWidth={Math.max(2, size.w / 300)} />
        </svg>
      )}
    </div>
  );
}

function PickCard({ pick, onMark }: {
  pick: PhotoCheckPick;
  onMark: (p: PhotoCheckPick, part: "front" | "back" | "pair", verdict: "right" | "wrong", shouldBe?: string, note?: string) => void;
}) {
  const c = pick.check;
  return (
    <div className="rounded-md border border-border bg-surface p-3 text-xs">
      <div className="mb-2 flex flex-wrap items-baseline gap-2">
        <Link to={`/copies/${pick.copy_id}`} className="font-semibold text-accent">Copy {pick.copy_id}</Link>
        <span className="text-muted">{pick.card_name}</span>
        <span className={RESULT_CLASS[c.result] ?? ""}>{RESULT_LABEL[c.result] ?? c.result}</span>
        {c.reasons.length > 0 && <span className="text-muted">· {c.reasons.join(" · ")}</span>}
      </div>
      <div className="flex flex-wrap gap-4">
        {(["front", "back"] as const).map((s) => {
          const side = c.sides[s];
          return (
            <div key={s} className="space-y-1">
              <Photo side={side} />
              <div>
                <span className="capitalize">{s}</span>:{" "}
                <span className={RESULT_CLASS[side?.result ?? ""] ?? ""}>{side ? RESULT_LABEL[side.result] ?? side.result : "no photo"}</span>
                {side && side.px_per_mm > 0 && <span className="text-muted"> · {side.px_per_mm.toFixed(1)} px/mm</span>}
              </div>
              {side?.reasons.map((r) => <div key={r} className="text-muted">{r}</div>)}
              {side && <MarkButtons part={s} mark={pick.marks[s]} onMark={(v, sb, n) => onMark(pick, s, v, sb, n)} />}
            </div>
          );
        })}
      </div>
      <div className="mt-2">
        Pairing: {RESULT_LABEL[c.pairing] ?? c.pairing}{c.pairing_reason ? ` (${c.pairing_reason})` : ""}
        <MarkButtons part="pair" mark={pick.marks.pair} onMark={(v, sb, n) => onMark(pick, "pair", v, sb, n)} />
      </div>
    </div>
  );
}

function MarkButtons({ part, mark, onMark }: {
  part: string;
  mark?: { verdict: string; should_be?: string | null };
  onMark: (verdict: "right" | "wrong", shouldBe?: string, note?: string) => void;
}) {
  const [wrong, setWrong] = useState(false);
  const [note, setNote] = useState("");
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1">
      <button onClick={() => { setWrong(false); onMark("right"); }} className="rounded border border-green-800 px-2 py-0.5 text-green-300">Right</button>
      <button onClick={() => setWrong((w) => !w)} className="rounded border border-red-900 px-2 py-0.5 text-red-300">Wrong</button>
      {wrong && (
        <>
          <span className="text-muted">should be</span>
          {shouldBeChoices(part).map((sb) => (
            <button key={sb} onClick={() => { setWrong(false); onMark("wrong", sb, note || undefined); }}
              className="rounded border border-border px-2 py-0.5">{RESULT_LABEL[sb] ?? sb}</button>
          ))}
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="note (optional)"
            className="rounded border border-border bg-bg px-1 py-0.5" />
        </>
      )}
      {mark && (
        <span className="text-muted">
          marked {mark.verdict}{mark.verdict === "wrong" && mark.should_be ? `: should be ${RESULT_LABEL[mark.should_be] ?? mark.should_be}` : ""}
        </span>
      )}
    </div>
  );
}
