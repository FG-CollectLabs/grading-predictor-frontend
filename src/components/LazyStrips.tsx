import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import AuthImg from "./AuthImg";

// collectibles-hq#226 R10: a templated card's four small strips on the set page, fetched only
// once the row scrolls into view (each is drawn from the photo on request).
export default function LazyStrips({ cardId, name }: { cardId: number; name: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || shown) return;
    if (typeof IntersectionObserver === "undefined") { setShown(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setShown(true); io.disconnect(); } }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);
  return (
    <div ref={ref} id={`tpl-thumbs-${cardId}`} aria-label={`${name}: the template's four sides`} className="flex items-center gap-1 min-h-10">
      {shown && (["left", "right"] as const).map((s) => (
        <AuthImg key={s} src={api.templateStripSrc(cardId, s, { size: "s" })} alt={`${s} side`} className="h-14 w-auto rounded" fallback="–" />
      ))}
      {shown && (
        <div className="flex flex-col gap-1">
          {(["top", "bottom"] as const).map((s) => (
            <AuthImg key={s} src={api.templateStripSrc(cardId, s, { size: "s" })} alt={`${s} side`} className="w-16 h-auto rounded" fallback="–" />
          ))}
        </div>
      )}
    </div>
  );
}
