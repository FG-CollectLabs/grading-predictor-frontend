import { useEffect, useState } from "react";
import { ApiError, api } from "../api";
import type { ReasonCandidate, ReasonPick, ReasonState } from "../types";
import { reasonCandidateText, sameCandidate, showReasonPicker } from "../lib/reason";
import { actorText, getAISession } from "../lib/aiSession";

// "Likely reason" for a copy graded 9 (collectibles-hq#175 R13, R14), shown
// only after the grade was revealed: the findings the blind review made, or
// "no visible reason". Optional; each pick is a new record, the newest
// person pick is current. An AI session's pick shows as AI and a signed-in
// person can confirm it.

const pickText = (p: ReasonPick) =>
  p.no_visible_reason ? "no visible reason" : p.findings.map(reasonCandidateText).join("; ");

export default function ReasonPicker({ copyId, tick = 0 }: { copyId: number; tick?: number }) {
  const [state, setState] = useState<ReasonState | null>(null);
  const [chosen, setChosen] = useState<ReasonCandidate[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [n, setN] = useState(0);

  useEffect(() => {
    api.getReason(copyId).then((s) => { setState(s); setChosen([]); })
      // 409 not_revealed / migration_missing, or an older backend: nothing to show
      .catch((e: unknown) => { setState(null); if (!(e instanceof ApiError) || (e.status !== 409 && e.status !== 404)) setErr(String(e)); });
  }, [copyId, tick, n]);

  if (!showReasonPicker(state) || !state) return err ? <div className="text-[10px] text-red-400">{err}</div> : null;

  const save = async (body: Parameters<typeof api.postReason>[1]) => {
    setBusy(true);
    setErr(null);
    try {
      await api.postReason(copyId, body);
      setN((x) => x + 1);
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  };
  const confirm = async (id: number) => {
    setBusy(true);
    setErr(null);
    try {
      await api.confirmReason(copyId, id);
      setN((x) => x + 1);
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  };
  const toggle = (c: ReasonCandidate) =>
    setChosen((cs) => (cs.some((x) => sameCandidate(x, c)) ? cs.filter((x) => !sameCandidate(x, c)) : [...cs, c]));
  const ai = !!getAISession();

  return (
    <div className="bg-surface border border-border rounded p-2 space-y-1.5 text-xs">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-semibold">Why a 9? Likely reason</span>
        <span className="text-[10px] text-muted">optional · from your blind findings · a new pick never replaces an earlier one</span>
      </div>
      {state.candidates.length === 0 && <div className="text-muted">The blind review found nothing minor or major.</div>}
      <div className="flex flex-wrap gap-1">
        {state.candidates.map((c) => {
          const on = chosen.some((x) => sameCandidate(x, c));
          return (
            <button key={`${c.review_id}-${c.side}-${c.kind}-${c.part}-${c.issue}`} onClick={() => toggle(c)}
              className={`border rounded px-1.5 py-0.5 ${on ? "border-accent text-accent" : "border-border text-muted hover:text-[#e6edf3]"}`}>
              {reasonCandidateText(c)}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={busy || chosen.length === 0} onClick={() => save({ findings: chosen })}
          className="bg-accent text-bg font-semibold px-2 py-1 rounded disabled:opacity-40">Likely reason: {chosen.length || "pick above"}</button>
        <button disabled={busy} onClick={() => save({ no_visible_reason: true })}
          className="border border-border rounded px-2 py-1 hover:text-accent disabled:opacity-40">No visible reason</button>
        {err && <span className="text-red-400">{err}</span>}
      </div>
      {state.current && (
        <div className="text-[10px] text-muted">
          Current: <span className="text-[#e6edf3]">{pickText(state.current)}</span> · {actorText(state.current.actor, state.current.ai, state.current.picked_by)} · {new Date(state.current.created_at).toLocaleString()}
        </div>
      )}
      {state.current_ai && (
        <div className="text-[10px] text-muted flex flex-wrap items-center gap-2">
          <span>AI's pick (not a person's): <span className="text-purple">{pickText(state.current_ai)}</span> · {actorText(state.current_ai.actor, state.current_ai.ai, state.current_ai.picked_by)}</span>
          {!ai && (
            <button disabled={busy} onClick={() => confirm(state.current_ai!.id)} className="border border-border rounded px-1.5 hover:text-accent"
              title="Sign in with Google to confirm the AI's pick as yours">Confirm the AI's pick</button>
          )}
        </div>
      )}
      {state.picks.length > 1 && <div className="text-[10px] text-muted">{state.picks.length} picks kept (the newest person pick is current).</div>}
    </div>
  );
}
