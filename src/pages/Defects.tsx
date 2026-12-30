import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ApiError, api } from "../api";
import type { DefectCell, DefectStats, DefectTypeRow } from "../types";
import { EXCLUDED_LABEL, SOURCE_LABEL, fmtRange, fmtRate, verdictLabel } from "../lib/defects";

// Defects (backend condition_defects.go, collectibles-hq#175 R16-R20): which
// defects show up more on PSA 9s than on PSA 10s, from the blind condition
// reviews that exist. Counts only. Person, AI session and AI check reviews are
// separate tables, never added together.

const TIERS: [string, string][] = [["all", "All tiers"], ["A", "Tier A"], ["B", "Tier B"], ["C", "Tier C"], ["none", "No tier"]];

const VERDICT_CLS: Record<string, string> = {
  explains_9: "text-green font-semibold", no_difference: "text-muted", too_few: "text-yellow", not_reviewed: "text-muted italic",
};

function Group({ c }: { c: DefectCell }) {
  return (
    <>
      <td className="text-right px-1 font-mono">{c.reviewed}</td>
      <td className="text-right px-1 font-mono">{c.flawed}</td>
      <td className="text-right px-1 font-mono">{fmtRate(c.rate)}</td>
      <td className="text-right px-1 font-mono text-muted">{fmtRange(c.low, c.high)}</td>
      <td className="text-right px-1 font-mono text-muted" title="could be slab / unsure / can't judge / unchecked: never in the rate">
        {c.could_be_slab} / {c.unsure} / {c.cant_judge} / {c.unchecked}
      </td>
    </>
  );
}

const Heads = () => (
  <>
    <th className="text-right px-1">reviewed</th>
    <th className="text-right px-1">with it</th>
    <th className="text-right px-1">rate</th>
    <th className="text-right px-1">95% range</th>
    <th className="text-right px-1" title="could be slab / unsure / can't judge / unchecked: never in the rate">slab / unsure / can't judge / unchecked</th>
  </>
);

function SourceTable({ types, tier }: { types: DefectTypeRow[]; tier: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="text-xs w-full min-w-[900px]">
        <thead className="text-muted text-[10px]">
          <tr>
            <th />
            <th colSpan={5} className="text-center border-b border-border">PSA 9</th>
            <th colSpan={5} className="text-center border-b border-border">PSA 10</th>
            <th />
          </tr>
          <tr>
            <th className="text-left py-1">Defect</th>
            {[0, 1].map((i) => (
              <Heads key={i} />
            ))}
            <th className="text-left px-2">Verdict</th>
          </tr>
        </thead>
        <tbody>
          {types.map((t) => {
            const c = t.by_tier[tier];
            if (!c) return null;
            return (
              <tr key={t.key} className="border-t border-border">
                <td className={`py-1 ${t.parent ? "pl-4 text-muted" : ""}`}>{t.parent ? "↳ " : ""}{t.label}</td>
                <Group c={c.psa9} />
                <Group c={c.psa10} />
                <td className={`px-2 ${VERDICT_CLS[c.verdict] ?? ""}`}>{verdictLabel(c.verdict)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function Defects() {
  const [data, setData] = useState<DefectStats | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tier, setTier] = useState("all");

  useEffect(() => {
    api.getDefects().then(setData).catch((e: unknown) => {
      if (e instanceof ApiError && e.status === 503) setErr("Counting took too long: try again in a few minutes.");
      else if (e instanceof ApiError && e.status === 404) setErr("The backend doesn't have the Defects page yet.");
      else setErr(String(e));
    });
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <Link to="/grader-analytics" className="text-xs text-muted hover:text-accent">← Grader analytics</Link>
        <h1 className="text-lg font-semibold mt-1">Defects: what a 9 has that a 10 doesn't</h1>
        <p className="text-xs text-muted max-w-3xl">
          Per defect type, how many reviewed PSA 9s and PSA 10s have it, with a 95% range. "Explains a 9" only when the 9s' rate is higher
          and the two ranges don't overlap; under 30 reviewed copies in either grade is "too few to tell". Only reviews made blind count,
          and a copy counts once per source (its newest review). Rates count findings on the card only; could be slab, unsure, can't judge
          and unchecked are counted apart and are never in a rate.
        </p>
      </div>
      {err && <div className="text-sm text-red-400">{err}</div>}
      {!data && !err && <div className="text-sm text-muted">Loading…</div>}
      {data && (
        <>
          <div className="bg-surface border border-border rounded p-3 text-xs space-y-1">
            <div>
              <span className="font-semibold">{data.person_full_reviews}</span> person full review{data.person_full_reviews === 1 ? "" : "s"} exist
              ({data.person_full_copies} cop{data.person_full_copies === 1 ? "y" : "ies"}), blind or not. Person numbers are tiny until more are done.
            </div>
            <div className="text-muted">
              Copies counted: {Object.entries(data.sources).map(([k, s]) => `${SOURCE_LABEL[k] ?? k}: ${s.copies}`).join(" · ")}
            </div>
            <div className="text-muted">As of {new Date(data.as_of).toLocaleString()} (refreshed every few minutes).</div>
          </div>
          <div className="flex flex-wrap gap-1">
            {TIERS.map(([k, l]) => (
              <button key={k} onClick={() => setTier(k)}
                className={`text-xs border rounded px-2 py-1 ${tier === k ? "border-accent text-accent" : "border-border text-muted hover:text-[#e6edf3]"}`}>{l}</button>
            ))}
          </div>
          {(["person", "ai_session", "ai_check"] as const).map((s) => data.sources[s] && (
            <section key={s} className="space-y-1">
              <h2 className="text-sm font-semibold">{SOURCE_LABEL[s]}</h2>
              <SourceTable types={data.sources[s].types} tier={tier} />
            </section>
          ))}
          <div className="bg-surface border border-border rounded p-3 text-xs space-y-1">
            <div className="font-semibold">Excluded</div>
            {Object.entries(data.excluded).map(([k, n]) => (
              <div key={k} className="text-muted"><span className="font-mono text-[#e6edf3]">{n}</span> {EXCLUDED_LABEL[k] ?? k}</div>
            ))}
          </div>
          <ul className="text-[11px] text-muted list-disc pl-5">
            {data.notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
        </>
      )}
    </div>
  );
}
