import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api";
import AuthImg, { openAuthImage } from "./AuthImg";
import { OverlayToggle, useOverlays } from "../lib/overlays";
import type { CantJudge, CantJudgeReason, ConditionMark, ConditionFindings, ConditionReview, ConditionSide, CornerReadings as Readings, Severity, StepDecision } from "../types";
import { ISSUES, PARTS, agreesWithAI, cleanOf, countFlagged, countUnset, defaultCantJudge, initialGrid, marksIncomplete, missingMarks, saveLabel, setPartOk, setRows, type Grid, type Kind } from "../lib/conditionGrid";
import { getAISession } from "../lib/aiSession";
import { TILE_PX_PER_MM, defectsFor, fmtMM, rFromDrag, sizeMM, tileWidthPx } from "../lib/markGeometry";
import { cleanText, minVisibleMM } from "../lib/photoTier";
import { sessionSeed, shuffledParts } from "../lib/blind";
import CornerReadings from "./CornerReadings";
import InspectionPanel from "./InspectionPanel";

// Steps 6 / 7: corners or edges. Both sides' inspection tiles (cut along the
// current outlines), the AI check's findings, and a grid to confirm or
// correct them. Saved as your condition review (the labels later tuning
// learns from) and the step decision.
//
// collectibles-hq#60: a row you don't set is saved as unchecked (never as
// ok); a minor / major row needs a circle, drawn to the size of the defect;
// in blind mode nothing here shows the AI's call or anything else that could
// name the grade until you save.
//
// collectibles-hq#175: step 8 Surface (the card face, one tile per side);
// "can't judge" per side (too small / glare / slab scratches; Surface on a
// tier C side opens with "too small"); every minor / major circle says how
// sure, which photo and whether it may be the slab; a blind save either shows
// the grade (records the reveal) or keeps it hidden for the next blind step.

const SEV: Severity[] = ["none", "minor", "major", "unsure"];
const SEV_CLS: Record<Severity, string> = {
  none: "border-border text-muted", minor: "border-yellow text-yellow", major: "border-red-400 text-red-400", unsure: "border-purple text-purple",
};
const label = (p: string) => p.replace("_", " ");
type Side = "front" | "back";
const CANT: [CantJudgeReason, string][] = [["too_small", "too small"], ["glare", "glare"], ["slab_scratches", "slab scratches"]];
const KIND_TITLE: Record<Kind, string> = { corners: "corners", edges: "edges", surface: "surface" };

export default function ConditionStep({ kind, copyId, version, blind = false, revealText, canKeepHidden = false, onSaved, onKeptHidden, onDone }: {
  kind: Kind; copyId: number; version: string;
  /** blind mode (R19-R22): no AI call, no readings, tiles in random order; the grade is shown after saving */
  blind?: boolean; revealText?: string; onSaved?: () => void;
  /** another blind condition step is left on this copy: offer "keep it hidden for the next step" (collectibles-hq#175) */
  canKeepHidden?: boolean; onKeptHidden?: () => void;
  onDone: (d: StepDecision, info: Record<string, unknown>) => unknown;
}) {
  const aiSession = !!getAISession();
  const mineBy = aiSession ? "ai_session:" : "user:";
  // blind is decided when the step opens; saving reveals, but this step keeps its layout
  const [blindAtOpen] = useState(blind);
  const [ai, setAi] = useState<ConditionReview | null>(null);
  const [mine, setMine] = useState<ConditionReview | null>(null);
  // a row nobody set (no AI call, no review of yours) is undefined: nothing shows selected
  const [grid, setGrid] = useState<Grid>({});
  const [note, setNote] = useState("");
  const [marks, setMarks] = useState<ConditionMark[]>([]); // yours: circles on the tiles
  const [readings, setReadings] = useState<Readings | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // after a blind save: the grade and the AI's call, then Next
  const [reveal, setReveal] = useState<{ id: number; flagged: number; ai: ConditionReview | null } | null>(null);
  // collectibles-hq#175: per side the photo and tier (absent on an older backend), who has seen the grade, can't judge
  const [sides, setSides] = useState<Partial<Record<Side, ConditionSide>> | undefined>(undefined);
  const [revealed, setRevealed] = useState<string[] | undefined>(undefined);
  const [cj, setCj] = useState<Partial<Record<Side, CantJudgeReason>>>({});

  useEffect(() => {
    api.getCondition(copyId, { blind: blindAtOpen }).then((r) => {
      const a = blindAtOpen ? null : r.reviews.find((x) => x.placed_by.startsWith("ai:")) ?? null;
      const m = r.reviews.find((x) => x.placed_by.startsWith(mineBy)) ?? null;
      setAi(a);
      setMine(m);
      setMarks((m?.marks ?? []).filter((x) => x.kind === kind));
      setGrid(initialGrid(kind, a, m));
      setSides(r.sides);
      setRevealed(r.revealed);
      // your earlier can't judge for this kind, else R8's default (Surface on a tier C side)
      const c: Partial<Record<Side, CantJudgeReason>> = {};
      for (const side of ["front", "back"] as const) {
        const v = m?.cant_judge?.[side]?.[kind] ?? (m?.findings?.[side]?.[kind] ? undefined : defaultCantJudge(kind, r.sides?.[side]?.tier ?? null));
        if (v) c[side] = v;
      }
      setCj(c);
    }).catch((e: unknown) => setErr(String(e)));
    api.getCornerReadings(copyId).then(setReadings).catch(() => setReadings(null));
  }, [copyId, kind, blindAtOpen, mineBy]);

  const flagged = useMemo(() => countFlagged(grid, kind), [grid, kind]);
  const unset = useMemo(() => countUnset(grid, kind), [grid, kind]);
  const missing = useMemo(() => missingMarks(grid, marks, kind), [grid, marks, kind]);
  // a circle's severity follows its row
  const synced = useMemo(() => marks.map((m) => {
    const v = m.issue ? grid[m.side]?.[m.part]?.[m.issue] : undefined;
    const out: ConditionMark = { ...m, severity: v };
    if (!v) delete out.severity;
    return out;
  }), [marks, grid]);
  const noDefect = synced.filter((m) => (m.severity === "minor" || m.severity === "major") && defectsFor(kind, m.issue).length > 1 && !m.defect).length;
  // R5: the site saves a minor / major circle only with how sure, the photo and the origin (when the backend has them)
  const newBackend = sides !== undefined;
  const withPhoto = (m: ConditionMark): ConditionMark => (m.photo || !sides?.[m.side] ? m : { ...m, photo: sides[m.side]!.image_id });
  const judged = synced.filter((m) => !cj[m.side]).map(withPhoto);
  const incomplete = newBackend ? marksIncomplete(judged).length : 0;
  const noNote = judged.filter((m) => m.kind === "surface" && m.issue === "other" && !m.note?.trim()).length;
  const blocked = missing.filter((x) => !cj[x.split(" ")[0] as Side]).length > 0 || noDefect > 0 || incomplete > 0 || noNote > 0;
  const agrees = useMemo(() => agreesWithAI(grid, ai, kind), [grid, ai, kind]);

  const set = (side: Side, p: string, iss: string, v: Severity) =>
    setGrid((g) => ({ ...g, [side]: { ...g[side], [p]: { ...g[side]?.[p], [iss]: v } } }));

  // how small a thing each side's photo shows (R18): the stored review's, else the current outline's
  const minVisible = (side: Side): number | null => {
    const r = readings?.sides?.[side]?.photo;
    if (r?.min_visible_mm) return r.min_visible_mm;
    if (r?.px_per_mm) return minVisibleMM(r.px_per_mm);
    return mine?.min_visible_mm?.[side] ?? null;
  };

  const save = async (keepHidden = false) => {
    setBusy(true);
    setErr(null);
    try {
      // only the rows you set (R1): an unchecked row is left out, not saved as ok; a can't-judge side has none
      const rows = setRows(grid, kind);
      const findings: ConditionFindings = {};
      for (const side of ["front", "back"] as const) if (rows[side] && !cj[side]) findings[side] = { [kind]: rows[side] };
      // the other kind's circles from your last review are kept
      const other = (mine?.marks ?? []).filter((x) => x.kind !== kind);
      const cantJudge: CantJudge = {};
      for (const side of ["front", "back"] as const) if (cj[side]) cantJudge[side] = { [kind]: cj[side] };
      const r = await api.postCondition(copyId, {
        by: "user", findings, note: note.trim() || undefined, marks: [...other, ...judged], blind: blindAtOpen,
        ...(Object.keys(cantJudge).length ? { cant_judge: cantJudge } : {}),
        // older backends don't know reveal: send it only when the server reports reveals
        ...(blindAtOpen && revealed !== undefined ? { reveal: !keepHidden } : {}),
      });
      if (blindAtOpen && keepHidden) {
        // the grade stays hidden: the AI's call is read for the step decision but not shown
        const full = await api.getCondition(copyId).catch(() => null);
        const a = full?.reviews.find((x) => x.placed_by.startsWith("ai:")) ?? null;
        onKeptHidden?.();
        await onDone(agreesWithAI(grid, a, kind) ? "approved" : "fixed", { condition_review: r.id, flagged, blind: true, kept_hidden: true });
        return;
      }
      if (blindAtOpen) {
        // the AI's call, now that yours is in (for the step decision and the reveal)
        const full = await api.getCondition(copyId).catch(() => null);
        const a = full?.reviews.find((x) => x.placed_by.startsWith("ai:")) ?? null;
        setAi(a);
        setReveal({ id: r.id, flagged, ai: a });
        onSaved?.();
        return;
      }
      await onDone(agrees ? "approved" : "fixed", { condition_review: r.id, flagged });
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  };

  const next = async () => {
    if (!reveal) return;
    setBusy(true);
    try {
      await onDone(agreesWithAI(grid, reveal.ai, kind) ? "approved" : "fixed", { condition_review: reveal.id, flagged: reveal.flagged, blind: true });
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  };

  // the tiles: by side, or in a random order mixing sides in blind mode (R20)
  const order = useMemo(() => blindAtOpen ? shuffledParts((copyId * 7919) ^ sessionSeed(), kind) : null, [blindAtOpen, copyId, kind]);
  const myKind = aiSession ? "ai_session" : "person";
  const seenGrade = blindAtOpen && !reveal && !!revealed?.includes(myKind);
  const cantRow = (side: Side) => (
    <span className="flex items-center gap-1 text-[10px] text-muted">
      can't judge:
      {CANT.map(([v, l]) => (
        <button key={v} onClick={() => setCj((c) => ({ ...c, [side]: c[side] === v ? undefined : v }))}
          className={`border rounded px-1 ${cj[side] === v ? "border-purple text-purple" : "border-border hover:text-[#e6edf3]"}`}>{l}</button>
      ))}
      {cj[side] && <button onClick={() => setCj((c) => ({ ...c, [side]: undefined }))} className="text-accent hover:underline">clear (judge it)</button>}
    </span>
  );
  const showAI = !blindAtOpen || !!reveal;
  const partRow = (side: Side, p: string) => cj[side] ? (
    <div key={`${side}-${p}`} className="bg-surface border border-purple/40 rounded p-2 text-[10px] text-muted flex flex-wrap items-center gap-2">
      <span className="font-semibold text-[#e6edf3]">{side} · {label(p)}</span>
      <span className="text-purple">can't judge {KIND_TITLE[kind]} on the {side}: {cj[side]!.replace("_", " ")}</span>
      {cantRow(side)}
    </div>
  ) : (
    <PartRow key={`${side}-${p}`} kind={kind} side={side} part={p} src={api.inspectPartUrl(copyId, side, p, version)}
      values={grid[side]?.[p] ?? {}} ai={showAI ? ai?.findings?.[side]?.[kind]?.[p] : undefined} set={(iss, v) => set(side, p, iss, v)}
      allOk={() => setGrid((g) => setPartOk(g, kind, side, p))}
      aiMarks={showAI ? (ai?.marks ?? []).filter((m) => m.side === side && m.kind === kind && m.part === p) : []}
      myMarks={synced.filter((m) => m.side === side && m.part === p)}
      addMark={(m) => setMarks((ms) => [...ms, { ...m, side, kind, part: p, photo: sides?.[side]?.image_id ?? m.photo }])}
      updateMark={(i, m) => setMarks((ms) => {
        const mineHere = ms.filter((x) => x.side === side && x.part === p);
        const target = mineHere[i];
        return ms.map((x) => (x === target ? { ...x, ...m } : x));
      })}
      removeMark={(i) => setMarks((ms) => {
        const target = ms.filter((x) => x.side === side && x.part === p)[i];
        return ms.filter((x) => x !== target);
      })} />
  );

  return (
    <div className="space-y-3 text-xs">
      <div className="text-muted">
        {kind === "corners"
          ? "Each corner, front and back: whitening, a softened or rounded tip, dings / bends, foil chipping. Slab plastic, rails and glare aren't damage."
          : kind === "edges"
          ? "Each edge between the corners (card below the strip): whitening or chips, a rough cut, dents, layer splits, ink. Slab plastic and glare aren't damage."
          : "The card face inside its cut, front and back: scratches, print lines, dents or creases, stains, anything else (with a note). Slab scratches and glare aren't damage: circle them as \"could be slab\", or say you can't judge."}
        {" "}A row you don't set is saved as unchecked, not as ok. "Can't judge" is its own answer: not ok, not a flaw.
      </div>
      {!blindAtOpen && kind !== "surface" && <InspectionPanel kind={kind} copyId={copyId} />}
      {seenGrade && <div className="text-[10px] text-yellow">You've already seen this copy's grade: this review is saved as not blind.</div>}
      {showAI && (
        <div className="bg-surface border border-border rounded p-2 space-y-1">
          <div className="flex flex-wrap gap-2 items-baseline">
            <span className="font-semibold">AI check</span>
            {ai ? (
              <span className="text-muted">
                {(() => { const c = kind === "corners" ? ai.corners_clean : kind === "edges" ? ai.edges_clean : ai.surface_clean; return c === true ? "clean" : c === false ? "flagged something" : "not every row checked"; })()} · confidence {ai.confidence?.toFixed(2) ?? "—"}
                {ai.photo_ok === false && <span className="text-yellow"> · photos too poor to judge</span>}
                {ai.note && <> · “{ai.note}”</>}
              </span>
            ) : <span className="text-muted">{kind === "surface" ? "no AI look at the surface (people only)" : "no AI look yet (AI runs only on request: Run AI checks now); judge it yourself below"}</span>}
            {mine && !reveal && <span className="text-green ml-auto">you reviewed this {new Date(mine.created_at).toLocaleDateString()}{mine.level === "legacy" ? " (before unchecked rows were kept apart: its ok rows aren't loaded)" : ""}</span>}
          </div>
        </div>
      )}
      {blindAtOpen && !reveal && (
        <div className="text-[10px] text-muted">
          Blind review: the grade, the AI's call and the listing stay hidden until you save. Tiles are in a random order.
          {(["front", "back"] as const).map((s) => { const v = minVisible(s); return v ? <span key={s}> · {s}: {cleanText(v)}</span> : null; })}
        </div>
      )}
      {order ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-3">{(["front", "back"] as const).map((s) => <span key={s} className="text-[10px] text-muted">{s} {cantRow(s)}</span>)}</div>
          <div className={kind === "corners" ? "grid gap-2 md:grid-cols-2" : "space-y-2"}>{order.map(({ side, part }) => partRow(side, part))}</div>
        </div>
      ) : (["front", "back"] as const).map((side) => (
        <div key={side} className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-widest text-muted">{side}</span>
            {minVisible(side) != null && <span className="text-[10px] text-muted">{cleanText(minVisible(side)!)}</span>}
            <button onClick={() => openAuthImage(api.inspectUrl(copyId, side, version))} className="text-[10px] text-muted hover:text-accent">whole sheet ↗</button>
            {cantRow(side)}
            {side === "front" && <OverlayToggle className="ml-auto" />}
          </div>
          {kind === "corners" && <CornerReadings copyId={copyId} side={side} />}
          <div className={kind === "corners" ? "grid gap-2 md:grid-cols-2" : "space-y-2"}>
            {PARTS[kind].map((p) => partRow(side, p))}
          </div>
        </div>
      ))}
      <div className="text-[10px] text-muted">
        "All ok" sets every row of that corner or edge to ok. Underlined: the AI's call where yours differs. "unsure" = the photo can't show it.
        Circles: <span className="text-orange-300">dashed = the AI's</span>, <span className="text-sky-300"> solid = yours</span>. "+ circle", then
        drag from the centre of the defect to its edge; drag your circle to move it, its handle to resize, ✕ to remove. Click the AI's to keep it as yours.
      </div>
      {!reveal && (
        <>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="note (optional): e.g. whitening on the back top-left, only visible at full size"
            className="w-full bg-bg border border-border rounded px-2 py-1 outline-none focus:border-accent" />
          <div className="flex flex-wrap items-center gap-2">
            <button disabled={busy || blocked} onClick={() => save(false)}
              className="bg-accent text-bg font-semibold px-3 py-1.5 rounded hover:bg-accent/90 disabled:opacity-40">
              {blindAtOpen && !seenGrade ? "Save and show the grade" : saveLabel(kind, flagged, unset)}
            </button>
            {blindAtOpen && !seenGrade && canKeepHidden && revealed !== undefined && (
              <button disabled={busy || blocked} onClick={() => save(true)} title="save these findings and go to the next blind step without seeing the grade"
                className="border border-accent/60 text-accent px-3 py-1.5 rounded hover:bg-accent/10 disabled:opacity-40">
                Save, keep it hidden for the next step
              </button>
            )}
            {missing.filter((x) => !cj[x.split(" ")[0] as Side]).length > 0 && <span className="text-yellow">needs a circle: {missing.filter((x) => !cj[x.split(" ")[0] as Side]).join(", ")}</span>}
            {incomplete > 0 && <span className="text-yellow">set how sure and on card / could be slab on {incomplete} circle{incomplete === 1 ? "" : "s"}</span>}
            {noNote > 0 && <span className="text-yellow">"other" needs a note on {noNote} circle{noNote === 1 ? "" : "s"}</span>}
            {noDefect > 0 && <span className="text-yellow">pick what the whitening is (nick, edge wear{kind === "corners" ? ", uneven cut" : ""}) on {noDefect} circle{noDefect === 1 ? "" : "s"}</span>}
            {ai && !blindAtOpen && <span className="text-[10px] text-muted">{agrees ? "same as the AI's call" : "differs from the AI's call (saved as a correction)"}</span>}
            {err && <span className="text-red-400">{err}</span>}
          </div>
        </>
      )}
      {reveal && (
        <div className="bg-surface border border-accent/40 rounded p-2 flex flex-wrap items-center gap-3">
          <span className="text-green">Saved.</span>
          {revealText && <span>This copy is <span className="font-semibold">{revealText}</span>.</span>}
          <span className="text-muted">
            Yours: {(() => { const c = cleanOf(grid, kind); return c === true ? "clean" : c === false ? `${reveal.flagged} issue${reveal.flagged === 1 ? "" : "s"}` : "not every row checked"; })()}
            {reveal.ai ? ` · the AI's: ${(() => { const c = kind === "corners" ? reveal.ai.corners_clean : kind === "edges" ? reveal.ai.edges_clean : reveal.ai.surface_clean; return c === true ? "clean" : c === false ? "flagged something" : "not every row checked"; })()}` : " · no AI look"}
          </span>
          <button autoFocus disabled={busy} onClick={next} onKeyDown={(e) => { if (e.key === "Enter") void next(); }}
            className="ml-auto bg-accent text-bg font-semibold px-3 py-1.5 rounded hover:bg-accent/90 disabled:opacity-40">Next →</button>
          {err && <span className="text-red-400">{err}</span>}
        </div>
      )}
    </div>
  );
}

type Draft = { x: number; y: number; r: number; ox: number; oy: number }; // ox / oy: pointer start, screen px
type Drag = { i: number; mode: "move" | "size"; sx: number; sy: number; mx: number; my: number };

// one corner or edge: its close-up next to the AI's call and yours
function PartRow({ kind, side, part, src, values, ai, set, allOk, aiMarks, myMarks, addMark, updateMark, removeMark }: {
  kind: Kind; side: Side; part: string; src: string;
  values: Record<string, Severity | undefined>; ai?: Record<string, string>; set: (issue: string, v: Severity) => void; allOk: () => void;
  aiMarks: ConditionMark[]; myMarks: ConditionMark[];
  addMark: (m: Omit<ConditionMark, "side" | "kind" | "part">) => void;
  updateMark: (i: number, m: Partial<ConditionMark>) => void; removeMark: (i: number) => void;
}) {
  const [zoom, setZoom] = useState(false);
  const [adding, setAdding] = useState(false);
  const [hint, setHint] = useState("");
  const [size, setSize] = useState<[number, number] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const drag = useRef<Drag | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [show] = useOverlays();
  const corner = kind === "corners";
  const face = kind === "surface";
  const natW = size?.[0] ?? tileWidthPx(kind, part);
  const mm = (r: number) => sizeMM(r, natW, TILE_PX_PER_MM[kind]);
  // the issue a new circle is for: the first flagged row here without one, else the first flagged, else the first issue
  const flaggedRows = ISSUES[kind].map(([i]) => i).filter((i) => values[i] === "minor" || values[i] === "major");
  const [issue, setIssue] = useState<string>("");
  const defaultIssue = flaggedRows.find((i) => !myMarks.some((m) => m.issue === i)) ?? flaggedRows[0] ?? ISSUES[kind][0][0];
  const newIssue = issue || defaultIssue;

  const frac = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { fx: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), fy: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)), w: r.width, h: r.height };
  };
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!adding) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const { fx, fy } = frac(e);
    setDraft({ x: fx, y: fy, r: 0, ox: e.clientX, oy: e.clientY });
    setHint("");
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const { w, h } = frac(e);
    if (draft) {
      const r = box.current!.getBoundingClientRect();
      setDraft({ ...draft, r: Math.min(0.5, rFromDrag({ x: draft.x * w, y: draft.y * h }, { x: e.clientX - r.left, y: e.clientY - r.top }, w)) });
      return;
    }
    const d = drag.current;
    if (!d) return;
    const m = myMarks[d.i];
    if (!m) return;
    if (d.mode === "move") {
      updateMark(d.i, { x: Math.min(1, Math.max(0, d.mx + (e.clientX - d.sx) / w)), y: Math.min(1, Math.max(0, d.my + (e.clientY - d.sy) / h)) });
    } else {
      const r = box.current!.getBoundingClientRect();
      updateMark(d.i, { r: Math.min(0.5, Math.max(0.001, rFromDrag({ x: m.x * w, y: m.y * h }, { x: e.clientX - r.left, y: e.clientY - r.top }, w))) });
    }
  };
  const up = () => {
    if (draft) {
      const moved = draft.r * (box.current?.getBoundingClientRect().width ?? 0); // radius on screen, px
      if (moved < 3) setHint("drag from the centre of the defect to its edge");
      else {
        const sev = values[newIssue];
        addMark({ issue: newIssue, severity: sev && sev !== "none" ? sev : undefined, x: draft.x, y: draft.y, r: Math.max(0.001, draft.r),
          defect: defectsFor(kind, newIssue).length === 1 ? defectsFor(kind, newIssue)[0][0] : undefined });
        setSel(myMarks.length);
        setAdding(false);
        setIssue("");
      }
      setDraft(null);
    }
    drag.current = null;
  };
  const startDrag = (e: React.PointerEvent, i: number, mode: "move" | "size") => {
    e.stopPropagation();
    e.preventDefault();
    box.current?.setPointerCapture(e.pointerId);
    const m = myMarks[i];
    drag.current = { i, mode, sx: e.clientX, sy: e.clientY, mx: m.x, my: m.y };
    setSel(i);
  };

  const live = draft ? draft.r : drag.current?.mode === "size" && sel != null ? myMarks[sel]?.r : null;
  const overlay = (w: number, h: number) => (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
      {show && aiMarks.map((m, i) => (
        <circle key={`a${i}`} cx={m.x * w} cy={m.y * h} r={m.r * w} fill="none" stroke="#fb923c" strokeWidth={Math.max(1.5, w / 160)}
          strokeDasharray={`${w / 40} ${w / 60}`} className="pointer-events-auto cursor-pointer"
          onClick={(e) => { e.stopPropagation(); addMark({ issue: m.issue, severity: m.severity, x: m.x, y: m.y, r: m.r, defect: m.defect }); }}>
          <title>AI: {m.issue?.replace(/_/g, " ")} {m.severity}{m.size_mm ? ` · ${fmtMM(m.size_mm)} mm` : ""} (click to keep as yours)</title>
        </circle>
      ))}
      {myMarks.map((m, i) => (
        <g key={`m${i}`}>
          <circle cx={m.x * w} cy={m.y * h} r={m.r * w} fill="rgba(56,189,248,0.08)" stroke="#38bdf8" strokeWidth={Math.max(1.5, w / (sel === i ? 100 : 140))}
            className="pointer-events-auto cursor-move" onPointerDown={(e) => startDrag(e, i, "move")} onClick={(e) => e.stopPropagation()}>
            <title>yours: {m.issue?.replace(/_/g, " ")} {m.severity ?? ""} · {fmtMM(mm(m.r))} mm{m.zone ? ` · ${m.zone}` : ""}</title>
          </circle>
          {sel === i && (
            <circle cx={m.x * w + m.r * w} cy={m.y * h} r={Math.max(4, w / 45)} fill="#38bdf8" className="pointer-events-auto cursor-ew-resize"
              onPointerDown={(e) => startDrag(e, i, "size")} onClick={(e) => e.stopPropagation()}><title>drag to resize</title></circle>
          )}
        </g>
      ))}
      {draft && draft.r > 0 && <circle cx={draft.x * w} cy={draft.y * h} r={draft.r * w} fill="none" stroke="#38bdf8" strokeDasharray="4 3" strokeWidth={Math.max(1.5, w / 140)} />}
    </svg>
  );
  const aiFlags = Object.entries(ai ?? {}).filter(([, v]) => v !== "none");
  const mineFlags = Object.values(values).filter((v) => v && v !== "none").length;
  const none = "no measured outline for this side yet";
  const onImg = (el: HTMLImageElement) => setSize([el.naturalWidth, el.naturalHeight]);
  const handlers = { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up };
  const img = corner || face ? (
    <div ref={box} className={`relative inline-block shrink-0 touch-none ${adding ? "cursor-crosshair" : ""}`} {...handlers}>
      <AuthImg src={src} alt={`${side} ${label(part)}`} onClick={adding ? undefined : () => setZoom(!zoom)} title={adding ? "drag from the centre of the defect to its edge" : "click to enlarge"} fallback={face ? "no measured outline for this side yet, or the photo is too small" : none}
        onLoad={onImg} className={`rounded bg-bg block ${adding ? "" : "cursor-zoom-in"} ${face ? (zoom ? "w-[744px] max-w-full" : "w-[320px] max-w-full") : zoom ? "w-[420px] max-w-full" : "w-40 h-40 object-contain"}`} />
      {size && overlay(size[0], size[1])}
    </div>
  ) : (
    <div ref={box} className={`relative w-full touch-none ${adding ? "cursor-crosshair" : ""}`} {...handlers} onClick={adding || myMarks.length ? undefined : () => openAuthImage(src)}
      title={adding ? "drag from the centre of the defect to its edge" : "open full size"}>
      <AuthImg src={src} alt={`${side} ${label(part)} edge`} className="w-full min-h-[24px] rounded bg-bg block" fallback={none} onLoad={onImg} />
      {size && overlay(size[0], size[1])}
    </div>
  );
  const selMark = sel != null ? myMarks[sel] : undefined;
  const selDefects = selMark ? defectsFor(kind, selMark.issue) : [];
  return (
    <div className={`bg-surface border rounded p-2 ${mineFlags ? "border-yellow/50" : "border-border"} ${corner || face ? "flex flex-wrap gap-3 items-start" : "space-y-2"}`}>
      <div className="space-y-1">
        {img}
        {live != null && <div className="text-[10px] text-sky-300 font-mono">{fmtMM(mm(live))} mm</div>}
        {hint && <div className="text-[10px] text-yellow">{hint}</div>}
      </div>
      <div className="space-y-1.5 min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="font-semibold">{side} · {label(part)}</span>
          {ai !== undefined || aiMarks.length > 0 ? (
            <span className="text-[10px] text-muted">
              AI: {ai ? (aiFlags.length ? aiFlags.map(([k, v]) => `${k.replace("_", " ")} ${v}`).join(", ") : "clean") : "not checked"}
              {aiFlags.length > 0 && aiMarks.length === 0 && ai ? " (no circle: checked before circles existed, or not placed)" : ""}
            </span>
          ) : null}
          <button type="button" onClick={allOk} title="every row of this corner / edge is ok"
            className="ml-auto text-[10px] border border-border rounded px-1.5 text-muted hover:text-green">All ok</button>
          {adding && (
            <select value={newIssue} onChange={(e) => setIssue(e.target.value)} className="text-[10px] bg-bg border border-border rounded">
              {ISSUES[kind].map(([i, l]) => <option key={i} value={i}>{l}</option>)}
            </select>
          )}
          <button type="button" onClick={() => { setAdding(!adding); setHint(""); }}
            className={`text-[10px] border rounded px-1.5 ${adding ? "border-sky-400 text-sky-300" : "border-border text-muted hover:text-accent"}`}>
            {adding ? "drag on the tile…" : "+ circle"}</button>
        </div>
        {selMark && (
          <div className="flex flex-wrap items-center gap-1 text-[10px]">
            <span className="text-sky-300">circle: {selMark.issue?.replace(/_/g, " ")} · {fmtMM(mm(selMark.r))} mm</span>
            {selDefects.length > 1 && selDefects.map(([d, l]) => (
              <button key={d} onClick={() => updateMark(sel!, { defect: d })}
                className={`border rounded px-1 ${selMark.defect === d ? "border-sky-400 text-sky-300" : "border-border text-muted hover:text-[#e6edf3]"}`}>{l}</button>
            ))}
            {/* collectibles-hq#175 R5: how sure, and on the card or maybe the slab */}
            <span className="text-muted ml-1">sure:</span>
            {(["low", "medium", "high"] as const).map((c) => (
              <button key={c} onClick={() => updateMark(sel!, { confidence: c })}
                className={`border rounded px-1 ${selMark.confidence === c ? "border-sky-400 text-sky-300" : "border-border text-muted hover:text-[#e6edf3]"}`}>{c}</button>
            ))}
            <span className="text-muted ml-1">where:</span>
            {([["on_card", "on the card"], ["could_be_slab", "could be the slab"], ["cant_tell", "can't tell"]] as const).map(([o, l]) => (
              <button key={o} onClick={() => updateMark(sel!, { origin: o })}
                className={`border rounded px-1 ${selMark.origin === o ? "border-sky-400 text-sky-300" : "border-border text-muted hover:text-[#e6edf3]"}`}>{l}</button>
            ))}
            {face && (
              <input value={selMark.note ?? ""} maxLength={200} onChange={(e) => updateMark(sel!, { note: e.target.value })}
                placeholder={selMark.issue === "other" ? "what it is (needed)" : "note (optional)"}
                className="bg-bg border border-border rounded px-1 w-40 outline-none focus:border-accent" />
            )}
            <button onClick={() => { removeMark(sel!); setSel(null); }} className="text-red-400 hover:underline ml-1" title="remove this circle">✕</button>
            <button onClick={() => setSel(null)} className="text-muted hover:underline">done</button>
          </div>
        )}
        <div className={corner || face ? "space-y-1" : "flex flex-wrap gap-x-4 gap-y-1"}>
          {ISSUES[kind].map(([iss, l]) => {
            const v = values[iss]; // undefined: nobody checked this row, no button selected
            const aiV = ai?.[iss];
            const needs = (v === "minor" || v === "major") && !myMarks.some((m) => m.issue === iss);
            const circles = myMarks.map((m, i) => [m, i] as const).filter(([m]) => m.issue === iss);
            return (
              <div key={iss} className="flex items-center gap-1">
                <span className="text-[10px] text-muted w-24 shrink-0">{l}</span>
                {SEV.map((sv) => (
                  <button key={sv} onClick={() => set(iss, sv)} title={aiV ? `AI said ${aiV}` : undefined}
                    className={`border rounded px-1 text-[9px] ${v === sv ? SEV_CLS[sv] + " bg-bg" : "border-transparent text-border hover:text-muted"} ${aiV === sv && v !== sv ? "underline" : ""}`}>
                    {sv === "none" ? "ok" : sv}
                  </button>
                ))}
                {needs && <button onClick={() => { setIssue(iss); setAdding(true); }} className="text-[9px] text-yellow hover:underline">needs a circle</button>}
                {circles.map(([m, i]) => (
                  <button key={i} onClick={() => setSel(i)} className={`text-[9px] ${sel === i ? "text-sky-300" : "text-muted"} hover:underline`}>
                    ◯ {fmtMM(mm(m.r))} mm{defectsFor(kind, iss).length > 1 ? ` ${m.defect ? m.defect.replace("_", " ") : "?"}` : ""}
                    {(v === "minor" || v === "major") && (!m.confidence || !m.origin) ? " · set sure / where" : m.origin && m.origin !== "on_card" ? ` · ${m.origin.replace(/_/g, " ")}` : ""}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
