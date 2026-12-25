// The GPU side: 1,200 boxes, a table of places they can be, and the camera.
import { Renderer, Program, Geometry, Mesh, Texture } from 'ogl';
import { boxVertex, boxFragment, nameVertex, nameFragment } from './shaders';

export const N = 1200;
export type Rect = { x: number; y: number; w: number; h: number };
export type Pic = 'none' | 'read' | 'station' | 's0' | 's1' | 's2' | 's3' | 's4';
export const FORMS = ['read', 's0', 's1', 's2', 's3', 's4', 'pile', 'station', 'tunnel', 'tower', 'keys', 'brief', 'build', 'ship', 'support', 'wall'] as const;
export type Form = (typeof FORMS)[number];

export const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

const CUBE = (() => {
  const p: number[] = [], n: number[] = [];
  const faces = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
  for (const [x, y, z] of faces) {
    const u = x ? [0, 0, 1] : [1, 0, 0], v = y ? [0, 0, 1] : [0, 1, 0];
    // keep every face wound the same way as seen from outside
    const cz = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], flip = cz[0] * x + cz[1] * y + cz[2] * z < 0;
    const quad = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    if (flip) quad.reverse();
    for (const [a, b] of quad) { p.push((x + u[0] * a + v[0] * b) / 2, (y + u[1] * a + v[1] * b) / 2, (z + u[2] * a + v[2] * b) / 2); n.push(x, y, z); }
  }
  return { p: new Float32Array(p), n: new Float32Array(n) };
})();

export class World {
  gl; renderer; W = 1; H = 1; SH = 1; D = 1200; dpr = 1;
  data = new Float32Array(N * 16 * FORMS.length);
  table; box; name; nameTex; blank; pics = new Map<Pic, { tex: Texture; cut: Texture }>();
  u; nu; letters = 0;

  constructor(public canvas: HTMLCanvasElement) {
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.renderer = new Renderer({ canvas, dpr: this.dpr, antialias: true, alpha: false, powerPreference: 'high-performance' });
    const gl = this.gl = this.renderer.gl;
    if (!this.renderer.isWebgl2) throw new Error('no webgl2');
    gl.clearColor(0, 0, 0, 1);
    canvas.removeAttribute('style'); // the stylesheet decides the size
    const g2 = gl as unknown as WebGL2RenderingContext;
    this.table = new Texture(gl, { image: this.data, width: N, height: FORMS.length * 4, type: gl.FLOAT, format: gl.RGBA, internalFormat: g2.RGBA32F, minFilter: gl.NEAREST, magFilter: gl.NEAREST, generateMipmaps: false, flipY: false } as any);
    this.blank = new Texture(gl, { image: new Uint8Array([0, 0, 0, 0]), width: 1, height: 1, generateMipmaps: false, minFilter: gl.LINEAR, flipY: false } as any);
    const seed = new Float32Array(N * 4).map((_, i) => rnd(i + .5));
    const shared = { uD: { value: 1200 }, uCam: { value: [0, 0, 0, 0] }, uPiv: { value: [0, 0, 0] }, uView: { value: [0, 0, 1, 1] } };
    this.u = {
      ...shared, tData: { value: this.table }, uA: { value: 0 }, uB: { value: 0 }, uT: { value: 1 }, uStag: { value: 1 }, uSolid: { value: 0 }, uFog: { value: 1e5 }, uGrid: { value: 0 },
      uOrder: { value: [0, 0, 1] }, uArc: { value: [0, 0, 0] }, uTurns: { value: [0, 0, 0] }, uFlip: { value: [0, 0] }, uPtr: { value: [0, 0, 0, 100] }, uBurst: { value: [0, 0, 0, 1] },
      uRip: { value: [[0, 0, 0], [0, 0, 0], [0, 0, 0]] }, uTexA: { value: this.blank }, uTexB: { value: this.blank }, uCutA: { value: this.blank }, uCutB: { value: this.blank }, uSatA: { value: 1 }, uDpr: { value: this.dpr },
    };
    this.box = new Mesh(gl, {
      geometry: new Geometry(gl, { position: { size: 3, data: CUBE.p }, normal: { size: 3, data: CUBE.n }, seed: { size: 4, data: seed, instanced: 1 } }),
      program: new Program(gl, { vertex: boxVertex, fragment: boxFragment, uniforms: this.u, frontFace: gl.CW }),
      frustumCulled: false,
    });
    this.nameTex = new Texture(gl, { generateMipmaps: false, minFilter: gl.LINEAR, flipY: false });
    this.nu = { ...shared, tText: { value: this.nameTex }, uDrift: { value: 0 }, uAlpha: { value: 1 } };
    this.name = new Mesh(gl, {
      geometry: new Geometry(gl, {
        position: { size: 3, data: new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, -.5, 0, .5, .5, 0, -.5, .5, 0]) },
        rect: { size: 4, data: new Float32Array(20 * 4), instanced: 1 }, uvr: { size: 4, data: new Float32Array(20 * 4), instanced: 1 }, depth: { size: 2, data: new Float32Array(20 * 2), instanced: 1 },
      }),
      program: new Program(gl, { vertex: nameVertex, fragment: nameFragment, uniforms: this.nu, transparent: true, cullFace: false as any, depthWrite: false }),
      frustumCulled: false,
    });
  }

  resize(W: number, H: number, SH: number) {
    this.W = W; this.H = H; this.SH = SH; this.D = Math.max(900, SH * 1.25);
    this.renderer.dpr = this.dpr;
    this.renderer.setSize(W, H); this.canvas.removeAttribute('style');
    this.u.uD.value = this.D; this.u.uView.value = [W / 2, SH / 2, W, H]; this.u.uDpr.value = this.dpr;
  }

  // Write one box of one formation. z is real depth; with ana the box is resized so it still covers the same pixels from the front.
  put(f: Form, i: number, x: number, y: number, z: number, w: number, h: number, d: number, o: { img?: number; tone?: number; uv?: [number, number, number, number]; r?: [number, number, number]; line?: number; ana?: boolean } = {}) {
    const a = this.data, base = FORMS.indexOf(f) * N * 16, row = N * 4, j = base + i * 4;
    if (o.ana) { const k = (this.D - z) / this.D, cx = this.W / 2, cy = this.SH / 2; x = cx + (x - cx) * k; y = cy + (y - cy) * k; w *= k; h *= k; }
    a[j] = x; a[j + 1] = y; a[j + 2] = z - d / 2; a[j + 3] = o.img || 0;
    a[j + row] = w; a[j + row + 1] = h; a[j + row + 2] = d; a[j + row + 3] = o.tone || 0;
    const uv = o.uv, r = o.r;
    a[j + 2 * row] = uv ? uv[0] : 0; a[j + 2 * row + 1] = uv ? uv[1] : 0; a[j + 2 * row + 2] = uv ? uv[2] : 0; a[j + 2 * row + 3] = uv ? uv[3] : 0;
    a[j + 3 * row] = r ? r[0] : 0; a[j + 3 * row + 1] = r ? r[1] : 0; a[j + 3 * row + 2] = r ? r[2] : 0; a[j + 3 * row + 3] = o.line ?? 0;
  }
  // Boxes a formation has no use for shrink to nothing where another box already is
  spare(f: Form, from: number) {
    const a = this.data, base = FORMS.indexOf(f) * N * 16;
    for (let i = from; i < N; i++) { const s = base + (from ? Math.floor(rnd(i) * from) : 0) * 4; this.put(f, i, a[s], a[s + 1], a[s + 2] - 20, 0, 0, 0); }
  }
  upload() { this.table.needsUpdate = true; }
  uploadForm(f: Form) { // only the rows that changed
    if (this.table.needsUpdate) return;
    const gl = this.gl as unknown as WebGL2RenderingContext, k = FORMS.indexOf(f);
    this.renderer.activeTexture(0); this.table.bind();
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, k * 4, N, 4, gl.RGBA, gl.FLOAT, this.data, k * N * 16);
  }

  async load(key: Pic, src: string, cut?: string) {
    const get = async (s: string) => { const i = new Image(); i.src = s; await i.decode(); return i; };
    const [a, b] = await Promise.all([get(src), cut ? get(cut) : null]);
    const make = (image: HTMLImageElement) => { const t = new Texture(this.gl, { image, generateMipmaps: true, minFilter: this.gl.LINEAR_MIPMAP_LINEAR, flipY: false, anisotropy: 4 }); t.update(0); return t; };
    this.pics.set(key, { tex: make(a), cut: b ? make(b) : this.blank });
  }

  setName(source: HTMLCanvasElement, rects: { r: Rect; uv: [number, number, number, number]; z: number }[]) {
    const { rect, uvr, depth } = this.name.geometry.attributes as any;
    rects.forEach((q, i) => { rect.data.set([q.r.x, q.r.y, q.r.w, q.r.h], i * 4); uvr.data.set(q.uv, i * 4); depth.data.set([q.z, rnd(i + 3)], i * 2); });
    rect.needsUpdate = uvr.needsUpdate = depth.needsUpdate = true;
    this.letters = rects.length; this.name.geometry.setInstancedCount(this.letters);
    this.nameTex.image = source; this.nameTex.needsUpdate = true;
  }

  render(name: number) {
    const gl = this.gl;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    this.renderer.setDepthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); // smooth edges on the cut-out person
    this.box.draw();
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    if (name > 0 && this.letters) { this.nu.uAlpha.value = name; this.name.draw(); }
  }
}
