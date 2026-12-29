import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api, ApiError } from "../api";
import GoldenStrips from "../components/GoldenStrips";
import { choiceForKey, isNotAvailable, KEYS, kindRows, nextAfter, type GoldenKeyAction } from "../lib/goldenSet";
import type { GoldenCantSeeItem, GoldenNext, GoldenProgress, GoldenSide } from "../types";

// collectibles-hq#172: look at accepted sides one at a time and confirm the ones whose lines are
// right and visible. Only a confirmed side counts in the golden set the engine is scored on. Confirm,
// can't see, put back and the tag need a Google sign-in; an AI session's lines and proposals show
// here labelled, and never count until a person confirms.

const WHY: Record<string, string> = {
  named: "a named test",
  seen_before: "seen by a person before the golden set: confirm to add it",
  kind: "the kind furthest from its target",
};

export default function GoldenSet() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const [progress, setProgress] = useState<GoldenProgress | null>(null);
  const [side, setSide] = useState<GoldenSide | null>(null);
  const [why, setWhy] = useState<string>("");
  const [empty, setEmpty] = useState(false);
  const [notAvailable, setNotAvailable] = useState(false);
  const [kind, setKind] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [lastCantSee, setLastCantSee] = useState<{ copy_id: number; side: string } | null>(null);
  const [cantSee, setCantSee] = useState<GoldenCantSeeItem[]>([]);

  const fail = useCallback((e: unknown) => {
    if (isNotAvailable(e)) setNotAvailable(true);
    else setMsg({ text: String((e as Error)?.message ?? e), ok: false });
  }, []);

  const loadProgress = useCallback(async () => {
    try {
      const p = await api.goldenProgress();
      if (isNotAvailable(p)) { setNotAvailable(true); return; }
      setProgress(p);
      const l = await api.goldenCantSeeList();
      setCantSee(l.items ?? []);
    } catch (e) { fail(e); }
  }, [fail]);

  const show = useCallback((n: GoldenNext) => {
    if (isNotAvailable(n)) { setNotAvailable(true); return; }
    setSide(n.side);
    setEmpty(!n.side);
    setWhy(n.why ? WHY[n.why] + (n.picked_kind ? ` (${n.picked_kind})` : "") : "");
  }, []);

  const loadNext = useCallback(async (k: string) => {
    try {
      show(await api.goldenNext(k || undefined));
      // the next side has no place in the URL: a reload asks the queue again
      if (search) navigate("/golden-set", { replace: true });
    } catch (e) { fail(e); }
  }, [show, fail, navigate, search]);

  const loadSide = useCallback(async (copyId: number, s: string) => {
    try {
      const r = await api.goldenSide(copyId, s);
      if (isNotAvailable(r)) { setNotAvailable(true); return; }
      setSide(r.side);
      setEmpty(false);
      setWhy("back from the editor: still unconfirmed until you choose");
    } catch (e) {
      if (e instanceof ApiError && e.status === 404 && (e.body as { error?: string })?.error === "not_candidate") {
        setMsg({ text: "That side isn't a candidate any more (photo changed, excluded, or no inner lines). Here's the next one.", ok: false });
        void loadNext(kind);
        return;
      }
      fail(e);
    }
  }, [fail, loadNext, kind]);

  // first load: the side the editor sent us back to (R4), else the queue
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void loadProgress();
    const p = new URLSearchParams(search);
    const copy = Number(p.get("copy"));
    const s = p.get("side");
    if (copy > 0 && (s === "front" || s === "back")) void loadSide(copy, s);
    else void loadNext(kind);
  }, [search, loadProgress, loadSide, loadNext, kind]);

  const act = useCallback(async (a: GoldenKeyAction) => {
    if (!side || busy) return;
    setMsg(null);
    if (a === "fix") {
      if (nextAfter("fix") === "editor") {
        // come back to this very side after the editor (R4)
        navigate(`/golden-set?copy=${side.copy_id}&side=${side.side}`, { replace: true });
        navigate(`/copies/${side.copy_id}?station=${side.side}&queue=golden`);
      }
      return;
    }
    setBusy(true);
    const body = { copy_id: side.copy_id, side: side.side };
    try {
      if (a === "toggle_tag") {
        const has = side.kinds.includes("speckled_holo");
        const r = await api.goldenTag({ ...body, kind: "speckled_holo", remove: has });
        setSide({ ...side, kinds: r.kinds });
        setMsg({ text: has ? "Speckled/holo tag removed." : "Tagged speckled or holo border.", ok: true });
        void loadProgress();
        return;
      }
      if (a === "confirm") {
        const r = await api.goldenConfirm({ ...body, version: side.version });
        setMsg({ text: `Confirmed copy ${side.copy_id} ${side.side}${r.test_share ? " (test share)" : ""}.`, ok: true });
        setLastCantSee(null);
      } else {
        await api.goldenCantSee({ ...body, version: side.version });
        setMsg({ text: `Copy ${side.copy_id} ${side.side} left out: can't see every line.`, ok: true });
        setLastCantSee(body);
      }
      void loadProgress();
      if (nextAfter(a) === "next") await loadNext(kind);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && (e.body as { error?: string })?.error === "stale_version") {
        setMsg({ text: "This side was saved meanwhile: reloaded. Look again before you choose.", ok: false });
        await loadSide(side.copy_id, side.side);
      } else {
        fail(e);
      }
    } finally {
      setBusy(false);
    }
  }, [side, busy, navigate, loadProgress, loadNext, loadSide, kind, fail]);

  const putBack = async (copy_id: number, s: string) => {
    setMsg(null);
    try {
      await api.goldenPutBack({ copy_id, side: s });
      setMsg({ text: `Copy ${copy_id} ${s} is back in the queue.`, ok: true });
      if (lastCantSee?.copy_id === copy_id && lastCantSee.side === s) setLastCantSee(null);
      void loadProgress();
    } catch (e) { fail(e); }
  };

  // R2: keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const a = choiceForKey({ key: e.key, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey, target: e.target as HTMLElement | null });
      if (!a) return;
      e.preventDefault();
      void act(a);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [act]);

  if (notAvailable) {
    return <div className="text-sm text-muted">Golden set not available yet: the backend needs its update (and migration 0054).</div>;
  }

  const rows = kindRows(progress);
  const aiLabel = side?.ai_proposal?.label
    ?? Object.values(side?.edge_review ?? {}).find((m) => m?.actor === "ai")?.ai_label;
  const isAI = !!side && (side.ai_unconfirmed.length > 0 || !!side.ai_proposal);

  return (
    <div className="space-y-4">
      <section className="bg-surface border border-border rounded-md p-4 text-xs space-y-2">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="text-sm font-semibold">Golden set</h1>
          <span>confirmed <b className="text-[#e6edf3]">{progress?.confirmed ?? 0}</b></span>
          <span>test share <b className="text-[#e6edf3]">{progress?.test_share ?? 0}</b></span>
          <span>rest <b className="text-[#e6edf3]">{progress?.rest ?? 0}</b></span>
          <span title="sides a person saw before the golden set existed: offered first">seen, waiting <b className="text-[#e6edf3]">{progress?.seen_waiting ?? 0}</b></span>
          <span>AI proposals waiting <b className="text-[#39d0ff]">{progress?.ai_proposals_waiting ?? 0}</b></span>
          <span>can't see <b className="text-[#e6edf3]">{progress?.cant_see ?? 0}</b></span>
          <label className="ml-auto flex items-center gap-1 text-muted">
            next from
            <select value={kind} onChange={(e) => { setKind(e.target.value); void loadNext(e.target.value); }}
              className="bg-bg border border-border rounded px-1 py-0.5 text-[#e6edf3]">
              <option value="">the kind furthest from target</option>
              {rows.map((r) => <option key={r.kind} value={r.kind}>{r.label}</option>)}
            </select>
          </label>
        </div>
        {rows.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
            {(["front", "back"] as const).map((sd) => (
              <div key={sd} className="space-y-1">
                <div className="text-muted">{sd === "front" ? "Fronts" : "Backs"}</div>
                {rows.filter((r) => r.side === sd).map((r) => (
                  <div key={r.kind} className="flex items-center gap-2">
                    <span className="w-44 truncate">{r.label}</span>
                    <span className="flex-1 h-1.5 bg-bg rounded overflow-hidden">
                      <span className={`block h-full ${r.done ? "bg-green" : "bg-accent"}`} style={{ width: `${r.pct}%` }} />
                    </span>
                    <span className="w-24 text-right tabular-nums">{r.confirmed} / {r.target}</span>
                    <span className="w-28 text-right text-muted tabular-nums" title="test share · sides left to look at">{r.testShare} test · {r.left} left</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
        {progress?.kinds?.some((k) => k.kind === "speckled_holo" && k.confirmed === 0 && !k.candidates_left) && (
          <div className="text-muted">Speckled or holo has no stored signal: it fills as you tag sides (H).</div>
        )}
        {!!progress?.named_tests?.length && (
          <div className="text-muted">
            Named tests: {progress.named_tests.map((n) => `${n.name} ${n.confirmed ? "✓" : n.found ? "waiting" : "not found"}`).join(" · ")}
          </div>
        )}
      </section>

      {msg && <div className={`text-xs ${msg.ok ? "text-green" : "text-red-400"}`} role="status">{msg.text}</div>}
      {lastCantSee && (
        <button onClick={() => void putBack(lastCantSee.copy_id, lastCantSee.side)}
          className="text-xs border border-border rounded px-2 py-0.5 hover:text-accent">Put back in queue</button>
      )}

      {empty && <div className="text-sm text-muted">Nothing left to look at{kind ? " in this kind" : ""}.</div>}

      {side && (
        <section className="bg-surface border border-border rounded-md p-4 space-y-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs">
            <Link to={`/cards/${side.card.id}`} className="text-sm font-semibold hover:text-accent">{side.card.name || `card ${side.card.id}`}</Link>
            <span className="text-muted">{side.card.set_code} #{side.card.number} · {side.card.game} · {side.card.language}</span>
            <Link to={`/copies/${side.copy_id}`} className="hover:text-accent">copy #{side.copy_id}</Link>
            <span className="uppercase">{side.side}</span>
            {side.kinds.map((k) => <span key={k} className="border border-border rounded px-1">{k}</span>)}
            {side.named_test && <span className="border border-accent text-accent rounded px-1">named: {side.named_test}</span>}
            {isAI && <span className="border border-[#39d0ff] text-[#39d0ff] rounded px-1" title="an AI session's lines or proposal: doesn't count until a person confirms">AI proposal{aiLabel ? `: ${aiLabel}` : ""}</span>}
            <span className={side.person_validated ? "text-green" : "text-muted"}>person validated: {side.person_validated ? "yes" : "no"}</span>
            <span className={side.ai_validated ? "text-[#39d0ff]" : "text-muted"}>AI validated: {side.ai_validated ? "yes" : "no"}</span>
            {side.decision && <span className="text-muted">last: {side.decision.decision} by {side.decision.by}</span>}
            {why && <span className="ml-auto text-muted">{why}</span>}
          </div>
          {side.outer_quad && side.inner_mm
            ? <GoldenStrips imagePath={side.image_path} quad={side.outer_quad} inner={side.inner_mm} />
            : <div className="text-xs text-muted">No saved lines on this side.</div>}
          <div className="flex flex-wrap gap-2">
            {KEYS.map((k) => (
              <button key={k.action} disabled={busy} onClick={() => void act(k.action)}
                className={`rounded px-3 py-1.5 text-xs border disabled:opacity-40 ${k.action === "confirm" ? "border-green text-green hover:bg-green/10"
                  : k.action === "cant_see" ? "border-red-400 text-red-400 hover:bg-red-400/10" : "border-border hover:text-accent"}`}>
                {k.action === "toggle_tag" && side.kinds.includes("speckled_holo") ? "Not speckled or holo" : k.label}
                <kbd className="ml-2 text-[10px] text-muted">{k.hint}</kbd>
              </button>
            ))}
          </div>
        </section>
      )}

      {cantSee.length > 0 && (
        <section className="text-xs space-y-1">
          <div className="text-muted">Can't see every line (newest first)</div>
          {cantSee.map((c) => (
            <div key={`${c.copy_id}-${c.side}`} className="flex items-center gap-2">
              <Link to={`/copies/${c.copy_id}`} className="hover:text-accent">copy #{c.copy_id}</Link>
              <span>{c.side}</span>
              <span className="text-muted">{c.card.name} · by {c.by}</span>
              <button onClick={() => void putBack(c.copy_id, c.side)} className="ml-auto border border-border rounded px-2 py-0.5 hover:text-accent">Put back in queue</button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
