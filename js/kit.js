/* The clay box: a small builder that melts simple shapes into one mesh, the soft shared material, the fur, and the animal rig. */
import * as T from '../lib/three.js';
export { T };
export const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const hash = (x, y = 0, z = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x, y, s = 0) => { const X = Math.floor(x), Y = Math.floor(y), f = x - X, g = y - Y, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(X, Y, s), hash(X + 1, Y, s), u), lerp(hash(X, Y + 1, s), hash(X + 1, Y + 1, s), u), v); };
/* shared by every material, set once per frame by the world */
export const U = { time: { value: 0 }, wind: { value: 1 }, rim: { value: new T.Color('#ffffff') }, rimK: { value: .3 }, snow: { value: 0 } };
const CC = new Map(), col = c => { if (c instanceof T.Color) return c; let k = CC.get(c); if (!k) CC.set(c, k = new T.Color(c)); return k; };
export const mix = (a, b, k) => new T.Color().lerpColors(col(a), col(b), k);

/* ---- the one material nearly everything uses. Attribute fx = (sway in the wind, own light) ---- */
export function clay(opt = {}) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: 0, ...opt });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: U.time, uWind: U.wind, uRim: U.rim, uRimK: U.rimK, uSnow: U.snow });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 fx; varying float vGlow; varying vec3 vUp; uniform float uTime,uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vGlow=fx.y; vUp=normalize((modelMatrix*vec4(objectNormal,0.)).xyz);
      { vec4 o=modelMatrix*vec4(0.,0.,0.,1.);
      #ifdef USE_INSTANCING
        o=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
      #endif
        float w=sin(uTime*1.6+o.x*.7+o.z*.5)+.5*sin(uTime*3.7+o.x*1.9+position.y*2.); transformed.x+=w*fx.x*uWind*.06; transformed.z+=cos(uTime*1.3+o.z)*fx.x*uWind*.03; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; varying vec3 vUp; uniform vec3 uRim; uniform float uRimK,uSnow;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.96,1.),uSnow*smoothstep(.45,.75,vUp.y)*(1.-step(.01,vGlow)));')
      .replace('#include <opaque_fragment>', 'outgoingLight+=uRim*uRimK*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.)*(.4+.6*max(0.,vUp.y+.3))+diffuseColor.rgb*vGlow;\n#include <opaque_fragment>');
  };
  return m;
}
export const CLAY = clay(), GLASS = clay({ transparent: true, opacity: .55, roughness: .15, depthWrite: false }), SHINY = clay({ roughness: .25, metalness: .1 });

/* ---- builder ---- */
const G = {}, geo = (k, f) => G[k] ??= f();
const round = (w, h, d, r) => { const g = new T.BoxGeometry(w, h, d, 5, 5, 5), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3(); r = Math.min(r, w / 2, h / 2, d / 2); const cut = (x, a) => Math.sign(x) * (Math.abs(x) > a * .45 ? a / 2 : Math.abs(x) > a * .25 ? a / 2 - r * .4 : a / 2 - r); for (let i = 0; i < p.count; i++) { v.set(cut(p.getX(i), w), cut(p.getY(i), h), cut(p.getZ(i), d)); c.set(clamp(v.x, r - w / 2, w / 2 - r), clamp(v.y, r - h / 2, h / 2 - r), clamp(v.z, r - d / 2, d / 2 - r)); v.sub(c); if (v.lengthSq() < 1e-9) v.fromBufferAttribute(n, i); v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z); } return g; };
const E = new T.Euler(), Q = new T.Quaternion(), M4 = new T.Matrix4(), V = new T.Vector3(), S3 = new T.Vector3(), N = new T.Vector3();
export class Clay {
  constructor() { this.p = []; this.n = []; this.c = []; this.f = []; this.i = []; }
  /* o: s scale, r rotation, glow, sway (number or function of the finished point), top (colour towards the top), pat (colour from the point on the shape) */
  add(g, at = [0, 0, 0], c = '#fff', o = {}) {
    const s = o.s ?? 1, base = this.p.length / 3, P = g.attributes.position, L = g.attributes.normal; S3.set(...(Array.isArray(s) ? s : [s, s, s])); E.set(...(o.r || [0, 0, 0])); M4.compose(V.set(...at), Q.setFromEuler(E), S3);
    g.boundingBox || g.computeBoundingBox(); const lo = g.boundingBox.min.y, hi = g.boundingBox.max.y || 1;
    for (let i = 0; i < P.count; i++) {
      V.fromBufferAttribute(P, i); const k = (V.y - lo) / (hi - lo || 1); let q = o.pat ? col(o.pat(V.x, V.y, V.z)) : o.top ? mix(c, o.top, k) : col(c); const sh = o.flat || o.glow ? 1 : .84 + .16 * Math.min(1, k * 1.6);
      if (o.warp) o.warp(V); V.applyMatrix4(M4); N.fromBufferAttribute(L, i).divide(S3).applyQuaternion(Q).normalize(); this.p.push(V.x, V.y, V.z); this.n.push(N.x, N.y, N.z); this.c.push(q.r * sh, q.g * sh, q.b * sh); this.f.push(typeof o.sway === 'function' ? o.sway(V) : o.sway || 0, o.glow || 0);
    }
    if (g.index) for (const x of g.index.array) this.i.push(base + x); else for (let i = 0; i < P.count; i++) this.i.push(base + i); return this;
  }
  ball(r, at, c, o = {}) { const d = o.d || (r > .3 ? 20 : 14); return this.add(geo('b' + d, () => new T.SphereGeometry(1, d, Math.ceil(d * .7))), at, c, { ...o, s: Array.isArray(o.s) ? o.s.map(x => x * r) : r }); }
  box(w, h, d, at, c, o = {}) { const R = o.R ?? Math.min(w, h, d) * .3; return this.add(geo(['x', w, h, d, R].join(), () => round(w, h, d, R)), at, c, o); }
  cyl(a, b, h, at, c, o = {}) { const n = o.d || 14; return this.add(geo(['y', a, b, h, n].join(), () => new T.CylinderGeometry(a, b, h, n, o.seg || 1)), at, c, o); }
  cone(r, h, at, c, o = {}) { const n = o.d || 14; return this.add(geo(['c', r, h, n].join(), () => new T.ConeGeometry(r, h, n, 3)), at, c, o); }
  cap(r, l, at, c, o = {}) { return this.add(geo(['p', r, l].join(), () => new T.CapsuleGeometry(r, l, 5, 12)), at, c, o); }
  tor(R, r, at, c, o = {}) { const a = o.arc || TAU; return this.add(geo(['t', R, r, a].join(), () => new T.TorusGeometry(R, r, 8, 24, a)), at, c, o); }
  rock(r, at, c, o = {}) { return this.add(geo('r' + (o.k || 0), () => { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); V.multiplyScalar(.82 + .3 * hash(Math.round(V.x * 9), Math.round(V.y * 9), Math.round(V.z * 9) + (o.k || 0))); p.setXYZ(i, V.x, V.y, V.z); } g.computeVertexNormals(); return g; }), at, c, { ...o, s: Array.isArray(o.s) ? o.s.map(x => x * r) : r }); }
  lathe(pts, at, c, o = {}) { return this.add(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), o.d || 18), at, c, o); }
  tube(pts, r, c, o = {}) { return this.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), o.seg || 18, r, 8), [0, 0, 0], c, o); }
  flat(shape, depth, at, c, o = {}) { return this.add(new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: o.bevel ?? .03, bevelThickness: o.bevel ?? .03, bevelSegments: 3, curveSegments: 10 }), at, c, o); }
  geometry() { const g = new T.BufferGeometry(), a = (n, d, k) => g.setAttribute(n, new T.Float32BufferAttribute(d, k)); a('position', this.p, 3); a('normal', this.n, 3); a('color', this.c, 3); a('fx', this.f, 2); g.setIndex(this.i); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
  mesh(mat = CLAY) { const m = new T.Mesh(this.geometry(), mat); m.castShadow = m.receiveShadow = mat !== GLASS; return m; }
}
export const clayMesh = (f, mat) => { const b = new Clay(); f(b); return b.mesh(mat); };
export const starShape = (R = .5, r = .24, n = 5) => { const s = new T.Shape(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI + Math.PI / 2, q = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return s; };
export const heartShape = (k = .5) => { const s = new T.Shape(); s.moveTo(0, -k * .9); s.bezierCurveTo(-k * 1.6, k * .1, -k * .8, k * 1.1, 0, k * .4); s.bezierCurveTo(k * .8, k * 1.1, k * 1.6, k * .1, 0, -k * .9); return s; };

/* ---- fur: the same skin drawn many times, each layer a little further out and a little thinner ---- */
const furMats = new Map();
function furMat(len, n, den) {
  const key = len + '|' + n + '|' + den; if (furMats.has(key)) return furMats.get(key);
  const m = new T.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: U.time, uWind: U.wind, uRim: U.rim, uRimK: U.rimK });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying float vH; uniform float uTime,uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vH=(float(gl_InstanceID)+1.)/${n.toFixed(1)}; vP=position*${den.toFixed(1)}; { vec3 pull=vec3(sin(uTime*2.+position.y*4.)*.18*uWind,-.55,0.); transformed+=(normalize(normal)+pull*vH)*vH*${len.toFixed(4)}; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying float vH; uniform vec3 uRim; uniform float uRimK; float hs(vec3 p){p=fract(p*.3183+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}')
      .replace('#include <color_fragment>', '#include <color_fragment>\n { vec3 c=floor(vP),f=fract(vP)-.5; float r=hs(c); if(vH>.25+r*.75||length(f)>.74*(1.-vH*.72)) discard; diffuseColor.rgb*=mix(.7,1.13,vH)*(.93+.14*r); }')
      .replace('#include <opaque_fragment>', 'outgoingLight+=uRim*uRimK*.9*vH*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);\n#include <opaque_fragment>');
  };
  furMats.set(key, m); return m;
}
const ID = new T.Matrix4();
export const FUR = { on: true };
export function furry(build, len = .07, n = 10, den = 26) {
  const b = new Clay(); build(b); const base = b.mesh(); if (!FUR.on || !len) return base;
  const f = new T.InstancedMesh(base.geometry, furMat(len, n, den), n); for (let i = 0; i < n; i++) f.setMatrixAt(i, ID); f.receiveShadow = true; f.castShadow = false; f.raycast = () => { }; f.isFur = true; base.add(f); return base;
}

/* ---- the animal rig: every creature in the game, from Pihe to the elephant, is this with different numbers ---- */
export function critter(o) {
  o = { fur: '#b9a3e8', belly: '#fff3e2', dark: '#5b4a8c', bw: .34, bh: .36, head: .43, neck: 0, legs: .2, limb: .1, len: .07, layers: 8, den: 26, eye: .075, eyeY: .02, eyeX: .34, cheeks: '#ff9db0', ...o };
  const root = new T.Group(), rig = new T.Group(), body = new T.Group(), head = new T.Group(), P = { root, rig, body, head, o }; root.add(rig); rig.add(body); const hipY = o.legs, H = o.head, chest = hipY + o.bh * 1.75 + o.neck;
  const bodyPat = o.bodyPat || ((x, y, z) => z > .45 && Math.abs(x) < .62 && y < .75 ? o.belly : o.fur), headPat = o.headPat || (() => o.fur);
  const skin = (f, len = o.len) => furry(f, len, o.layers, o.den);
  /* body */
  P.torso = skin(b => b.ball(1, [0, 0, 0], o.fur, { s: [o.bw, o.bh, o.bw * .92], pat: bodyPat, d: 22 }), o.blen ?? o.len); P.torso.position.y = hipY + o.bh * .85; body.add(P.torso);
  if (o.neck) { const n = skin(b => b.cyl(H * .42, H * .55, o.neck + .3, [0, 0, 0], o.fur, { pat: o.neckPat || (() => o.fur), d: 18, seg: 6 }), o.len * .8); n.position.y = hipY + o.bh * 1.6 + o.neck / 2; body.add(n); P.neck = n; }
  head.position.y = chest; body.add(head); const hc = H * .72; P.skull = skin(b => b.ball(1, [0, 0, 0], o.fur, { s: [H * (o.hx || 1.08), H * (o.hy || .94), H], pat: headPat, d: 26 })); P.skull.position.y = hc; head.add(P.skull);
  /* face */
  const face = new T.Group(); face.position.y = hc; head.add(face); P.face = face; const on = (x, y, k = 1) => { const X = x * H * (o.hx || 1.08), Y = y * H * (o.hy || .94), z = Math.sqrt(Math.max(0, 1 - x * x - y * y)) * H * k; return [X, Y, z]; }; P.on = on; P.eyes = [];
  for (const s of [-1, 1]) { const g = new T.Group(), e = clayMesh(b => { const r = o.eye; if (o.eyeRing) b.ball(r * 1.7, [0, 0, -.03], o.eyeRing, { s: [1, 1.05, .5] }); b.ball(r, [0, 0, 0], '#2a2140', { s: [1, 1.22, .55], flat: 1 }); b.ball(r * .36, [r * .3, r * .5, r * .48], '#fff', { glow: .9 }); b.ball(r * .17, [-r * .34, -r * .4, r * .47], '#fff', { glow: .7 }); }, SHINY); g.position.set(...on(o.eyeX * s, o.eyeY, 1.0)); g.position.z += o.len * .75; g.rotation.y = s * .3; e.castShadow = false; g.add(e); face.add(g); P.eyes.push(g); }
  face.add(P.mug = clayMesh(b => {
    const mz = o.muzzle, z0 = on(0, -.22)[2] + o.len * .6; if (mz) b.ball(mz.r || H * .36, [0, -H * .26, z0 - H * .1], mz.c || o.belly, { s: [1.15, .8, mz.z || .8] }); const nz = mz ? z0 - H * .1 + (mz.r || H * .36) * (mz.z || .8) : z0;
    if (o.nose !== null) b.ball(H * (o.nr || .1), [0, -H * .14, nz], o.nose || '#3a2a4e', { s: [1.25, .85, .7] }); P.mouthZ = nz - .01;
    if (!o.beak) for (const s of [-1, 1]) b.tor(H * .085, H * .02, [s * H * .085, -H * .27, nz - H * .03], '#4a3558', { arc: Math.PI, r: [0, 0, Math.PI], flat: 1 });
    if (o.cheeks) for (const s of [-1, 1]) { const q = on(.63 * s, -.24, 1); b.ball(H * .15, [q[0], q[1], q[2] + o.len * .55], o.cheeks, { s: [1, .7, .3], r: [0, s * .7, 0], flat: 1, glow: .08 }); }
    if (o.beak) o.beak(b, nz, H); if (o.faceX) o.faceX(b, on, H, nz);
  }));
  P.mouth = clayMesh(b => { b.ball(H * .11, [0, 0, 0], '#7d2440', { s: [1, 1, .5], flat: 1 }); b.ball(H * .07, [0, -H * .045, H * .025], '#ff8fa0', { s: [1, .6, .5], flat: 1 }); }); P.mouth.position.set(0, -H * .33, P.mouthZ - H * .03 + (o.beak ? .05 : 0)); P.mouth.scale.set(1, .01, 1); P.mouth.visible = !o.beak; face.add(P.mouth);
  /* ears */
  P.ears = []; if (o.ear) for (const s of [-1, 1]) { const g = new T.Group(), e = o.ear, m = skin(b => e.make ? e.make(b, H, s) : (b.ball(e.r || H * .3, [0, (e.r || H * .3) * .55, 0], e.c || o.fur, { s: e.s || [1, 1.05, .45] }), b.ball((e.r || H * .3) * .62, [0, (e.r || H * .3) * .5, (e.r || H * .3) * .26], e.i || o.dark, { s: e.s || [1, 1.05, .45] })), e.len ?? o.len * .55); g.position.set(s * H * (e.x || .68), hc + H * (e.y || .6), -.02); g.rotation.z = -s * (e.tilt ?? .45); g.userData.z = g.rotation.z; g.add(m); head.add(g); P.ears.push(g); }
  /* arms and legs turn at the shoulder and the hip */
  const limb = (x, y, z, l, r, c, tip, sx = 1) => { const g = new T.Group(); g.position.set(x, y, z); const m = skin(b => { b.cap(r, l, [0, -l / 2, 0], c, { s: [sx, 1, 1] }); if (tip) b.ball(r * 1.18, [0, -l, .015], tip, { s: [1.05 * sx, .85, 1.15] }); }, o.len * .5); g.add(m); body.add(g); g.m = m; return g; };
  P.arms = [-1, 1].map(s => { const g = o.wing ? (() => { const g = new T.Group(); g.position.set(s * o.bw * .9, hipY + o.bh * 1.35, 0); g.add(skin(b => b.ball(1, [s * .03, -o.bh * .5, -.02], o.wing, { s: [.07, o.bh * .72, o.bw * .62], pat: o.wingPat }), .02)); body.add(g); return g; })() : limb(s * o.bw * .86, hipY + o.bh * 1.3, .04, o.arm || .2, o.limb * .85, o.armC || o.fur, o.paw || o.dark); g.rotation.z = s * .5; g.side = s; return g; });
  P.legs = [-1, 1].map(s => { const g = new T.Group(); g.position.set(s * o.bw * .46, hipY + .05, 0); const m = clayMesh(b => { if (o.bird) { b.cyl(.022, .022, hipY, [0, -hipY / 2, 0], o.bird); b.ball(.085, [0, -hipY - .01, .06], o.bird, { s: [1, .3, 1.35] }); } else { b.cap(o.limb, Math.max(.01, hipY - o.limb), [0, -hipY / 2 + .02, 0], o.legC || o.dark); b.ball(o.limb * 1.12, [0, -hipY + .02, .045], o.foot || o.legC || o.dark, { s: [1.05, .65, 1.35] }); } }); g.add(m); g.m = m; body.add(g); return g; });
  /* tail: a chain that swings */
  P.tail = []; if (o.tail) { const t = o.tail, n = t.n || 4; let up = body; const c0 = new T.Group(); c0.position.set(0, hipY + o.bh * (t.y || .45), -o.bw * .75); c0.rotation.x = t.a ?? -1.0; body.add(c0); up = c0; for (let i = 0; i < n; i++) { const g = new T.Group(), L = t.l / n, r = t.r * (t.prof ? t.prof[i] : 1); if (i) { g.position.y = L; g.rotation.x = t.curl ?? .28; } g.userData.x = g.rotation.x; g.add(skin(b => b.ball(1, [0, L / 2, 0], t.c || o.fur, { s: [r, L * .78, r], pat: t.pat ? (x, y, z) => t.pat(i, y, x, z) : null }), t.len ?? o.len * 1.2)); up.add(g); up = g; P.tail.push(g); } }
  P.back = new T.Group(); P.back.position.set(0, hipY + o.bh, -o.bw * .9); body.add(P.back); P.hat = new T.Group(); P.hat.position.y = hc + H * (o.hy || .94) * .86; head.add(P.hat); P.chestY = hipY + o.bh * 1.55; P.hc = hc; P.height = chest + hc + H;
  if (o.dress) o.dress(P); if (o.scale) rig.scale.setScalar(o.scale); P.base = o.scale || 1;
  return new Actor(P);
}

/* ---- moods and moves. Everything is worked out from a few numbers each frame, so any animal can do any of it ---- */
export class Actor {
  constructor(P) { Object.assign(this, P); this.t = Math.random() * 9; this.blink = 1 + Math.random() * 3; this.look = [0, 0]; this.want = [0, 0]; this.walk = 0; this.speed = 0; this.act = null; this.actT = 0; this.open = 0; this.tw = 0; this.phase = Math.random() * 6; this.root.userData.actor = this; this.root.actor = this; this.sleepy = 0; this.tired = 0; this.dance = 0; }
  /* start a move: hop, happy, scare, dance, dig, yawn, spin, wave, giggle, sit, sleep, eat, shiver, sneeze */
  do(name, d = 1) { this.act = name; this.actT = 0; this.actD = d; }
  lookAt(yaw, pitch) { this.want = [clamp(yaw, -1.1, 1.1), clamp(pitch, -.5, .6)]; }
  update(dt) {
    this.t += dt; const t = this.t + this.phase, W = this.speed, o = this.o; this.walk += dt * (6 + W * 5) * (W > .05 ? 1 : 0); this.look[0] = lerp(this.look[0], this.want[0], Math.min(1, dt * 6)); this.look[1] = lerp(this.look[1], this.want[1], Math.min(1, dt * 6));
    let y = 0, sq = 1 + Math.sin(t * 2.3) * .012 * (1 + this.tired * 3), lean = 0, roll = 0, spin = 0, hx = this.look[1], hy = this.look[0], hz = Math.sin(t * .7) * .03, aL = .42 + Math.sin(t * 2.3) * .04, aR = aL, aLx = 0, aRx = 0, lL = 0, lR = 0, ear = Math.max(0, Math.sin(t * .9) - .96) * 14 * Math.sin(t * 40), eye = 1, mouth = this.talk ? .25 + .75 * clamp(this.talk) : 0, tail = .25 + W * .5, tf = 2.2 + W * 5, sink = 0;
    if (W > .05) { const w = this.walk, k = Math.min(1, W); y = Math.abs(Math.sin(w)) * .1 * k; sq = 1 + (Math.abs(Math.sin(w)) - .5) * .09 * k; lean = .1 * k; roll = Math.sin(w) * .06 * k; lL = Math.sin(w) * .85 * k; lR = -lL; aLx = -lL * .8; aRx = lL * .8; hz += Math.sin(w) * .04; ear += Math.abs(Math.sin(w)) * .15; }
    if (this.dance) { const b = this.t * 5.6 * (this.dance > 1 ? this.dance : 1); y += Math.abs(Math.sin(b)) * .1; roll += Math.sin(b) * .13; aL = 1.3 + Math.sin(b) * .8; aR = 1.3 - Math.sin(b) * .8; hz += Math.sin(b) * .16; tail = .7; tf = 9; }
    if (this.tired) { lean += .12 * this.tired; hx += .22 * this.tired; ear -= .5 * this.tired; eye = Math.min(eye, 1 - .4 * this.tired); mouth = Math.max(mouth, this.tired * (.35 + .35 * Math.sin(t * 5))); }
    if (this.act) {
      const D = this.actD, p = (this.actT += dt) / D, e = Math.sin(clamp(p) * Math.PI); if (p >= 1) { const n = this.act; this.act = null; if (this.onend) { const f = this.onend; this.onend = null; f(n); } } else switch (this.act) {
        case 'hop': y += Math.abs(Math.sin(p * Math.PI)) * .45; sq = p < .15 || p > .85 ? .86 : 1.08; aL = aR = 1.1; break;
        case 'happy': { const j = p * 3 % 1; y += Math.sin(j * Math.PI) * .42; sq = j < .12 || j > .88 ? .86 : 1.07; aL = aR = 2.5 + Math.sin(this.t * 18) * .25; tail = .9; tf = 14; mouth = Math.max(mouth, .8); hx -= .15; break; }
        case 'scare': y += p < .35 ? Math.sin(p / .35 * Math.PI) * .6 : 0; roll += Math.sin(this.t * 55) * .03 * (1 - p); aL = aR = 2.2 * (1 - p * .6); ear += .5 * (1 - p); mouth = Math.max(mouth, 1 - p); eye = 1.25; break;
        case 'spin': spin = p * TAU * (D > 1.2 ? 2 : 1); y += e * .25; aL = aR = 1.7; mouth = Math.max(mouth, .6); break;
        case 'yawn': hx -= .5 * e; mouth = Math.max(mouth, e * 1.5); eye = 1 - e * .95; aL = .4 + 2.2 * e; aR = .4 + 2 * e; sq += e * .05; break;
        case 'dig': lean += .75 * smooth(0, .15, p) * (1 - smooth(.85, 1, p)); hx -= .4; aL = aR = .1; aLx = Math.sin(this.t * 22) * .9 - 1; aRx = -Math.sin(this.t * 22) * .9 - 1; tail = 1; tf = 16; y -= .04; break;
        case 'wave': aR = 2.5 + Math.sin(this.t * 12) * .45; hz -= .12; mouth = Math.max(mouth, .4); break;
        case 'giggle': y += Math.abs(Math.sin(this.t * 16)) * .05; roll += Math.sin(this.t * 16) * .07; eye = .12; mouth = Math.max(mouth, .7); aL = aR = 1 + Math.sin(this.t * 16) * .3; aLx = aRx = -.9; break;
        case 'eat': hx += .12 * Math.sin(this.t * 13); mouth = Math.max(mouth, .5 + .5 * Math.sin(this.t * 13)); aL = aR = .5; aLx = aRx = -1.5; eye = .5; break;
        case 'dance': { const b = this.t * 6; y += Math.abs(Math.sin(b)) * .16; spin = p > .7 ? (p - .7) / .3 * TAU : 0; roll += Math.sin(b) * .2; aL = 1.5 + Math.sin(b) * 1.1; aR = 1.5 - Math.sin(b) * 1.1; tail = 1; tf = 12; mouth = Math.max(mouth, .5); break; }
        case 'sneeze': hx += p < .6 ? -.4 * p / .6 : .6 * (1 - p) / .4; eye = p < .7 ? 1 - p : .1; y += p > .6 ? .08 * (1 - p) : 0; mouth = Math.max(mouth, p > .5 ? 1 - p : .5); break;
        case 'shiver': roll += Math.sin(this.t * 60) * .025; aL = aR = .1; aLx = aRx = -1.2; ear -= .3; break;
        case 'scratch': aRx = -.6; aR = 2.6 + Math.sin(this.t * 30) * .3; hz -= .35; eye = .35; lean -= .05; break;
      }
    }
    this.sleepy = lerp(this.sleepy, this.asleep ? 1 : 0, Math.min(1, dt * 2.5)); this.sit = lerp(this.sit || 0, this.asleep || this.sitting ? 1 : 0, Math.min(1, dt * 4)); if (this.sleepy > .01) { const s = this.sleepy; hx = lerp(hx, .42, s); hy *= 1 - s; hz = lerp(hz, .22, s); eye = lerp(eye, .06, s); sq += Math.sin(this.t * 1.6) * .03 * s; aL = lerp(aL, .2, s); aR = aL; tail *= 1 - s * .8; ear -= .2 * s; } if (this.sit > .01) { const s = this.sit; sink = -(o.legs || .2) * .75 * s; lL = lerp(lL, -1.35, s); lR = lerp(lR, -1.35, s); }
    this.blink -= dt; if (this.blink < 0) { this.blink = Math.random() < .2 ? .22 : 1.6 + Math.random() * 3.6; this.bk = .15; } if (this.bk > 0) { this.bk -= dt; eye = Math.min(eye, .08); }
    this.rig.position.y = y * this.base + sink * this.base; this.rig.scale.set(this.base * (2 - sq), this.base * sq, this.base * (2 - sq)); this.rig.rotation.set(lean, spin, roll);
    this.head.rotation.set(hx, hy, hz); for (const [i, e] of this.eyes.entries()) { e.scale.y = Math.max(.07, eye); e.children[0].position.set(this.look[0] * .035, -this.look[1] * .03, 0); }
    if (this.arms[0]) { this.arms[0].rotation.set(aLx, 0, -aL); this.arms[1].rotation.set(aRx, 0, aR); } if (this.legs[0]) { this.legs[0].rotation.x = lL; this.legs[1].rotation.x = lR; } this.ears.forEach((e, i) => e.rotation.z = e.userData.z + (i ? -1 : 1) * -ear); this.open = lerp(this.open, mouth, Math.min(1, dt * 22)); this.mouth.scale.set(.85 + this.open * .25, Math.max(.01, this.open), 1);
    this.tail.forEach((g, i) => { g.rotation.z = Math.sin(this.t * tf - i * .7) * tail * .32; g.rotation.x = g.userData.x + Math.sin(this.t * tf * .5 - i * .5) * .06; }); if (this.tick) this.tick(dt, this);
  }
}
