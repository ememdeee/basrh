// 100 visits as real falling boxes. Matter.js does the physics in 2D; the boxes themselves are drawn in 3D.
import Matter from 'matter-js';
import { rnd, type World, type Rect } from './world';
const { Engine, Bodies, Body, Composite, Constraint } = Matter;

export class Pile {
  engine = Engine.create({ gravity: { x: 0, y: 1.5 } });
  cubes: { hx: number; hy: number; x: number; y: number; a: number; out: boolean; back: number; body: Matter.Body }[] = [];
  s = 30; stay = 100; walls: Matter.Body[] = []; push: Matter.Body; hold: Matter.Constraint | null = null; acc = 0;
  order = Array.from({ length: 100 }, (_, i) => i).sort((a, b) => rnd(a + .3) - rnd(b + .3));

  constructor() {
    this.push = Bodies.circle(-900, -900, 46, { isStatic: true });
    Composite.add(this.engine.world, this.push);
  }
  layout(r: Rect, W: number, floor: number) {
    const c = r.w / 10, s = c * .84, k = this.cubes.length ? s / this.s : 1; this.s = s;
    Composite.remove(this.engine.world, this.walls);
    this.walls = [Bodies.rectangle(W / 2, floor + 100, W + 800, 200, { isStatic: true }), Bodies.rectangle(-100, floor - 1500, 200, 5000, { isStatic: true }), Bodies.rectangle(W + 100, floor - 1500, 200, 5000, { isStatic: true })];
    Composite.add(this.engine.world, this.walls);
    for (let i = 0; i < 100; i++) {
      const hx = r.x + (i % 10 + .5) * c, hy = r.y + (Math.floor(i / 10) + .5) * c, q = this.cubes[i];
      if (q) { q.hx = hx; q.hy = hy; if (!q.out) { q.x = hx; q.y = hy; } Body.scale(q.body, k, k); if (q.out) Body.setPosition(q.body, { x: Math.min(q.x, W - s), y: Math.min(q.y, floor - s) }); }
      else this.cubes.push({ hx, hy, x: hx, y: hy, a: 0, out: false, back: 1, body: Bodies.rectangle(hx, hy, s, s, { restitution: .32, friction: .4, density: .002 }) });
    }
  }
  // how many visits are still on the page
  set(n: number) {
    if (n === this.stay) return; this.stay = n;
    this.order.forEach((id, k) => {
      const q = this.cubes[id], out = k >= n; if (out === q.out) return; q.out = out;
      if (out) {
        Body.setPosition(q.body, { x: q.x, y: q.y }); Body.setAngle(q.body, 0);
        Body.setVelocity(q.body, { x: (rnd(id) - .5) * 9, y: -3 - rnd(id + 4) * 5 }); Body.setAngularVelocity(q.body, (rnd(id + 9) - .5) * .3);
        Composite.add(this.engine.world, q.body);
      } else { q.back = 0; if (this.hold && this.hold.bodyB === q.body) this.drop(); Composite.remove(this.engine.world, q.body); }
    });
  }
  kick(x: number, y: number, power = 1) {
    for (const q of this.cubes) if (q.out) {
      const dx = q.x - x, dy = q.y - y, d = Math.hypot(dx, dy); if (d > 230) continue;
      const f = (1 - d / 230) * 17 * power; Body.setVelocity(q.body, { x: q.body.velocity.x + dx / (d + 8) * f, y: q.body.velocity.y + dy / (d + 8) * f - f * .75 }); Body.setAngularVelocity(q.body, (rnd(q.hx + q.hy) - .5) * .5);
    }
  }
  hop(v: number) { for (const q of this.cubes) if (q.out && Math.abs(q.body.velocity.y) < 2) Body.setVelocity(q.body, { x: q.body.velocity.x + (rnd(q.hx) - .5) * v, y: -v * (.4 + rnd(q.hy)) }); }
  grab(x: number, y: number) {
    let near = null as null | Pile['cubes'][0], best = this.s * 1.3;
    for (const q of this.cubes) if (q.out) { const d = Math.hypot(q.x - x, q.y - y); if (d < best) { best = d; near = q; } }
    if (!near) return false;
    this.hold = Constraint.create({ pointA: { x, y }, bodyB: near.body, stiffness: .12, damping: .1, length: 0 }); Composite.add(this.engine.world, this.hold); return true;
  }
  drag(x: number, y: number) { if (this.hold) this.hold.pointA = { x, y }; }
  drop() { if (this.hold) Composite.remove(this.engine.world, this.hold); this.hold = null; }
  pointer(x: number, y: number, on: boolean) {
    const px = on && !this.hold ? x : -900, py = on && !this.hold ? y : -900, jump = Math.hypot(px - this.push.position.x, py - this.push.position.y) > 260;
    Body.setVelocity(this.push, jump ? { x: 0, y: 0 } : { x: (px - this.push.position.x) * .6, y: (py - this.push.position.y) * .6 }); Body.setPosition(this.push, { x: px, y: py });
  }
  step(W: World, dt: number) {
    this.acc = Math.min(this.acc + dt * 1000, 50);
    while (this.acc >= 16.6) { Engine.update(this.engine, 16.6); this.acc -= 16.6; }
    const s = this.s, h = s / 2; let i = 0;
    for (const q of this.cubes) {
      if (q.out) { q.x = q.body.position.x; q.y = q.body.position.y; q.a = q.body.angle; if (q.y > W.SH + 900) Body.setPosition(q.body, { x: q.hx, y: -60 }); }
      else if (q.back < 1) { q.back = Math.min(1, q.back + dt * 2.2); const k = 1 - Math.exp(-dt * 11); q.x += (q.hx - q.x) * k; q.y += (q.hy - q.y) * k; q.a += (Math.round(q.a / (Math.PI / 2)) * Math.PI / 2 - q.a) * k; if (q.back === 1) { q.x = q.hx; q.y = q.hy; q.a = 0; } }
      const c = Math.cos(q.a) * h / 2, n = Math.sin(q.a) * h / 2;
      for (let k = 0; k < 8; k++) {
        const a = k & 1 ? 1 : -1, b = k & 2 ? 1 : -1;
        W.put('pile', i++, q.x + a * c - b * n, q.y + a * n + b * c, k & 4 ? h : 0, h, h, h, { tone: 1, r: [0, 0, q.a], line: k & 4 ? .3 : .3 });
      }
    }
    for (const q of this.cubes) W.put('pile', i++, q.hx, q.hy, -s * 1.1, s / .84, s / .84, 1, { line: .34 });
    W.spare('pile', i); W.uploadForm('pile');
  }
}
