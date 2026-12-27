import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { checkAIToken, cleanToken, setToken } from "../api";
import { signOut } from "../lib/auth";
import { cleanLabel, endAISession, getAISession, onAISessionChange, startAISession, type AISession } from "../lib/aiSession";

// AI sessions (collectibles-hq#168): the AI's work is saved as the AI's because the token says so.
// Run a session in its own browser profile, never one where Phil is signed in.

export function useAISession(): AISession | null {
  const [s, setS] = useState(getAISession);
  useEffect(() => onAISessionChange(() => setS(getAISession())), []);
  return s;
}

function end() {
  endAISession();
  // every page's data is fetched again as whoever is left (nobody, until a person signs in)
  window.location.reload();
}

/** On every page while a session is on. */
export default function AISessionBanner() {
  const s = useAISession();
  if (!s) return null;
  return (
    <div className="bg-yellow/10 border-b border-yellow/40 text-yellow text-xs px-4 py-1 flex items-center gap-3" role="status">
      <span>AI session: {s.model}, {s.session}. Saves are recorded as this AI's; deleting, approving and settings need a person's Google sign-in.</span>
      <button id="ai-session-end-banner" onClick={end} className="ml-auto border border-yellow/50 rounded px-2 py-0.5 hover:bg-yellow/20">End session</button>
    </div>
  );
}

/** Settings › AI session. */
export function AISessionBox() {
  const s = useAISession();
  const [token, setTok] = useState("");
  const [model, setModel] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const start = async () => {
    const t = cleanToken(token);
    if (!t) return;
    setBusy(true);
    setMsg(null);
    const me = await checkAIToken(t, cleanLabel(model), cleanLabel(name));
    if (me === false) { setBusy(false); setMsg("Token rejected: paste the AI session token (not the admin token). Not saved."); return; }
    if (me === null) { setBusy(false); setMsg("Couldn't reach the API to check the token. Not saved; try again."); return; }
    // nothing of a person's stays in this browser: no Google sign-in, no saved admin token
    await signOut().catch(() => undefined);
    setToken("");
    startAISession({ token: t, model, session: name });
    window.location.reload();
  };

  return (
    <div className="mt-2 mb-3 bg-surface border border-border rounded p-2 text-xs space-y-2" id="ai-session">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">AI session</span>
        {s ? <span className="text-yellow">on: {s.model}, {s.session}</span> : <span className="text-muted">off</span>}
        <Link to="/settings/ai-records" className="text-accent hover:underline ml-auto">AI records (mark old saves, confirm)</Link>
      </div>
      <p className="text-muted">
        For an AI working on this site. Use a separate browser profile with no Google sign-in: a session that can reach a
        browser where you're signed in could act as you. While a session is on, every request carries only the AI token, so
        the AI's saves are recorded as its own, and it can't delete, approve, change settings or start AI work.
      </p>
      {s ? (
        <div className="flex flex-wrap items-center gap-2">
          <button id="ai-session-end" onClick={end} className="border border-yellow/50 text-yellow rounded px-2 py-1">End session</button>
          <span className="text-muted">Afterwards, sign in with Google to work as yourself.</span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="ai-token" className="text-muted">Token</label>
          <input id="ai-token" type="password" value={token} onChange={(e) => setTok(e.target.value)} placeholder="paste AI_SESSION_TOKEN"
            className="bg-bg border border-border rounded px-2 py-1 outline-none focus:border-accent w-56" />
          <label htmlFor="ai-model" className="text-muted">Model</label>
          <input id="ai-model" value={model} onChange={(e) => setModel(e.target.value)} placeholder="e.g. sonnet-5" maxLength={60}
            className="bg-bg border border-border rounded px-2 py-1 outline-none focus:border-accent w-32" />
          <label htmlFor="ai-session-name" className="text-muted">Session</label>
          <input id="ai-session-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. run 1" maxLength={60}
            className="bg-bg border border-border rounded px-2 py-1 outline-none focus:border-accent w-32" />
          <button id="ai-session-start" disabled={busy || !token.trim()} onClick={() => void start()}
            className="border border-accent/40 text-accent rounded px-2 py-1 disabled:opacity-40">{busy ? "checking…" : "Start session"}</button>
        </div>
      )}
      {!s && !msg && <span className="text-muted">Signs this browser out of Google and removes its saved admin token.</span>}
      {msg && <div className="text-red-400">{msg}</div>}
    </div>
  );
}
