import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { PairAxis, PairErrStat, PairGroup, PairRow, PairsResp } from "../types";

// Listing photos vs in-hand scans (backend pairs.go + remeasure.go): how far
// each listing read was off once the card was scanned in hand, by axis, as a
// pattern over many cards, and whether the per-source correction applies.

export const AXES: [PairAxis, string][] = [["front_lr", "front L/R"], ["front_tb", "front T/B"], ["back_lr", "back L/R"], ["back_tb", "back T/B"]];
export const sign = (v?: number | null) => (v == null ? "–" : `${v > 0 ? "+" : ""}${v.toFixed(1)}`);
export const errTone = (v?: number | null) => (v == null ? "text-muted" : Math.abs(v) >= 3 ? "text-red-400" : Math.abs(v) >= 1 ? "text-yellow" : "");
export const PHOTO_TYPES: [string, string][] = [["flatbed_scan", "flatbed scan"], ["phone_photo", "phone photo"], ["sleeve", "in a sleeve"], ["toploader", "in a top loader"], ["other", "other"]];
const typeLabel = (t: string) => PHOTO_TYPES.find(([k]) => k === t)?.[1] ?? t;

interface PE {
  groups: { source: string; pairs: number; total_pairs?: number; unreviewed?: number; held_out?: number }[];
  min_pairs: number;
}

function Stat({ s }: { s?: PairErrStat }) {
  if (!s || !s.n) return <span className="text-muted">–</span>;
  return (
    <span className="font-mono" title={`bias ${sign(s.bias)} · spread (SD) ${s.sd.toFixed(1)} · mean |error| ${s.mae.toFixed(1)} · n ${s.n}`}>
      <span className={errTone(s.bias)}>{sign(s.bias)}</span><span className="text-muted"> ±{s.sd.toFixed(1)}</span>
    </span>
  );
}

function GroupTable({ groups, label }: { groups: PairGroup[]; label: string }) {
  if (!groups.length) return <div className="text-xs text-muted">Nothing here yet.</div>;
  return (
    <table className="text-xs w-full">
      <thead className="text-muted text-[10px]"><tr>
        <th className="text-left py-1">{label}</th><th className="text-right">pairs</th>
        {AXES.map(([k, l]) => <th key={k} className="text-right px-2" title="bias ± SD, points off 50/50 (listing − scan)">{l}</th>)}
        <th className="text-right px-2" title="PSA 10 odds, listing − scan, points">PSA 10 odds</th>
      </tr></thead>
      <tbody>{groups.map((g) => (
        <tr key={g.key} className="border-t border-border">
          <td className="py-1">{g.key.replace(/^[abc]: /, "")}</td>
          <td className="text-right font-mono">{g.n}</td>
          {AXES.map(([k]) => <td key={k} className="text-right px-2"><Stat s={g.axes?.[k]} /></td>)}
          <td className="text-right px-2"><Stat s={g.psa10_error} /></td>
        </tr>
      ))}</tbody>
    </table>
  );
}

const BREAKDOWNS: [keyof PairsResp, string, string][] = [
  ["by_month", "Month", "Are you getting better? The final read's error by the month the card was scanned."],
  ["by_source", "Seller", "Whose photos mislead: listing photo source (ebay:<seller>, fanatics, …)."],
  ["by_photo_type", "Photo type", "Your tag, else a guess (sharp and square-on = flatbed scan)."],
  ["by_resolution", "Resolution", "Card width in photo pixels ÷ 63 mm. Low resolution blurs the border lines."],
  ["by_tilt", "Camera tilt", "Keystone of the listing outline. Flattening removes a flat card's tilt, so a pattern here points to something else (a bowed card, corners placed off)."],
  ["by_shape", "Outline shape", "Listing outline height/width minus the scan's (front). Taller usually means a stretched photo (the card shows taller than 63×88, outline still on the card edge), so it marks a photo source to trust less. Only re-outline if you can see sleeve or shadow inside the outline."],
];

export default function ListingVsScan() {
  const [d, setD] = useState<PairsResp | null>(null);
  const [pe, setPe] = useState<PE | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [source, setSource] = useState("");
  const [ptype, setPtype] = useState("");
  const [reviewed, setReviewed] = useState<"" | "yes" | "no">("");
  const [tab, setTab] = useState<keyof PairsResp>("by_month");
  useEffect(() => {
    setD(null);
    api.listPairs({ source, photo_type: ptype, reviewed: reviewed || undefined }).then(setD).catch((e: unknown) => setErr(String(e)));
  }, [source, ptype, reviewed]);
  useEffect(() => { api.getPhotoError().then((x) => setPe(x as unknown as PE)).catch(() => {}); }, []);
  const nextUnreviewed = useMemo(() => d?.pairs.find((p) => !p.reviewed_at && p.error)?.scan_copy_id, [d]);
  const all = pe?.groups.find((g) => g.source === "all");
  const s = d?.summary;
  return (
    <section className="space-y-4 max-w-6xl">
      <div>
        <div className="text-xs text-muted"><Link to="/grader-analytics" className="hover:text-accent">grader analytics</Link> / listing vs scan</div>
        <h1 className="text-base font-semibold mt-1">Listing vs scan: how far off were the listing reads?</h1>
        <p className="text-xs text-muted mt-1 max-w-3xl">
          Every card bought from listing photos and scanned in hand. Error is the listing read minus the scan, in points off 50/50:
          <b> − means the listing looked better centered than the card is</b>. Open a pair to see both flattened side by side and
          re-outline the listing; your first read is kept next to any correction.
        </p>
      </div>
      {err && <div className="text-xs text-red-400">{err}</div>}

      {all && pe && (
        <div className="rounded border border-border p-2 text-xs flex flex-wrap gap-x-4 gap-y-1 items-center">
          <span className="font-semibold">Correction on new listings</span>
          {all.pairs >= pe.min_pairs
            ? <span className="text-accent">applied: listing reads are shifted by the bias and their odds spread over the rest</span>
            : <span className="text-muted">not applied yet: {all.pairs} of {pe.min_pairs} counted pairs</span>}
          <span className="text-muted">{all.total_pairs ?? all.pairs} pairs · {all.unreviewed ?? 0} with an outline still to accept · {all.held_out ?? 0} held out as gross misses</span>
          {nextUnreviewed && <Link to={`/pairs/${nextUnreviewed}`} className="ml-auto rounded bg-accent/10 text-accent px-2 py-0.5 hover:bg-accent/5">Practice: next unreviewed pair →</Link>}
        </div>
      )}

      <div className="flex flex-wrap gap-2 text-xs items-center">
        <select value={source} onChange={(e) => setSource(e.target.value)} className="bg-surface border border-border rounded px-1 py-0.5">
          <option value="">all sellers</option>
          {d?.sources.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
        <select value={ptype} onChange={(e) => setPtype(e.target.value)} className="bg-surface border border-border rounded px-1 py-0.5">
          <option value="">all photo types</option>
          {PHOTO_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        {(["", "no", "yes"] as const).map((v) => (
          <button key={v} onClick={() => setReviewed(v)} className={`rounded px-2 py-0.5 border ${reviewed === v ? "border-accent text-accent" : "border-border text-muted hover:text-accent"}`}>
            {v === "" ? "all" : v === "no" ? "not reviewed" : "reviewed"}
          </button>
        ))}
        {d && <span className="text-muted">{d.pairs.length} of {d.total} pairs</span>}
      </div>

      {!d ? <div className="text-xs text-muted">loading…</div> : !s?.n ? (
        <div className="text-xs text-muted">No compared pairs here yet.</div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="text-xs w-full">
              <thead className="text-muted text-[10px]"><tr>
                <th className="text-left py-1">read</th><th className="text-right">pairs</th>
                {AXES.map(([k, l]) => <th key={k} className="text-right px-2" title="bias ± SD (points off 50/50, listing − scan)">{l}</th>)}
              </tr></thead>
              <tbody>
                {([["Final listing read", s.axes], ["Your first read", s.first_read], ["Engine's read", s.auto]] as const).map(([l, ax]) => (
                  <tr key={l} className="border-t border-border">
                    <td className="py-1">{l}</td>
                    <td className="text-right font-mono">{ax ? (Object.values(ax)[0]?.n ?? 0) : 0}</td>
                    {AXES.map(([k]) => <td key={k} className="text-right px-2"><Stat s={ax?.[k]} /></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="text-[10px] text-muted mt-1">
              PSA 10 odds from the listing vs the scan: <Stat s={s.psa10_error} /> points
              {s.psa10_error && s.psa10_error.bias > 0 ? " (the listing promised more than the card had)" : ""}.
              First read: the first outline a person placed on the listing; engine: the automatic outline.
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap gap-1 text-xs">
              {BREAKDOWNS.map(([k, l]) => (
                <button key={k} onClick={() => setTab(k)} className={`rounded px-2 py-0.5 border ${tab === k ? "border-accent text-accent" : "border-border text-muted hover:text-accent"}`}>{l}</button>
              ))}
            </div>
            <div className="text-[10px] text-muted">{BREAKDOWNS.find(([k]) => k === tab)?.[2]}</div>
            <div className="overflow-x-auto"><GroupTable groups={(d[tab] as PairGroup[]) ?? []} label={BREAKDOWNS.find(([k]) => k === tab)?.[1] ?? ""} /></div>
          </div>
        </>
      )}

      {d && d.pairs.length > 0 && <PairTable pairs={d.pairs} />}
      {d && <ul className="text-[10px] text-muted list-disc pl-4">{d.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
    </section>
  );
}

function PairTable({ pairs }: { pairs: PairRow[] }) {
  return (
    <div className="space-y-1">
      <div className="text-xs font-semibold">Pairs</div>
      <div className="overflow-x-auto">
        <table className="text-xs w-full">
          <thead className="text-muted text-[10px]"><tr>
            <th className="text-left py-1">scanned</th><th className="text-left">card</th><th className="text-left">seller</th>
            {AXES.map(([k, l]) => <th key={k} className="text-right px-2" title="final read error (your first read, when different)">{l}</th>)}
            <th className="text-right px-2">PSA 10 listing → scan</th><th className="text-left px-2">photo</th><th className="text-left px-2">status</th>
          </tr></thead>
          <tbody>{pairs.map((p) => (
            <tr key={p.scan_copy_id} className="border-t border-border">
              <td className="py-1 text-muted whitespace-nowrap">{new Date(p.scanned_at).toLocaleDateString()}</td>
              <td><Link to={`/pairs/${p.scan_copy_id}`} className="hover:text-accent">{p.card_name} <span className="text-muted">{p.card_number}</span></Link></td>
              <td className="text-muted">{p.source}</td>
              {AXES.map(([k]) => {
                const v = p.error?.[k], f = p.first_error?.[k];
                return (
                  <td key={k} className={`text-right font-mono px-2 ${errTone(v)}`}>
                    {p.error ? sign(v) : "–"}
                    {f != null && v != null && Math.abs(f - v) >= 0.5 && <span className="text-muted text-[10px]"> ({sign(f)})</span>}
                  </td>
                );
              })}
              <td className="text-right font-mono px-2">{p.psa10 ? `${Math.round(p.psa10.listing * 100)}% → ${Math.round(p.psa10.scan * 100)}%` : "–"}</td>
              <td className="px-2 text-muted">{typeLabel(p.photo_type)}{p.photo_type_guessed ? "?" : ""}</td>
              <td className="px-2 text-[10px] whitespace-nowrap">
                {p.held_out ? <span className="text-red-400">held out ({p.held_out.replace("_", " ")})</span>
                  : p.counted ? <span className="text-accent">counted</span>
                  : p.error ? <span className="text-muted">outline to accept</span> : <span className="text-muted">{p.status.replace(/_/g, " ")}</span>}
                {p.reviewed_at && <span className="text-muted"> · reviewed</span>}
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}
