/* The magic crayon. What a child draws becomes a living friend, a snowfall, a sky of lanterns, a field of flowers or a flag. Nothing drawn is ever wrong. */
import { T, clamp, lerp, smooth, hash, TAU, clayMesh } from './kit.js';
import { Store, mk } from './core.js';
import { MINI } from './mini.js';
import { svg } from './icon.js';
import { Sound } from './audio.js';
const N = 256, INK = ['#e8483f', '#ff9340', '#ffd23f', '#58bb63', '#4a90ee', '#9262d8', '#f571a5', '#8a5a3a', '#ffffff', '#3a3052'];
const canvas = (w = N, h = N) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/* ---- the drawings of one child, kept as small pictures ---- */
const cache = new Map();
export const Art = {
  get all() { const k = Store.me; return k ? (k.art ??= {}) : {}; },
  has: k => !!Art.all[k],
  /* pictures arrive a moment late, so they are fetched before a mountain opens */
  load: () => Promise.all(Object.values(Art.all).filter(a => a && a.img).map(a => Art.fetch(a.img))),
  fetch: url => cache.has(url) ? Promise.resolve(cache.get(url)) : new Promise(r => { const i = new Image(); i.onload = () => { const c = canvas(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); cache.set(url, c); r(c); }; i.onerror = () => r(null); i.src = url; }),
  keep(kind, cv, extra = {}) { const w = kind === 'flag' ? 192 : 160, c = canvas(w, Math.round(w * cv.height / cv.width)); c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height); const img = c.toDataURL('image/png'); cache.set(img, c); const a = Art.all[kind] = { img, ...extra }; Store.save(); return a; },
  /* the child's own drawing, or a plain one if there is none yet */
  canvas(kind, img) { const a = img ? { img } : Art.all[kind]; return (a && cache.get(a.img)) || plain(kind); },
  tex(kind, img) { const t = new T.CanvasTexture(Art.canvas(kind, img)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; },
};
const spare = {}; function plain(kind) {
  return spare[kind] ??= (() => { const c = canvas(kind === 'flag' ? 288 : N, kind === 'flag' ? 192 : N), g = c.getContext('2d'), h = c.height / 2, w = c.width / 2; g.lineCap = 'round'; g.lineWidth = 15;
    if (kind === 'flake') { g.strokeStyle = '#fff'; for (let i = 0; i < 6; i++) { g.save(); g.translate(w, h); g.rotate(i * TAU / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -108); g.moveTo(-32, -92); g.lineTo(0, -62); g.lineTo(32, -92); g.stroke(); g.restore(); } }
    else if (kind === 'flower') { for (let i = 0; i < 6; i++) { g.fillStyle = '#f571a5'; g.beginPath(); g.ellipse(w + Math.cos(i * TAU / 6) * 64, h + Math.sin(i * TAU / 6) * 64, 46, 46, 0, 0, TAU); g.fill(); } g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(w, h, 40, 0, TAU); g.fill(); }
    else if (kind === 'pal') { g.fillStyle = '#ff9340'; g.beginPath(); g.ellipse(w, h + 10, 88, 96, 0, 0, TAU); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.ellipse(w, h + 44, 48, 44, 0, 0, TAU); g.fill(); }
    else { g.fillStyle = '#e8483f'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -TAU / 4 + i * TAU / 10, r = i % 2 ? 32 : 72; g.lineTo(w + Math.cos(a) * r, h + Math.sin(a) * r); } g.fill(); } return c; })();
}

/* ---- the drawing table ---- */
const KIND = { pal: { ask: 'fi0', paper: '#fffaf0', ink: 0 }, flake: { ask: 'kt2', paper: 'linear-gradient(#2c4a8c,#6f8fd0)', sym: 6, mirror: 1, cols: ['#ffffff', '#bfe4ff', '#ffe9a0', '#ffc4de', '#c9ffd4', '#d9c4ff'], ink: 0 }, flower: { ask: 'zf4', paper: '#eef9e2', sym: 5, mirror: 1, ink: 6 }, lantern: { ask: 'fg2', paper: 'linear-gradient(#fff3c4,#ffd98a)', ink: 0 }, flag: { ask: 'dfl', paper: '#fff', ink: 4, wide: 1 } };
MINI.draw = async (api, { kind, out }) => {
  const K = KIND[kind], W = K.wide ? 288 : N, H = K.wide ? 192 : N, cols = K.cols || INK, cv = canvas(W * 2, H * 2), g = cv.getContext('2d'); cv.className = 'sheet'; g.scale(2, 2); g.lineCap = g.lineJoin = 'round';
  const paper = mk('paper k-' + kind, cv), strokes = []; paper.style.background = K.paper; let col = cols[K.ink], fat = kind === 'flower' || kind === 'flake' ? 15 : 22, cur = null, fin, step = 0; const done = new Promise(r => fin = r);
  const dab = (s, a, b) => { const put = () => { if (s.c === 'rainbow') { const gr = `hsl(${(b[2] * 1.4) % 360} 92% 62%)`; g.strokeStyle = gr; } else g.strokeStyle = s.c; g.lineWidth = s.w; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0] + .01, b[1]); g.stroke(); }; if (!K.sym) return put(); for (let i = 0; i < K.sym; i++) for (const m of K.mirror ? [1, -1] : [1]) { g.save(); g.translate(W / 2, H / 2); g.rotate(i * TAU / K.sym); g.scale(m, 1); g.translate(-W / 2, -H / 2); put(); g.restore(); } };
  const redo = () => { g.clearRect(0, 0, W, H); for (const s of strokes) s.p.forEach((q, i) => dab(s, s.p[Math.max(0, i - 1)], q)); };
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.x) / r.width * W, (e.clientY - r.y) / r.height * H]; };
  const pals = [...cols, 'rainbow'].map(c => { const b = mk('crayon' + (c === col ? ' sel' : ''), [], 'button'); b.style.background = c === 'rainbow' ? 'conic-gradient(#e8483f,#ffd23f,#58bb63,#4a90ee,#9262d8,#e8483f)' : c; b.dataset.c = c; b.onclick = () => { col = c; Sound.fx('pick'); pals.forEach(q => q.classList.toggle('sel', q === b)); }; return b; });
  const tool = (cls, ic) => mk('btn ' + cls, svg(ic), 'button'), undo = tool('round', 'redo'), ok = tool('green big', 'ok'), thick = mk('btn round fat', mk('dotw'), 'button'); undo.style.transform = 'scaleX(-1)';
  thick.onclick = () => { fat = fat > 25 ? 10 : fat > 15 ? 34 : 20; thick.firstChild.style.width = thick.firstChild.style.height = 8 + fat * .7 + 'px'; Sound.fx('tap'); }; undo.onclick = () => { if (step) return; strokes.pop(); redo(); Sound.fx('tap'); };
  const eyes = [], look = mk('eyesl'); paper.append(look); const showEyes = () => look.replaceChildren(...eyes.map(([x, y]) => { const e = mk('geye', mk()); e.style.left = x * 100 + '%'; e.style.top = y * 100 + '%'; return e; }));
  paper.onpointerdown = e => { e.preventDefault(); const q = at(e); if (step === 1) { eyes.push([clamp(q[0] / W), clamp(q[1] / H)]); if (eyes.length > 2) eyes.shift(); Sound.fx('pop'); showEyes(); ok.classList.toggle('dim', false); return; } if (step) return; try { paper.setPointerCapture(e.pointerId); } catch (_) { } cur = { id: e.pointerId, c: col, w: fat, p: [[...q, strokes.reduce((s, k) => s + k.p.length * 3, 0)]] }; strokes.push(cur); dab(cur, cur.p[0], cur.p[0]); Sound.fx('chime', strokes.length % 8); };
  paper.onpointermove = e => { if (!cur || e.pointerId !== cur.id) return; const q = at(e), l = cur.p[cur.p.length - 1], d = Math.hypot(q[0] - l[0], q[1] - l[1]); if (d < 2.5) return; const n = [...q, l[2] + d]; cur.p.push(n); dab(cur, l, n); if ((n[2] / 42 | 0) !== (l[2] / 42 | 0)) Sound.fx('chime', (n[2] / 42 | 0) % 8); };
  paper.onpointerup = paper.onpointercancel = () => cur = null;
  const table = mk('drawing' + (K.wide ? ' wide' : ''), [paper, mk('crayons', pals), mk('dtools', [undo, thick, ok])]); api.root.replaceChildren(table); api.pips(0, 0); api.ask(K.ask); api.state = { strokes, redo, paper, ok, eyes, get step() { return step; } };
  const ink = () => { const d = g.getImageData(0, 0, W * 2, H * 2).data; let n = 0; for (let i = 3; i < d.length; i += 64) if (d[i] > 40) n++; return n / (d.length / 64); };
  ok.onclick = async () => {
    if (step === 0) { if (ink() < .008) { Sound.fx('oops'); table.querySelector('.crayons').classList.remove('wiggle'); void table.offsetWidth; table.querySelector('.crayons').classList.add('wiggle'); return; } if (kind === 'pal') { step = 1; table.classList.add('eyes'); Sound.fx('good'); ok.classList.add('dim'); api.ask('fi1'); return; } }
    else if (step === 1 && !eyes.length) return Sound.fx('oops'); if (step === 2) return; step = 2; fin();
  }; await done; Sound.fx('magic'); paper.classList.add('alive'); await api.sleep(700);
  /* the lines a child leaves open are closed and filled, so that everything has a body */
  const art = Art.keep(kind, cv, kind === 'pal' ? { eyes } : {}); if (out) out(art);
};

/* ---- from a flat scribble to a round body ---- */
const Q = 72;
export function puff(art) {
  const src = Art.canvas('pal', art && art.img), c = canvas(Q, Q), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, Q, Q); const px = g.getImageData(0, 0, Q, Q).data, ix = (x, y) => y * Q + x, ink = new Uint8Array(Q * Q); for (let i = 0; i < Q * Q; i++) ink[i] = px[i * 4 + 3] > 90 ? 1 : 0;
  /* one step fatter, then everything the outside cannot reach belongs to the body */
  const fat = new Uint8Array(ink); for (let y = 1; y < Q - 1; y++) for (let x = 1; x < Q - 1; x++) if (ink[ix(x, y)]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) fat[ix(x + a, y + b)] = 1;
  const out = new Uint8Array(Q * Q), st = []; for (let i = 0; i < Q; i++) for (const k of [ix(i, 0), ix(i, Q - 1), ix(0, i), ix(Q - 1, i)]) if (!fat[k] && !out[k]) { out[k] = 1; st.push(k); } for (let i = 0; i < Q; i++) for (const k of [ix(i, 0), ix(i, Q - 1), ix(0, i), ix(Q - 1, i)]) { fat[k] = 0; if (!out[k]) { out[k] = 1; st.push(k); } }
  while (st.length) { const k = st.pop(), x = k % Q, y = k / Q | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= Q || Y >= Q) continue; const j = ix(X, Y); if (!out[j] && !fat[j]) { out[j] = 1; st.push(j); } } }
  const D = new Float32Array(Q * Q); let q = []; for (let i = 0; i < Q * Q; i++) if (out[i]) q.push(i); else D[i] = 99; for (let i = 0; i < q.length; i++) { const k = q[i], x = k % Q, y = k / Q | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= Q || Y >= Q) continue; const j = ix(X, Y); if (D[j] > D[k] + 1) { D[j] = D[k] + 1; q.push(j); } } }
  let R = 0, x0 = Q, x1 = 0, y0 = Q, y1 = 0; const inn = i => !out[i]; for (let i = 0; i < Q * Q; i++) if (inn(i)) { R = Math.max(R, D[i]); const x = i % Q, y = i / Q | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } R = Math.max(4, R);
  let hgt = new Float32Array(Q * Q); for (let i = 0; i < Q * Q; i++) if (inn(i)) { const k = 1 - Math.min(1, (D[i] - 1) / R); hgt[i] = Math.sqrt(1 - k * k) * Math.min(R, 15) * .82; } for (let n = 0; n < 4; n++) { const h2 = new Float32Array(hgt); for (let y = 1; y < Q - 1; y++) for (let x = 1; x < Q - 1; x++) { const i = ix(x, y); if (inn(i) && D[i] > 1) h2[i] = (hgt[i] * 2 + hgt[i - 1] + hgt[i + 1] + hgt[i - Q] + hgt[i + Q]) / 6; } hgt = h2; }
  /* the edge loses its stairs */
  const px2 = Array.from({ length: Q * Q }, (_, i) => [i % Q, i / Q | 0]); for (let n = 0; n < 5; n++) { const old = px2.map(p => [...p]); for (let i = 0; i < Q * Q; i++) if (inn(i) && D[i] === 1) { let X = 0, Y = 0, m = 0; for (const j of [i - 1, i + 1, i - Q, i + Q, i - Q - 1, i - Q + 1, i + Q - 1, i + Q + 1]) if (inn(j) && D[j] === 1) { X += old[j][0]; Y += old[j][1]; m++; } if (m) px2[i] = [lerp(old[i][0], X / m, .6), lerp(old[i][1], Y / m, .6)]; } }
  const S = 1.15 / Math.max(y1 - y0, (x1 - x0) * .85, 12), cx = (x0 + x1) / 2, P = [], UV = [], I = [], id = [new Int32Array(Q * Q).fill(-1), new Int32Array(Q * Q).fill(-1)]; for (const s of [0, 1]) for (let i = 0; i < Q * Q; i++) if (inn(i)) { if (s && D[i] === 1) { id[1][i] = id[0][i]; continue; } id[s][i] = P.length / 3; const [x, y] = px2[i]; P.push((x - cx) * S, (y1 - y) * S, (s ? -1 : 1) * hgt[i] * S); UV.push((x + .5) / Q, 1 - (y + .5) / Q); }
  for (const s of [0, 1]) for (let y = 0; y < Q - 1; y++) for (let x = 0; x < Q - 1; x++) { const a = id[s][ix(x, y)], b = id[s][ix(x + 1, y)], d = id[s][ix(x, y + 1)], e = id[s][ix(x + 1, y + 1)], t = (p, q, r) => { if (p >= 0 && q >= 0 && r >= 0) s ? I.push(p, r, q) : I.push(p, q, r); }; if (a >= 0 && e >= 0) { t(a, d, e); t(a, e, b); } else { t(a, d, b); t(b, d, e); } }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); geo.setIndex(I); geo.computeVertexNormals();
  /* the skin: the drawing itself, over a lighter shade of its own main colour */
  const bins = {}; let best = '#ff9340', bn = 0; for (let i = 0; i < Q * Q; i++) if (px[i * 4 + 3] > 200) { const k = (px[i * 4] >> 4) + ',' + (px[i * 4 + 1] >> 4) + ',' + (px[i * 4 + 2] >> 4), n = bins[k] = (bins[k] || 0) + 1; if (n > bn) { bn = n; best = `rgb(${px[i * 4]},${px[i * 4 + 1]},${px[i * 4 + 2]})`; } } const main = new T.Color(best), skin = canvas(), k = skin.getContext('2d'), light = main.clone().lerp(new T.Color('#fff6e6'), .5); k.fillStyle = '#' + light.getHexString(); k.fillRect(0, 0, N, N); for (const [a, b] of [[4, 0], [-4, 0], [0, 4], [0, -4], [0, 0]]) k.drawImage(src, a, b, N, N);
  const tx = new T.CanvasTexture(skin); tx.colorSpace = T.SRGBColorSpace; const mat = new T.MeshStandardMaterial({ map: tx, roughness: .7 }), body = new T.Mesh(geo, mat); body.castShadow = body.receiveShadow = true;
  /* legs under the lowest places, arms at the sides, eyes where the child put them */
  const root = new T.Group(), rig = new T.Group(), up = new T.Group(); root.add(rig); rig.add(up); up.add(body); const LEG = .17, wide = (x1 - x0) * S, tall = (y1 - y0) * S; up.position.y = LEG; const low = X => { const x = Math.round(clamp(X, x0, x1)); for (let y = y1; y >= y0; y--) if (inn(ix(x, y))) return y; return y1; }, side = s => { const y = Math.round(lerp(y0, y1, .58)); for (let n = 0; n < Q; n++) { const x = s < 0 ? x0 + n : x1 - n; if (x < 0 || x >= Q) break; if (inn(ix(x, y))) return [(x - cx) * S, (y1 - y) * S]; } return [s * wide / 2, tall * .42]; };
  const dark = '#' + main.clone().lerp(new T.Color('#3a2850'), .45).getHexString(), legs = [-1, 1].map(s => { const X = cx + s * (x1 - x0) * .2, y = low(X), l = new T.Group(); l.position.set((X - cx) * S, (y1 - y) * S + .03, 0); const L = LEG + (y1 - y) * S; l.add(clayMesh(b => { b.cap(.045, Math.max(.02, L - .06), [0, -L / 2 + .02, 0], dark); b.ball(.085, [0, -L + .035, .035], dark, { s: [1, .6, 1.35] }); })); up.add(l); return l; }), arms = [-1, 1].map(s => { const [x, y] = side(s), a = new T.Group(); a.position.set(x - s * .03, y, .02); a.add(clayMesh(b => { b.cap(.036, .17, [0, -.1, 0], dark); b.ball(.06, [0, -.21, 0], dark); })); a.side = s; up.add(a); return a; });
  const E = ((art && art.eyes && art.eyes.length) ? art.eyes : [[.4, .4], [.6, .4]]).map(([u, v]) => { let x = Math.round(u * Q), y = Math.round(v * Q), bd = 1e9, bx = x, by = y; if (!inn(ix(clamp(x, 0, Q - 1), clamp(y, 0, Q - 1)))) { for (let i = 0; i < Q * Q; i++) if (inn(i) && D[i] > 1) { const d = Math.hypot(i % Q - x, (i / Q | 0) - y); if (d < bd) { bd = d; bx = i % Q; by = i / Q | 0; } } x = bx; y = by; } const e = new T.Group(); e.position.set((x - cx) * S, (y1 - y) * S, hgt[ix(x, y)] * S + .015); const big = art && art.eyes && art.eyes.length === 1 ? 1.45 : 1; e.scale.setScalar(big); e.add(clayMesh(b => b.ball(.115, [0, 0, 0], '#ffffff', { s: [1, 1.1, .5], glow: .12 }))); const p = clayMesh(b => { b.ball(.066, [0, 0, .045], '#2a2140', { s: [1, 1.15, .5], flat: 1 }); b.ball(.022, [.022, .03, .075], '#fff', { glow: .9 }); }); e.add(p); e.p = p; up.add(e); return e; });
  const o = { root, body, speed: 0, t: Math.random() * 9, act: null, at: 0, blink: 2, height: tall + LEG, walk: 0, base: 1, color: best,
    do(n, d = 1) { o.act = n; o.at = 0; o.ad = d; }, lookAt() { },
    update(dt) { o.t += dt; const w = clamp(o.speed, 0, 1.3); o.walk += dt * (7 + w * 7) * (w > .05 ? 1 : 0); const s = Math.sin(o.walk); let y = w > .05 ? Math.abs(s) * .13 : 0, q = 1 + Math.sin(o.t * 3) * .025 + (w > .05 ? (Math.abs(s) - .5) * .14 : 0), r = w > .05 ? s * .1 : Math.sin(o.t * 1.3) * .03, sp = 0, a = .5 + Math.sin(o.t * 3) * .08 + w * .3; if (o.act) { const p = (o.at += dt) / o.ad; if (p >= 1) o.act = null; else if (o.act === 'spin') { sp = p * TAU * 2; y += Math.sin(p * Math.PI) * .5; a = 1.6; } else if (o.act === 'giggle') { r += Math.sin(o.t * 26) * .1; a = 1; } else { const j = p * 3 % 1; y += Math.sin(j * Math.PI) * .4; q *= j < .15 || j > .85 ? .84 : 1.08; a = 2.4 + Math.sin(o.t * 20) * .3; } } rig.position.y = y; rig.scale.set(2 - q, q, 2 - q); rig.rotation.set(0, sp, r); legs[0].rotation.x = s * .9 * Math.min(1, w * 2); legs[1].rotation.x = -legs[0].rotation.x; arms.forEach(m => m.rotation.set(m.side * s * .7 * w, 0, m.side * a)); o.blink -= dt; if (o.blink < 0) o.blink = 1.5 + Math.random() * 3; const b = o.blink < .13 ? .08 : 1; E.forEach((e, i) => { e.scale.y = e.scale.x * b; e.p.position.set(Math.sin(o.t * .8) * .025, Math.sin(o.t * .57) * .02, 0); }); } };
  root.actor = o; root.userData.actor = o; root.userData.off = () => { tx.dispose(); mat.dispose(); }; return o;
}

/* ---- one drawing, hundreds of times ---- */
const D0 = new T.Object3D();
export class Swarm {
  /* kind: flake falls, lantern rises, flower stands. spots: where flowers grow [[x,y,z]] */
  constructor(kind, spots) {
    this.kind = kind; this.g = new T.Group(); this.t = 0; this.tex = Art.tex(kind); this.items = [];
    if (kind === 'flake') { this.n = 260; const m = new T.MeshBasicMaterial({ map: this.tex, transparent: true, alphaTest: .25, side: T.DoubleSide, depthWrite: false }); this.m = new T.InstancedMesh(new T.PlaneGeometry(1, 1), m, this.n); for (let i = 0; i < this.n; i++) this.items.push({ x: hash(i, 1) * 22, y: hash(i, 2) * 13, z: hash(i, 3) * 26, s: .2 + hash(i, 4) ** 2 * .5, v: .7 + hash(i, 5) * .7, r: hash(i, 6) * TAU }); }
    if (kind === 'lantern') { this.n = 190; const c = canvas(512, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#ffb84a'); gr.addColorStop(.55, '#fff0b0'); gr.addColorStop(1, '#ffd070'); g.fillStyle = gr; g.fillRect(0, 0, 512, 256); for (const x of [0, 256]) g.drawImage(Art.canvas('lantern'), x + 22, 22, 212, 212); g.fillStyle = '#c8542e'; g.fillRect(0, 0, 512, 12); g.fillRect(0, 244, 512, 12); this.tex.dispose(); this.tex = new T.CanvasTexture(c); this.tex.colorSpace = T.SRGBColorSpace; const geo = new T.CylinderGeometry(.36, .27, .82, 14, 1, true); this.m = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ map: this.tex, side: T.DoubleSide, fog: false, toneMapped: false }), this.n);
      for (let i = 0; i < this.n; i++) { const near = i < 40, a = hash(i, 1) * TAU, r = near ? 2.5 + hash(i, 2) * 7 : 9 + hash(i, 2) * 46; this.items.push({ x: Math.cos(a) * r, z: -Math.abs(Math.sin(a) * r) * (near ? .7 : 1) + (near ? 1.5 : 0), y: near ? -1 - hash(i, 3) * 7 : -14 + hash(i, 3) * 22, v: .55 + hash(i, 4) * .5, s: near ? .9 : 1.1 + hash(i, 5) * .5, r: hash(i, 6) * TAU }); } }
    if (kind === 'flower') { const p = spots || []; this.n = Math.max(1, p.length); this.m = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-.62).translate(0, .66, .02), new T.MeshLambertMaterial({ map: this.tex, alphaTest: .4, side: T.DoubleSide }), this.n); const stem = clayMesh(b => { b.cyl(.022, .03, .66, [0, .33, -.03], '#4ba351'); b.ball(.1, [.1, .2, 0], '#6cc45a', { s: [1.3, .2, .6], r: [0, 0, .5] }); }); this.k = new T.InstancedMesh(stem.geometry, stem.material, this.n); this.g.add(this.k); this.k.frustumCulled = false; this.items = p.map(([x, y, z], i) => ({ x, y, z, s: .5 + hash(i, 7) * .42, r: (hash(i, 8) - .5) * .9, w: hash(i, 9) * TAU })); this.from = null; }
    this.m.frustumCulled = false; this.m.castShadow = kind === 'flower'; this.g.add(this.m); this.update(0, new T.Vector3());
  }
  /* at: where she stands */
  update(dt, at) {
    const t = this.t += dt; if (this.kind === 'flower') { if (t > 6 && this.still) return; this.still = t > 6; }
    this.items.forEach((q, i) => {
      if (this.kind === 'flake') { const w = (v, m) => ((v % m) + m) % m, x = w(q.x + Math.sin(t * .8 + i) * .5 - at.x, 22) - 11 + at.x, y = w(q.y - t * q.v - at.y, 13) - 2 + at.y, z = w(q.z + t * .15 - at.z, 26) - 17 + at.z; D0.position.set(x, y, z); D0.rotation.set(Math.sin(t * .9 + i) * .6, Math.sin(t * .6 + i * 2) * .8, q.r + t * .5); D0.scale.setScalar(q.s * Math.min(1, t * .7)); }
      else if (this.kind === 'lantern') { const y = q.y + t * q.v; D0.position.set(at.x + q.x + Math.sin(t * .3 + i) * .8, at.y + (y > 34 ? (y - 34) % 46 - 12 : y), at.z + q.z); D0.rotation.set(Math.sin(t * .7 + i) * .08, q.r + t * .15, Math.sin(t * .6 + i * 1.7) * .08); D0.scale.setScalar(q.s); }
      else { const d = this.from ? Math.hypot(q.x - this.from[0], q.z - this.from[1]) * .11 : 0, k = this.grown ? 1 : clamp((t - d) / .8), e = k <= 0 ? .001 : k < .7 ? smooth(0, .7, k) * 1.2 : lerp(1.2, 1, (k - .7) / .3); D0.position.set(q.x, q.y, q.z); D0.rotation.set(0, q.r, 0); D0.scale.setScalar(q.s * e); }
      D0.updateMatrix(); this.m.setMatrixAt(i, D0.matrix); if (this.k) this.k.setMatrixAt(i, D0.matrix);
    }); this.m.instanceMatrix.needsUpdate = true; if (this.k) this.k.instanceMatrix.needsUpdate = true;
  }
  free() { this.tex.dispose(); this.m.material.dispose(); this.m.geometry.dispose(); this.m.dispose(); if (this.k) { this.k.geometry.dispose(); this.k.dispose(); } }
}

/* ---- a ribbon of rainbow along the points a finger has drawn: [[x,y,z],...] ---- */
export function ribbon(pts, w = .95) {
  const n = pts.length, P = [], C = [], I = [], R = ['#ff6b6b', '#ffa94d', '#ffe066', '#7bdc7b', '#6cb8ff', '#b28dff'].map(c => new T.Color(c)); pts.forEach(([x, y, z], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dz = b[2] - a[2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; for (let k = 0; k < 6; k++) for (const e of [0, 1]) { const o = ((k + e) / 6 - .5) * w; P.push(x - dz * o, y + .02 - Math.abs(o) * .06, z + dx * o); C.push(R[k].r, R[k].g, R[k].b); } if (i < n - 1) for (let k = 0; k < 6; k++) { const q = (i * 6 + k) * 2, r = q + 12; I.push(q, q + 1, r, q + 1, r + 1, r); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, opacity: .93 })); m.frustumCulled = false; return m;
}
