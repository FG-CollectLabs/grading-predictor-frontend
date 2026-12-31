import { useEffect, useState } from "react";
import { api } from "../api";
import { designCenteringView } from "../lib/copyCheck";
import type { DesignCentering as DC } from "../types";

// collectibles-hq#326 R18, R19: the copy's plain split beside the score adjusted for the card's design.
// The adjusted score shows only once the design's normal is confirmed; on an even design it equals the
// split. Read only: saved readings and grade odds don't change. Hidden when the API doesn't have it.
export default function DesignCentering({ copyId }: { copyId: number }) {
  const [dc, setDc] = useState<DC | null>(null);
  useEffect(() => {
    setDc(null);
    api.copyDesignCentering(copyId).then(setDc);
  }, [copyId]);
  const v = designCenteringView(dc);
  if (!v) return null;
  return (
    <div id="design-centering" className="text-xs text-muted flex flex-wrap gap-x-3">
      <span>Split: <span className="font-mono text-[#e6edf3]">{v.plain.lr} · {v.plain.tb}</span></span>
      {v.adjusted && (
        <span>Adjusted for the design: <span className="font-mono text-[#e6edf3]">{v.adjusted.lr} · {v.adjusted.tb}</span></span>
      )}
    </div>
  );
}
