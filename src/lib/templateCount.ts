import { ApiError, type TemplateCountBody } from "../api";
import { remeasureConfirmText } from "./templateProfile";

// collectibles-hq#169 R21: a change that re-measures copies asks for the count first (dry run),
// shows it, and sends it back; the backend refuses a count that no longer matches.
// Shared by the templates page and the copy page's status line (collectibles-hq#265).
// Answers the call's result, or null when the person said no.
export async function withCount<T extends { remeasure_count?: number; dry_run?: boolean }>(
  what: string, call: (b: TemplateCountBody) => Promise<T>,
): Promise<T | null> {
  const dry = await call({ dry_run: true });
  const n = dry.remeasure_count ?? 0;
  if (!window.confirm(remeasureConfirmText(what, n))) return null;
  try {
    return await call({ confirm_count: n });
  } catch (e) {
    // the gate is on and the test didn't pass: a person may activate anyway, with a reason (R14)
    if (!(e instanceof ApiError) || (e.body as { error?: string } | null)?.error !== "override_reason_required") throw e;
    const reason = window.prompt("The automatic test didn't pass. Activate anyway? Say why:")?.trim();
    if (!reason) return null;
    return await call({ confirm_count: n, override_reason: reason });
  }
}
