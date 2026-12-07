import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";

// Quick scan: drag a listing photo (TCGplayer, eBay, …) straight from its tab
// onto this page, or paste it, without saving it first. The photos become a
// batch scan (sources marked "photo"): the worker finds each card, outlines it
// and measures its centering, then the batch page shows verdicts and odds and
// a card can be pre-graded from there. A photo dragged out of another tab
// arrives as its address, so the API downloads it (POST /v1/batch-scans/{id}/url).

type Item = { kind: "file"; file: File; label: string } | { kind: "url"; url: string; label: string };
type Row = { label: string; state: "waiting" | "adding" | "added" | "failed"; msg?: string };

const IMAGE_NAME = /\.(jpe?g|png|webp|tiff?)$/i;

/** The biggest candidate in an <img srcset>, else its src. */
function bestSrc(img: HTMLImageElement): string | null {
  const set = img.getAttribute("srcset");
  if (set) {
    let best: [string, number] | null = null;
    for (const part of set.split(",")) {
      const [u, d] = part.trim().split(/\s+/);
      const n = parseFloat(d ?? "1") || 1;
      if (u && (!best || n > best[1])) best = [u, n];
    }
    if (best) return best[0];
  }
  return img.getAttribute("src");
}

/** Full-size versions where a site's address says the size. */
export function fullSize(u: string): string {
  return u.replace(/(i\.ebayimg\.com\/.*\/s-l)\d+(\.\w+)/, "$11600$2");
}

function dataURLFile(u: string, i: number): File | null {
  const m = /^data:(image\/[\w+.-]+);base64,(.*)$/s.exec(u);
  if (!m) return null;
  const bin = atob(m[2]);
  const buf = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) buf[k] = bin.charCodeAt(k);
  return new File([buf], `pasted-${i + 1}.${m[1].split("/")[1].replace("jpeg", "jpg")}`, { type: m[1] });
}

/** What a drop or paste carries: image files first (a copied image, a file
 *  off the desktop), else the dragged image's address (an <img> in the
 *  dragged HTML beats the link around it), else a pasted URL. */
export function itemsFrom(dt: DataTransfer): Item[] {
  const files = Array.from(dt.files).filter((f) => f.type.startsWith("image/") || IMAGE_NAME.test(f.name));
  if (files.length) return files.map((f) => ({ kind: "file", file: f, label: f.name || "pasted image" }));
  const urls: string[] = [];
  const html = dt.getData("text/html");
  const base = (dt.getData("text/uri-list").split(/\r?\n/).find((l) => l && !l.startsWith("#")) || undefined);
  if (html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("img").forEach((img) => {
      const s = bestSrc(img);
      if (!s) return;
      try { urls.push(new URL(s, base).href); } catch { /* not an address */ }
    });
  }
  if (!urls.length) {
    const text = dt.getData("text/uri-list") || dt.getData("text/plain");
    for (const l of text.split(/\r?\n/)) {
      const t = l.trim();
      if (/^(https?:|data:image\/)/.test(t)) urls.push(t);
    }
  }
  const out: Item[] = [];
  for (const [i, u] of [...new Set(urls)].entries()) {
    if (u.startsWith("data:")) {
      const f = dataURLFile(u, i);
      if (f) out.push({ kind: "file", file: f, label: f.name });
    } else {
      const full = fullSize(u);
      out.push({ kind: "url", url: full, label: full });
    }
  }
  return out;
}

export default function QuickScan() {
  const nav = useNavigate();
  const [over, setOver] = useState(false);
  const [side, setSide] = useState("auto");
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [typed, setTyped] = useState("");

  const run = useCallback(async (items: Item[]) => {
    if (busy) return;
    if (!items.length) {
      setErr("No image in that: drag the photo itself (not the page's link), or paste a copied image");
      return;
    }
    setErr(null);
    setBusy(true);
    setRows(items.map((it) => ({ label: it.label, state: "waiting" })));
    const mark = (i: number, r: Partial<Row>) => setRows((rs) => rs.map((x, k) => (k === i ? { ...x, ...r } : x)));
    let host = "pasted";
    const firstURL = items.find((it) => it.kind === "url");
    if (firstURL && firstURL.kind === "url") { try { host = new URL(firstURL.url).hostname.replace(/^www\./, ""); } catch { /* keep */ } }
    let id = 0;
    try {
      id = (await api.createBatch(`Quick scan · ${host} · ${new Date().toLocaleString()}`, "")).id;
      let added = 0;
      for (const [i, it] of items.entries()) {
        mark(i, { state: "adding" });
        try {
          if (it.kind === "url") await api.addBatchURL(id, it.url, side);
          else await api.uploadBatchFile(id, it.file, side, () => {}, "photo");
          mark(i, { state: "added" });
          added++;
        } catch (e) {
          mark(i, { state: "failed", msg: String((e as Error).message ?? e) });
        }
      }
      if (!added) {
        await api.deleteBatch(id).catch(() => {});
        setBusy(false);
        return;
      }
      await api.startBatch(id);
      nav(`/factory/batch/${id}`);
    } catch (e) {
      setErr(String((e as Error).message ?? e));
      setBusy(false);
    }
  }, [busy, side, nav]);

  // paste anywhere on the page: a copied image, or an image's address
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (!e.clipboardData || (e.target instanceof HTMLInputElement)) return;
      const items = itemsFrom(e.clipboardData);
      if (items.length) { e.preventDefault(); run(items); }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [run]);

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <div className="text-xs text-muted"><Link to="/factory" className="hover:text-accent">factory</Link> / quick scan</div>
        <h1 className="text-lg font-semibold mt-1">Quick scan</h1>
        <p className="text-muted text-xs mt-1 max-w-3xl">
          Drag a card's photo straight from a listing (TCGplayer, eBay, …) onto the box, or copy the image and paste it here
          (Ctrl/⌘+V). Nothing to save first. Each card in the photo is found and outlined, and gets its centering, a PSA 10
          centering verdict and odds, as a <Link to="/factory/batch" className="text-accent hover:underline">batch scan</Link>;
          fix an outline or pre-grade a card from there. Drop several photos at once (a front and its back) to keep them together.
        </p>
      </div>
      <div className="flex items-center gap-3 text-xs">
        <label className="text-muted">side</label>
        <select value={side} onChange={(e) => setSide(e.target.value)} className="bg-panel border border-border rounded px-2 py-1">
          <option value="auto">recognise</option>
          <option value="front">fronts</option>
          <option value="back">backs</option>
        </select>
      </div>
      <div
        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); run(itemsFrom(e.dataTransfer)); }}
        className={`rounded-lg border-2 border-dashed h-64 flex flex-col items-center justify-center gap-2 text-sm transition-colors ${
          over ? "border-accent bg-accent/10 text-accent" : "border-border text-muted"}`}
      >
        {busy ? <span>adding photos…</span> : (
          <>
            <span className="text-base">Drop listing photos here</span>
            <span className="text-xs">or paste a copied image anywhere on this page</span>
          </>
        )}
      </div>
      <form className="flex gap-2 text-xs" onSubmit={(e) => {
        e.preventDefault();
        const u = typed.trim();
        if (u) run([{ kind: "url", url: fullSize(u), label: u }]);
      }}>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="or an image's address (https://…)"
          className="flex-1 bg-panel border border-border rounded px-2 py-1" />
        <button disabled={busy || !typed.trim()} className="rounded bg-accent text-bg px-3 py-1 font-semibold disabled:opacity-40">Scan</button>
      </form>
      {err && <div className="text-red-400 text-xs">{err}</div>}
      {rows.length > 0 && (
        <ul className="text-xs space-y-1">
          {rows.map((r, i) => (
            <li key={i} className="flex gap-2">
              <span className={r.state === "failed" ? "text-red-400" : r.state === "added" ? "text-green" : "text-muted"}>{r.state}</span>
              <span className="truncate max-w-xl" title={r.label}>{r.label}</span>
              {r.msg && <span className="text-red-400">{r.msg}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
