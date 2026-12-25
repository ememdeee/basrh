// Where the boxes go. Every function fills one formation.
import { N, rnd, type World, type Rect, type Form, type Pic } from './world';

type Crop = { x: number; y: number; w: number; h: number }; // the visible part of a picture, 0 to 1
export function cover(r: Rect, iw: number, ih: number, fx: number, fy: number): Crop {
  const s = Math.max(r.w / iw, r.h / ih), w = r.w / s / iw, h = r.h / s / ih;
  return { x: (1 - w) * fx, y: (1 - h) * fy, w, h };
}

/* A photo with real depth. Wall boxes sit at different distances and person boxes stand in front,
   each resized so that from the front, and only from there, they line up into one sharp picture. */
export function photo(W: World, f: Form, r: Rect, c: Crop, mask: { d: Uint8ClampedArray; w: number; h: number }, cols: number, wall: (u: number, v: number, n: number) => number, body: (u: number, v: number, n: number) => number, frame: boolean, long = 0) {
  let i = 0;
  const cw = r.w / cols, rows = Math.max(1, Math.round(r.h / cw)), ch = r.h / rows;
  const L = frame ? Math.ceil(r.x / cw) : 0, R = frame ? Math.ceil((W.W - r.x - r.w) / cw) : 0;
  for (let y = 0; y < rows; y++) for (let x = -L; x < cols + R; x++) {
    if (i >= 840) break;
    const n = rnd(i + 7), inside = x >= 0 && x < cols, u = (x + .5) / cols, v = (y + .5) / rows;
    const z = inside ? wall(u, v, n) : -120 - n * 900;
    W.put(f, i++, r.x + (x + .5) * cw, r.y + (y + .5) * ch, z, cw, ch, inside ? long || cw * (.5 + n) : cw * .9,
      inside ? { img: 1, uv: [c.x + c.w * x / cols, c.y + c.h * y / rows, c.w / cols, c.h / rows], ana: true } : { line: .2, ana: true });
  }
  // the person: the finest grid that the remaining boxes can fill
  const cover = (x: number, y: number, w: number, h: number) => {
    let hit = 0; const x0 = (c.x + c.w * x) * mask.w, y0 = (c.y + c.h * y) * mask.h, ww = c.w * w * mask.w, hh = c.h * h * mask.h;
    for (let b = 0; b < 6; b++) for (let a = 0; a < 6; a++) hit = Math.max(hit, mask.d[(Math.min(mask.h - 1, Math.floor(y0 + (b + .5) / 6 * hh)) * mask.w + Math.min(mask.w - 1, Math.floor(x0 + (a + .5) / 6 * ww))) * 4 + 3]);
    return hit;
  };
  let best: [number, number, number, number][] = [];
  for (let s = 14; s < 90; s++) {
    const nx = s, ny = Math.round(s * r.h / r.w), list: typeof best = [];
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (cover(x / nx, y / ny, 1 / nx, 1 / ny) > 6) list.push([x / nx, y / ny, 1 / nx, 1 / ny]);
    if (list.length > N - i) break;
    best = list;
  }
  for (const [u, v, w, h] of best) {
    const n = rnd(i * 1.7), s = r.w * w;
    W.put(f, i++, r.x + (u + w / 2) * r.w, r.y + (v + h / 2) * r.h, body(u, v, n), s, r.h * h, s * (1.2 + n * 2), { img: 2, uv: [c.x + c.w * u, c.y + c.h * v, c.w * w, c.h * h], ana: true });
  }
  W.spare(f, i);
}

export function site(W: World, f: Pic & Form, r: Rect, cols: number) {
  const rows = N / cols, w = r.w / cols, h = r.h / rows;
  for (let i = 0; i < N; i++) { const x = i % cols, y = (i / cols) | 0; W.put(f, i, r.x + (x + .5) * w, r.y + (y + .5) * h, 0, w, h, 16, { img: 1, uv: [x / cols, y / rows, 1 / cols, 1 / rows] }); }
}

/* Any drawing, built from boxes: draw it, find the grid that uses the boxes up, stack it a few deep */
export function drawing(W: World, f: Form, r: Rect, deep: number, paint: (g: CanvasRenderingContext2D, s: number) => void) {
  const S = 160, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true })!; g.fillStyle = '#fff'; paint(g, S);
  const px = g.getImageData(0, 0, S, S).data, size = Math.min(r.w, r.h);
  let cells: [number, number][] = [], n = 8;
  for (let k = 8; k < 60; k++) {
    const list: [number, number][] = [];
    for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) if (px[(Math.floor((y + .5) / k * S) * S + Math.floor((x + .5) / k * S)) * 4 + 3] > 127) list.push([x, y]);
    if (list.length * deep > N) break;
    cells = list; n = k;
  }
  const s = size / n, x0 = r.x + (r.w - size) / 2, y0 = r.y + (r.h - size) / 2; let i = 0;
  for (let d = 0; d < deep; d++) for (const [x, y] of cells) W.put(f, i++, x0 + (x + .5) * s, y0 + (y + .5) * s, (deep / 2 - d) * s, s * .94, s * .94, s * .94, { tone: 1, line: .9 });
  W.spare(f, i);
}
