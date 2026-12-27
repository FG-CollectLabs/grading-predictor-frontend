import { useState } from "react";
import { api } from "../api";
import { actorText } from "../lib/aiSession";
import { sideVersion } from "../lib/centeringSave";
import type { CenteringMeasurement, ConfirmAIResult } from "../types";
import { currentMeasurement } from "./CenteringEditor";

// collectibles-hq#168 R9: lines an AI session set don't count for the golden set or tuning until a
// person confirms them. Confirming adds a record; the lines themselves don't change. Google sign-in only.
export default function ConfirmAILines({ copyId, side, measurements, onDone }: {
  copyId: number;
  side: "front" | "back";
  measurements: CenteringMeasurement[];
  onDone: (ms: CenteringMeasurement[]) => void;
}) {
  const cur = currentMeasurement(measurements);
  const version = sideVersion(measurements, side);
  const [dry, setDry] = useState<ConfirmAIResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  if (!cur || !cur.ai_unconfirmed?.length || version == null) return null;

  const run = async (apply: boolean) => {
    setBusy(true);
    setMsg(null);
    setOk(false);
    try {
      const r = await api.confirmAILines(copyId, { side, version, apply });
      if (!apply) { setDry(r); return; }
      setDry(null);
      setOk(true);
      setMsg(`Confirmed ${r.would_confirm.join(", ") || "nothing new"}${r.golden_set_exclusion_removed ? "; the copy is back in the golden set" : ""}.`);
      onDone((await api.getCentering(copyId)).measurements);
    } catch (e) {
      setMsg(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="text-xs border border-[#39d0ff]/50 rounded px-2 py-1.5 space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[#39d0ff]">
          {actorText(cur.actor, cur.ai, cur.placed_by)} set these lines: {cur.ai_unconfirmed.join(", ")}. They don't count for the golden set until a person confirms them.
        </span>
        {!dry ? (
          <button id="confirm-ai-lines" disabled={busy} onClick={() => void run(false)}
            className="ml-auto border border-[#39d0ff]/60 text-[#39d0ff] rounded px-2 py-0.5 hover:bg-[#39d0ff]/10 disabled:opacity-40">Confirm AI lines</button>
        ) : (
          <span className="ml-auto flex gap-2">
            <button id="confirm-ai-lines-apply" disabled={busy} onClick={() => void run(true)}
              className="border border-[#39d0ff]/60 text-[#39d0ff] rounded px-2 py-0.5 hover:bg-[#39d0ff]/10 disabled:opacity-40">Yes, confirm {dry.would_confirm.join(", ")}</button>
            <button disabled={busy} onClick={() => setDry(null)} className="border border-border text-muted rounded px-2 py-0.5">Cancel</button>
          </span>
        )}
      </div>
      {dry && dry.would_confirm.length === 0 && <div className="text-muted">Nothing to confirm: {dry.already_confirmed.length ? "already confirmed" : "no AI lines on the current row"}.</div>}
      {msg && <div className={ok ? "text-green" : "text-red-400"} role="status">{msg}</div>}
    </div>
  );
}
