import { useEffect, useState } from "react";
import { api } from "../api";
import { formatSide } from "../lib/cornerReadings";
import type { CornerReadings as Readings } from "../types";

// The corner check's per-corner readings for one side (display only): each
// corner's off-round and radius, the worst found corner (the one the odds
// use), corners not found, and the photo's real px/mm. Renders nothing when
// the route is missing, fails or has no measurement for this side.

const cache = new Map<number, Promise<Readings | null>>();

function load(copyId: number): Promise<Readings | null> {
  let p = cache.get(copyId);
  if (!p) {
    p = api.getCornerReadings(copyId).catch(() => null);
    cache.set(copyId, p);
    setTimeout(() => cache.delete(copyId), 30_000); // both sides share one call; fresh on the next visit
  }
  return p;
}

export default function CornerReadings({ copyId, side }: { copyId: number; side: "front" | "back" }) {
  const [data, setData] = useState<Readings | null>(null);
  useEffect(() => {
    let live = true;
    setData(null);
    load(copyId).then((d) => { if (live) setData(d); });
    return () => { live = false; };
  }, [copyId]);
  const view = formatSide(data?.sides?.[side]);
  if (!view) return null;
  return (
    <div className="bg-surface border border-border rounded p-2 text-[10px] space-y-0.5">
      <div className="text-muted">corner check readings (engine; the worst found corner is what the odds use)</div>
      <div className="grid gap-x-4 gap-y-0.5 sm:grid-cols-2">
        {view.rows.map((r) => (
          <div key={r.label} className={r.notFound ? "text-muted" : r.worst ? "text-yellow" : ""}>
            <span className="inline-block w-20">{r.label}</span>
            {r.text}
            {r.worst && <span className="ml-1 font-semibold">worst (used in odds)</span>}
          </div>
        ))}
      </div>
      {view.footer && <div className="text-muted">{view.footer}</div>}
    </div>
  );
}
