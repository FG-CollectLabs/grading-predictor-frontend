import { describe, expect, it } from "vitest";
import { applyResult, makerText } from "./templateApproval";
import type { ApprovalRow } from "../types";

// collectibles-hq#170: helpers the acceptance tests leave open (applyResult's shape, the maker line).

const row = (id: number, extra: Partial<ApprovalRow> = {}) => ({ card_id: id, approved_by_phil: null, ...extra }) as ApprovalRow;

describe("makerText (R4, R19)", () => {
  it.each([
    [{ origin: "ai", origin_source: "version", created: { by: "ai_session:sonnet:s1", at: "", ai: { model: "sonnet", session: "s1" } } }, "AI sonnet (s1)"],
    [{ origin: "ai", origin_source: "ai_mark", created: { by: "user:x", at: "" } }, "AI (marked by the 2026-12-26 correction)"],
    [{ origin: "engine", created: { by: "engine", at: "" } }, "engine"],
    [{ origin: "unknown", created: { by: "user:x", at: "" } }, "unknown"],
  ] as const)("%j", (r, want) => {
    expect(makerText(r as never)).toBe(want);
  });
});

describe("applyResult", () => {
  const cp = { by: "user:p", at: "2026-12-30T00:00:00Z" };
  it("an approval leaves AI-made and live", () => {
    expect(applyResult([row(1), row(2)], 1, "ai_live", { approved_by_phil: cp }).map((r) => r.card_id)).toEqual([2]);
  });
  it("an approval stays in Approved and updates the row", () => {
    const out = applyResult([row(1)], 1, "approved", { approved_by_phil: cp });
    expect(out[0].approved_by_phil).toEqual(cp);
  });
  it("a reject (no change) removes the row; other rows untouched", () => {
    expect(applyResult([row(1), row(2)], 2, "failed", null).map((r) => r.card_id)).toEqual([1]);
  });
});
