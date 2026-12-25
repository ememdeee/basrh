// One cube, drawn 1,200 times. Each box knows two places (A and B) and uT carries it from one to the other.
// World units are CSS pixels: x right, y down, z towards the reader. At z = 0 a box lands exactly on its pixels.
const project = /* glsl */ `
uniform float uD;
uniform vec4 uCam;   // yaw, pitch, roll, dolly
uniform vec3 uPiv;
uniform vec4 uView;  // optical centre x, y, canvas width, height
mat3 turn(vec3 r) {
  vec3 s = sin(r), c = cos(r);
  return mat3(c.y,0.,-s.y, 0.,1.,0., s.y,0.,c.y) * mat3(1.,0.,0., 0.,c.x,s.x, 0.,-s.x,c.x) * mat3(c.z,s.z,0., -s.z,c.z,0., 0.,0.,1.);
}
vec4 clip(vec3 p) {
  float d = uD - p.z, w = d / uD;
  vec2 n = ((p.xy - uView.xy) + uView.xy * w) * 2. / uView.zw - w;
  return vec4(n.x, -n.y, (d * (9000. + 30.) - 2. * 9000. * 30.) / (9000. - 30.) / uD, w);
}`;

export const boxVertex = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
in vec3 position; in vec3 normal; in vec4 seed;
uniform sampler2D tData;
uniform float uA, uB, uT, uStag, uSolid, uFog, uGrid;
uniform vec3 uOrder, uArc, uTurns;
uniform vec2 uFlip;
uniform vec4 uPtr, uBurst;
uniform vec3 uRip[3];
${project}
out vec2 vQ, vUvA, vUvB;
out vec3 vN;
flat out vec2 vH;
flat out vec2 vImg, vTone;
flat out float vMix, vLine, vSat, vSolid;
out float vFog;
const float PI = 3.14159265;
void main() {
  int id = gl_InstanceID, a = int(uA) * 4, b = int(uB) * 4;
  vec4 a0 = texelFetch(tData, ivec2(id, a), 0), a1 = texelFetch(tData, ivec2(id, a + 1), 0), a2 = texelFetch(tData, ivec2(id, a + 2), 0), a3 = texelFetch(tData, ivec2(id, a + 3), 0);
  vec4 b0 = texelFetch(tData, ivec2(id, b), 0), b1 = texelFetch(tData, ivec2(id, b + 1), 0), b2 = texelFetch(tData, ivec2(id, b + 2), 0), b3 = texelFetch(tData, ivec2(id, b + 3), 0);

  // who goes first
  vec2 at = clamp(b0.xy / uView.zw, 0., 1.);
  at = mix(at, 1. - at, step(uOrder.xy, vec2(-.0001)));
  float o = dot(vec3(at, seed.x), abs(uOrder)) / max(.001, abs(uOrder.x) + abs(uOrder.y) + abs(uOrder.z));
  float e = clamp(uT * (1. + uStag) - o * uStag, 0., 1.);
  e = e < .5 ? 4. * e * e * e : 1. - pow(2. - 2. * e, 3.) / 2.;
  float mid = sin(PI * e);

  vec3 c = mix(a0.xyz, b0.xyz, e), size = mix(a1.xyz, b1.xyz, e) * (1. - uArc.z * mid);
  c.xy += (seed.yz - .5) * 2. * uArc.x * mid;
  c.z += (.25 + seed.w) * uArc.y * mid;
  vec3 r = mix(a3.xyz, b3.xyz, e) + uTurns * sign(seed.yzw - .5) * 2. * PI * e;
  r.xy += uFlip * PI * (e < .5 ? e : e - 1.);

  // colour spreads out box by box
  float far = length(c.xy - uBurst.xy) + seed.x * 40.;
  vSat = 1. - smoothstep(uBurst.z - uBurst.w, uBurst.z, far);
  c.z += vSat * (1. - vSat) * 4. * 60. * step(.5, b0.w);

  mat3 C = turn(uCam.yxz);
  vec3 wc = C * (c - uPiv) + uPiv; wc.z += uCam.w;

  // pointer and taps push the boxes
  float k = uD / max(40., uD - wc.z);
  vec2 s = uView.xy + (wc.xy - uView.xy) * k, away = s - uPtr.xy;
  float near = 1. - smoothstep(0., uPtr.w, length(away)), lift = uPtr.z * near * near;
  for (int i = 0; i < 3; i++) if (uRip[i].z > 0.) {
    float w = (length(s - uRip[i].xy) - uRip[i].z * 900.) / 90.;
    lift += 95. * exp(-w * w) * exp(-uRip[i].z * 1.7);
  }
  wc.z += lift;
  r.xy += vec2(-away.y, away.x) / max(uPtr.w, 1.) * near * uPtr.z * .009;

  float busy = max(mid, min(1., abs(lift) / 24.));
  vec2 grow = step(.5, max(a0.w, b0.w)) * step(.5, size.xy) * .7 * (1. - busy);
  vec3 full = size + vec3(grow, 0.);
  vec3 v = turn(r) * (position * full);
  // Picture boxes narrow along the line of sight, so from the front their sides stay hidden and the photo has no cracks
  float zb = c.z - size.z * .5, zf = c.z + size.z * .5, taper = (uD - zb) / max(40., uD - zf);
  vec2 back = (uView.xy + (c.xy - uView.xy) * taper) + v.xy * taper * .97 - c.xy;
  v.xy = mix(v.xy, back, step(position.z, 0.) * mix(step(.5, a0.w), step(.5, b0.w), e) * (1. - mid));
  vec3 p = wc + C * v;
  gl_Position = clip(p);

  vN = C * (turn(r) * normal);
  vec2 dims = abs(normal.z) > .5 ? full.xy : abs(normal.x) > .5 ? full.zy : full.xz;
  vec2 q = abs(normal.z) > .5 ? position.xy : abs(normal.x) > .5 ? position.zy : position.xz;
  vQ = q * dims; vH = dims * .5;        // pixels from the middle of this face, and half its size
  vec2 uv = position.xy * full.xy / max(size.xy, vec2(.001)) + .5;
  vUvA = a2.xy + uv * a2.zw; vUvB = b2.xy + uv * b2.zw;
  vImg = vec2(a0.w, b0.w); vTone = vec2(a1.w, b1.w);
  vMix = dot(abs(uFlip), vec2(1.)) > 0. ? step(.5, e) : smoothstep(.35, .65, e);
  vLine = clamp(mix(a3.w, b3.w, e) + busy * .7 + uGrid, 0., 1.);
  vSolid = step(seed.y, uSolid - .001);
  vFog = clamp(1. + (p.z) / uFog, 0., 1.);
}`;

export const boxFragment = /* glsl */ `#version 300 es
precision highp float;
in vec2 vQ, vUvA, vUvB;
in vec3 vN;
flat in vec2 vH;
flat in vec2 vImg, vTone;
flat in float vMix, vLine, vSat, vSolid;
in float vFog;
uniform sampler2D uTexA, uTexB, uCutA, uCutB;
uniform float uSatA, uDpr;
out vec4 color;
float grey(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
// 1 = the picture, 2 = only the person in it (the whole tile once solid)
vec4 pic(sampler2D t, sampler2D c, vec2 uv, float kind) {
  vec3 back = texture(t, uv, -.6).rgb; vec4 cut = texture(c, uv, -.6);
  return kind > 1.5 ? vec4(mix(cut.rgb, mix(back, cut.rgb, cut.a), vSolid), max(cut.a, vSolid)) : vec4(back, 1.);
}
void main() {
  vec4 pa = pic(uTexA, uCutA, vUvA, vImg.x), pb = pic(uTexB, uCutB, vUvB, vImg.y);
  vec3 ca = vImg.x > .5 ? mix(vec3(grey(pa.rgb)), pa.rgb, uSatA) : vec3(vTone.x);
  vec3 cb = vImg.y > .5 ? mix(vec3(grey(pb.rgb)), pb.rgb, vSat) : vec3(vTone.y);
  vec3 c = mix(ca, cb, vMix);
  float al = mix(vImg.x > 1.5 ? pa.a : 1., vImg.y > 1.5 ? pb.a : 1., vMix);
  vec3 n = normalize(vN);
  c *= mix(.42 + .34 * max(0., -n.y) + .12 * max(0., n.x), 1., smoothstep(.1, .85, abs(n.z)));
  // white edges, or black ones on white boxes
  vec2 d = (vH - abs(vQ)) / max(fwidth(vQ), vec2(.0001));
  float ln = 1. - smoothstep(uDpr * .8, uDpr * .8 + 1., min(d.x, d.y));
  float plain = mix(step(vImg.x, .5) * vTone.x, step(vImg.y, .5) * vTone.y, vMix);
  c = mix(c, vec3(1. - step(.5, plain)), ln * vLine);
  if (al < .02) discard;
  color = vec4(c * vFog, al);
}`;

// The name: one card per letter, hanging between the wall and the person
export const nameVertex = /* glsl */ `#version 300 es
precision highp float;
in vec3 position; in vec4 rect; in vec4 uvr; in vec2 depth;
uniform float uDrift;
${project}
out vec2 vUv;
void main() {
  float z = depth.x, k = (uD - z) / uD;
  vec3 c = vec3(uView.xy + (rect.xy + (position.xy + .5) * rect.zw - uView.xy) * k, z + (depth.y - .25) * 620. * uDrift);
  vec3 p = turn(uCam.yxz) * (c - uPiv) + uPiv; p.z += uCam.w;
  gl_Position = clip(p);
  vUv = uvr.xy + (position.xy + .5) * uvr.zw;
}`;
export const nameFragment = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv; uniform sampler2D tText; uniform float uAlpha; out vec4 color;
void main() { float a = texture(tText, vUv).a * uAlpha; if (a < .01) discard; color = vec4(vec3(1.), a); }`;
