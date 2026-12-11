export type Material = {
  radius: number;
  strength: number;
  bezel: number;
  blur: number;
  zoom: number;
  dispersion: number;
  tint: number;
  saturation: number;
  specular: number;
  thickness: number;
  elasticity: number;
  mergeRadius: number;
};
export const materials: Record<
  "Crystal" | "Liquid" | "Frosted" | "Qore reference",
  Material
> = {
  Crystal: {
    radius: 28,
    strength: 44,
    bezel: 17,
    blur: 0.7,
    zoom: 0.12,
    dispersion: 0.055,
    tint: 0.08,
    saturation: 1.12,
    specular: 0.55,
    thickness: 1,
    elasticity: 1,
    mergeRadius: 22,
  },
  Liquid: {
    radius: 28,
    strength: 30,
    bezel: 18,
    blur: 2,
    zoom: 0.08,
    dispersion: 0.045,
    tint: 0.12,
    saturation: 1.18,
    specular: 0.44,
    thickness: 1,
    elasticity: 1,
    mergeRadius: 24,
  },
  Frosted: {
    radius: 24,
    strength: 12,
    bezel: 14,
    blur: 12,
    zoom: 0.035,
    dispersion: 0,
    tint: 0.28,
    saturation: 1.1,
    specular: 0.3,
    thickness: 0.7,
    elasticity: 0.8,
    mergeRadius: 16,
  },
  "Qore reference": {
    radius: 28,
    strength: 30,
    bezel: 18,
    blur: 3,
    zoom: 0.08,
    dispersion: 0.08,
    tint: 0.1,
    saturation: 1.85,
    specular: 0,
    thickness: 1,
    elasticity: 1,
    mergeRadius: 18,
  },
};
export function roundedSdf(
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
) {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2)),
    qx = Math.abs(x - w / 2) - (w / 2 - r),
    qy = Math.abs(y - h / 2) - (h / 2 - r);
  return (
    Math.min(Math.max(qx, qy), 0) +
    Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) -
    r
  );
}
export function smoothUnion(a: number, b: number, k: number) {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export type Shape = { kind: "rounded" } | { kind: "union"; gap: number };
export function field(w: number, h: number, m: Material, shape: Shape) {
  if (shape.kind === "rounded")
    return (x: number, y: number) => roundedSdf(x, y, w, h, m.radius);
  const size = Math.min(h - 16, w / 2),
    mid = w / 2,
    dist = shape.gap / 2;
  return (x: number, y: number) =>
    smoothUnion(
      Math.hypot(x - (mid - dist), y - h / 2) - size / 2,
      Math.hypot(x - (mid + dist), y - h / 2) - size / 2,
      m.mergeRadius,
    );
}
export function displacement(
  w: number,
  h: number,
  m: Material,
  shape: Shape = { kind: "rounded" },
  maxPixels = 10000,
) {
  const ratio = Math.min(1, Math.sqrt(maxPixels / (w * h))),
    W = Math.max(2, Math.round(w * ratio)),
    H = Math.max(2, Math.round(h * ratio)),
    sdf = field(w, h, m, shape),
    rgba = new Uint8ClampedArray(W * H * 4),
    alpha = new Uint8ClampedArray(W * H * 4),
    band = Math.max(1, Math.min(m.bezel, w / 2, h / 2));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const px = ((x + 0.5) * w) / W,
        py = ((y + 0.5) * h) / H,
        d = sdf(px, py),
        e = 1 - Math.min(Math.max(-d, 0) / band, 1),
        edge = e * e * (3 - 2 * e),
        gx = sdf(px + 1, py) - sdf(px - 1, py),
        gy = sdf(px, py + 1) - sdf(px, py - 1),
        len = Math.hypot(gx, gy) || 1;
      const dx =
          (gx / len) * edge - ((px - w / 2) / (w / 2)) * m.zoom * (1 - edge),
        dy = (gy / len) * edge - ((py - h / 2) / (h / 2)) * m.zoom * (1 - edge),
        i = (y * W + x) * 4;
      rgba[i] = 128 + Math.max(-1, Math.min(1, dx)) * 127;
      rgba[i + 1] = 128 + Math.max(-1, Math.min(1, dy)) * 127;
      rgba[i + 2] = 128;
      rgba[i + 3] = 255;
      alpha[i] = alpha[i + 1] = alpha[i + 2] = 255;
      alpha[i + 3] = Math.max(0, Math.min(255, 128 - ((d * W) / w) * 255));
    }
  return { width: W, height: H, rgba, alpha };
}
