// AI sessions (collectibles-hq#168): an AI working on the site uses its own token, never Phil's
// admin token or Google sign-in. While a session is on, every request carries only the AI token and
// two label headers; the server saves the work as the AI's whatever the request body says.
// Keep the session in its own browser profile (Settings › AI session explains why).
// Plain functions, tested in aiSession.test.ts.

const KEY = "gp_ai_session";

export interface AISession {
  token: string;
  model: string;
  session: string;
}

export interface AILabel {
  model: string;
  session: string;
}

/** The server's rule (httpx.CleanAILabel): keep A-Z a-z 0-9 space . _ -, trim, 60 at most, empty = "unknown". */
export function cleanLabel(s: string): string {
  const v = (s ?? "").replace(/[^A-Za-z0-9 ._-]/g, "").trim().slice(0, 60).trim();
  return v || "unknown";
}

export function getAISession(): AISession | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Partial<AISession>;
    if (!s || typeof s.token !== "string" || !s.token) return null;
    return { token: s.token, model: cleanLabel(s.model ?? ""), session: cleanLabel(s.session ?? "") };
  } catch {
    return null;
  }
}

export function startAISession(s: AISession): AISession {
  const v = { token: s.token.trim(), model: cleanLabel(s.model), session: cleanLabel(s.session) };
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage blocked */ }
  notify();
  return v;
}

export function endAISession(): void {
  try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
  notify();
}

/** The label headers while a session is on, else none. */
export function aiHeaders(): Record<string, string> {
  const s = getAISession();
  return s ? { "X-AI-Model": s.model, "X-AI-Session": s.session } : {};
}

/** Who saved something, for a list: "AI (model, session)", "Engine", or the person's name.
 * Without `actor` (an older backend), reads `by` as before. */
export function actorText(actor: string | undefined | null, ai: AILabel | undefined | null, by: string | undefined | null): string {
  if (actor === "ai") return `AI (${ai?.model || "unknown"}, ${ai?.session || "unknown"})`;
  if (actor === "engine") return "Engine";
  const raw = (by ?? "").trim();
  const m = /^ai_session:([^:]*):(.*)$/.exec(raw);
  if (m) return `AI (${m[1] || "unknown"}, ${m[2] || "unknown"})`;
  const name = raw.replace(/^(user|admin_app|relabel):/, "");
  if (name === "engine" || name === "auto") return "Engine";
  return name || "someone";
}

// components re-render when a session starts or ends
const listeners = new Set<() => void>();
function notify() { listeners.forEach((l) => l()); }
export function onAISessionChange(l: () => void): () => void {
  listeners.add(l);
  return () => { listeners.delete(l); };
}
