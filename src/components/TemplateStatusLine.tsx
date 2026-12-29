import { useEffect, useState } from "react";
import { api } from "../api";
import { useSession } from "../lib/auth";
import { withCount } from "../lib/templateCount";
import { sideHasAILines, showActivate, templateStatusLine, type TemplateLine } from "../lib/templateStatus";
import type { CenteringMeasurement, TemplateStatusInfo } from "../types";
import { useAISession } from "./AISessionBanner";
import { currentMeasurement } from "./CenteringEditor";

// collectibles-hq#265: under "Confirm AI lines", what happened to the card's template, while the side
// has AI lines (confirmed or not), so it's there again after a reload. It only reads; Activate uses the
// templates page's activate flow and is offered only to a person signed in with Google.

const POLL_MS = 30_000;
const POLL_MAX = 20; // 10 minutes

export default function TemplateStatusLine({ copyId, side, measurements }: {
  copyId: number;
  side: "front" | "back";
  /** both sides' measurements: the front's unconfirmed lines decide one of the reasons */
  measurements: CenteringMeasurement[];
}) {
  const cur = currentMeasurement(measurements.filter((m) => m.side === side));
  const front = side === "front" ? cur : currentMeasurement(measurements.filter((m) => m.side === "front"));
  const frontUnconfirmed = (front?.ai_unconfirmed?.length ?? 0) > 0;
  const show = sideHasAILines(cur);
  // re-read when the side's row or its confirmed lines change (Confirm AI lines reloads the centering)
  const readKey = `${cur?.id ?? 0}:${Object.keys(cur?.person_confirmed ?? {}).sort().join(",")}:${(cur?.ai_unconfirmed ?? []).join(",")}`;

  const [status, setStatus] = useState<TemplateStatusInfo | null>(null);
  const [cardId, setCardId] = useState<number | null>(null);
  const [reads, setReads] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const aiSession = useAISession();
  const google = useSession() != null;

  useEffect(() => {
    if (!show) return;
    let live = true;
    api.copyTemplateRelearn(copyId)
      .then((r) => { if (live) { setStatus(r.template_status ?? null); setCardId(r.card_id); } })
      .catch(() => { if (live) setStatus(null); }); // a failed read shows no line, and isn't retried
    return () => { live = false; };
  }, [copyId, show, readKey, reads]);

  const line: TemplateLine | null = show ? templateStatusLine(side, status, frontUnconfirmed) : null;

  // while a draft is being made, look again every 30 s for up to 10 minutes, only while the tab is visible
  const building = line?.state === "building";
  useEffect(() => {
    if (!building) return;
    let n = 0;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (++n > POLL_MAX) { window.clearInterval(id); return; }
      setReads((x) => x + 1);
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [building, readKey]);

  if (!line) return null;

  const activate = async () => {
    if (cardId == null) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await withCount("Activate", (b) => api.activateTemplate(cardId, b));
      if (!r) return; // said no
      const n = r.remeasuring ?? r.remeasure_count ?? 0;
      setMsg({ ok: true, text: `Activated: ${n} ${n === 1 ? "copy is" : "copies are"} being re-measured.` });
      setStatus((s) => (s ? { ...s, status: "active", build_state: "ready" } : s));
      setReads((x) => x + 1);
    } catch (e) {
      setMsg({ ok: false, text: String((e as Error).message ?? e) });
    } finally {
      setBusy(false);
    }
  };

  const tone = line.state === "failed" ? "text-red-400" : line.state === "ready" || line.state === "active" ? "text-green" : "text-muted";
  return (
    <div id={`template-status-${side}`} className="text-xs border border-border rounded px-2 py-1.5 space-y-1" role="status">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted">Card template:</span>
        <span className={tone}>{line.text}</span>
        {showActivate(line, { google, aiSession: aiSession != null }) && (
          <button id="template-status-activate" disabled={busy} onClick={() => void activate()}
            className="ml-auto bg-accent text-bg font-semibold px-2 py-0.5 rounded disabled:opacity-40">Activate</button>
        )}
      </div>
      {msg && <div className={msg.ok ? "text-green" : "text-red-400"}>{msg.text}</div>}
    </div>
  );
}
