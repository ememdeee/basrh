import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { World, N, FORMS, rnd, type Rect, type Form, type Pic } from './world';
import { photo, site, drawing, cover } from './shapes';
import type { Pile } from './pile';
import { funnel } from '../data/site';

const root = document.documentElement;
const $ = <T extends HTMLElement>(s: string, e: ParentNode = document) => e.querySelector(s) as T;
const $$ = <T extends HTMLElement>(s: string, e: ParentNode = document) => [...e.querySelectorAll(s)] as T[];
const clamp = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const span = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const io = (t: number) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const PI = Math.PI;

/* ---------- works with or without motion ---------- */
const clocks = $$('[data-tz]').map(e => ({ e, f: new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: e.dataset.tz }), now: '' }));
function tick() {
  for (const c of clocks) {
    const t = c.f.format(new Date()); if (t === c.now) continue;
    if (!c.now) c.e.innerHTML = [...t].map(ch => `<span class="${ch === ':' ? 'colon' : 'flap'}">${ch}</span>`).join('');
    [...c.e.children].forEach((s, i) => { if (s.textContent !== t[i]) { s.textContent = t[i]; flap(s); } });
    c.now = t;
  }
}
const flap = (s: Element) => { s.classList.remove('go'); void (s as HTMLElement).offsetWidth; s.classList.add('go'); };
tick(); setInterval(tick, 1000);

const copy = $<HTMLButtonElement>('#copy');
copy.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(copy.dataset.email!); copy.textContent = 'Copied'; } catch { copy.textContent = 'Press the address above'; }
  setTimeout(() => copy.textContent = 'Copy email', 2000);
});

let frame = () => {};
if (root.classList.contains('move')) start().catch(plain);
function plain(e?: unknown) { if (e) console.warn(e); (window as any).boxes = false; root.classList.remove('move', 'gl', 'white'); gsap.ticker.remove(frame); }

/* ---------- the moving page ---------- */
interface Look {
  a: Form; b: Form; t: number; order: number[]; stag: number; arc: number[]; turns: number[]; flip: number[]; satA: number; burst: number[];
  yaw: number; pitch: number; roll: number; dolly: number; px: number; py: number; pz: number; solid: number; fog: number; name: number; drift: number; push: number; tilt: number;
}
type Scene = { el: HTMLElement; stage: HTMLElement; top: number; len: number; look(p: number, enter: number): Partial<Look>; into: Partial<Look>; dom?(p: number, enter: number): void; live?(p: number, dt: number): void; drag?: boolean };

async function start() {
  gsap.registerPlugin(SplitText);
  const canvas = $<HTMLCanvasElement>('#world'), nav = $('#nav'), bar = $('#bar');
  const small = matchMedia('(max-width:820px)');
  let W = new World(canvas), pile: Pile | null = null;
  (window as any).boxes = true;
  const masks: Record<string, { d: Uint8ClampedArray; w: number; h: number }> = {};
  const R: Record<string, Rect> = {};
  const now = () => performance.now() / 1000;

  /* ---------- scenes ---------- */
  const scenes: Scene[] = [];
  const add = (id: string, s: Omit<Scene, 'el' | 'stage' | 'top' | 'len'>) => { const el = $(`[data-scene="${id}"]`); scenes.push({ el, stage: $('.stage', el), top: 0, len: 1, ...s }); };
  const base = (): Look => ({ a: 'read', b: 'read', t: 1, order: [0, 0, 1], stag: 1, arc: [0, 0, 0], turns: [0, 0, 0], flip: [0, 0], satA: 1, burst: [0, 0, 0, 1], yaw: 0, pitch: 0, roll: 0, dolly: 0, px: W.W / 2, py: W.SH / 2, pz: 0, solid: 0, fog: 7000, name: 0, drift: 0, push: 0, tilt: 1 });
  const on = (e: Element, c: string, v: boolean) => { if (e.classList.contains(c) !== v) e.classList.toggle(c, v); };

  { // the portrait: sharp from the front, a room full of loose boxes from anywhere else
    const el = $('.hero'), closer = $('.closer'), hint = $('.hint', el);
    add('hero', {
      into: {}, drag: true,
      look: p => { const q = io(span(p, .05, .85)); return { a: 'read', b: 'read', yaw: -.6 * q, pitch: .14 * q, dolly: W.SH * .06 * q, pz: -60, tilt: lerp(.3, 1, span(p, 0, .3)), solid: span(p, .02, .3), name: 1 - span(p, .8, .97), drift: io(span(p, .08, .8)), push: 120 }; },
      dom: p => { on(el, 'off', p > .06); on(closer, 'on', p > .3 && p < .985); on(hint, 'on', ready && p < .04); },
    });
  }

  const shots: Form[] = ['s0', 's1', 's2', 's3', 's4'];
  { // five websites, one set of boxes, a different move between each
    const el = $('.work'), projs = $$('.proj', el), tabs = $$('.tabs i', el);
    const moves: Partial<Look>[] = [{}, { flip: [0, 1], order: [1, .12, .1], stag: 1.4, arc: [0, 60, 0] }, { arc: [W.W * .32, 420, .25], turns: [1, 1, 0], order: [0, 0, 1], stag: .6 }, { flip: [1, 0], order: [.25, 1, 0], stag: 1.8, arc: [0, 40, 0] }, { arc: [30, 520, .55], turns: [0, 0, 1], order: [-.6, -.6, .3], stag: 1.2 }];
    add('work', {
      into: { order: [.4, .2, .7], stag: 1, arc: [160, 460, .1], turns: [0, 1, 0] }, drag: true,
      look: p => {
        const s = Math.min(p * 5, 4.999), i = Math.floor(s), f = s - i, r = R.frame, go = i && f < .42;
        const reach = Math.hypot(r.w, r.h) * 1.05 + 300, q = span(f, i ? .4 : .1, i ? .78 : .55);
        return { a: go ? shots[i - 1] : shots[i], b: shots[i], t: go ? f / .42 : 1, ...(go ? moves[i] : {}), burst: [r.x + r.w * [.7, .2, .5, .8, .75][i], r.y + r.h * [.6, .4, .7, .3, .5][i], q * reach, 260],
          yaw: go ? Math.sin(f / .42 * PI) * (i % 2 ? .22 : -.4) : 0, px: r.x + r.w / 2, py: r.y + r.h / 2, push: 46 };
      },
      dom: (p, enter) => {
        const s = Math.min(p * 5, 4.999), i = Math.floor(s), f = s - i, show = enter < .8 ? -1 : i && f < .2 ? i - 1 : i;
        projs.forEach((e, k) => on(e, 'on', k === show)); tabs.forEach((e, k) => e.style.setProperty('--f', String(clamp(s - k))));
      },
    });
  }

  { // 100 visits that really fall
    const el = $('.hundred'), b = $('.count b', el), t = $('.count span', el), hint = $('.hint', el); let last = -1;
    add('hundred', {
      into: { order: [0, 1, .5], stag: 1, arc: [120, 380, 0], turns: [0, 0, 0] },
      look: () => ({ a: 'pile', b: 'pile', yaw: small.matches ? 0 : -.05, pitch: 0, tilt: .5 }),
      dom: p => {
        const i = Math.min(8, Math.floor(span(p, .05, .78) * 9)); on(el, 'done', p > .84); on(hint, 'on', i > 1 && p < .8);
        if (i !== last) { last = i; const o = { v: +b.textContent! }; gsap.to(o, { v: funnel[i][0], duration: .45, overwrite: true, onUpdate: () => { b.textContent = String(Math.round(o.v)); } }); t.textContent = funnel[i][1]; }
      },
      live: (p, dt) => { if (!pile) return; pile.set(scenes[at] === scenes[2] ? funnel[Math.min(8, Math.floor(span(p, .05, .78) * 9))][0] : at > 2 ? pile.stay : 100); const g = ptr.on && ptr.type === 'mouse'; pile.pointer(ptr.x, ptr.y, g); pile.step(W, dt); },
    });
  }

  { // the platform: a photo you can lean into
    const flaps = $$('.station .clocks'); let shown = false;
    add('station', {
      into: { order: [1, .1, .2], stag: 1.6, arc: [40, 260, 0], turns: [0, 0, 1] }, drag: true,
      look: p => { const q = Math.sin(io(span(p, .1, .92)) * PI); return { a: 'station', b: 'station', yaw: .24 * q, pitch: -.05 * q, dolly: 210 * q, px: R.station.x + R.station.w / 2, py: R.station.y + R.station.h / 2, pz: -120, push: 100 }; },
      dom: (_, enter) => { const v = enter > .7; if (v && !shown) $$('.flap', flaps[0]).forEach((f, i) => setTimeout(flap, i * 60, f)); shown = v; },
    });
  }

  { // a tunnel that runs at the speed of the score
    const el = $('.speed'), figs = $$('figure', el), nums = figs.map(f => $('.score b', f)), hint = $('.hint', el); let flow = 0, v = 0;
    const score = (p: number) => { const i = p < .5 ? 0 : 1, k = i ? p * 2 - 1 : p * 2; return { i, n: lerp(+figs[i].dataset.from!, +figs[i].dataset.to!, io(span(k, .16, .72))) }; };
    add('speed', {
      into: { order: [0, 0, 1], stag: .7, arc: [200, 200, 0], turns: [0, 0, 0] },
      look: () => ({ a: 'tunnel', b: 'tunnel', fog: 2900, tilt: 1.6, pz: -500 }),
      dom: (p, enter) => { const s = score(p); figs.forEach((f, i) => on(f, 'on', i === s.i && enter > .7)); nums[s.i].textContent = String(Math.round(s.n)); on(hint, 'on', enter === 1 && p < .9); },
      live: (p, dt) => {
        const n = score(p).n, go = 120 + 3800 * span(n, 30, 95) ** 2.2; v += (go * (ptr.down ? 2.6 : 1) - v) * (1 - Math.exp(-dt * 4)); flow += v * dt;
        const L = 4200, hw = Math.max(W.W, W.SH) * .56, hh = hw * clamp(W.SH / W.W, .62, 1.5), long = 1 + v / 520;
        for (let i = 0; i < N; i++) {
          const ring = Math.floor(i / 40), k = i % 40, side = k % 4, q = (Math.floor(k / 4) + .5) / 10 * 2 - 1;
          let z = (-(ring + rnd(i) * .3) * L / 30 + flow) % L; if (z > 0) z -= L; z += W.D * .95;
          const flat = side < 2, w = flat ? hw / 5 : 26, h = flat ? 26 : hh / 5, gap = rnd(i + 90) < .34;
          W.put('tunnel', i, W.W / 2 + (flat ? q * hw : side === 2 ? hw : -hw), W.SH / 2 + (flat ? side ? hh : -hh : q * hh), z, gap ? 0 : w * .94, gap ? 0 : h * .94, gap ? 0 : Math.min(L * .5, L / 30 * .8 * long), { tone: rnd(i + 5) < .12 ? 1 : 0, line: .75 });
        }
        W.uploadForm('tunnel');
      },
    });
  }

  const tower = { spin: 0, v: 0, out: [0, 0, 0, 0, 0, 0] };
  { // six jobs, six floors; the current one slides out
    const el = $('.exp'), cards = $$('.jobs li', el), hint = $('.hint', el); const floor = (p: number) => Math.min(5, Math.floor(p * 6));
    add('exp', {
      into: { order: [0, -1, .35], stag: 1.5, arc: [60, 240, 0], turns: [0, 0, 0] },
      look: () => ({ a: 'tower', b: 'tower', pitch: -.36, px: R.tower.x + R.tower.w / 2, py: R.tower.y + R.tower.h / 2, tilt: 1, push: 30 }),
      dom: (p, enter) => { cards.forEach((c, i) => on(c, 'on', enter > .8 && i === floor(p))); on(hint, 'on', enter === 1); },
      live: (p, dt) => {
        const r = R.tower, tw = Math.min(r.w * .54, r.h * .6), fh = r.h * .82 / 6, deep = tw * .78, f = scenes[at].el === el ? floor(p) : -1;
        tower.v *= Math.exp(-dt * 2.4); tower.spin += tower.v * dt; if (!spin.held) tower.spin *= Math.exp(-dt * .9);
        const ang = tower.spin + .72 * Math.cos(p * PI * 3) + Math.sin(now() * .6) * .06, c = Math.cos(ang), s = Math.sin(ang);
        for (let i = 0; i < N; i++) {
          const fl = Math.floor(i / 200), k = i % 200, x = (k % 10 + .5) / 10 - .5, y = (Math.floor(k / 10) % 4 + .5) / 4 - .5, z = (Math.floor(k / 40) + .5) / 5 - .5;
          if (!k) tower.out[fl] += ((fl === f ? 1 : 0) - tower.out[fl]) * (1 - Math.exp(-dt * 7));
          const o = tower.out[fl], lx = x * tw, lz = z * deep + o * deep * .5;
          W.put('tower', i, r.x + r.w / 2 + lx * c + lz * s, r.y + r.h / 2 + (fl - 2.5) * fh * 1.06 + y * fh * .94, 0, tw / 10, fh * .94 / 4, deep / 5, { tone: o > .5 ? 1 : 0, line: o > .5 ? .55 : .7, r: [0, ang, 0] });
          const j = FORMS.indexOf('tower') * N * 16 + i * 4 + 2; W.data[j] = -lx * s + lz * c; // real depth, centred
        }
        W.uploadForm('tower');
      },
    });
  }

  let press = { x: 0, y: 0, t: -9 };
  const keys = $$('#keys li').map(e => ({ e, r: { x: 0, y: 0, w: 1, h: 1 }, v: 0, hit: -9 }));
  { // twelve keys to press
    add('tools', {
      into: { order: [.7, .7, .2], stag: 1.2, arc: [30, 300, 0], turns: [1, 0, 0] },
      look: () => ({ a: 'keys', b: 'keys', tilt: .5, push: 40 }),
      dom: (p, enter) => { const k = enter === 1 && p > .04 && p < .9 ? Math.floor(span(p, .04, .9) * 12) : -1; keys.forEach((q, i) => { const lit = enter > .9 && (i === k || now() - q.hit < .7); if (lit && !q.e.classList.contains('lit')) press = { x: q.r.x + q.r.w / 2, y: q.r.y + q.r.h / 2, t: now() }; on(q.e, 'lit', lit); }); },
      live: (_, dt) => {
        keys.forEach((q, n) => {
          const lit = q.e.classList.contains('lit') ? 1 : 0; q.v += (lit - q.v) * (1 - Math.exp(-dt * (lit ? 26 : 7)));
          const r = q.r, w = now() - press.t, far = Math.hypot(r.x + r.w / 2 - press.x, r.y + r.h / 2 - press.y), wave = far > 1 ? Math.sin(clamp(w * 5 - far / 190, 0, PI)) * 90 * Math.exp(-far / 700) : 0;
          const z = 20 - q.v * 60 + wave, burst = q.v * 22;
          W.put('keys', n * 100, r.x + r.w / 2, r.y + r.h / 2, z, r.w, r.h, 8, { tone: q.v > .5 ? 1 : 0, line: 1 });
          for (let i = 1; i < 100; i++) { const x = i % 5, y = Math.floor(i / 5) % 5, d = Math.floor(i / 25); W.put('keys', n * 100 + i, r.x + (x + .5) / 5 * r.w + (x - 2) * burst * d, r.y + (y + .5) / 5 * r.h + (y - 2) * burst * d, z - 10 - d * 26, r.w / 5, r.h / 5, 24, { line: .5 }); }
        });
        W.uploadForm('keys');
      },
    });
  }

  { // four drawings made of the same boxes
    const el = $('.how'), st = $$('.steps4>div', el), forms: Form[] = ['brief', 'build', 'ship', 'support'];
    add('how', {
      into: { order: [.3, .3, .6], stag: 1, arc: [90, 300, .2], turns: [1, 0, 0] }, drag: true,
      look: p => {
        const s = Math.min(p * 4, 3.999), i = Math.floor(s), f = s - i, go = i && f < .4, r = R.shape;
        return { a: go ? forms[i - 1] : forms[i], b: forms[i], t: go ? f / .4 : 1, ...(go ? [{}, { order: [0, 1, .4], stag: 1.2, arc: [140, 200, 0], turns: [0, 1, 0] }, { order: [0, -1, .3], stag: 1, arc: [0, 420, .2], turns: [1, 0, 0] }, { order: [0, 0, 1], stag: .8, arc: [260, 300, 0], turns: [0, 1, 1] }][i] : {}),
          yaw: Math.sin(now() * .7) * .38 + (go ? io(f / .4) * 2 * PI * (i === 3 ? 1 : 0) : 0), pitch: -.16 + Math.sin(now() * .5) * .08, px: r.x + r.w / 2, py: r.y + r.h / 2, push: 110 };
      },
      dom: (p, enter) => { const s = Math.min(p * 4, 3.999), i = Math.floor(s), k = i && s - i < .16 ? i - 1 : i; st.forEach((e, n) => on(e, 'on', enter > .8 && n === k)); },
      live: () => {},
    });
  }

  const wall = { cells: [] as { x: number; y: number; d: number }[], c: 40, h: 40, slot: { x: 0, y: 0, w: 1, h: 1 }, bx: 0, by: 0 };
  const waves: { x: number; y: number; t: number; big: number }[] = []; // an answered question sends a ring through the white boxes
  document.addEventListener('boxwave', e => { const d = (e as CustomEvent).detail; waves.push({ x: d.x, y: d.y, t: now() + (d.wait || 0), big: d.big || 1 }); if (waves.length > 6) waves.shift(); wake(3); });
  { // the last box is yours
    const el = $('.contact');
    add('contact', {
      into: { order: [0, 0, 1], stag: .8, arc: [80, 420, 0], turns: [1, 1, 0] },
      look: p => ({ a: 'wall', b: 'wall', tilt: .8 * (1 - span(p, .3, .6)), push: 80 * (1 - span(p, .3, .45)) }),
      dom: (p, enter) => { const lit = enter === 1 && p > .62; on(el, 'lit', lit); on(nav, 'inv', enter === 1 && p > .6); on(root, 'white', lit); },
      live: (p, dt) => {
        const s = wall.slot, land = io(span(p, .1, .4)), r = span(p, .4, .72) * Math.hypot(W.W, W.H) * 1.25;
        const tx = lerp(ptr.on ? ptr.x : W.W * .3 + Math.sin(now()) * 14, s.x, land), ty = lerp(ptr.on ? ptr.y : W.SH * .66 + Math.cos(now() * 1.3) * 10, s.y, land), k = land > .98 ? 1 : 1 - Math.exp(-dt * 7);
        wall.bx += (tx - wall.bx) * k; wall.by += (ty - wall.by) * k;
        while (waves[0] && now() - waves[0].t > 1.4) waves.shift();
        const ring = (x: number, y: number) => { let m = 0; for (const w of waves) { const age = now() - w.t; if (age > 0) m = Math.max(m, (1 - Math.min(1, Math.abs(Math.hypot(x - w.x, y - w.y) - age * 1500) / (95 * w.big))) * Math.max(0, 1 - age / 1.3) ** .7); } return m; };
        wall.cells.forEach((c, i) => { const q = span(r - c.d, 0, 190), k = waves.length && q === 1 ? ring(c.x, c.y) : 0; if (k > 0) { W.put('wall', i, c.x, c.y, k * 70, wall.c * (1 - k * .12), wall.h * (1 - k * .12), k * 14, { tone: 1, line: k * .34, r: [k * -.5, k * .6, 0] }); return; } W.put('wall', i, c.x, c.y, (q > 0 && q < 1 ? Math.sin(q * PI) * 90 : 0) - (1 - q) * rnd(i) * 26, wall.c + q * .8, wall.h + q * .8, lerp(30, 0, q), { tone: q > .35 ? 1 : 0, line: .5 * (1 - q) }); });
        W.put('wall', N - 1, wall.bx, wall.by, lerp(240, 0, land), s.w, s.h, 56, { tone: 1, line: .5 * (1 - land), r: [(1 - land) * .35 * Math.sin(now() * .9), (1 - land) * .5 * Math.cos(now() * .7), (1 - land) * .1] });
        W.uploadForm('wall');
      },
    });
  }

  /* ---------- layout ---------- */
  const rect = (e: HTMLElement, stage: HTMLElement): Rect => { const a = e.getBoundingClientRect(), b = stage.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };
  const inside = (r: Rect, ratio: number): Rect => { const w = Math.min(r.w, r.h * ratio), h = w / ratio; return { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h }; };
  let ready = false;
  function layout() {
    const SH = scenes[0].stage.clientHeight; W.upload();
    W.resize(canvas.clientWidth, canvas.clientHeight, SH);
    for (const s of scenes) { s.top = s.el.getBoundingClientRect().top + scrollY; s.len = s.el.offsetHeight - SH; }
    const get = (sel: string) => { const e = $(sel); return rect(e, e.closest('.stage') as HTMLElement); };
    const read = get('.hero .plate'), sm = small.matches;
    photo(W, 'read', read, cover(read, 900, 1000, sm ? .52 : .5, sm ? 0 : .2), masks.read, sm ? 13 : 14,
      (_, v, n) => -170 - n * 430 - (1 - v) * 160, (u, v, n) => 20 + v * 130 + (1 - Math.hypot(u - .52, v - .5)) * 50 + n * 40, true, 150);
    R.station = get('.station .plate');
    photo(W, 'station', R.station, cover(R.station, 720, 800, sm ? .44 : .5, sm ? .7 : .2), masks.station, sm ? 22 : 26,
      (u, v, n) => { const d = clamp(Math.max(Math.abs(u - .14) / .86, Math.abs(v - .456) / .54)); return -40 - (1 - d) ** 1.4 * 1100 - n * 26; }, (_, __, n) => 30 + n * 5, false, 320);
    R.frame = inside(get('#frame'), sm ? 780 / 1200 : 1.6);
    shots.forEach(s => site(W, s as Form & Pic, R.frame, sm ? 30 : 40));
    pile?.layout(get('#cells'), W.W, SH); pile?.step(W, 0);
    R.tower = get('.tower'); R.shape = get('.shape'); { const q = R.shape, c = sm ? .04 : .09; R.shape = { x: q.x + q.w * c, y: q.y + q.h * c, w: q.w * (1 - 2 * c), h: q.h * (1 - 2 * c) }; }
    keys.forEach(k => k.r = rect(k.e, k.e.closest('.stage') as HTMLElement));
    const font = getComputedStyle($('h1')).fontFamily;
    drawing(W, 'brief', R.shape, 4, (g, s) => { g.font = `800 ${s * 1.3}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const m = g.measureText('?'); g.fillText('?', s / 2, s / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); });
    drawing(W, 'build', R.shape, 2, (g, s) => { const b = (x: number, y: number, w: number, h: number) => g.fillRect(x * s, y * s, w * s, h * s); b(0, .06, .2, .07); b(.62, .06, .38, .07); b(0, .2, .54, .32); b(.62, .2, .38, .32); b(0, .6, .28, .22); b(.36, .6, .28, .22); b(.72, .6, .28, .22); b(0, .89, 1, .06); });
    drawing(W, 'ship', R.shape, 4, (g, s) => { g.beginPath(); for (const [x, y] of [[.5, 0], [.98, .48], [.98, .62], [.66, .56], [.66, 1], [.34, 1], [.34, .56], [.02, .62], [.02, .48]]) g.lineTo(x * s, y * s); g.fill(); });
    { // support: two rings that keep going round
      const r = R.shape, S = Math.min(r.w, r.h), cx = r.x + r.w / 2, cy = r.y + r.h / 2, b = S / 34;
      for (let i = 0; i < N; i++) { const core = i < 216, th = Math.floor((i - 216) / 24) / 41 * PI * 2, q = i % 24, ox = (q % 6 - 2.5) * b, oy = (Math.floor(q / 6) - 1.5) * b;
        if (core) W.put('support', i, cx + (i % 6 - 2.5) * b * 1.2, cy + (Math.floor(i / 6) % 6 - 2.5) * b * 1.2, (Math.floor(i / 36) - 2) * b * 1.2, b * 1.14, b * 1.14, b * 1.14, { tone: 1, line: .9 });
        else { const rr = S * .38 + ox; W.put('support', i, cx + Math.cos(th) * rr, cy + oy + Math.sin(th) * rr * .34, Math.sin(th) * rr * .94, b, b, b, { tone: 0, line: .9, r: [0, -th, 0] }); } }
    }
    { // the wall with one box missing
      let c = Math.sqrt(W.W * W.H / (N - 30)), cols = 1, rows = 1; for (;; c *= 1.01) { cols = Math.ceil(W.W / c); rows = Math.ceil(W.H / c); if (cols * rows <= N - 1) break; }
      const w = W.W / cols, h = W.H / rows, sw = Math.max(3, Math.round(cols * (sm ? .3 : .16))), sh = Math.max(3, Math.round(sw * w / h * .82)), sx = Math.round(cols * (sm ? .56 : .66)), sy = Math.round((SH * (sm ? .66 : .62)) / h - sh / 2);
      wall.c = w; wall.h = h; wall.slot = { x: (sx + sw / 2) * w, y: (sy + sh / 2) * h, w: sw * w, h: sh * h }; wall.cells = [];
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (x < sx || x >= sx + sw || y < sy || y >= sy + sh) wall.cells.push({ x: (x + .5) * w, y: (y + .5) * h, d: Math.hypot((x + .5) * w - wall.slot.x, (y + .5) * h - wall.slot.y) });
      W.put('wall', 0, 0, 0, 0, 0, 0, 0); W.spare('wall', 0);
    }
    letters(sm);
    for (const s of scenes) s.live?.(0, 0);
    W.upload(); wake(2);
  }

  // The name, letter by letter, exactly where the page would have set it
  function letters(sm: boolean) {
    const h1 = $('h1'), stage = h1.closest('.stage') as HTMLElement, sb = stage.getBoundingClientRect(), cv = document.createElement('canvas'), g = cv.getContext('2d')!, d = W.dpr;
    const items: { ch: string; r: DOMRect; size: number; word: number; font: string }[] = [];
    $$('span', h1).forEach((sp, word) => { const t = sp.firstChild!, cs = getComputedStyle(sp), size = parseFloat(cs.fontSize); [...t.textContent!].forEach((ch, i) => { const q = document.createRange(); q.setStart(t, i); q.setEnd(t, i + 1); items.push({ ch, r: q.getBoundingClientRect(), size, word, font: `600 ${size * d}px ${cs.fontFamily}` }); }); });
    const cw = Math.ceil(Math.max(...items.map(i => i.r.width)) * d) + 8, ch = Math.ceil(Math.max(...items.map(i => i.r.height)) * d) + 8;
    cv.width = cw * 4; cv.height = ch * 4; g.fillStyle = '#fff';
    W.setName(cv, items.map((it, i) => {
      const X = i % 4 * cw, Y = Math.floor(i / 4) * ch; g.font = it.font; const m = g.measureText(it.ch), content = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
      g.fillText(it.ch, X + 4, Y + 4 + (it.r.height * d - content) / 2 + m.fontBoundingBoxAscent);
      const w = it.r.width + 8 / d, h = it.r.height + 8 / d;
      return { r: { x: it.r.left - sb.left - 4 / d, y: it.r.top - sb.top - 4 / d, w, h }, uv: [X / cv.width, Y / cv.height, w * d / cv.width, h * d / cv.height] as [number, number, number, number], z: sm && it.word ? 250 : -90 };
    }));
  }

  /* ---------- pointer, touch and drag ---------- */
  const ptr = { x: 0, y: 0, on: false, down: false, type: 'mouse', heat: 0, last: -9, mx: 0, my: 0 }, spin = { yaw: 0, pitch: 0, held: false, x: 0, y: 0 }, rips = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; let rip = 0, awake = 0;
  const wake = (s: number) => { awake = Math.max(awake, now() + s); };
  const ripple = (x: number, y: number) => { rips[rip++ % 3] = [x, y, .001]; wake(2.5); };
  const moved = (x: number, y: number) => { ptr.x = x; ptr.y = y; ptr.on = true; ptr.last = now(); wake(1.5); };
  addEventListener('pointermove', e => {
    ptr.type = e.pointerType; moved(e.clientX, e.clientY);
    if (spin.held) { const dx = e.clientX - spin.x, dy = e.clientY - spin.y; spin.x = e.clientX; spin.y = e.clientY; if (scenes[at].el.id === 'experience') { tower.spin += dx * .009; tower.v = dx * .4; } else { spin.yaw = clamp(spin.yaw + dx * .003, -.75, .75); spin.pitch = clamp(spin.pitch - dy * .002, -.4, .4); } }
    pile?.drag(e.clientX, e.clientY);
  }, { passive: true });
  addEventListener('touchmove', e => { const t = e.touches[0]; ptr.type = 'touch'; moved(t.clientX, t.clientY); }, { passive: true });
  addEventListener('pointerdown', e => {
    const t = e.target as HTMLElement; ptr.type = e.pointerType; moved(e.clientX, e.clientY);
    if (e.button || t.closest('a,button,.nav,.ask')) return;
    ptr.down = true; playing = !t.closest('h1,h2,h3,p,dl'); const s = scenes[at], id = s.el.dataset.scene;
    if (id === 'hundred') { if (e.pointerType !== 'mouse' || !pile?.grab(e.clientX, e.clientY)) pile?.kick(e.clientX, e.clientY); }
    else if (id === 'tools') { const k = keys.find(q => e.clientX > q.r.x && e.clientX < q.r.x + q.r.w && e.clientY > q.r.y && e.clientY < q.r.y + q.r.h); if (k) { k.hit = now(); wake(2); } }
    else if (id === 'contact') { if (!s.el.classList.contains('lit') && Math.min(Math.hypot(e.clientX - wall.bx, e.clientY - wall.by), Math.hypot(e.clientX - wall.slot.x, e.clientY - wall.slot.y)) < Math.max(wall.slot.w, 90)) glide(s.top + s.len, 1.6); }
    else if (id !== 'speed') ripple(e.clientX, e.clientY);
    if ((s.drag || id === 'exp') && !t.closest('h1,h2,h3,p,dl,li')) { Object.assign(spin, { held: true, x: e.clientX, y: e.clientY }); if (e.pointerType === 'mouse') { e.preventDefault(); root.style.cursor = 'grabbing'; } }
  });
  let playing = false; // dragging boxes must not select the words next to them
  document.addEventListener('selectstart', e => { if (playing) e.preventDefault(); });
  const up = () => { playing = false;  ptr.down = false; spin.held = false; root.style.cursor = ''; pile?.drop(); wake(2); };
  addEventListener('pointerup', e => { up(); if (e.pointerType !== 'mouse') ptr.on = false; }); addEventListener('pointercancel', up); addEventListener('touchend', () => { ptr.on = false; wake(1.5); }, { passive: true });
  document.addEventListener('pointerleave', () => { ptr.on = false; wake(1.5); });
  keys.forEach(k => k.e.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { k.hit = now(); wake(2); } }));

  /* ---------- jumping: far away means the boxes fly straight there ---------- */
  let sy = scrollY, at = 0, tele: { from: Look; t: number } | null = null, final = base(), glider: gsap.core.Tween | null = null;
  const glide = (y: number, d: number) => { glider?.kill(); const o = { y: scrollY }; glider = gsap.to(o, { y, duration: d, ease: 'power2.inOut', onUpdate: () => scrollTo(0, o.y) }); };
  addEventListener('wheel', () => glider?.kill(), { passive: true }); addEventListener('touchstart', () => glider?.kill(), { passive: true });
  const spot = (id: string) => {
    if (id === 'top') return 0;
    const i = $$('.proj').findIndex(p => p.id === id), w = scenes[1]; if (i >= 0) return w.top + w.len * (i + .82) / 5;
    const s = scenes.find(q => q.el.id === id); return s && s.top + s.len * (id === 'contact' ? 1 : id === 'work' ? .1 : .02);
  };
  const jump = (hash: string) => { const y = spot(hash.slice(1)); if (y === undefined) return false; scrollTo({ top: Math.round(y), behavior: 'instant' }); wake(2); return true; };
  document.addEventListener('click', e => {
    const a = (e.target as HTMLElement).closest('a[href^="#"]') as HTMLAnchorElement | null; if (!a || e.ctrlKey || e.metaKey || e.shiftKey || !root.classList.contains('move')) return;
    const h = a.getAttribute('href')!; if (jump(h)) { e.preventDefault(); history.pushState(null, '', h); const f = $(h); f?.setAttribute('tabindex', '-1'); f?.focus({ preventScroll: true }); if (f) f.style.outline = 'none'; }
  });
  addEventListener('popstate', () => { if (location.hash) jump(location.hash); });
  // keyboard: bring a focused link's scene into view
  document.addEventListener('focusin', e => { const t = e.target as HTMLElement, s = scenes.find(q => q.el.contains(t)); if (!s || t === s.el || !t.matches(':focus-visible')) return; const pr = t.closest('.proj'); if (pr) jump('#' + pr.id); else if (s.el.id === 'contact') jump('#contact'); else if (t.closest('.strip')) jump('#top'); });

  /* ---------- one frame ---------- */
  const texOf = (f: Form) => W.pics.get(f as Pic);
  const heads = $$('.split').map(h => { const s = SplitText.create(h, { type: 'words,chars', mask: 'chars' }); return { h, scene: scenes.find(q => q.el.contains(h))!, tl: gsap.from(s.chars, { yPercent: 115, duration: .7, ease: 'expo.out', stagger: .014, paused: true }), in: false }; });
  let t0 = now(), slow = 0, seen = 0, py = scrollY;
  frame = () => {
    const t = now(), raw = t - t0, dt = Math.min(raw, .05); t0 = t;
    const y = scrollY, dy = y - py; py = y;
    if (Math.abs(y - sy) > W.SH * 1.9 && ready) { tele = { from: { ...final, ...(final.t < .5 ? { b: final.a } : {}) }, t: 0 }; sy = y; }
    if (Math.abs(y - sy) > .05) { sy += (y - sy) * (1 - Math.exp(-dt * (ptr.type === 'mouse' ? 9 : 15))); if (Math.abs(y - sy) < .3) sy = y; wake(.4); }

    at = 0; for (let i = 0; i < scenes.length; i++) if (sy >= scenes[i].top - W.SH + 1) at = i;
    const s = scenes[at], p = clamp((sy - s.top) / s.len), enter = at ? clamp((sy - s.top + W.SH) / W.SH) : 1;
    const live = scenes[at].live || (enter < 1 && scenes[at - 1]?.live) || tele;
    if (!live && t > awake) return;
    bar.style.transform = `scaleX(${clamp(y / (root.scrollHeight - innerHeight))})`;

    scenes.forEach((q, i) => { if (Math.abs(i - at) < 2 || tele) q.dom?.(clamp((sy - q.top) / q.len), i ? clamp((sy - q.top + W.SH) / W.SH) : 1); });
    for (const h of heads) { const e = clamp((sy - h.scene.top + W.SH) / W.SH), v = h.in ? e > .3 : e > .62; if (v !== h.in) { h.in = v; v ? h.tl.timeScale(1).play() : h.tl.timeScale(2).reverse(); } }

    // what this scene wants, blended with the one we are leaving
    let L: Look = { ...base(), ...s.look(p, enter) };
    const nums = ['yaw', 'pitch', 'roll', 'dolly', 'px', 'py', 'pz', 'solid', 'fog', 'name', 'drift', 'push', 'tilt'] as const;
    const blend = (F: Look, k: number) => { const q = io(k); for (const n of nums) L[n] = lerp(F[n], L[n], q); };
    if (enter < 1) { const F: Look = { ...base(), ...scenes[at - 1].look(1, 1) }, k = clamp(enter / .94); L = { ...L, ...s.into, a: F.b, b: L.a, t: k }; blend(F, k); }
    if (tele) { tele.t = Math.min(1, tele.t + dt / 1.15); if (enter === 1) L = { ...L, a: tele.from.b, t: tele.t, satA: 1, flip: [0, 0], order: [.3, .3, 1], stag: .8, arc: [W.W * .16, 460, .1], turns: [0, 1, 0] }; blend(tele.from, tele.t); if (tele.t === 1) tele = null; }
    final = L;

    // movers: physics, tunnel, tower, keys, wall
    scenes.forEach((q, i) => { const f = q.live && (q.look(0, 1).b as Form); if (f && (L.a === f || L.b === f)) q.live!(i === at ? p : i < at ? 1 : 0, dt); });
    if (L.b === 'pile' && Math.abs(dy) > 14 && pile) pile.hop(Math.min(7, Math.abs(dy) * .07));

    // pointer
    const still = t - ptr.last > 1.3 && !ptr.down; ptr.heat += ((ptr.on && !still ? 1 : 0) - ptr.heat) * (1 - Math.exp(-dt * 7)); if (ptr.heat < .002) ptr.heat = 0;
    const tx = ptr.on && ptr.type === 'mouse' ? ptr.x / W.W * 2 - 1 : 0, ty = ptr.on && ptr.type === 'mouse' ? ptr.y / W.SH * 2 - 1 : 0, ease = 1 - Math.exp(-dt * 5);
    ptr.mx += (tx * ptr.heat - ptr.mx) * ease; ptr.my += (ty * ptr.heat - ptr.my) * ease;
    if (!spin.held) { const k = Math.exp(-dt * 3.2); spin.yaw *= k; spin.pitch *= k; if (Math.abs(spin.yaw) > .001) wake(.2); }
    if (ptr.heat || Math.abs(ptr.mx) > .001) wake(.1);
    rips.forEach(r => { if (r[2]) { r[2] += dt; if (r[2] > 2.4) r[2] = 0; else wake(.1); } });

    // hand it to the GPU
    const u = W.u, A = texOf(L.a), B = texOf(L.b);
    u.uA.value = FORMS.indexOf(L.a); u.uB.value = FORMS.indexOf(L.b); u.uT.value = L.t; u.uStag.value = L.stag; u.uOrder.value = L.order; u.uArc.value = L.arc; u.uTurns.value = L.turns; u.uFlip.value = L.flip; u.uSatA.value = L.satA; u.uBurst.value = L.burst;
    u.uTexA.value = A?.tex || W.blank; u.uTexB.value = B?.tex || W.blank; u.uCutA.value = A?.cut || W.blank; u.uCutB.value = B?.cut || W.blank; u.uSolid.value = L.solid; u.uFog.value = L.fog;
    u.uCam.value = [L.yaw + spin.yaw + ptr.mx * .1 * L.tilt, L.pitch + spin.pitch - ptr.my * .07 * L.tilt, L.roll, L.dolly]; u.uPiv.value = [L.px, L.py, L.pz];
    u.uPtr.value = [ptr.x, ptr.y, ptr.heat * L.push, small.matches ? 120 : 190]; u.uRip.value = rips; W.nu.uDrift.value = L.drift;
    const lit = root.classList.contains('white'); W.gl.clearColor(+lit, +lit, +lit, 1);
    W.render(L.a === 'read' ? L.name * (L.b === 'read' ? 1 : 1 - span(L.t, 0, .3)) : 0);

    // A slow graphics card gets fewer pixels, never fewer boxes. 33 ms is normal on an iPhone in low power mode, so it does not count as slow.
    if (live && raw < .5) { slow = slow * .95 + raw * .05; if (++seen > 90 && slow > .043 && W.dpr > 1.5) { W.dpr = 1.5; W.resize(W.W, W.H, W.SH); seen = 0; slow = 0; } }
  };

  /* ---------- go ---------- */
  const plates = Object.fromEntries($$('.plate').map(p => [p.dataset.photo!, p]));
  const mask = async (id: string) => { const i = new Image(); i.src = plates[id].dataset.cut!; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth >> 1; c.height = i.naturalHeight >> 1; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(i, 0, 0, c.width, c.height); masks[id] = { d: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height }; };
  const loadPhoto = (id: 'read' | 'station') => W.load(id, plates[id].dataset.back!, plates[id].dataset.cut!);
  const loadShots = () => Promise.all($$('.shot').map((s, i) => W.load(`s${i}` as Pic, small.matches ? s.dataset.m! : s.dataset.d!)));
  const rest = () => Promise.all([loadPhoto('station'), loadShots()]).then(() => wake(1));
  const fam = getComputedStyle($('h1')).fontFamily.split(',')[0];
  await Promise.all([loadPhoto('read'), mask('read'), mask('station'), Promise.race([document.fonts.load(`600 100px ${fam}`), new Promise(r => setTimeout(r, 2500))])]);
  layout(); ready = true; sy = py = scrollY;
  // a shared link such as /#contact opens on the finished scene, but a reload keeps the reader's place
  if (location.hash && (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming)?.type === 'navigate' && jump(location.hash)) sy = py = scrollY;
  gsap.ticker.lagSmoothing(0); gsap.ticker.add(frame); wake(3); frame();
  root.classList.add('gl');
  rest().catch(plain);
  import('./pile').then(m => { pile = new m.Pile(); layout(); });
  document.fonts.ready.then(() => layout());

  let wasSmall = small.matches, timer = 0;
  new ResizeObserver(() => { clearTimeout(timer); timer = window.setTimeout(() => {
    if (canvas.clientWidth === W.W && canvas.clientHeight === W.H && scenes[0].stage.clientHeight === W.SH) return;
    if (innerHeight < 420) return;
    const keep = scenes[at], p = (sy - keep.top) / keep.len; layout(); scrollTo(0, keep.top + p * keep.len); sy = py = scrollY;
    if (wasSmall !== small.matches) { wasSmall = small.matches; loadShots().then(() => wake(1)); }
  }, 120); }).observe(canvas);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); gsap.ticker.remove(frame); });
  canvas.addEventListener('webglcontextrestored', async () => { W = new World(canvas); await loadPhoto('read'); layout(); gsap.ticker.add(frame); wake(3); rest(); });
}
