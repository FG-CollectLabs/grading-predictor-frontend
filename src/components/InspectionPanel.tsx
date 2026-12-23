import { useEffect, useState } from "react";
import { api } from "../api";
import AuthImg, { openAuthImage } from "./AuthImg";
import type { CopyInspections, InspectionTile, InspectionVerdict } from "../types";
import { circleFor, findingLabel, findingsFor, measuredText, placeText, sheetsFor, tileFor, unreadableFor, VERDICT_LABEL, type StepKind } from "../lib/inspectionView";

// Photo inspection on the Corners / Edges steps (collectibles-hq#49 R40): the
// latest inspection's tiles and findings for this step, with feedback (R42)
// and, on the corners step, what arrived and the grade (R44). Shown beside the
// checklist only: it sets no row and never changes the odds.

const CHIP: Record<InspectionVerdict, string> = {
  skip: "border-red-400 text-red-400", look_closer: "border-yellow text-yellow", cannot_judge: "border-border text-muted", no_red_flags: "border-green text-green",
};

function Crop({ inspectionId, tile, box, size = 200 }: { inspectionId: number; tile: InspectionTile; box?: [number, number, number, number]; size?: number }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let live = true;
    if (tile.sheet) api.authImage(api.inspectionFileUrl(inspectionId, `${tile.sheet}.jpg`)).then((u) => live && setUrl(u), () => {});
    return () => { live = false; };
  }, [inspectionId, tile.sheet]);
  const s = Math.min(1, size / Math.max(tile.w, tile.h));
  const w = tile.w * s, h = tile.h * s;
  const c = circleFor(box, tile, s);
  return (
    <div className="relative overflow-hidden rounded border border-border bg-bg" style={{ width: w, height: h }} title={tile.id}>
      {url && <img src={url} alt={tile.id} style={{ position: "absolute", left: 0, top: 0, maxWidth: "none", transformOrigin: "0 0", transform: `translate(${-(tile.x ?? 0) * s}px, ${-(tile.y ?? 0) * s}px) scale(${s})` }} />}
      {c && <svg className="absolute inset-0 pointer-events-none" width={w} height={h}><circle cx={c.cx} cy={c.cy} r={c.r} fill="none" stroke="#f43f5e" strokeWidth={2} /></svg>}
    </div>
  );
}

export default function InspectionPanel({ kind, copyId }: { kind: StepKind; copyId: number }) {
  const [rep, setRep] = useState<CopyInspections | null | "none">(null);
  const [tick, setTick] = useState(0);
  const [err, setErr] = useState("");
  const [outcome, setOutcome] = useState("");
  const [grade, setGrade] = useState({ grader: "PSA", grade: "" });
  useEffect(() => {
    let live = true;
    api.getPhotoInspection(copyId).then((r) => live && setRep(r.current || r.history.length ? r : "none"), () => live && setRep("none"));
    return () => { live = false; };
  }, [copyId, tick]);
  if (rep === null || rep === "none") {
    return rep === "none"
      ? <div className="text-[10px] text-muted">No photo inspection for this copy yet (started from the market tracker's Consigner board).</div>
      : null;
  }
  const insp = rep.current ?? rep.history[0];
  const v = insp.final_verdict ?? undefined;
  const fs = findingsFor(insp, kind);
  const unread = unreadableFor(insp, kind);
  const sheets = sheetsFor(insp.tiles, kind);
  const send = (body: Parameters<typeof api.postInspectionFeedback>[1]) =>
    api.postInspectionFeedback(insp.id, body).then(() => { setTick((n) => n + 1); setErr(""); }, (e: unknown) => setErr(String(e)));
  const outcomes = rep.feedback.filter((f) => f.kind === "outcome" || f.kind === "grade");
  const btn = "px-1.5 py-0.5 rounded border text-[11px]";
  return (
    <div className="bg-surface border border-border rounded p-2 space-y-2">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-semibold">Photo inspection</span>
        {v && <span className={`rounded border px-1 ${CHIP[v]}`}>{VERDICT_LABEL[v]}</span>}
        <span>{insp.headline ?? (insp.status === "failed" ? `failed: ${insp.reason ?? ""}` : "")}</span>
        <span className="text-muted text-[10px]">{new Date(insp.created_at).toLocaleString()} · {insp.model ?? "no AI call"}{insp.current === false ? " · the photos changed since" : ""} · not a grade; the checklist below is yours</span>
      </div>
      {kind === "corners" && insp.measurements?.sides?.back && (
        <div className="text-[11px] text-muted">Back corners measured: {Object.entries(insp.measurements.sides.back).map(([c, m]) => `${placeText(c)} ${measuredText(m)}`).filter((t) => t.trim()).join(" · ")}</div>
      )}
      {fs.length === 0
        ? <div className="text-[11px] text-muted">No {kind} findings.</div>
        : fs.map(({ f, i }) => {
            const t = tileFor(insp.tiles, f);
            const lab = findingLabel(rep.feedback, insp.id, i);
            return (
              <div key={i} className="flex flex-wrap gap-2 border-t border-border pt-2">
                {t && <Crop inspectionId={insp.id} tile={t} box={f.box} />}
                <div className="min-w-[12rem] flex-1 space-y-0.5">
                  <div>{f.side} {placeText(f.location)} · {f.type.replace(/_/g, " ")} · {f.severity} · {f.confidence} confidence</div>
                  {f.seen && <div className="text-muted">Seen: {f.seen}</div>}
                  {f.could_be && <div className="text-muted">Could also be: {f.could_be}</div>}
                  <div className="flex gap-1 pt-1">
                    {([["right", "Right"], ["false_alarm", "False alarm"], ["cant_tell", "Can't tell"]] as const).map(([k, txt]) => (
                      <button key={k} onClick={() => send({ kind: "finding", finding_index: i, label: k })}
                        className={`${btn} ${lab === k ? "border-accent text-accent" : "border-border text-muted"}`}>{txt}</button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
      {unread.length > 0 && <div className="text-[11px] text-yellow">Couldn't be read: {unread.map((u) => `${u.location} (${u.why})`).join(" · ")}</div>}
      {sheets.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {sheets.map((s) => (
            <AuthImg key={s} src={api.inspectionFileUrl(insp.id, `${s}.jpg`)} alt={s} title={`${s.replace(/_/g, " ")}: click to open`}
              className="max-h-48 rounded border border-border cursor-zoom-in" onClick={() => openAuthImage(api.inspectionFileUrl(insp.id, `${s}.jpg`))} />
          ))}
        </div>
      )}
      {kind === "corners" && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border pt-2 text-[11px]">
          <span>When it arrives:</span>
          <input value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="what was really there" className="w-56 rounded border border-border bg-bg px-1 py-0.5" />
          <button className={`${btn} border-border`} disabled={!outcome.trim()} onClick={() => { void send({ kind: "outcome", note: outcome.trim() }); setOutcome(""); }}>Save</button>
          <span className="ml-2">Graded:</span>
          <select value={grade.grader} onChange={(e) => setGrade({ ...grade, grader: e.target.value })} className="rounded border border-border bg-bg px-1 py-0.5">
            {["PSA", "CGC", "BGS", "TAG", "PCG"].map((g) => <option key={g}>{g}</option>)}
          </select>
          <input value={grade.grade} onChange={(e) => setGrade({ ...grade, grade: e.target.value })} placeholder="grade" className="w-14 rounded border border-border bg-bg px-1 py-0.5" />
          <button className={`${btn} border-border`} disabled={!grade.grade.trim()}
            onClick={() => { const n = Number(grade.grade); void send({ kind: "grade", value: { grader: grade.grader, grade: Number.isFinite(n) ? n : grade.grade.trim() } }); setGrade({ ...grade, grade: "" }); }}>Save</button>
          {outcomes.map((o) => <span key={o.id} className="text-muted">· {o.kind === "grade" ? `graded ${o.value?.grader ?? ""} ${o.value?.grade ?? ""}` : `arrived: ${o.note}`}</span>)}
          <span className="text-muted">(kept beside the inspection; never used for the odds)</span>
        </div>
      )}
      {err && <div className="text-red-400 text-[11px]">{err}</div>}
    </div>
  );
}
