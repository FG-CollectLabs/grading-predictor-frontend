import { describe, expect, it } from "vitest";
import { templateCountQuery } from "../api";
import type { TemplateVersions } from "../types";
import {
  NOT_CHECKED,
  NOT_COMPUTED,
  PROFILE_FIELDS,
  checkpointText,
  fieldText,
  profileFromResponse,
  remeasureConfirmText,
  shownVersion,
  swatch,
} from "./templateProfile";

// collectibles-hq#169 R24: the read-only profile view, and an older backend without the fields.

describe("fieldText", () => {
  it.each([
    ["gap_left", { value: 3.104, state: "computed" }, "3.10 mm"],
    ["ties", { value: ["left=right", "top=sides"], state: "computed" }, "left=right, top=sides"],
    ["ties", { value: [], state: "computed" }, "none hold"],
    ["border_color_top", { value: { hex: "#ffcc00", tol: 4.2 }, state: "computed" }, "#ffcc00 (± ΔE 4.2)"],
    ["type", { value: "printed_border", state: "computed" }, "printed border"],
    ["contrast_left", { value: "no_color", state: "computed" }, "no colour difference"],
    ["texture", { value: "holo", state: "set", by: "user:phil@x" }, "holo (set by user:phil@x)"],
    ["family", { value: 12, state: "computed" }, "family 12"],
    ["texture", { value: null, state: "not_computed" }, NOT_COMPUTED],
    ["texture", { value: "plain", state: "not_computed" }, NOT_COMPUTED],
    ["gap_top", undefined, NOT_COMPUTED],
    ["gap_top", null, NOT_COMPUTED],
  ] as const)("%s %j -> %s", (key, f, want) => {
    expect(fieldText(key, f as never)).toBe(want);
  });
});

describe("checkpointText", () => {
  it.each([
    [null, NOT_CHECKED],
    [undefined, NOT_CHECKED],
    [{ by: "user:phil@x", at: "2026-12-28T10:11:12Z" }, "phil@x, 2026-12-28 10:11"],
    [{ by: "ai_session:sonnet:s1", at: "2026-12-28T10:11:12Z", ai: { model: "sonnet", session: "s1" } }, "AI session sonnet · s1, 2026-12-28 10:11"],
  ] as const)("%j -> %s", (c, want) => {
    expect(checkpointText(c as never)).toBe(want);
  });
});

describe("profileFromResponse", () => {
  it("an older backend (no versions route) shows every field not computed and every checkpoint not checked", () => {
    const v = profileFromResponse(null, "active");
    expect(v.status).toBe("active");
    expect(v.rows).toHaveLength(PROFILE_FIELDS.length);
    expect(v.rows.every((r) => r.text === NOT_COMPUTED && r.color === null)).toBe(true);
    expect(v.checkpoints.map((c) => c.text)).toEqual([NOT_CHECKED, NOT_CHECKED, NOT_CHECKED, NOT_CHECKED]);
    expect(v.remeasureCount).toBeNull();
    expect(v.versionText).toBe("no version");
  });

  it("no template: none", () => {
    expect(profileFromResponse({ card_id: 1, status: "none", versions: [] }).status).toBe("no template");
  });

  it("shows the live version, its checkpoints apart, and the re-measure count", () => {
    const r: TemplateVersions = {
      card_id: 5, status: "proposed", versions_stored: true, remeasure_count: 12,
      versions: [
        { version: 3, change: "learn", status: "proposed", profile: {} },
        {
          version: 2, change: "build", status: "active", live: true,
          profile: { gap_left: { value: 3, state: "computed" }, border_color_left: { value: { hex: "#112233", tol: 2 }, state: "computed" } },
          checkpoints: {
            created: { by: "engine", at: "2026-12-01T00:00:00Z", origin: "engine" },
            auto_checks_passed: { by: "engine", at: "2026-12-02T00:00:00Z" },
            ai_validated: { by: "ai_session:sonnet:s1", at: "2026-12-03T00:00:00Z", ai: { model: "sonnet", session: "s1" } },
            approved_by_phil: null,
          },
        },
      ],
    };
    expect(shownVersion(r)?.version).toBe(2);
    const v = profileFromResponse(r);
    expect(v.status).toBe("proposed");
    expect(v.remeasureCount).toBe(12);
    expect(v.rows.find((x) => x.key === "gap_left")?.text).toBe("3.00 mm");
    expect(v.rows.find((x) => x.key === "border_color_left")?.color).toBe("#112233");
    expect(v.rows.find((x) => x.key === "texture")?.text).toBe(NOT_COMPUTED);
    const cp = Object.fromEntries(v.checkpoints.map((c) => [c.key, c.text]));
    expect(cp.ai_validated).toContain("AI session sonnet");
    expect(cp.approved_by_phil).toBe(NOT_CHECKED); // active and AI-validated never means approved
    expect(v.versionText).toBe("version 2, set by engine");
  });

  it("a partial version (missing profile and checkpoints) still renders", () => {
    const v = profileFromResponse({ card_id: 1, status: "active", versions: [{ version: 1, change: "backfill", status: "active" }] });
    expect(v.rows.every((r) => r.text === NOT_COMPUTED)).toBe(true);
    expect(v.checkpoints.every((c) => c.text === NOT_CHECKED)).toBe(true);
  });
});

describe("swatch", () => {
  it.each([
    [{ value: { hex: "#aabbcc" }, state: "computed" }, "#aabbcc"],
    [{ value: { hex: "red" }, state: "computed" }, null],
    [{ value: null, state: "not_computed" }, null],
    [undefined, null],
  ] as const)("%j -> %s", (f, want) => {
    expect(swatch(f as never)).toBe(want);
  });
});

describe("re-measure count (R21)", () => {
  it.each([
    [{ dry_run: true }, "dry_run=1"],
    [{ confirm_count: 0 }, "confirm_count=0"],
    [{}, ""],
  ] as const)("templateCountQuery(%j) -> %s", (b, want) => {
    expect(templateCountQuery(b)).toBe(want);
  });
  it("says how many copies are measured again", () => {
    expect(remeasureConfirmText("Activate", 3)).toContain("3 unreviewed copies are measured again");
    expect(remeasureConfirmText("Retire", 1)).toContain("1 unreviewed copy is");
    expect(remeasureConfirmText("Retire", 0)).toContain("no unreviewed copies");
  });
});
