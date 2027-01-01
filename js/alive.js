/* What makes a mountain answer: friends who walk behind her, paths drawn with a finger, the bell of day and night, a baby elephant to ride and water in a trunk. */
import { T, U, clamp, lerp, smooth, hash, TAU } from './kit.js';
import { G } from './world.js';
import { M } from './models.js';
import { UI } from './ui.js';
import { Sound } from './audio.js';
import { Store, $, sleep, mk } from './core.js';
import { Art, puff, Swarm, ribbon } from './draw.js';
import { svg } from './icon.js';
const angle = a => Math.atan2(Math.sin(a), Math.cos(a)), V = new T.Vector3(), W = new T.Vector3();

export const A = {
  train: [], way: [], swarm: null, rail: null, mount: null, tw: 0,

  /* ---- a map opens ---- */
  enter(m) {
    A.rail = null; G.rail = null; A.still = false; A.landed = null; A.jet = 0; A.sink = 0; G.chase = null; A.bow = null; A.safe = null; if (A.swarm) { G.stage.remove(A.swarm.g); A.swarm.free(); A.swarm = null; } A.snowed = '';
    const H = G.hero, up = H.face > 1.5 ? 1 : -1; A.way = []; let ly = H.y, lx = H.x; for (let i = 0; i < 90; i++) { const y = H.y + up * i * .12; if (!G.hit(H.x, y) && y < G.map.h - .2) ly = y; else lx = H.x + ((i % 24) - 12) * .05; A.way.push([lx, 0, ly]); } for (const w of A.way) w[1] = G.floorAt(w[0], w[2]);
    A.crew(true); A.riding(true); const rails = G.st.rails && G.st.rails[m.name || G.map.name]; if (rails) A.lay(rails); A.flipBtn(); A.drops(); A.sprinkle(true); if (G.st.flags.night !== undefined) G.hr = null;
  },
  /* everybody who should be walking behind her at this moment */
  crew(first) {
    const want = [], art = G.kid && Art.all.pal; if (art) want.push(['firka', art.img, .78]); if (G.hill.train && !G.demo) for (const [id, spr, s] of G.hill.train(G)) want.push([id, spr, s]);
    for (const f of A.train) if (!want.some(w => w[0] === f.id && w[1] === f.spr)) A.drop(f); A.train = want.map(([id, spr, s], i) => { let f = A.train.find(f => f.id === id && !f.off); if (!f) { const o = id === 'firka' ? puff(art).root : M.get(spr); o.scale.setScalar(s); G.stage.add(o); f = { id, spr, s, o, a: o.actor, x: 0, z: 0, face: Math.PI, lag: Math.random() }; if (!first && A.born && A.born[0] === id) { f.x = A.born[1]; f.z = A.born[2]; } else f.set = 1; } f.n = i; return f; }); A.born = null;
  },
  drop(f) { f.off = 1; G.stage.remove(f.o); M.free(f.o); f.o.userData.off && f.o.userData.off(); }, forget() { A.train.forEach(A.drop); A.train = []; },
  /* somebody joins the line from where they stood */
  join(id, e) { A.born = [id, e.px, e.pz]; A.crew(); },
  follow(dt) {
    const H = G.hero, hz = H.y - .25, w = A.way, l0 = w[0]; if (l0 && !G.rail && Math.hypot(l0[0] - H.x, l0[2] - hz) > 1.6) { const s = H.y < l0[2] + .25 ? 1 : -1; w.length = 0; for (let i = 0; i < 60; i++) { const z = hz + s * i * .12, X = H.x + Math.min(1.3, i * .05); if (G.hit(X, z + .25)) break; w.push([X, G.floorAt(X, z), z]); } if (A.train[0] && !A.born) A.train.forEach(f => { if (Math.hypot(f.x - H.x, f.z - hz) > 9) f.set = 1; }); } const l = w[0]; if (!l || Math.hypot(l[0] - H.x, l[2] - hz) > .1) { w.unshift([H.x, G.hy, hz]); if (w.length > 170) w.length = 170; }
    let at = A.mount ? 1.7 : .95; const big = A.train.length > 5 ? .8 : 1; for (const f of A.train) {
      let d = 0, i = 0; for (; i < w.length - 1 && d < at; i++) d += Math.hypot(w[i][0] - w[i + 1][0], w[i][2] - w[i + 1][2]); at += (f.id === 'firka' ? 1.0 : .8) * big; const p = w[i], side = Math.sin(f.n * 2.4 + 1) * .36; let x = p[0] + side, z = p[2]; if (f.set) { f.x = x; f.z = z; f.y = p[1]; f.set = 0; } const dx = x - f.x, dz = z - f.z, q = Math.hypot(dx, dz), v = Math.min(q * 5, q > 3 ? 14 : 6.5); let sp = 0; if (q > .09) { const k = Math.min(1, v * dt / q); f.x += dx * k; f.z += dz * k; sp = v / 4.6; if (q > .2) f.face += angle(Math.atan2(dx, dz) - f.face) * Math.min(1, dt * 10); } else if (G.busy || H.actor.speed < .05) f.face += angle(Math.atan2(H.x - f.x, hz + (G.shot || G.partner ? 3 : .8) - f.z) - f.face) * Math.min(1, dt * 3);
      f.y = lerp(f.y ?? p[1], p[1], Math.min(1, dt * 12)); if (f.hop > 0) f.hop -= dt; f.o.position.set(f.x, f.y + (f.hop > 0 ? Math.sin(f.hop / .5 * Math.PI) * .4 : 0), f.z); f.o.rotation.y = f.id === 'firka' ? (f.fy = lerp(f.fy || 0, Math.sin(f.face) * .7, Math.min(1, dt * 8))) : f.face; if (f.a) { f.a.speed = lerp(f.a.speed, clamp(sp, 0, 1.2), .25); if (f.a.speed < .06 && !sp) f.a.speed = 0; f.a.talk = G.speaker === 'hkid' && A.loud === f.id ? Sound.lips() : 0; f.a.dance = G.map.dance && G.map.dance(G) ? 1 : 0; f.a.update(dt); if (!f.a.act && !sp && Math.random() < dt * .1) f.a.do(['hop', 'giggle', 'wave', 'spin', 'yawn'][Math.random() * 5 | 0], 1.2); }
    }
    const ha = H.actor; if (ha.act === 'happy' && !A.cheering) A.train.forEach((f, i) => setTimeout(() => f.a && f.a.do('happy', 1.3), 90 + i * 110)); A.cheering = ha.act === 'happy';
  },
  tickle(f) { f.hop = .5; f.a && f.a.do(['giggle', 'spin', 'happy', 'hop'][(f.k = (f.k || 0) + 1) % 4], 1.2); Sound.fx(['giggle', 'boing', 'squeak'][f.k % 3]); G.sparks.burst(f.x, f.y + 1, f.z, f.id === 'firka' ? ['#ff6b6b', '#ffe066', '#7bdc7b', '#6cb8ff', '#b28dff'] : ['#ff7fa5', '#ff4f7f'], 14, { k: f.id === 'firka' ? 1 : 2, s: .28, g: -1, v: 1.6 }); },

  /* on the summit everybody stands around her */
  party(x, z) { const n = A.train.length; A.train.forEach((f, i) => { const s = i % 2 ? 1 : -1, k = (i >> 1) + 1, big = f.id === 'bear'; f.x = x + (f.id === 'firka' ? -.95 : big ? -2.1 : s * (.35 + k * .62)); f.z = z + (big ? -.9 : f.id === 'firka' ? .25 : .75 - Math.abs(k - 1) * .22); f.face = -(f.x - x) * .15; f.set = 0; }); A.still = true; },

  /* ---- the first drawing: a friend ---- */
  async firka() {
    const had = Art.has('pal'); if (!await G.mini('draw', { kind: 'pal' })) return; const H = G.hero; A.train.filter(f => f.id === 'firka').forEach(A.drop); A.train = A.train.filter(f => f.id !== 'firka'); if (!G.map || G.demo) return;
    const x = H.x + (G.hit(H.x + 1.1, H.y) ? -1.1 : 1.1), z = H.y + .1; Sound.fx('magic'); G.pan((x + H.x) / 2, H.y, { d: 4.6, h: 1.9, up: .8, ox: 0, k: 5 }); H.want = .3; for (let i = 0; i < 22; i++) { for (let k = 0; k < 5; k++) { const q = i * .5 + k * 1.26, r = 1.1 - i * .035; G.sparks.add({ x: x + Math.cos(q) * r, y: G.hy + .2 + k * .3, z: z + Math.sin(q) * r, vy: 1, life: .7, s: .26, k: 1, c: ['#ff6b6b', '#ffe066', '#7bdc7b', '#6cb8ff', '#b28dff'][k] }); } await sleep(60); }
    A.born = ['firka', x, z]; A.way.unshift([H.x, G.hy, H.y - .25], [x, G.hy, z]); A.crew(); const f = A.train[0]; f.face = 0; Sound.fx('wow'); f.a.do('happy', 2); H.want = x > H.x ? .7 : -.7; H.actor.do('happy', 1.4); G.sparks.burst(x, G.hy + .8, z, ['#ff6b6b', '#ffe066', '#7bdc7b', '#6cb8ff', '#b28dff'], 60, { v: 5, s: .3, k: 1 }); await sleep(900); if (!had) await G.say('fi2', 'fi3'); else await G.say('dr0');
  },
  /* paper, then the drawing fills the whole mountain */
  async draw(kind) { return G.mini('draw', { kind }); },
  sprinkle(first) {
    const k = G.hill.swarm && !G.demo ? G.hill.swarm(G) : null, key = k ? k + G.map.name : ''; if (key === A.snowed) return; A.snowed = key; if (A.swarm) { G.stage.remove(A.swarm.g); A.swarm.free(); A.swarm = null; } if (!k) return; let spots; if (k === 'flower') { spots = []; const m = G.map; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.mats[y][x] === 'base' && !G.ents.some(e => !e.gone && !e.zone && x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h)) for (let i = 0; i < 2; i++) { if (hash(x, y, 40 + i) < .42) continue; const X = x + hash(x, y, 50 + i), Z = y + hash(x, y, 60 + i); spots.push([X, G.ground.foot(X, Z), Z]); } }
    A.swarm = new Swarm(k, spots); if (k === 'flower') { A.swarm.from = [G.hero.x, G.hero.y]; A.swarm.grown = first; } G.stage.add(A.swarm.g);
  },

  /* ---- a path drawn with a finger, turned into a rainbow. a, b: where it begins and lands ---- */
  async trace(a, b) {
    const y = Math.max(G.floorAt(a[0], a[1] - .25), G.floorAt(b[0], b[1] - .25)), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], span = Math.hypot(a[0] - b[0], a[1] - b[1]); G.hero.want = Math.atan2(b[0] - a[0], b[1] - a[1]); G.shot = { kind: 'trace', x: mid[0], z: mid[1], y, span }; UI.talk(null);
    const pad = mk('', []); pad.id = 'trace'; $('ui').append(pad); UI.bubble('rb1'); const hero = [a[0], y + .1, a[1] - .25], pts = [hero]; let mesh = null, id = null, tries = 0, done; const fin = new Promise(r => done = r), goal = M.get('star'); goal.position.set(b[0], y + 1, b[1] - .25); goal.scale.setScalar(2); G.root.add(goal);
    const redraw = () => { if (mesh) { G.root.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); } if (pts.length > 1) { mesh = ribbon(pts, .9); G.root.add(mesh); } }, at = e => { V.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, .5).unproject(G.cam).sub(G.cam.position).normalize(); if (V.y > -.05) return null; const t = (y + .1 - G.cam.position.y) / V.y; return [clamp(G.cam.position.x + V.x * t, .5, G.map.w - .5), y + .1, clamp(G.cam.position.z + V.z * t, Math.min(a[1], b[1]) - 3, Math.max(a[1], b[1]) + 2)]; };
    const add = p => { const l = pts[pts.length - 1], d = Math.hypot(p[0] - l[0], p[2] - l[2]); if (d < .22) return; for (let i = 1, n = Math.ceil(d / .32); i <= n; i++) if (pts.length < 420) pts.push([lerp(l[0], p[0], i / n), y + .1, lerp(l[2], p[2], i / n)]); if (pts.length % 3 === 0) Sound.fx('chime', (pts.length / 3 | 0) % 8); G.sparks.add({ x: p[0], y: y + .3, z: p[2], vy: 1, life: .7, s: .28, k: 1, c: ['#ff6b6b', '#ffe066', '#7bdc7b', '#6cb8ff', '#b28dff'][pts.length % 5] }); redraw(); };
    const near = () => { const l = pts[pts.length - 1]; return Math.hypot(l[0] - b[0], l[2] - b[1] + .25) < 1.7 || (Math.abs(l[0] - b[0]) < 2.4 && (b[1] < a[1] ? l[2] < b[1] + .6 : l[2] > b[1] - .8)); };
    pad.onpointerdown = e => { e.preventDefault(); id = e.pointerId; try { pad.setPointerCapture(id); } catch (_) { } const p = at(e); if (p) add(p); }; pad.onpointermove = e => { if (e.pointerId !== id) return; const p = at(e); if (p) add(p); if (near()) finish(); }; pad.onpointerup = pad.onpointercancel = e => { if (e.pointerId !== id) return; id = null; if (near() || ++tries > 3) finish(); else if (!Sound.speaking) UI.bubble('rb3'); };
    const finish = () => { if (!done) return; id = null; add([b[0], y, b[1] - .25]); done(); done = null; }; A.tracing = { a, b, finish, add, y }; await fin; A.tracing = null; pad.remove(); G.root.remove(goal); Sound.fx('magic'); if (mesh) { G.root.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
    /* the hand trembles, the rainbow does not */
    let P = pts; for (let n = 0; n < 4; n++) P = P.map((p, i) => i && i < P.length - 1 ? [(P[i - 1][0] + p[0] * 2 + P[i + 1][0]) / 4, 0, (P[i - 1][2] + p[2] * 2 + P[i + 1][2]) / 4] : p); const N = P.length - 1, rail = P.filter((_, i) => i % 2 === 0 || i === N).map(p => [+p[0].toFixed(2), +p[2].toFixed(2)]); (G.st.rails ??= {})[G.map.name] = rail; A.lay(rail); G.sparks.burst(mid[0], y + 1, mid[1], ['#ff6b6b', '#ffe066', '#7bdc7b', '#6cb8ff', '#b28dff'], 60, { v: 5, s: .35, k: 1 }); await sleep(500); UI.bubble('rb2'); await A.slide();
  },
  lay(rail) { if (A.bow) { G.root.remove(A.bow); A.bow.geometry.dispose(); } const n = rail.length - 1, y0 = G.floorAt(rail[0][0], rail[0][1]), y1 = G.floorAt(rail[n][0], rail[n][1]); A.line = rail.map(([x, z], i) => [x, lerp(y0, y1, i / n) + Math.sin(i / n * Math.PI) * 1.15 + .04, z]); A.bow = ribbon(A.line); G.root.add(A.bow); },
  /* she runs along it, from whichever end is nearer */
  slide() { return new Promise(res => { const L = A.line, H = G.hero, back = Math.hypot(L[0][0] - H.x, L[0][2] - H.y) > Math.hypot(L[L.length - 1][0] - H.x, L[L.length - 1][2] - H.y); G.shot = { kind: 'run' }; G.rail = { p: back ? [...L].reverse() : L, i: 0, k: 0, res }; Sound.fx('whoosh'); }); },
  onRail(dt) {
    const R = G.rail, H = G.hero, a = H.actor; let d = (R.v || Math.min(8.5, 5 + R.p.length * .02)) * dt; while (d > 0) { const p = R.p[R.i], q = R.p[R.i + 1]; if (!q) { G.rail = null; H.y = p[2] + .25; H.x = p[0]; G.shot = null; Sound.fx('good'); a.do('happy', 1.2); R.res(); return; } const l = Math.hypot(q[0] - p[0], q[2] - p[2]) || .001, r = l * (1 - R.k); if (d >= r) { d -= r; R.i++; R.k = 0; if (!R.sit && R.i % 4 === 0) Sound.fx('chime', (R.i / 4 | 0) % 8); } else { R.k += d / l; d = 0; } }
    const p = R.p[R.i], q = R.p[R.i + 1] || p; H.x = lerp(p[0], q[0], R.k); H.y = lerp(p[2], q[2], R.k) + .25; G.hy = lerp(p[1], q[1], R.k); if (q !== p) H.want = Math.atan2(q[0] - p[0], q[2] - p[2]); if (R.sit) { a.speed = 0; a.sitting = true; R.sit(dt); return; } a.speed = 1.15; if (Math.random() < dt * 40) G.sparks.add({ x: H.x + (Math.random() - .5), y: G.hy + .1, z: H.y, vy: 1.4, life: .8, s: .26, k: 1, c: ['#ff6b6b', '#ffe066', '#7bdc7b', '#6cb8ff', '#b28dff'][Math.random() * 5 | 0] });
  },
  /* the two banks of such a place, for a map's list of fixed things: drawn once, run along ever after */
  banks: (a, b, need, flag) => [[a, b], [b, a]].map(([p, q], i) => ({ id: 'bank' + i, zone: async g => { if (g.st.rails && g.st.rails[g.map.name]) await A.slide(); else await A.trace(p, q); A.landed = [g.hero.x, g.hero.y]; if (flag && !g.has(flag)) g.flag(flag); }, when: g => !A.landed && (!need || need(g)), x: Math.floor(p[0]) - 1, y: Math.floor(p[1] - .19), w: 3, h: 1, spr: null })),

  /* ---- the bell: day and night whenever a child likes ---- */
  flipBtn() { const b = $('flip'), on = !!(G.map.flip && G.has('bell') && !G.demo); b.classList.toggle('on', on); if (!on) return; const n = G.has('night'); b.classList.toggle('sun', n); b.replaceChildren(svg(n ? 'sun' : 'moon')); },
  async flip(force) {
    if (A.rung && !force) return A.rung();
    if ((!force && (G.busy || !G.has('bell') || G.paused)) || A.flipT > 0) return; A.flipT = .6; const n = !G.has('night'); if (!force) G.path = null; Sound.fx('bell'); Sound.fx('magic'); G.flag('night', n); for (const e of G.ents) if (e.when2) e.pop = .5; A.flipBtn(); UI.again($('flip'), 'yay'); const H = G.hero; H.actor.do('spin', .8); G.sparks.burst(H.x, G.hy + 1.2, H.y, n ? ['#fff', '#8fd0ff', '#ffe9a0'] : ['#ffd23f', '#fff', '#ff9d3c'], 50, { v: 5, s: .3, k: 1 }); if (G.map.onflip) G.map.onflip(G, n);
    if (G.hit(H.x, H.y) && !G.rail) await A.splash();
  },
  /* what she stood on is gone: a splash, a laugh, and back on dry land */
  async splash() { await G.scene(async g => { const H = g.hero, s = A.safe || g.map.spawn; H.actor.do('scare', .7); Sound.fx(g.map.sky ? 'whoosh' : 'splash'); g.sparks.burst(H.x, g.hy + .2, H.y, g.map.sky ? '#ffffff' : ['#e8fbff', '#9fe0ff'], 46, { up: 3, s: .24, v: 3 }); A.sink = 1; await sleep(650); A.sink = 0; H.x = s[0]; H.y = s[1]; g.sparks.burst(H.x, g.hy + .6, H.y, '#fff', 20, { s: .2 }); H.actor.do('shiver', 1); if (!g.map.sky) { if (!g.st.flags.wet) { g.st.flags.wet = true; await g.say('fd2'); } else Sound.fx('giggle'); } else { Sound.fx('giggle'); H.actor.do('giggle', 1); } }); },

  /* ---- riding, and water in the trunk ---- */
  riding(first) { const on = !!(G.hill.mount && G.hill.mount(G) && !G.demo); if (on === !!A.mount) return; if (!on) { G.stage.remove(A.mount); M.free(A.mount); A.mount = null; return; } A.mount = M.get('elephant'); A.mount.scale.setScalar(.72); G.stage.add(A.mount); if (!first) Sound.fx('trumpet'); },
  drops() { const b = $('drops'), on = !!A.mount && !G.has('flows'); b.classList.toggle('on', on); if (on) b.replaceChildren(...[0, 1, 2].map(i => mk((G.st.water || 0) > i ? 'full' : '', svg('drop')))); },
  tank() { return G.st.water || 0; },
  snout() { const f = G.hero.face; return [G.hero.x + Math.sin(f) * 1.05, G.hy + .95, G.hero.y - .25 + Math.cos(f) * 1.05]; },
  async suck(e, c = '#9fe0ff') { if (A.jet) return; const el = A.mount.actor; Sound.fx('pump'); el.do('eat', 1); A.jet = 1; for (let i = 0; i < 14; i++) { const s = A.snout(); G.sparks.add({ x: e.px + (Math.random() - .5) * .8, y: e.py + .15, z: e.pz, vx: (s[0] - e.px) * 2, vy: (s[1] - e.py) * 2, vz: (s[2] - e.pz) * 2, life: .5, s: .26, k: 0, c, g: 0 }); await sleep(45); } G.st.water = 3; A.drops(); UI.again($('drops'), 'yay'); Sound.fx('good'); A.jet = 0; },
  /* an arc of water from the trunk; true if there was any */
  async spray(e, c = ['#d8f6ff', '#8fd8ff', '#fff']) { if (A.jet) return false; if (!A.tank()) { Sound.fx('sneeze'); A.mount.actor.do('sneeze', 1); if (!A.dryT || G.t > A.dryT) { A.dryT = G.t + 7; UI.bubble('zb4'); } const p = G.ents.filter(q => q.pool && !q.gone).sort((a, b) => Math.hypot(a.px - G.hero.x, a.pz - G.hero.y) - Math.hypot(b.px - G.hero.x, b.pz - G.hero.y))[0]; if (p) { const r = G.route((x, y) => G.touching(p, x, y), [p.x, p.y]); G.trail = { pts: r.pts, t: 0 }; } return false; }
    A.jet = 1; G.st.water--; A.drops(); Sound.fx('splash'); Sound.fx('pump'); const el = A.mount.actor; el.trunkUp = 1; for (let i = 0; i < 22; i++) { const s = A.snout(), T1 = .55, dx = e.px - s[0], dy = e.py + .5 - s[1], dz = e.pz - s[2]; for (let k = 0; k < 3; k++) G.sparks.add({ x: s[0], y: s[1], z: s[2], vx: dx / T1 + (Math.random() - .5) * .6, vy: dy / T1 + 5 * T1 + (Math.random() - .5) * .6, vz: dz / T1 + (Math.random() - .5) * .6, g: 10, life: T1, s: .24, c: c[k % 3] }); if (i % 4 === 3) G.sparks.burst(e.px, e.py + .4, e.pz, c, 6, { up: 1.4, s: .16 }); await sleep(42); } el.trunkUp = 0; A.jet = 0; G.save(); return true; },

  /* ---- things that run away. e.run: {v speed, home [x,y,w,h], still(g) } ---- */
  flee(e, dt, o = {}) {
    if (e.px === undefined) return; const H = G.hero, dx = e.px - H.x, dz = e.pz - (H.y - .25), d = Math.hypot(dx, dz), a = e.actor || (e.obj && e.obj.actor), hm = o.home; e.stam ??= 1; let v = 0, dir = e.dir ?? 0; const ok = (x, z) => x > hm[0] && x < hm[0] + hm[2] && z > hm[1] && z < hm[1] + hm[3] && G.mats(x, z) && !G.hitX(x, z + .2, e);
    if (!G.busy && !(o.still && o.still(G))) { if (d < (o.see || 4.2) && !e.puffed) { v = o.v; let best = -9; for (let i = 0; i < 16; i++) { const q = i / 16 * TAU, x = e.px + Math.sin(q) * .8, z = e.pz + Math.cos(q) * .8; if (!ok(x, z)) continue; const x2 = e.px + Math.sin(q) * 1.9, z2 = e.pz + Math.cos(q) * 1.9, s = Math.hypot(x2 - H.x, z2 - H.y) * .8 + (ok(x2, z2) ? 1 : 0) + Math.cos(angle(q - dir)) * .55; if (s > best) { best = s; e.dir = q; } } dir = e.dir ?? 0; e.stam -= dt * (Store.big ? .24 : .38); if (e.stam < 0) { e.puffed = 1; a && a.do('yawn', 1.4); Sound.fx('puff'); } } else { e.stam = Math.min(1, e.stam + dt * (e.puffed ? .42 : .12)); if (e.puffed && e.stam > .8) e.puffed = 0; if (d < 8 && !e.puffed && a && !a.act && Math.random() < dt * .9) { a.do(['wave', 'giggle', 'dance', 'hop'][Math.random() * 4 | 0], 1.1); if (Math.random() < .3) Sound.fx('giggle'); } } }
    if (v) { const x = e.px + Math.sin(dir) * v * dt, z = e.pz + Math.cos(dir) * v * dt; if (ok(x, z)) { e.px = x; e.pz = z; } e.fc = (e.fc || 0) + angle(dir - (e.fc || 0)) * Math.min(1, dt * 12); if (Math.random() < dt * 14) G.sparks.burst(e.px, e.py + .1, e.pz, '#fff', 2, { s: .2, k: 4, v: .5 }); } else e.fc = (e.fc || 0) + angle(Math.atan2(-dx, -dz) - (e.fc || 0)) * Math.min(1, dt * 5); e.x = e.px - .5; e.y = e.pz - .5; e.py = G.ground.foot(e.px, e.pz); if (a) a.speed = v ? 1 : 0; if (e.obj && !e.npc) e.obj.rotation.y = e.fc; else e.ry = e.fc;
    if (!G.busy && d < (o.catch || 1.05) && (!o.can || o.can(G))) { G.chase = null; G.path = null; G.scene(e.act); }
  },

  /* ---- every frame ---- */
  tick(dt) {
    A.flipT = Math.max(0, (A.flipT || 0) - dt); if (!A.known || A.known !== G.st.flags || (A.tw += dt) > .3) { A.tw = 0; A.known = G.st.flags; const n = A.train.length; A.riding(); A.crew(); if (n !== A.train.length || A.dropsAt !== A.tank() + !!A.mount) { A.dropsAt = A.tank() + !!A.mount; A.drops(); } A.flipBtn(); A.sprinkle(); }
    if (!A.still) A.follow(dt); else for (const f of A.train) { f.y = G.floorAt(f.x, f.z); f.o.position.set(f.x, f.y, f.z); f.o.rotation.y = f.id === 'firka' ? .2 : f.face; if (f.a) { f.a.speed = 0; f.a.update(dt); if (!f.a.act && !f.a.asleep && Math.random() < dt * .7) f.a.do(['happy', 'dance', 'wave', 'spin', 'hop'][Math.random() * 5 | 0], 1.5); } } const H = G.hero; if (A.landed && Math.hypot(A.landed[0] - H.x, A.landed[1] - H.y) > 1.5) A.landed = null; if (G.hill.white) U.snow.value = lerp(U.snow.value, G.hill.white(G) && !G.map.cave ? .95 : 0, Math.min(1, dt * .35)); $('flip').classList.toggle('call', !G.busy && !!(G.map.wantFlip && G.has('bell') && G.map.wantFlip(G)) || document.body.classList.contains('letflip')); if (A.swarm) A.swarm.update(dt, W.set(H.x, G.hy, H.y)); if (A.sink) H.actor.root.position.y -= .9; const tx = Math.floor(H.x), ty = Math.floor(H.y - .19); if (!G.rail && !A.sink && G.map.mats[ty] && /path|base|ice/.test(G.map.mats[ty][tx]) && G.map.mats[Math.floor(H.y)]?.[tx] !== 'water') A.safe = [H.x, H.y];
    if (A.mount) { const m = A.mount, a = m.actor; m.position.set(H.x, G.hy, H.y - .25); m.rotation.y = H.face; a.speed = H.actor.speed; H.actor.sitting = true; H.actor.speed = 0; a.talk = G.speaker === 'elephant' ? Sound.lips() : 0; a.dance = H.actor.dance; a.update(dt); H.actor.root.position.y = G.hy + 1.04 + a.rig.position.y; H.actor.root.position.x -= Math.sin(H.face) * .16; H.actor.root.position.z -= Math.cos(H.face) * .16; } else if (H.actor.sitting && !(G.rail && G.rail.sit)) H.actor.sitting = false;
    if (G.map.tick) G.map.tick(G, dt);
  },
};
