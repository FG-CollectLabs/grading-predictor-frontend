// collectibles-hq#265: the copy page's template status line, shown after "Confirm AI lines" while a
// side has AI lines. It reads the card's template as it is now (template-relearn › template_status)
// and starts nothing. Plain functions, tested in templateStatus.test.ts.
import type { CenteringMeasurement, TemplateStatusInfo } from "../types";

export type TemplateLineState = "building" | "ready" | "active" | "failed" | "unconfirmed" | "no_template" | "back_side";

export interface TemplateLine {
  state: TemplateLineState;
  text: string;
}

const BUILDING: TemplateLine = { state: "building", text: "Template draft is being made." };

/** The line for a side, or null when there's nothing to go by (older backend, failed read, unknown status). */
export function templateStatusLine(
  side: "front" | "back",
  status: TemplateStatusInfo | null | undefined,
  frontUnconfirmed: boolean,
): TemplateLine | null {
  if (!status || typeof status.status !== "string") return null;
  const known = ["none", "pending", "draft", "active", "failed"];
  if (!known.includes(status.status)) return null;
  if (side === "back") return { state: "back_side", text: "No template: templates are made from the front only." };
  switch (status.status) {
    case "pending":
      return BUILDING;
    case "draft":
      return { state: "ready", text: "Template draft is ready." };
    case "active":
      return { state: "active", text: "The card already has an active template." };
    case "failed": {
      const err = (status.error ?? "").trim();
      return { state: "failed", text: `Template build failed: ${err || "no reason was recorded."}` };
    }
  }
  // no template row
  if (frontUnconfirmed) return { state: "unconfirmed", text: "No template yet: some AI lines on the front are still unconfirmed." };
  if (status.learn_due) return BUILDING;
  return { state: "no_template", text: "No template: none has been made and no build has started." };
}

/** Activate is offered only on a ready draft, to a person signed in with Google (never an AI session or the admin token). */
export function showActivate(line: TemplateLine | null | undefined, who: { google: boolean; aiSession: boolean }): boolean {
  return line?.state === "ready" && who.google && !who.aiSession;
}

/** The measurement has AI lines, confirmed or not (person_confirmed only ever holds AI lines). */
export function sideHasAILines(m: CenteringMeasurement | null | undefined): boolean {
  if (!m) return false;
  return (m.ai_unconfirmed?.length ?? 0) > 0 || Object.keys(m.person_confirmed ?? {}).length > 0;
}
