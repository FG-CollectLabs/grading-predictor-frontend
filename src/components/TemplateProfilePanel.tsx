import { useEffect, useState } from "react";
import { api } from "../api";
import type { TemplateVersions } from "../types";
import { profileFromResponse } from "../lib/templateProfile";

// collectibles-hq#169 R24: what the card's template should look like and who checked it. Read
// only. One component for the card page and #226's template view. An older backend without
// the versions route shows "not computed" / "not checked" for everything.
export default function TemplateProfilePanel({ cardId, fallbackStatus }: { cardId: number; fallbackStatus?: string }) {
  const [resp, setResp] = useState<TemplateVersions | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    setResp(undefined);
    api.templateVersions(cardId).then((r) => { if (live) setResp(r); });
    return () => { live = false; };
  }, [cardId]);
  if (resp === undefined) return <section className="text-xs text-muted" aria-label="Template profile">Loading the template profile…</section>;
  const v = profileFromResponse(resp, fallbackStatus);
  return (
    <section id="tpl-profile" aria-label="Template profile" className="bg-surface border border-border rounded-md p-3 text-xs space-y-2">
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <span className="font-semibold">Template profile</span>
        <span>Status: <span id="tpl-profile-status" aria-label="template status">{v.status}</span></span>
        <span id="tpl-profile-version" aria-label="template version and who set it" className="text-muted">{v.versionText}</span>
        <span id="tpl-profile-remeasure" aria-label="copies a change would re-measure">
          Re-measure count: {v.remeasureCount == null ? "unknown" : `${v.remeasureCount} unreviewed copies`}
        </span>
        {resp?.gate_on === false && <span className="text-muted">template gate off</span>}
      </div>
      <div className="grid gap-x-4 gap-y-0.5 sm:grid-cols-2" aria-label="Checkpoints">
        {v.checkpoints.map((c) => (
          <div key={c.key}>{c.label}: <span id={`tpl-checkpoint-${c.key}`} aria-label={c.label}
            className={c.text === "not checked" ? "text-muted" : ""}>{c.text}</span></div>
        ))}
      </div>
      <dl className="grid gap-x-4 gap-y-0.5 grid-cols-[auto_1fr] sm:grid-cols-[auto_1fr_auto_1fr]" aria-label="Profile fields">
        {v.rows.map((r) => (
          <div key={r.key} className="contents">
            <dt className="text-muted">{r.label}</dt>
            <dd id={`tpl-profile-${r.key}`} aria-label={r.label} className={r.text === "not computed" ? "text-muted" : ""}>
              {r.color && <span className="inline-block w-3 h-3 mr-1 align-middle rounded-sm border border-border" style={{ background: r.color }} />}
              {r.text}
            </dd>
          </div>
        ))}
      </dl>
      {v.version?.test?.reason && <div id="tpl-profile-test" aria-label="last test" className="text-amber-300">Last test: {v.version.test.reason}</div>}
      {v.version?.override && <div className="text-amber-300">Activated anyway by {v.version.override.by.replace(/^user:/, "")}: {v.version.override.reason}</div>}
    </section>
  );
}
