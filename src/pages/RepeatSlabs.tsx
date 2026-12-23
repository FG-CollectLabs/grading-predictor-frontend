import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { DuplicateCandidate, DuplicateDryRun, DuplicatePair } from "../types";
import { gradeText } from "./Copies";

// Repeat slabs by back image (collectibles-hq#60 R25, R26, R28). The cert
// finds most repeats; copies without one are compared by their straightened
// back with copies of the same card, grader, grade and label. Matching is off
// until switched on in Settings › Repeat slabs. The dry run shows what it
// would merge and offer now, writing nothing; the candidates are the unsure
// matches it recorded for a person.

export default function RepeatSlabs() {
  const [dry, setDry] = useState<DuplicateDryRun | null>(null);
  const [dryErr, setDryErr] = useState("");
  const [dryBusy, setDryBusy] = useState(false);
  const [cands, setCands] = useState<DuplicateCandidate[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<number | null>(null);

  const loadCands = useCallback(() => {
    api.duplicateCandidates("open").then((r) => setCands(r.candidates)).catch((e: unknown) => setErr(String(e)));
  }, []);
  useEffect(loadCands, [loadCands]);

  const runDry = () => {
    setDryBusy(true);
    setDryErr("");
    api.duplicateDryRun().then(setDry).catch((e: unknown) => setDryErr(String(e))).finally(() => setDryBusy(false));
  };

  const decide = async (id: number, decision: "same" | "different") => {
    setBusy(id);
    setErr("");
    try {
      await api.decideDuplicate(id, decision);
      setCands((cs) => cs?.filter((c) => c.id !== id) ?? null);
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="text-muted">
        The same slab listed twice is counted once. The cert proves most repeats on its own. Copies without a cert are compared by their
        back (straightened along the outline), only with copies of the same card, grader, grade and label, never two copies with certs.
        A match is sure only when the back centering agrees too. Settings: <Link to="/settings" className="text-accent hover:underline">Repeat slabs</Link>.
      </div>

      <div className="bg-surface border border-border rounded-md p-3 space-y-2">
        <div className="flex items-center gap-2">
          <span className="font-semibold">Dry run</span>
          <span className="text-muted">what image matching would do now; nothing is written</span>
          <button disabled={dryBusy} onClick={runDry} className="ml-auto border border-accent/40 text-accent rounded px-2 py-1 hover:bg-accent/10 disabled:opacity-40">
            {dryBusy ? "comparing…" : dry ? "run again" : "run the dry run"}
          </button>
        </div>
        {dryErr && <div className="text-red-400">{dryErr}</div>}
        {dry && (
          <>
            <div className="text-muted">
              Image matching is <span className={dry.enabled ? "text-green" : "text-yellow"}>{dry.enabled ? "on" : "off"}</span> ·
              {" "}{dry.hashed.toLocaleString()} backs compared in {dry.groups.toLocaleString()} groups ·
              {" "}{dry.merges.length} would merge · {dry.candidates.length} would go to a person
            </div>
            <PairTable title="Would merge (sure)" pairs={dry.merges} />
            <PairTable title="Would offer to a person (unsure)" pairs={dry.candidates} />
          </>
        )}
      </div>

      <div className="bg-surface border border-border rounded-md p-3 space-y-2">
        <div className="font-semibold">Unsure matches for you {cands && <span className="text-muted font-normal">({cands.length})</span>}</div>
        {err && <div className="text-red-400">{err}</div>}
        {cands && cands.length === 0 && <div className="text-muted">None open.</div>}
        {cands?.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center gap-3 border-t border-border pt-2">
            <BackThumb id={c.copy_id} />
            <BackThumb id={c.other_id} />
            <span>
              <Link to={`/copies/${c.copy_id}`} className="text-accent hover:underline">copy #{c.copy_id}</Link> may be the same slab as{" "}
              <Link to={`/copies/${c.other_id}`} className="text-accent hover:underline">copy #{c.other_id}</Link>
              <span className="text-muted"> · distance {c.distance} of 64</span>
            </span>
            <button disabled={busy === c.id} onClick={() => decide(c.id, "same")}
              className="ml-auto border border-red-400/50 text-red-400 rounded px-2 py-1 hover:bg-red-400/10 disabled:opacity-40"
              title={`mark copy #${c.copy_id} a duplicate of #${c.other_id}`}>Same slab: merge</button>
            <button disabled={busy === c.id} onClick={() => decide(c.id, "different")}
              className="border border-border text-muted rounded px-2 py-1 hover:text-[#e6edf3] disabled:opacity-40">Different slabs</button>
          </div>
        ))}
      </div>
    </div>
  );
}

function PairTable({ title, pairs }: { title: string; pairs: DuplicatePair[] }) {
  if (!pairs.length) return <div className="text-muted">{title}: none.</div>;
  return (
    <div>
      <div className="text-[10px] uppercase tracking-widest text-muted mb-1">{title}</div>
      <table className="w-full">
        <thead className="text-muted text-left">
          <tr><th className="font-normal">card</th><th className="font-normal">grade</th><th className="font-normal">marked a duplicate</th><th className="font-normal">kept</th><th className="font-normal">distance</th></tr>
        </thead>
        <tbody>
          {pairs.map((p) => (
            <tr key={`${p.copy_id}-${p.duplicate_of}`} className="border-t border-border">
              <td><Link to={`/cards/${p.card_id}`} className="hover:text-accent">{p.card_name}</Link></td>
              <td>{gradeText({ grader: p.grader, grade: p.grade, grade_label: (p.grade_label || null) as never })}</td>
              <td><Link to={`/copies/${p.copy_id}`} className="text-accent hover:underline">#{p.copy_id}</Link></td>
              <td><Link to={`/copies/${p.duplicate_of}`} className="text-accent hover:underline">#{p.duplicate_of}</Link></td>
              <td className="font-mono">{p.distance}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// the back's inspection sheet (corners and edges cut along its outline), to compare wear
function BackThumb({ id }: { id: number }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let live = true;
    api.authImage(api.inspectUrl(id, "back", "dup")).then((u) => live && setUrl(u), () => {});
    return () => { live = false; };
  }, [id]);
  return url ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={`copy ${id} back sheet`} className="h-16 rounded border border-border" /></a> : <span className="text-muted">#{id}</span>;
}
