import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import AuthImg from "../components/AuthImg";
import { useAuth } from "../lib/auth";
import type { PairDetail, PhotoType, SideRead } from "../types";
import { PHOTO_TYPES, errTone, sign } from "./ListingVsScan";

// One listing↔scan pair: both sides flattened from their outlines at the same
// scale (yellow = inner border, red = the card's centre), every listing read
// (engine, your first, final) against the scan, the photo's geometry and
// flags, and the review (note, photo type, reviewed).

const who = (r: SideRead) => (r.placed_by === "auto" ? "engine" : r.placed_by.replace(/^user:/, ""));

export default function PairView() {
  const { id } = useParams();
  const nav = useNavigate();
  const { session } = useAuth();
  const [d, setD] = useState<PairDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pick, setPick] = useState<Record<string, number | undefined>>({});
  const [note, setNote] = useState("");
  const [ptype, setPtype] = useState<PhotoType | "">("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setD(null); setErr(null); setPick({});
    api.getPair(Number(id)).then((x) => { setD(x); setNote(x.pair.note ?? ""); setPtype(x.pair.photo_type_guessed ? "" : x.pair.photo_type); })
      .catch((e: unknown) => setErr(String(e)));
  }, [id]);
  if (err) return <div className="text-xs text-red-400">{err}</div>;
  if (!d) return <div className="text-xs text-muted">loading…</div>;
  const p = d.pair;
  const reviewer = session?.email?.split("@")[0] ?? "";

  async function save(reviewed?: boolean) {
    setBusy(true);
    try {
      await api.putPairReview(p.scan_copy_id, { reviewed, note, photo_type: ptype, reviewer });
      if (reviewed && d?.next_unreviewed) nav(`/pairs/${d.next_unreviewed}`);
      else setD(await api.getPair(p.scan_copy_id));
    } catch (e) { setErr(String(e)); } finally { setBusy(false); }
  }

  return (
    <section className="space-y-4 max-w-6xl">
      <div className="flex flex-wrap items-end gap-2">
        <div>
          <div className="text-xs text-muted"><Link to="/grader-analytics/listing-vs-scan" className="hover:text-accent">listing vs scan</Link> / pair</div>
          <h1 className="text-base font-semibold mt-1">{p.card_name} <span className="text-muted">{p.card_number}</span></h1>
          <div className="text-xs text-muted">
            {p.source} · scanned {new Date(p.scanned_at).toLocaleDateString()} ·{" "}
            <Link to={`/copies/${p.listing_copy_id}`} className="hover:text-accent">listing #{p.listing_copy_id}</Link> ·{" "}
            <Link to={`/copies/${p.scan_copy_id}`} className="hover:text-accent">scan #{p.scan_copy_id}</Link>
            {p.outcome && <> · graded {p.outcome.grader} {p.outcome.grade}</>}
          </div>
        </div>
        <div className="ml-auto flex gap-2 text-xs">
          {d.newer && <Link to={`/pairs/${d.newer}`} className="text-muted hover:text-accent">← newer</Link>}
          {d.older && <Link to={`/pairs/${d.older}`} className="text-muted hover:text-accent">older →</Link>}
          {d.next_unreviewed && <Link to={`/pairs/${d.next_unreviewed}`} className="text-accent">next unreviewed →</Link>}
        </div>
      </div>

      <div className="flex flex-wrap gap-3 text-xs">
        {p.psa10 && (
          <span>PSA 10 odds: listing <b>{Math.round(p.psa10.listing * 100)}%</b> → scan <b>{Math.round(p.psa10.scan * 100)}%</b>
            <span className={Math.abs(p.psa10.error) >= 0.1 ? "text-red-400" : Math.abs(p.psa10.error) >= 0.03 ? "text-yellow" : "text-muted"}> ({sign(p.psa10.error * 100)} pts)</span></span>
        )}
        {p.held_out && <span className="text-red-400">held out of the correction: {p.held_out.replace("_", " ")} is a gross miss. Check the listing outline.</span>}
        {!p.held_out && <span className="text-muted">{p.counted ? "counted in the listing-photo correction" : "not counted yet: an outline still needs accepting"}</span>}
      </div>

      {(["front", "back"] as const).map((side) => {
        const reads = p.reads?.[side] ?? [];
        const g = p.geom?.[side];
        const cur = pick[side];
        return (
          <div key={side} className="rounded border border-border p-3 space-y-2">
            <div className="text-xs font-semibold capitalize">{side}</div>
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_minmax(14rem,1fr)]">
              <figure className="space-y-1">
                <Link to={`/copies/${p.listing_copy_id}`} title="open the listing's pre-grader entry (outline editor, photos, odds)">
                  <AuthImg src={api.rectifiedUrl(p.listing_copy_id, side, cur)} alt={`listing ${side}, flattened`} className="w-full aspect-[63/88] rounded border border-border bg-bg hover:border-accent" fallback="no listing outline for this side" />
                </Link>
                <figcaption className="text-[10px] text-muted flex justify-between gap-2">
                  <span>listing photo, flattened from {cur ? "the selected read" : "the final read"}</span>
                  <Link to={`/copies/${p.listing_copy_id}`} className="text-accent hover:underline whitespace-nowrap">pre-grader entry →</Link>
                </figcaption>
              </figure>
              <figure className="space-y-1">
                <Link to={`/copies/${p.scan_copy_id}`} title="open the scan's pre-grader entry">
                  <AuthImg src={api.rectifiedUrl(p.scan_copy_id, side)} alt={`scan ${side}, flattened`} className="w-full aspect-[63/88] rounded border border-border bg-bg hover:border-accent"
                    fallback={session ? "no scan outline for this side" : "sign in to see the scan (in-hand scans are private)"} />
                </Link>
                <figcaption className="text-[10px] text-muted flex justify-between gap-2">
                  <span>in-hand scan (the truth)</span>
                  <Link to={`/copies/${p.scan_copy_id}`} className="text-accent hover:underline whitespace-nowrap">pre-grader entry →</Link>
                </figcaption>
              </figure>
              <div className="space-y-2 text-xs">
                <table className="w-full">
                  <thead className="text-muted text-[10px]"><tr><th className="text-left">read</th><th className="text-right">L/R</th><th className="text-right">T/B</th></tr></thead>
                  <tbody>
                    {reads.map((r) => (
                      <tr key={r.measurement_id} className={`border-t border-border cursor-pointer ${cur === r.measurement_id ? "text-accent" : ""}`}
                        onClick={() => setPick((m) => ({ ...m, [side]: m[side] === r.measurement_id ? undefined : r.measurement_id }))}
                        title="show this read's outline on the listing photo">
                        <td className="py-0.5">{who(r)} <span className="text-muted text-[10px]">{r.status}</span></td>
                        <td className="text-right font-mono">{r.lr.toFixed(1)}</td>
                        <td className="text-right font-mono">{r.tb.toFixed(1)}</td>
                      </tr>
                    ))}
                    <tr className="border-t border-border">
                      <td className="py-0.5 font-semibold">scan</td>
                      <td className="text-right font-mono">{p.scan?.[`${side}_lr` as const]?.toFixed(1) ?? "–"}</td>
                      <td className="text-right font-mono">{p.scan?.[`${side}_tb` as const]?.toFixed(1) ?? "–"}</td>
                    </tr>
                    <tr className="border-t border-border">
                      <td className="py-0.5">error (final)</td>
                      {(["lr", "tb"] as const).map((a) => {
                        const v = p.error?.[`${side}_${a}` as const];
                        return <td key={a} className={`text-right font-mono ${errTone(v)}`}>{sign(v)}</td>;
                      })}
                    </tr>
                  </tbody>
                </table>
                <div className="text-[10px] text-muted">Points off 50/50. Click a read to draw it on the listing photo.</div>
                {g && (
                  <div className="text-[10px] text-muted space-y-0.5">
                    <div>resolution {g.res_px_per_mm.toFixed(1)} px/mm{g.res_px_per_mm < 8 ? " (low)" : ""}</div>
                    <div>camera tilt: top/bottom {sign(g.keystone_tb)}% · left/right {sign(g.keystone_lr)}%</div>
                    <div>shape vs 63×88: listing {sign(g.aspect_err)}%{p.scan_geom?.[side] ? ` · scan ${sign(p.scan_geom[side]!.aspect_err)}%` : ""}</div>
                    {p.shape_gap?.[side] != null && (
                      <div className={Math.abs(p.shape_gap[side]) >= 1 ? "text-yellow" : ""}>
                        listing outline {p.shape_gap[side] > 0 ? "taller" : "shorter"} than the scan's by {Math.abs(p.shape_gap[side]).toFixed(1)}%
                        {p.shape_gap[side] >= 1 ? ": the photo is probably stretched (check the card edge on the photo; if the outline sits on it, the outline is fine and this photo source just reads off). Re-outline only if sleeve or shadow is inside the outline." : ""}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}

      {!!p.flags?.length && (
        <div className="text-xs"><span className="text-muted">Listing photo flags and review tags: </span>{p.flags.map((f) => f.replace(/_/g, " ")).join(", ")}</div>
      )}

      <div className="rounded border border-border p-3 space-y-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">Review</span>
          <Link to={`/copies/${p.listing_copy_id}`} className="rounded border border-accent/50 text-accent px-2 py-0.5 hover:bg-accent/10"
            title="Opens the listing copy's outline editor. A correction is saved as a new read; your first read stays in the history above.">
            Re-outline the listing →
          </Link>
          <label className="flex items-center gap-1 text-muted">photo
            <select value={ptype} onChange={(e) => setPtype(e.target.value as PhotoType | "")} className="bg-surface border border-border rounded px-1 py-0.5">
              <option value="">{p.photo_type_guessed ? `guess: ${PHOTO_TYPES.find(([k]) => k === p.photo_type)?.[1]}` : "not set"}</option>
              {PHOTO_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          {p.reviewed_at && <span className="text-muted">reviewed {new Date(p.reviewed_at).toLocaleDateString()}{p.reviewed_by ? ` by ${p.reviewed_by.replace(/^user:/, "")}` : ""}</span>}
        </div>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={2000}
          placeholder="What misled the read? (glare on the bottom border, photo tilted, sleeve edge taken for the card edge…)"
          className="w-full bg-surface border border-border rounded p-1.5" />
        <div className="flex gap-2">
          <button disabled={busy} onClick={() => save(true)} className="rounded bg-accent text-bg px-3 py-1 disabled:opacity-50">
            {d.next_unreviewed ? "Mark reviewed → next" : "Mark reviewed"}
          </button>
          <button disabled={busy} onClick={() => save()} className="rounded border border-border px-3 py-1 text-muted hover:text-accent disabled:opacity-50">Save note</button>
          {p.reviewed_at && <button disabled={busy} onClick={() => save(false)} className="text-muted hover:text-accent">mark not reviewed</button>}
        </div>
      </div>
    </section>
  );
}
