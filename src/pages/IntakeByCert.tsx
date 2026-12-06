// Graded copies by cert: many graded copies at once (someone's submission
// from a video, a run of PSA cert pages). One row per slab: cert, grader,
// grade, the card, front + back (files, or PSA cert-page image links). Each
// saved row is a normal graded copy (purpose backtest), so it goes through
// the full pre-grade and its odds sit next to the grade it actually got.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { CardHit, CopySource } from "../types";
import { type Grader, options, SOURCES } from "./Intake";

type Img = File | string | null; // a file, or a PSA scan URL

interface Row {
  key: number;
  cert: string;
  grader: Grader;
  gradeKey: string;
  card: CardHit | null;
  front: Img;
  back: Img;
  state: "new" | "saving" | "saved" | "exists" | "error";
  copyId?: number;
  msg?: string;
}

const GRADERS: Grader[] = ["PSA", "CGC", "BGS", "SGC", "TAG", "PCG"];
let nextKey = 1;
const blank = (grader: Grader = "PSA", card: CardHit | null = null): Row =>
  ({ key: nextKey++, cert: "", grader, gradeKey: options(grader)[0].key, card, front: null, back: null, state: "new" });

const imgName = (i: Img) => (i == null ? "" : typeof i === "string" ? i.split("/").pop() ?? i : i.name);

function CardPicker({ value, onPick }: { value: CardHit | null; onPick: (c: CardHit | null) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<CardHit[]>([]);
  const timer = useRef<number>();
  useEffect(() => {
    window.clearTimeout(timer.current);
    if (q.trim().length < 2) { setHits([]); return; }
    timer.current = window.setTimeout(() => {
      api.searchCards(q.trim()).then((r) => setHits(r.cards.slice(0, 8))).catch(() => setHits([]));
    }, 250);
  }, [q]);
  if (value) {
    return (
      <span className="inline-flex items-center gap-1">
        <span>{value.card_name} <span className="text-muted">{value.card_number} · {value.set_name}{value.language !== "en" ? ` · ${value.language.toUpperCase()}` : ""}</span></span>
        <button className="text-muted hover:text-text" title="change card" onClick={() => onPick(null)}>×</button>
      </span>
    );
  }
  return (
    <div className="relative">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="card name or number…"
        className="w-56 bg-bg border border-border rounded px-2 py-0.5" />
      {hits.length > 0 && (
        <div className="absolute z-10 mt-1 w-80 bg-surface border border-border rounded shadow-lg">
          {hits.map((h) => (
            <button key={h.id} onClick={() => { onPick(h); setQ(""); setHits([]); }}
              className="block w-full text-left px-2 py-1 hover:bg-accent/10">
              {h.card_name} <span className="text-muted">{h.card_number} · {h.set_name}{h.language !== "en" ? ` · ${h.language.toUpperCase()}` : ""}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ImgCell({ value, onChange }: { value: Img; onChange: (v: Img) => void }) {
  const [url, setUrl] = useState("");
  if (value) {
    return (
      <span className="inline-flex items-center gap-1 max-w-[11rem]">
        <span className="truncate" title={typeof value === "string" ? value : value.name}>{typeof value === "string" ? "🔗 " : ""}{imgName(value)}</span>
        <button className="text-muted hover:text-text" onClick={() => onChange(null)}>×</button>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1">
      <label className="cursor-pointer text-accent hover:underline">
        file
        <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onChange(e.target.files[0])} />
      </label>
      <span className="text-muted">or</span>
      <input value={url} onChange={(e) => setUrl(e.target.value)} onBlur={() => url.trim() && onChange(url.trim())}
        placeholder="PSA image link" className="w-28 bg-bg border border-border rounded px-1 py-0.5" />
    </span>
  );
}

export default function IntakeByCert() {
  const [rows, setRows] = useState<Row[]>([blank()]);
  const [source, setSource] = useState<CopySource>("other");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const addRow = () => setRows((rs) => { const last = rs[rs.length - 1]; return [...rs, blank(last?.grader, null)]; });

  // images dropped in order: front, back, front, back… fill rows from the first without photos
  const fillImages = (imgs: Img[]) => setRows((rs) => {
    const out = [...rs];
    let i = out.findIndex((r) => r.state !== "saved" && !r.front && !r.back);
    if (i < 0) i = out.length;
    for (let k = 0; k < imgs.length; k += 2, i++) {
      if (i >= out.length) out.push(blank(out[out.length - 1]?.grader));
      out[i] = { ...out[i], front: imgs[k], back: imgs[k + 1] ?? out[i].back };
    }
    return out;
  });

  const ready = (r: Row) => r.state !== "saved" && r.state !== "exists" && r.card && r.cert.trim() && r.front && r.back;

  async function saveAll() {
    setBusy(true);
    for (const r of rows) {
      if (!ready(r)) continue;
      set(r.key, { state: "saving", msg: undefined });
      try {
        const cert = r.cert.trim();
        const chk = await api.checkCertNumber(cert);
        if (chk.exists && chk.cert_id) {
          set(r.key, { state: "exists", copyId: chk.cert_id, msg: "already a copy" });
          continue;
        }
        const g = options(r.grader).find((o) => o.key === r.gradeKey)!;
        const c = await api.createCert({
          card_id: r.card!.id, cert_number: cert, grader: r.grader, grade: g.grade, grade_label: g.gradeLabel,
          purpose: "backtest", source, notes: notes.trim() || undefined,
        });
        for (const [side, img] of [["front", r.front], ["back", r.back]] as const) {
          if (typeof img === "string") await api.uploadCertImageFromUrl(c.id, side, img);
          else if (img) await api.uploadCertImage(c.id, side, img);
        }
        set(r.key, { state: "saved", copyId: c.id });
      } catch (e) {
        set(r.key, { state: "error", msg: e instanceof Error ? e.message : String(e) });
      }
    }
    setBusy(false);
  }

  const toSave = rows.filter(ready).length;
  return (
    <div className="max-w-6xl mx-auto p-4 text-sm">
      <div className="flex items-baseline gap-3 mb-1">
        <h1 className="text-lg font-semibold">Graded copies by cert</h1>
        <Link to="/factory/batch" className="text-xs text-muted hover:text-text">batch scans (raw cards) →</Link>
      </div>
      <p className="text-xs text-muted mb-4">
        Slabs that are already graded, many at once: cert, grader, the grade it got, the card, and front + back. Use files, or the image links
        from PSA's cert page. Each one becomes a normal copy and goes through the full pre-grade, so its odds sit next to its real grade.
      </p>

      <div className="flex flex-wrap items-end gap-4 mb-3">
        <label className="text-xs text-muted">Where they came from
          <select value={source} onChange={(e) => setSource(e.target.value as CopySource)} className="block mt-1 bg-bg border border-border rounded px-2 py-1 text-text">
            {SOURCES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted flex-1 min-w-[16rem]">Note on every copy
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder='e.g. "YouTube: bad PSA submission, Dec 2026"'
            className="block w-full mt-1 bg-bg border border-border rounded px-2 py-1 text-text" />
        </label>
        <label className="text-xs border border-dashed border-border rounded px-3 py-2 cursor-pointer hover:border-accent"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); fillImages([...e.dataTransfer.files].filter((f) => f.type.startsWith("image/"))); }}>
          Drop or pick images in order: front, back, front, back…
          <input type="file" accept="image/*" multiple className="hidden"
            onChange={(e) => e.target.files && fillImages([...e.target.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })))} />
        </label>
      </div>

      <table className="w-full text-xs">
        <thead>
          <tr className="text-muted text-left">
            <th className="font-normal py-1">#</th><th className="font-normal">Cert</th><th className="font-normal">Grader</th>
            <th className="font-normal">Grade</th><th className="font-normal">Card</th><th className="font-normal">Front</th>
            <th className="font-normal">Back</th><th className="font-normal"></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const locked = r.state === "saved" || r.state === "exists" || r.state === "saving";
            return (
              <tr key={r.key} className="border-t border-[#1c2128] align-top">
                <td className="py-1.5 pr-2 text-muted">{i + 1}</td>
                <td className="pr-2"><input disabled={locked} value={r.cert} onChange={(e) => set(r.key, { cert: e.target.value.replace(/\D/g, "") })}
                  className="w-28 bg-bg border border-border rounded px-1 py-0.5 font-mono" /></td>
                <td className="pr-2">
                  <select disabled={locked} value={r.grader} onChange={(e) => { const g = e.target.value as Grader; set(r.key, { grader: g, gradeKey: options(g)[0].key }); }}
                    className="bg-bg border border-border rounded px-1 py-0.5">{GRADERS.map((g) => <option key={g}>{g}</option>)}</select>
                </td>
                <td className="pr-2">
                  <select disabled={locked} value={r.gradeKey} onChange={(e) => set(r.key, { gradeKey: e.target.value })}
                    className="bg-bg border border-border rounded px-1 py-0.5">{options(r.grader).map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}</select>
                </td>
                <td className="pr-2">{locked ? r.card?.card_name : <CardPicker value={r.card} onPick={(c) => set(r.key, { card: c })} />}</td>
                <td className="pr-2">{locked ? imgName(r.front) : <ImgCell value={r.front} onChange={(v) => set(r.key, { front: v })} />}</td>
                <td className="pr-2">{locked ? imgName(r.back) : <ImgCell value={r.back} onChange={(v) => set(r.key, { back: v })} />}</td>
                <td className="whitespace-nowrap">
                  {r.copyId ? <Link to={`/copies/${r.copyId}`} className="text-accent hover:underline">{r.state === "exists" ? "already a copy" : "pre-grade"} →</Link>
                    : r.state === "saving" ? <span className="text-muted">saving…</span>
                    : r.state === "error" ? <span className="text-red-300" title={r.msg}>failed: {r.msg}</span>
                    : <button className="text-muted hover:text-text" onClick={() => setRows((rs) => rs.length > 1 ? rs.filter((x) => x.key !== r.key) : [blank()])}>remove</button>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="flex items-center gap-3 mt-3">
        <button onClick={addRow} className="px-3 py-1 rounded border border-border hover:border-accent">+ Row</button>
        <button disabled={busy || toSave === 0} onClick={saveAll}
          className="px-3 py-1 rounded border border-accent text-accent disabled:opacity-40 hover:bg-accent/10">
          {busy ? "Saving…" : `Save ${toSave} cop${toSave === 1 ? "y" : "ies"}`}
        </button>
        <span className="text-xs text-muted">A row saves once it has a cert, a card and both photos. Certs already recorded link to their copy instead.</span>
      </div>
    </div>
  );
}
