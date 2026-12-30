import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../api";
import type { FamilyDryRun, OffFamilyResp } from "../types";
import { TemplatesNav } from "./TemplatesHome";
import {
  canSaveFamily, dryRunMissing, familyReadError, familySaveError, fitText, missingText, mm, mmDiff,
  rowStateText, saveConfirmText, type DryRunForm,
} from "../lib/families";

// collectibles-hq#291: templates off their layout family's frame size, and the layout family dry
// run (with Save as proposed family). Reads only, except the confirmed Save.

const GAMES = [["pokemon", "Pokémon"], ["riftbound", "Riftbound"]] as const;

function errParts(e: unknown): { status?: number; code?: string; message: string } {
  if (e instanceof ApiError) {
    return { status: e.status, code: (e.body as { error?: string } | null)?.error, message: e.message };
  }
  return { message: e instanceof Error ? e.message : String(e) };
}

function CardCell({ id, name, number, extra }: { id: number; name?: string | null; number?: string | null; extra: (string | null | undefined)[] }) {
  const sub = [number ? `#${number}` : null, ...extra].filter(Boolean).join(" · ");
  return (
    <td className="py-1 pr-2">
      <Link to={`/templates/view/${id}`} className="hover:text-accent">{name || `card ${id}`}</Link>
      {sub && <div className="text-[10px] text-muted">{sub}</div>}
    </td>
  );
}

function OffFamily() {
  const [game, setGame] = useState<string>("pokemon");
  const [setText, setSetText] = useState("");
  const [set, setSet] = useState("");
  const [all, setAll] = useState(false);
  const [data, setData] = useState<OffFamilyResp | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    setData(null); setErr(null);
    api.offFamilyTemplates({ game, set, all })
      .then((r) => { if (!ignore) setData(r); })
      .catch((e) => { if (!ignore) { const p = errParts(e); setErr(familyReadError(p.status, p.message)); } });
    return () => { ignore = true; };
  }, [game, set, all]);

  const tol = data?.tolerance_mm;
  const rows = data?.rows ?? [];
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold">Off-family templates</h2>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {GAMES.map(([g, l]) => (
          <button key={g} onClick={() => setGame(g)} aria-pressed={game === g}
            className={`rounded px-2 py-0.5 ${game === g ? "bg-accent text-bg font-semibold" : "border border-border hover:text-accent"}`}>{l}</button>
        ))}
        <form onSubmit={(e) => { e.preventDefault(); setSet(setText.trim()); }} className="flex items-center gap-1">
          <input value={setText} onChange={(e) => setSetText(e.target.value)} placeholder="set (optional)" aria-label="set filter"
            className="rounded border border-border bg-surface px-2 py-0.5" />
          <button type="submit" className="rounded border border-border px-2 py-0.5 hover:text-accent">Apply</button>
        </form>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> show all templates
        </label>
      </div>
      <p className="text-[11px] text-muted max-w-4xl">
        {all
          ? `All active border templates with a family${tol != null ? `; within ±${tol} mm counts as fitting` : ""}.`
          : `Active border templates whose frame total is ${tol != null ? `more than ${tol} mm ` : ""}off their family's, worst first, plus ones not computed or with too few readings.`}
      </p>
      {err ? <div className="text-red-400 text-xs break-all">{err}</div>
        : !data ? <div className="text-xs text-muted">loading…</div>
        : data.versions_stored === false ? <div className="text-xs text-muted">{data.message ?? "Families have no expected gaps yet."}</div>
        : rows.length === 0 ? <div className="text-xs text-muted">No templates are off their family</div>
        : (
          <div className="overflow-x-auto">
            <table className="text-xs w-full">
              <thead><tr className="text-muted text-left border-b border-border">
                <th>card</th><th>family</th><th>template L+R / T+B</th><th>family L+R / T+B</th><th>difference L+R / T+B</th>
                <th>state</th><th>readings</th><th>reason</th>
              </tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={`${r.card_id}-${r.family_id}`} className="border-b border-[#1c2128] align-top">
                  <CardCell id={r.card_id} name={r.card_name} number={r.card_number} extra={[r.set_name, r.rarity]} />
                  <td className="pr-2">{r.family_name}{r.family_status && <div className="text-[10px] text-muted">{r.family_status}</div>}</td>
                  <td className="font-mono pr-2">{mm(r.template_lr_mm)} / {mm(r.template_tb_mm)}</td>
                  <td className="font-mono pr-2">{mm(r.family_lr_mm)} / {mm(r.family_tb_mm)}</td>
                  <td className="font-mono pr-2">{mmDiff(r.diff_lr_mm)} / {mmDiff(r.diff_tb_mm)}</td>
                  <td className={`pr-2 ${r.state === "off" ? "text-red-400" : r.state === "fits" ? "text-emerald-300" : "text-muted"}`}>{rowStateText(r.state)}</td>
                  <td className="font-mono pr-2">{r.readings ?? "—"}</td>
                  <td className="text-muted">{r.reason}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
    </section>
  );
}

const EMPTY_FORM: DryRunForm = { game: "pokemon", set: "", name: "", rarity: "", cardName: "" };

function DryRun() {
  const [form, setForm] = useState<DryRunForm>(EMPTY_FORM);
  const [missing, setMissing] = useState("");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<FamilyDryRun | null>(null);
  const [runErr, setRunErr] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  // a late answer for inputs that have since changed is dropped, so Save always matches the form
  const seq = useRef(0);

  const change = (k: keyof DryRunForm, v: string) => {
    seq.current++;
    setForm((f) => ({ ...f, [k]: v }));
    setResult(null); setSavedId(null); setSaveErr(null); setRunErr(null); setMissing(""); setRunning(false);
  };

  const run = (e: FormEvent) => {
    e.preventDefault();
    const m = dryRunMissing(form);
    setMissing(missingText(m));
    if (m.length) return;
    const my = ++seq.current;
    setRunning(true); setResult(null); setRunErr(null); setSavedId(null); setSaveErr(null);
    api.familyDryRun(form)
      .then((r) => { if (seq.current === my) setResult(r); })
      .catch((err) => { if (seq.current === my) { const p = errParts(err); setRunErr(familyReadError(p.status, p.message)); } })
      .finally(() => { if (seq.current === my) setRunning(false); });
  };

  const save = () => {
    if (!canSaveFamily(result, savedId, sending)) return;
    if (!window.confirm(saveConfirmText(form))) return;
    const my = seq.current;
    setSending(true); setSaveErr(null);
    api.saveFamilyDryRun(form)
      .then((r) => {
        if (seq.current !== my) return;
        if (r.saved && r.family_id != null) setSavedId(r.family_id);
        else setSaveErr("The API didn't say the family was saved.");
      })
      .catch((err) => { if (seq.current === my) { const p = errParts(err); setSaveErr(familySaveError(p.status, p.code, p.message)); } })
      .finally(() => setSending(false));
  };

  const p = result?.proposed;
  const cards = result?.cards ?? [];
  const input = "rounded border border-border bg-surface px-2 py-0.5";
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold">Layout family dry run</h2>
      <p className="text-[11px] text-muted max-w-4xl">
        Proposes a family's gaps from a set's accepted front readings and lists which cards fit. It measures and changes nothing;
        only Save as proposed family stores it, as a proposed family.
      </p>
      <form onSubmit={run} className="flex flex-wrap items-end gap-2 text-xs">
        <label className="flex flex-col gap-0.5">game
          <select value={form.game} onChange={(e) => change("game", e.target.value)} disabled={sending} className={input}>
            {GAMES.map(([g, l]) => <option key={g} value={g}>{l}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-0.5">set *
          <input value={form.set} onChange={(e) => change("set", e.target.value)} disabled={sending} className={input} />
        </label>
        <label className="flex flex-col gap-0.5">family name *
          <input value={form.name} onChange={(e) => change("name", e.target.value)} disabled={sending} className={input} />
        </label>
        <label className="flex flex-col gap-0.5">rarity
          <input value={form.rarity} onChange={(e) => change("rarity", e.target.value)} disabled={sending} className={input} />
        </label>
        <label className="flex flex-col gap-0.5">card name
          <input value={form.cardName} onChange={(e) => change("cardName", e.target.value)} disabled={sending} className={input} />
        </label>
        <button type="submit" disabled={running || sending} className="rounded border border-border px-3 py-1 hover:text-accent disabled:opacity-50">
          {running ? "Running…" : "Run dry run"}
        </button>
      </form>
      {missing && <div className="text-amber-300 text-xs">{missing}</div>}
      {runErr && <div className="text-red-400 text-xs break-all">{runErr}</div>}
      {running && <div className="text-xs text-muted">loading…</div>}
      {result && (
        <div className="space-y-2 text-xs">
          {p ? (
            <div className="rounded border border-border bg-surface p-2 space-y-1 max-w-3xl">
              <div className="font-semibold">Proposed family "{result.name}"</div>
              <div className="font-mono">
                left {mm(p.gaps_mm.left)} · right {mm(p.gaps_mm.right)} · top {mm(p.gaps_mm.top)} · bottom {mm(p.gaps_mm.bottom)}
              </div>
              <div className="font-mono">left+right {mm(p.lr_mm)} · top+bottom {mm(p.tb_mm)}</div>
              <div>ties: {p.ties && p.ties.length ? p.ties.join(", ") : "none"}{p.language ? ` · language: ${p.language}` : ""} · from {p.from_cards} card{p.from_cards === 1 ? "" : "s"}</div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button onClick={save} disabled={!canSaveFamily(result, savedId, sending)}
                  className="rounded bg-accent text-bg font-semibold px-3 py-1 disabled:opacity-50">
                  {sending ? "Saving…" : savedId != null ? "Saved" : "Save as proposed family"}
                </button>
                {savedId != null && <span className="text-emerald-300">Saved proposed family "{result.name}" (id {savedId}).</span>}
                {saveErr && <span className="text-red-400 break-all">{saveErr}</span>}
              </div>
            </div>
          ) : (
            <div className="text-amber-300">{result.reason || "No family proposed."}</div>
          )}
          {cards.length === 0 ? <div className="text-muted">No cards in this set match.</div> : (
            <div className="overflow-x-auto">
              <table className="text-xs w-full">
                <thead><tr className="text-muted text-left border-b border-border">
                  <th>card</th><th>readings</th><th>L+R / T+B</th><th>difference L+R / T+B</th><th>fit</th><th>reason</th>
                </tr></thead>
                <tbody>{cards.map((c) => (
                  <tr key={c.card_id} className="border-b border-[#1c2128] align-top">
                    <CardCell id={c.card_id} name={c.card_name} number={c.card_number} extra={[c.rarity]} />
                    <td className="font-mono pr-2">{c.readings ?? "—"}</td>
                    <td className="font-mono pr-2">{mm(c.lr_mm)} / {mm(c.tb_mm)}</td>
                    <td className="font-mono pr-2">{mmDiff(c.diff_lr_mm)} / {mmDiff(c.diff_tb_mm)}</td>
                    <td className={`pr-2 ${c.fits === true ? "text-emerald-300" : c.fits === false ? "text-red-400" : "text-muted"}`}>{fitText(c.fits)}</td>
                    <td className="text-muted">{c.reason}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default function TemplateFamilies() {
  return (
    <div className="space-y-6">
      <TemplatesNav />
      <OffFamily />
      <DryRun />
    </div>
  );
}
