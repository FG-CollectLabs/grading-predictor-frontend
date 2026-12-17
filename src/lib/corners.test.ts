import { describe, expect, it } from "vitest";
import { fitCorners, type Pt } from "./corners";

// A synthetic photo: a light card (63 × 88 mm, corners rounded 3 mm) on a
// dark background, `ppmm` pixels per mm, `margin` mm around it.
function cardPhoto(ppmm: number, margin = 8, radius = 3) {
  const w = Math.round((63 + 2 * margin) * ppmm), h = Math.round((88 + 2 * margin) * ppmm);
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const mx = x / ppmm - margin, my = y / ppmm - margin;
    const cx = Math.min(Math.max(mx, radius), 63 - radius), cy = Math.min(Math.max(my, radius), 88 - radius);
    const inside = mx >= 0 && my >= 0 && mx <= 63 && my <= 88 && Math.hypot(mx - cx, my - cy) <= radius;
    const i = (y * w + x) * 4;
    const v = inside ? 225 : 30;
    data[i] = v; data[i + 1] = v; data[i + 2] = inside ? 215 : 40; data[i + 3] = 255;
  }
  const at = (mx: number, my: number): Pt => [(mx + margin) * ppmm, (my + margin) * ppmm];
  return { img: { data, width: w, height: h }, quad: [at(0, 0), at(63, 0), at(63, 88), at(0, 88)] as Pt[] };
}

describe("fitCorners", () => {
  it("finds all four rounded corners on the cut", () => {
    const { img, quad } = cardPhoto(10);
    const fits = fitCorners(img, quad);
    expect(fits.map((f) => f.name)).toEqual(["top_left", "top_right", "bottom_right", "bottom_left"]);
    for (const f of fits) {
      expect(f.found, `${f.name}: ${f.flags.join(",")}`).toBe(true);
      expect(f.shift_mm).toBeLessThan(0.6);
      expect(f.radius_mm).not.toBeNull();
    }
  });

  it("flags a photo too small to read", () => {
    const { img, quad } = cardPhoto(4);
    for (const f of fitCorners(img, quad)) {
      expect(f.found).toBe(false);
      expect(f.flags).toContain("low_resolution");
    }
  });
});
