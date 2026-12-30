import { describe, expect, it } from "vitest";
import { sideHasAILines, showActivate, templateStatusLine } from "./templateStatus";
import type { CenteringMeasurement } from "../types";

// collectibles-hq#265 R1-R6: the copy page's template status line.
// Contract (spec): templateStatusLine(side, status, frontUnconfirmed) -> {state, text} | null;
// showActivate(line, {google, aiSession}) -> boolean; sideHasAILines(measurement) -> boolean.

describe("templateStatusLine (R3, R6)", () => {
  it.each([
    ["R3a pending", "front", { status: "pending" }, false, "building", "Template draft is being made."],
    ["R3b draft", "front", { status: "draft" }, false, "ready", "Template draft is ready."],
    ["R3c active", "front", { status: "active" }, false, "active", "The card already has an active template."],
    ["R3d failed with error", "front", { status: "failed", error: "no corners found" }, false, "failed", "Template build failed: no corners found"],
    ["R3d failed null error", "front", { status: "failed", error: null }, false, "failed", "Template build failed: no reason was recorded."],
    ["R3d failed no error field", "front", { status: "failed" }, false, "failed", "Template build failed: no reason was recorded."],
    ["R3e none, unconfirmed", "front", { status: "none" }, true, "unconfirmed", "No template yet: some AI lines on the front are still unconfirmed."],
    ["R3e none, learn due", "front", { status: "none", learn_due: true }, false, "building", "Template draft is being made."],
    ["R3e none, nothing started", "front", { status: "none" }, false, "no_template", "No template: none has been made and no build has started."],
    ["R3e back side", "back", { status: "none" }, false, "back_side", "No template: templates are made from the front only."],
    ["R3e back side wins over draft", "back", { status: "draft" }, false, "back_side", "No template: templates are made from the front only."],
    ["existing draft wins over unconfirmed", "front", { status: "draft" }, true, "ready", "Template draft is ready."],
    ["existing active wins over unconfirmed", "front", { status: "active" }, true, "active", "The card already has an active template."],
  ] as const)("%s", (_n, side, status, unconf, state, text) => {
    expect(templateStatusLine(side, status, unconf)).toEqual({ state, text });
  });

  it.each([
    ["undefined (older backend)", undefined],
    ["null (failed read)", null],
    ["unknown status", { status: "weird" }],
  ])("R6 shows no line: %s", (_n, status) => {
    expect(templateStatusLine("front", status as never, false)).toBeNull();
  });
});

describe("showActivate (R4, R5)", () => {
  const line = (state: string) => ({ state, text: "x" }) as never;
  it.each([
    ["Google, no AI session, ready", "ready", { google: true, aiSession: false }, true],
    ["AI session, ready", "ready", { google: false, aiSession: true }, false],
    ["AI session even with Google, ready", "ready", { google: true, aiSession: true }, false],
    ["admin token only, ready", "ready", { google: false, aiSession: false }, false],
    ["Google, building", "building", { google: true, aiSession: false }, false],
    ["Google, active", "active", { google: true, aiSession: false }, false],
    ["Google, failed", "failed", { google: true, aiSession: false }, false],
    ["Google, unconfirmed", "unconfirmed", { google: true, aiSession: false }, false],
    ["Google, no_template", "no_template", { google: true, aiSession: false }, false],
    ["Google, back_side", "back_side", { google: true, aiSession: false }, false],
  ])("%s", (_n, state, who, want) => {
    expect(showActivate(line(state), who)).toBe(want);
  });
  it("no line, no button", () => {
    expect(showActivate(null, { google: true, aiSession: false })).toBe(false);
  });
});

describe("sideHasAILines (R1, R2)", () => {
  const m = (extra: Partial<CenteringMeasurement>) => ({ id: 1, side: "front", ...extra }) as CenteringMeasurement;
  it.each([
    ["unconfirmed only", m({ ai_unconfirmed: ["left"] }), true],
    ["confirmed only", m({ ai_unconfirmed: [], person_confirmed: { left: { by: "p", at: "t" } } }), true],
    ["both", m({ ai_unconfirmed: ["top"], person_confirmed: { left: { by: "p", at: "t" } } }), true],
    ["neither", m({ ai_unconfirmed: [], person_confirmed: {} }), false],
    ["fields absent (older backend)", m({}), false],
    ["null", null, false],
    ["undefined", undefined, false],
  ])("%s", (_n, meas, want) => {
    expect(sideHasAILines(meas)).toBe(want);
  });
});
