import { useEffect, useRef, useState } from "react";
import { imageUrl } from "../api";
import { stripRects, type Rect } from "../lib/goldenSet";
import type { InnerMM, Quad } from "../types";
import { warp } from "./CenteringEditor";

// collectibles-hq#172 R1: one side, straightened on its saved cut, as four large strips (one per
// edge, the border and 3 mm of art) and four 8 mm corners, with the saved lines drawn on them: the
// cut in red, the inner lines in cyan. The left and right strips are turned to lie flat like the
// top and bottom ones, so every line reads across the page.

const PPMM = 16; // straightened px per mm: enough to see a line, quick to warp
const CUT = "#ff4d4f";
const INNER = "#39d0ff";

type Strip = { key: string; label: string; rect: Rect; rotate: 0 | 90 | -90 };

export default function GoldenStrips({ imagePath, quad, inner }: { imagePath: string; quad: Quad; inner: InnerMM }) {
  const [card, setCard] = useState<HTMLCanvasElement | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // the photo's pixels, straightened on the saved cut, with the lines drawn
  useEffect(() => {
    setCard(null);
    setErr(null);
    if (!imagePath) return;
    let gone = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (gone) return;
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0);
      let data: ImageData;
      try {
        data = warp(ctx.getImageData(0, 0, c.width, c.height), quad, PPMM);
      } catch {
        setErr("Can't read photo pixels (CORS).");
        return;
      }
      const out = document.createElement("canvas");
      out.width = data.width;
      out.height = data.height;
      const o = out.getContext("2d")!;
      o.putImageData(data, 0, 0);
      const W = data.width, H = data.height;
      o.lineWidth = 1;
      o.strokeStyle = CUT;
      o.strokeRect(0.5, 0.5, W - 1, H - 1);
      o.strokeStyle = INNER;
      const l = inner.left * PPMM, r = W - inner.right * PPMM, t = inner.top * PPMM, b = H - inner.bottom * PPMM;
      o.beginPath();
      o.moveTo(l, 0); o.lineTo(l, H);
      o.moveTo(r, 0); o.lineTo(r, H);
      o.moveTo(0, t); o.lineTo(W, t);
      o.moveTo(0, b); o.lineTo(W, b);
      o.stroke();
      setCard(out);
    };
    img.onerror = () => !gone && setErr("Photo failed to load.");
    img.src = `${imageUrl(imagePath)}?px=1`;
    return () => { gone = true; };
  }, [imagePath, quad, inner]);

  if (err) return <div className="text-xs text-red-400">{err}</div>;
  if (!card) return <div className="text-xs text-muted">Loading the photo…</div>;
  const { strips, corners } = stripRects(quad, inner, PPMM);
  const list: Strip[] = [
    { key: "top", label: "top", rect: strips.top, rotate: 0 },
    { key: "bottom", label: "bottom", rect: strips.bottom, rotate: 0 },
    { key: "left", label: "left (turned: the cut on top)", rect: strips.left, rotate: 90 },
    { key: "right", label: "right (turned: the cut on top)", rect: strips.right, rotate: -90 },
  ];
  return (
    <div className="space-y-2">
      {list.map((s) => (
        <div key={s.key}>
          <div className="text-[10px] text-muted">{s.label}</div>
          <Crop src={card} rect={s.rect} rotate={s.rotate} className="w-full border border-border rounded" />
        </div>
      ))}
      <div className="grid grid-cols-4 gap-2">
        {([["tl", "top left"], ["tr", "top right"], ["bl", "bottom left"], ["br", "bottom right"]] as const).map(([k, label]) => (
          <div key={k}>
            <div className="text-[10px] text-muted">{label}</div>
            <Crop src={card} rect={corners[k]} rotate={0} className="w-full border border-border rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}

// one part of the straightened card, drawn at its own pixels (CSS scales it up)
function Crop({ src, rect, rotate, className }: { src: HTMLCanvasElement; rect: Rect; rotate: 0 | 90 | -90; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const w = Math.max(1, Math.round(rect.w)), h = Math.max(1, Math.round(rect.h));
    c.width = rotate ? h : w;
    c.height = rotate ? w : h;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    if (rotate === 90) { ctx.translate(h, 0); ctx.rotate(Math.PI / 2); }
    if (rotate === -90) { ctx.translate(0, w); ctx.rotate(-Math.PI / 2); }
    ctx.drawImage(src, Math.round(rect.x), Math.round(rect.y), w, h, 0, 0, w, h);
    ctx.restore();
  }, [src, rect, rotate]);
  return <canvas ref={ref} className={className} style={{ imageRendering: "pixelated" }} />;
}
