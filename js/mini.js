/* Touch games. No clock, no losing: a wrong try gives a friendly wiggle, waiting long enough gives a hint.
   MINI.name = async (api, options). Open one with playMini(name, options): resolves true when finished, false when closed. */
import { mk, sleep, shuffle, Store } from './core.js';
import { Icon, svg } from './icon.js';
import { Sound } from './audio.js';
import { UI, subtitle } from './ui.js';
import { G } from './world.js';
import { C } from './models.js';
export const MINI = {}; const CLOSED = Symbol('closed'), NS = 'http://www.w3.org/2000/svg';
export const Mini = { open: null };
export const btn = (cls, ic) => mk('btn ' + cls, svg(ic), 'button');
export const again1 = (e, c) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };
const paint = c => C[c] || C.teal;

export function playMini(name, opts = {}) {
  return new Promise(resolve => {
    const pips = mk('pips'), again = btn('round', 'voice'), x = btn('round red', 'x'), stage = mk('stage'), box = mk('mini bg-' + (opts.bg || name), [mk('scenery'), mk('minibar', [again, pips, x]), stage]);
    document.getElementById('ui').append(box); let closed = false, lines = [], idle = 0, hintFn = null; const subs = [];
    const fit = () => { const r = stage.getBoundingClientRect(), land = r.width > r.height * 1.05; box.classList.toggle('land', land); const u = Math.min(r.width / (land ? 170 : 100), r.height / (land ? 92 : 138)); box.style.setProperty('--u', u + 'px'); subs.forEach(f => f()); };
    const ro = new ResizeObserver(fit); ro.observe(stage); fit();
    const end = ok => { if (closed) return; closed = true; ro.disconnect(); clearInterval(tm); Sound.stopVoice(); box.classList.add('bye'); setTimeout(() => box.remove(), 260); Mini.open = null; subtitle(null); resolve(ok); };
    const chk = () => { if (closed) throw CLOSED; };
    const say = async (...ids) => { for (const [i, id] of ids.entries()) { if (i) await sleep(350); chk(); subtitle(id); const done = await Sound.speak(id); chk(); if (!done) return; } subtitle(null); };
    const tm = setInterval(() => { if (Sound.speaking) return; if (++idle === (Store.big ? 9 : 6) && hintFn) { idle = 0; const e = hintFn(); if (e) again1(e, 'hint'); } }, 1000);
    box.addEventListener('pointerdown', () => idle = 0);
    const api = {
      root: stage, say, sleep: async ms => { await sleep(ms); chk(); }, get closed() { return closed; }, onfit: f => { subs.push(f); f(); }, hint: f => hintFn = f, box,
      ask: (...ids) => { lines = ids; say(...ids).catch(() => { }); }, pips(n, k) { pips.replaceChildren(...Array.from({ length: n }, (_, i) => mk('pip' + (i < k ? ' on' : '')))); },
      ok(e) { Sound.fx('good'); if (e) { again1(e, 'yay'); api.twinkle(e); } }, no(e) { Sound.fx('oops'); if (e) again1(e, 'wiggle'); },
      /* little stars fly out of a good answer */
      twinkle(e, n = 9) { const r = e.getBoundingClientRect(), q = box.getBoundingClientRect(); for (let i = 0; i < n; i++) { const a = i / n * 6.28 + Math.random(), d = 40 + Math.random() * 46, s = mk('twk', svg('star')); s.style.cssText = `left:${r.x + r.width / 2 - q.x}px;top:${r.y + r.height / 2 - q.y}px;--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px;color:${['#ffd23f', '#ff8fb0', '#7cc4ff', '#fff'][i % 4]}`; box.append(s); setTimeout(() => s.remove(), 800); } },
      /* a ghost hand shows the move once */
      async demo(a, b) { if (!a) return; const h = mk('ghost', svg('hand')); box.append(h); const c = e => { const r = e.getBoundingClientRect(), q = box.getBoundingClientRect(); return [r.x + r.width / 2 - q.x, r.y + r.height / 2 - q.y]; }; const [x0, y0] = c(a), [x1, y1] = c(b || a); h.style.transform = `translate(${x0}px,${y0}px)`; await sleep(500); h.style.transform = `translate(${x1}px,${y1}px)`; await sleep(1000); h.style.opacity = 0; setTimeout(() => h.remove(), 400); },
      drag(e, { drops, drop, tap, move, start }) {
        e.classList.add('drag'); let id = null, sx, sy, moved;
        e.addEventListener('pointerdown', v => { if (id !== null || e.dataset.off) return; v.preventDefault(); id = v.pointerId; try { e.setPointerCapture(id); } catch (_) { } sx = v.clientX; sy = v.clientY; moved = 0; e.classList.add('held'); Sound.fx('pick'); start && start(v); });
        e.addEventListener('pointermove', v => { if (v.pointerId !== id) return; const dx = v.clientX - sx, dy = v.clientY - sy; moved = Math.max(moved, Math.hypot(dx, dy)); if (move) move(v); else e.style.transform = `translate(${dx}px,${dy}px) scale(1.1) rotate(${Math.max(-12, Math.min(12, dx * .06))}deg)`; });
        const up = v => { if (v.pointerId !== id) return; id = null; e.classList.remove('held'); e.style.transform = ''; if (closed) return; if (v.type === 'pointercancel') { drop && drop(null, v); return; } if (moved < 9 && tap) { tap(); return; }
          let best = null, bd = 1e9; for (const d of drops ? drops() : []) { const r = d.getBoundingClientRect(), m = Math.max(24, r.width * .35); if (v.clientX > r.left - m && v.clientX < r.right + m && v.clientY > r.top - m && v.clientY < r.bottom + m) { const k = Math.hypot(v.clientX - r.x - r.width / 2, v.clientY - r.y - r.height / 2); if (k < bd) { bd = k; best = d; } } } drop && drop(best, v); };
        e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
      },
      /* call f(seconds) every frame until the game is closed or f returns true */
      loop(f) { let last = performance.now(); const go = now => { if (closed) return; const dt = Math.min(.05, (now - last) / 1000) / (window.FAST || 1); last = now; if (!f(Math.max(.001, dt))) requestAnimationFrame(go); }; requestAnimationFrame(go); },
    };
    again.onclick = () => { Sound.unlock(); if (lines.length) say(...lines).catch(() => { }); }; x.onclick = () => { Sound.fx('tap'); end(false); }; Mini.open = { name, api, end, opts };
    MINI[name](api, opts).then(async quiet => { if (quiet) return end(true); Sound.fx('win'); UI.confetti(box); await say('ok' + (1 + Math.random() * 4 | 0)); await sleep(300); end(true); }).catch(e => { if (e !== CLOSED) { console.error(e); end(true); } });
  });
}
export const until = () => { let r; const p = new Promise(a => r = a); p.done = r; return p; };
export const pic = (n, how) => Icon.el(n, how);

/* ---- connect equal things (also used for the lightning wires) ---- */
MINI.match = async (api, { rounds, wires, right, line }) => {
  if (!Store.big) rounds = rounds.map(r => r.slice(0, 4)).map((r, i) => i ? r : r.slice(0, 3));
  for (let k = 0; k < rounds.length; k++) {
    api.pips(rounds.length, k); const items = rounds[k], fin = until(); let left = items.length, sel = null;
    const lines = document.createElementNS(NS, 'svg'); lines.setAttribute('class', 'lines');
    const face = (n, side) => wires ? mk('plug ' + side, [], 'div')   : pic(side === 'r' && right ? right(n) : n, n.startsWith('hkid') && side === 'l' ? { head: 1 } : undefined), make = side => shuffle(items).map(n => { const f = face(n, side); if (wires) f.style.background = paint(n); return Object.assign(mk('card', f), { n }); }), L = make('l'), R = make('r');
    api.root.replaceChildren(lines, mk('match m' + items.length, [mk('col', L), mk('col', R)])); const links = [];
    const mid = e => { const r = e.getBoundingClientRect(), q = api.root.getBoundingClientRect(); return [r.x + r.width / 2 - q.x, r.y + r.height / 2 - q.y]; };
    const col = n => paint((n.split(':')[1] || n).split('-')[0]);
    const seg = c => { const l = document.createElementNS(NS, 'line'); l.setAttribute('stroke', c); lines.append(l); return l; }, setl = (l, [a, b], [c, d]) => { l.setAttribute('x1', a); l.setAttribute('y1', b); l.setAttribute('x2', c); l.setAttribute('y2', d); };
    api.onfit(() => links.forEach(([l, a, b]) => setl(l, mid(a), mid(b))));
    let live = null; const pick = e => { sel && sel.classList.remove('sel'); sel = e; e && e.classList.add('sel'); };
    const join = (a, b) => { if (live) { live.remove(); live = null; } if (!a || !b || a.dataset.off || b.dataset.off) return; if (a.n !== b.n) { api.no(b); pick(null); return; } const l = seg(col(a.n)); setl(l, mid(a), mid(b)); links.push([l, a, b]); a.dataset.off = b.dataset.off = 1; pick(null); api.ok(a); api.ok(b); if (wires) Sound.fx('volt'); a.classList.add('done'); b.classList.add('done'); if (!--left) fin.done(); };
    for (const [me, other] of [[L, R], [R, L]]) for (const e of me) api.drag(e, { drops: () => other, move: v => { live ??= seg(col(e.n)); const q = api.root.getBoundingClientRect(); setl(live, mid(e), [v.clientX - q.x, v.clientY - q.y]); }, drop: d => join(e, d), tap: () => { live && live.remove(); live = null; if (sel && other.includes(sel)) join(sel, e); else pick(e); } });
    api.hint(() => L.find(e => !e.dataset.off)); if (!k) { api.ask(line || (wires ? 'ivolt' : 'q_match')); api.demo(L[0], R.find(r => r.n === L[0].n)); } await fin; await api.sleep(700);
  }
  api.pips(rounds.length, rounds.length);
};

/* ---- mix two base colours ---- */
MINI.mix = async api => {
  const mixes = shuffle([['orange', 'red', 'yellow'], ['green', 'blue', 'yellow'], ['purple', 'red', 'blue']]);
  for (let k = 0; k < 3; k++) {
    api.pips(3, k); const [goal, a, b] = mixes[k], want = mk('want', [pic('iCoat:' + goal)]), soup = mk('soup', [mk('bub'), mk('bub'), mk('bub')]), pot = mk('pot', [mk('potrim', soup), mk('potbody')]), fin = until(); let inn = [];
    const bs = ['red', 'yellow', 'blue'].map(c => Object.assign(mk('bucket', pic('bucket:' + c)), { c }));
    api.root.replaceChildren(mk('mix', [mk('mixtop', [want, pot]), mk('buckets', bs)]));
    const pour = async e => { if (inn.length > 1 || inn.includes(e.c)) return api.no(e); inn.push(e.c); Sound.fx('splash'); e.classList.add('used'); again1(pot, 'yay'); if (inn.length === 1) { soup.style.background = paint(e.c); api.say('c_' + e.c).catch(() => { }); return; }
      const m = mixes.find(q => inn.includes(q[1]) && inn.includes(q[2])); soup.style.background = `conic-gradient(${paint(inn[0])},${paint(inn[1])},${paint(inn[0])},${paint(inn[1])},${paint(inn[0])})`; soup.classList.add('spin'); Sound.fx('whoosh'); await api.sleep(1200); soup.classList.remove('spin'); soup.style.background = paint(m[0]);
      if (m[0] === goal) { api.ok(want); await api.say('c_' + goal); fin.done(); } else { api.no(pot); await api.say('c_' + m[0], 'mixno'); inn = []; soup.style.background = ''; bs.forEach(b => b.classList.remove('used')); } };
    const safe = e => pour(e).catch(x => { if (x !== CLOSED) throw x; }); bs.forEach(e => api.drag(e, { drops: () => [pot], drop: d => d && safe(e), tap: () => safe(e) }));
    api.hint(() => bs.find(e => (e.c === a || e.c === b) && !inn.includes(e.c))); api.ask('q_mix', 'c_' + goal); if (!k) api.demo(bs[0], pot); await fin; await api.sleep(500);
  } api.pips(3, 3);
};

/* ---- pick one of several pictures; the choice is confirmed with the green tick ---- */
MINI.choose = async (api, { items, line, out }) => {
  const ok = btn('green big', 'ok'), fin = until(); let sel = null; ok.style.visibility = 'hidden';
  const cs = items.map(i => { const e = mk('pick', i.pics.map(p => pic(p)), 'button'); e.dataset.v = i.v; e.onclick = () => { sel = i; Sound.fx('tap'); cs.forEach(c => c.classList.toggle('sel', c === e)); ok.style.visibility = ''; api.say(i.say).catch(() => { }); }; return e; });
  api.root.replaceChildren(mk('choose', [mk('picks', cs), ok])); ok.onclick = () => fin.done(); if (line) api.ask(line); api.hint(() => sel ? ok : cs[Math.random() * cs.length | 0]); await fin; out(sel.v);
};

/* ---- numbers in order: rope knots, bridge planks, ice stairs ---- */
MINI.order = async (api, { from, to, look, line }) => {
  const nums = Array.from({ length: to - from + 1 }, (_, i) => from + i), fin = until(); let left = nums.length; api.pips(nums.length, 0);
  const slots = nums.map(n => Object.assign(mk('slot'), { n })), tiles = shuffle(nums).map(n => Object.assign(mk('tile', String(n)), { n }));
  api.root.replaceChildren(mk('order look-' + look + (nums.length > 6 ? ' many' : ''), [mk('slots', slots), mk('tiles', tiles)])); const next = () => slots.find(s => !s.classList.contains('full')), mark = () => slots.forEach(s => s.classList.toggle('next', s === next())); mark();
  const put = (e, s) => { if (e.dataset.off) return; if (s && s.n === e.n && !s.classList.contains('full')) { e.dataset.off = 1; e.classList.add('gone'); s.textContent = e.n; s.classList.add('full'); mark(); Sound.fx('drop'); api.ok(s); api.say('n' + e.n).catch(() => { }); api.pips(nums.length, nums.length - --left); if (!left) fin.done(); } else if (s) { api.no(e); api.say('n' + e.n).catch(() => { }); } };
  tiles.forEach(e => api.drag(e, { drops: () => slots.filter(s => !s.classList.contains('full')), drop: s => put(e, s), tap: () => put(e, next()) })); api.hint(() => { const s = next(); return s && tiles.find(t => t.n === s.n); });
  api.ask(line); const f = next(); api.demo(tiles.find(t => t.n === f.n), f); await fin; await api.sleep(900);
};

/* ---- count berries into the basket; the yak munches along ---- */
MINI.berry = async (api, { counts }) => {
  const yak = Icon.live('yak');
  for (let k = 0; k < counts.length; k++) {
    api.pips(counts.length, k); const N = counts[k], fin = until(); let c = 0; const bask = mk('basket', [pic('basket'), mk('inside')]), big = mk('bignum', [mk('', String(N)), mk('dots', Array.from({ length: N }, () => mk('dot')))]);
    const berries = Array.from({ length: 10 }, () => mk('berry', pic('berry'))), bush = mk('bush', berries); api.root.replaceChildren(mk('feed', [mk('feedtop', [mk('yakbox', yak.el), big]), bush, bask]));
    const put = e => { if (e.dataset.off || c >= N) return; e.dataset.off = 1; e.classList.add('gone'); c++; bask.lastChild.append(pic('berry')); again1(bask, 'yay'); big.querySelectorAll('.dot')[c - 1].classList.add('on'); Sound.fx('drop'); yak.do('hop', .5); api.say('n' + c).then(() => c === N && fin.done(), () => { }); };
    berries.forEach(e => api.drag(e, { drops: () => [bask], drop: d => d && put(e), tap: () => put(e) })); api.hint(() => berries.find(e => !e.dataset.off)); api.ask('q_berry', 'n' + N); if (!k) api.demo(berries[4], bask);
    /* quick little fingers may interrupt the counting voice */
    const poll = setInterval(() => { if (api.closed) clearInterval(poll); else if (c >= N && !Sound.speaking) { clearInterval(poll); fin.done(); } }, 300); await fin; clearInterval(poll); Sound.fx('crunch'); yak.do('eat', 1.4); bask.lastChild.classList.add('eaten'); await api.sleep(1500);
  } api.pips(counts.length, counts.length);
};

/* ---- repeat the tune: singing crystals, or the crane's bells ---- */
MINI.simon = async (api, { rounds, bells }) => {
  const cs = ['pink', 'yellow', 'blue', 'green'], ks = cs.map((c, i) => Object.assign(mk('gem g-' + c, mk(bells ? 'bellin' : 'gemin'), 'button'), { i })), seq = api.seq = []; api.root.replaceChildren(mk('gems' + (bells ? ' bells' : ''), ks)); let turn = null; const ring = i => { Sound.fx('note', i); const e = ks[i]; again1(e, 'lit'); setTimeout(() => e.classList.remove('lit'), 420); };
  const show = async () => { await api.sleep(500); for (const i of seq) { ring(i); await api.sleep(Store.big ? 600 : 760); } };
  ks.forEach(e => e.onpointerdown = v => { v.preventDefault(); if (!turn) return; ring(e.i); api.twinkle(e, 5); turn.press(e.i); }); api.hint(() => turn && ks[seq[turn.at]]);
  await api.say(bells ? 'q_simon2' : 'cv1');
  for (let k = 0; k < rounds.length; k++) {
    api.pips(rounds.length, k); while (seq.length < rounds[k]) { let n; do n = Math.random() * 4 | 0; while (n === seq[seq.length - 1]); seq.push(n); }
    for (let good = false; !good;) { api.root.classList.remove('myturn'); await show(); api.root.classList.add('myturn'); if (!k) api.say('q_turn').catch(() => { });
      const p = until(); turn = { at: 0, press(i) { if (i !== seq[this.at]) { turn = null; p.done(false); } else if (++this.at === seq.length) { turn = null; p.done(true); } } }; good = await p; await api.sleep(550); if (!good) { Sound.fx('oops'); await api.say('no2'); } }
    Sound.fx('good'); await api.sleep(500);
  } api.pips(rounds.length, rounds.length);
};

/* ---- fire: rub the ice away ---- */
/* ---- water: turn the pipes ---- */
/* ---- mend the oxygen tank, then pump to ten ---- */
MINI.tank = async api => {
  const kinds = ['circle', 'square', 'tri', 'star', 'heart'].slice(0, Store.big ? 5 : 4), fin = until(); let left = kinds.length; api.pips(2, 0); const holes = shuffle(kinds).map(k => Object.assign(mk('hole', pic('shape:' + k + '-hole', { flat: 1 })), { k })), bits = shuffle(kinds).map(k => Object.assign(mk('bit', pic('shape:' + k, { flat: 1 })), { k }));
  api.root.replaceChildren(mk('tankgame', [mk('tankbody', holes), mk('bits', bits)])); let sel = null;
  const put = (e, h) => { if (!h || e.dataset.off) return; if (h.k !== e.k) return api.no(e); e.dataset.off = 1; e.classList.add('gone'); h.replaceChildren(pic('shape:' + h.k, { flat: 1 })); h.dataset.full = 1; Sound.fx('drop'); api.ok(h); if (!--left) fin.done(); };
  bits.forEach(e => api.drag(e, { drops: () => holes.filter(h => !h.dataset.full), drop: h => put(e, h), tap: () => { sel && sel.classList.remove('sel'); sel = e; e.classList.add('sel'); } })); holes.forEach(h => h.onclick = () => sel && !h.dataset.full && put(sel, h)); api.hint(() => bits.find(b => !b.dataset.off)); api.ask('q_shapes'); api.demo(bits[0], holes.find(h => h.k === bits[0].k)); await fin; await api.sleep(700); api.pips(2, 1);
  const f2 = until(), fill = mk('fill'), num = mk('gnum', '0'), pump = mk('pumpbtn', [mk('phandle'), mk('pbody')], 'button'); let c = 0; api.root.replaceChildren(mk('pumpgame', [mk('gauge', [fill, num]), pump])); pump.onclick = () => { if (c >= 10) return; c++; Sound.fx('pump'); again1(pump, 'press'); fill.style.height = c * 10 + '%'; num.textContent = c; again1(num, 'yay'); const p = api.say('n' + c).catch(() => { }); if (c === 10) p.then(() => f2.done()); };
  api.hint(() => pump); api.ask('q_pump'); api.demo(pump); await f2; api.pips(2, 2);
};

/* ---- find the pairs: mittens under the snow, or the squirrel's treasures under the leaves ---- */
MINI.memory = async (api, { items, leaves }) => {
  const fin = until(); let open = [], left = items.length, busy = false; api.pips(items.length, 0); const cards = shuffle([...items, ...items]).map((n, i) => { const e = Object.assign(mk('mem', mk('memin', [mk('front', pic(n)), mk('backf', pic(leaves ? 'leaf:' + ['red', 'orange', 'yellow'][i % 3] : 'snowman'))]), 'button'), { n }); e.onclick = () => flip(e).catch(x => { if (x !== CLOSED) throw x; }); return e; });
  const flip = async e => { if (busy || e.classList.contains('up')) return; e.classList.add('up'); Sound.fx(leaves ? 'leaves' : 'snow'); open.push(e); if (open.length < 2) return; busy = true; const [a, b] = open; open = []; await api.sleep(650); if (a.n === b.n) { api.ok(a); api.ok(b); a.classList.add('done'); b.classList.add('done'); api.pips(items.length, items.length - --left); if (!left) fin.done(); } else { await api.sleep(700); a.classList.remove('up'); b.classList.remove('up'); Sound.fx('drop'); } busy = false; };
  api.root.replaceChildren(mk('memory n' + cards.length, cards)); api.hint(() => { const o = open[0]; return cards.find(c => o ? c !== o && c.n === o.n : !c.classList.contains('up')); }); api.ask(leaves ? 'q_memory2' : 'q_memory'); await fin; await api.sleep(700);
};

/* ---- join the stars, one to six: slide from star to star, or tap them. Only the next star matters, so a sloppy finger is fine ---- */
MINI.stars = async api => {
  const P = Store.big ? [[50, 40], [72, 12], [90, 40], [74, 66], [50, 90], [26, 66], [10, 40], [28, 12]] : [[50, 34], [80, 16], [88, 50], [50, 86], [12, 50], [20, 16]], N = P.length, fin = until(); let k = 0, down = false; api.pips(N, 0);
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('class', 'sky');
  const st = P.map(([x, y], i) => { const e = mk('nstar', [svg('star'), mk('', String(i + 1))]); e.style.left = x + '%'; e.style.top = y + '%'; return e; }), sky = mk('starfield', [s, ...st]); api.root.replaceChildren(sky);
  const seg = (a, b, live) => { const l = document.createElementNS(NS, 'line');['x1', 'y1', 'x2', 'y2'].forEach((n, i) => l.setAttribute(n, [a[0], a[1], b[0], b[1]][i])); if (live) l.setAttribute('class', 'live'); s.append(l); return l; }, next = () => st.forEach((e, i) => e.classList.toggle('next', i === k)); let live = null; const drop = () => { live && live.remove(); live = null; };
  const at = v => { const r = sky.getBoundingClientRect(); return [(v.clientX - r.x) / r.width * 100, (v.clientY - r.y) / r.height * 100, r]; };
  const reach = v => { if (k >= N) return; const e = st[k].getBoundingClientRect(); if (Math.hypot(v.clientX - e.x - e.width / 2, v.clientY - e.y - e.height / 2) > Math.max(52, e.width * .62)) return; drop(); st[k].classList.add('on'); Sound.fx('star'); api.twinkle(st[k], 6); if (k) seg(P[k - 1], P[k]); k++; next(); api.pips(N, k); api.say('n' + k).catch(() => { }); if (k === N) { seg(P[N - 1], P[0]); sky.classList.add('glow'); fin.done(); } };
  api.root.onpointerdown = v => { v.preventDefault(); down = true; reach(v); }; api.root.onpointermove = v => { if (!down || k >= N) return; reach(v); if (k && k < N) { const [x, y] = at(v); drop(); live = seg(P[k - 1], [x, y], true); } }; api.root.onpointerup = api.root.onpointercancel = api.root.onpointerleave = () => { down = false; drop(); };
  next(); api.hint(() => st[k]); api.ask('st1'); api.demo(st[0], st[1]); await fin; await api.sleep(1500); api.root.onpointerdown = api.root.onpointermove = api.root.onpointerup = api.root.onpointercancel = api.root.onpointerleave = null;
};

/* ---- over the crevasse: left paw, right paw, left paw... The wrong paw only makes her wobble ---- */
MINI.ladder = async (api, { steps }) => {
  const hero = Icon.live(G.lookName(), { yaw: Math.PI, zoom: 1.0 }), fin = until(), world = mk('lworld', [mk('lfar'), mk('lladder'), mk('lnear')]), pup = mk('lpup', hero.el), scene = mk('lscene', [world, pup]), feet = ['left', 'right'].map(f => { const b = mk('foot ' + f, svg('paw'), 'button'); b.f = f; return b; }); let k = 0, busy = false; api.pips(steps, 0);
  const next = () => feet[k % 2], mark = () => { feet.forEach(b => b.classList.toggle('next', b === next() && k < steps)); }; api.root.replaceChildren(mk('lgame', [feet[0], scene, feet[1]])); mark();
  feet.forEach(b => b.onpointerdown = v => { v.preventDefault(); if (busy || k >= steps) return; if (b !== next()) { api.no(pup); hero.do('scare', .6); api.say(next().f).catch(() => { }); return; }
    busy = true; k++; Sound.fx('drop'); if (hero.o) hero.o.actor.speed = .8; pup.style.transform = `rotate(${b.f === 'left' ? -5 : 5}deg)`; world.style.transform = `translateY(calc(var(--u) * ${k / steps * 120}))`; api.pips(steps, k); mark(); if (k < steps) api.say(next().f).catch(() => { }); setTimeout(() => { busy = false; if (hero.o) hero.o.actor.speed = 0; if (k >= steps) { pup.style.transform = ''; hero.do('happy', 1.2); fin.done(); } }, 330 * (window.FAST || 1)); });
  api.hint(next); api.ask('left'); api.demo(feet[0]); await fin; await api.sleep(1100);
};

/* ---- in the hut: a meal costs one star, then Pihe eats it bite by bite. The wardrobe leads to the clothes ---- */
MINI.hut = async (api, { foods, out }) => {
  const fin = until(), ok = btn('green big', 'ok'), wardrobe = mk('btn big', pic('iCoat:orange'), 'button'), purse = mk('purse'), hero = Icon.live(G.lookName(), { yaw: 0, zoom: .8 }), plate = mk('plate'), table = mk('doll table', [mk('eater', hero.el), mk('board'), plate]), menu = mk('rack menu'); let busy = false; api.pips(0, 0);
  const dish = n => plate.replaceChildren(n ? pic('food:' + n) : ''), draw = () => { purse.replaceChildren(svg('star'), mk('', String(G.purse()))); for (const e of menu.children) e.classList.toggle('dear', G.purse() < 1); };
  const eat = async (f, e) => {
    if (busy) return; if (G.purse() < 1) { api.no(e); api.say('shopno').catch(() => { }); return; }
    busy = true; menu.classList.add('wait'); G.kid.eaten++; Store.save(); UI.hud(); draw(); Sound.fx('star'); dish(f + '-0'); hero.do('happy', 1.2); api.say('fd_' + f).catch(() => { }); await api.sleep(1500);
    for (let b = 1; b < 5; b++) { hero.do('eat', .8); await api.sleep(320); Sound.fx('crunch'); dish(f + '-' + b); for (let i = 0; i < 6; i++) { const c = mk('crumb'); c.style.setProperty('--x', (Math.random() * 90 - 45) + 'px'); table.append(c); setTimeout(() => c.remove(), 700); } await api.sleep(560); }
    dish(''); hero.do('happy', 1.4); Sound.fx('win'); await api.say(Math.random() < .5 ? 'yum1' : 'yum2'); busy = false; menu.classList.remove('wait');
  };
  menu.append(...foods.map(f => { const e = mk('cloth', [pic('food:' + f + '-0'), mk('price', svg('star'))], 'button'); e.dataset.id = f; e.onclick = () => eat(f, e).catch(x => { if (x !== CLOSED) throw x; }); return e; }));
  draw(); api.root.replaceChildren(mk('shop hutin', [mk('shoptop', [purse, table]), menu, mk('hutbtns', [wardrobe, ok])])); ok.onclick = () => { Sound.fx('tap'); fin.done(); }; wardrobe.onclick = () => { Sound.fx('tap'); out('shop'); fin.done(); }; api.hint(() => busy ? null : G.purse() ? menu.children[0] : ok); api.ask('hut1'); await fin; return true;
};

/* ---- the clothes shop: prices are pictures of stars, so nothing has to be read ---- */
MINI.shop = async api => {
  const fin = until(), ok = btn('green big', 'ok'), purse = mk('purse'), hero = Icon.live(G.lookName(), { yaw: .25 }), doll = mk('doll', hero.el), rack = mk('rack'); api.pips(0, 0); const K = G.kid;
  const draw = pop => {
    purse.replaceChildren(svg('star'), mk('', String(G.purse()))); hero.set(G.lookName()); if (pop) setTimeout(() => hero.do(['spin', 'happy', 'dance'][Math.random() * 3 | 0], 1.4), 60);
    rack.replaceChildren(...UI.clothes.map(c => { const own = K.owned.includes(c.id), on = K.worn.includes(c.id), e = mk('cloth' + (own ? ' own' : G.purse() < c.cost ? ' dear' : '') + (on ? ' on' : ''), [pic('wearicon:' + c.id), mk('price', own ? (on ? svg('ok') : '') : Array.from({ length: c.cost }, () => svg('star')))], 'button'); e.dataset.id = c.id; e.onclick = () => pick(c, e, own, on); return e; }));
  };
  const pick = (c, e, own, on) => {
    if (!own && G.purse() < c.cost) { api.no(e); api.say('shopno').catch(() => { }); return; }
    const others = K.worn.filter(w => UI.clothes.find(x => x.id === w).slot !== c.slot); if (!own) { K.owned.push(c.id); Sound.fx('win'); api.say('shopyes').catch(() => { }); } else Sound.fx('pick'); K.worn = on ? others : [...others, c.id]; Store.save(); G.dress(); UI.hud(); draw(!on);
  };
  draw(); api.root.replaceChildren(mk('shop', [mk('shoptop', [purse, doll]), rack, ok])); ok.onclick = () => { Sound.fx('tap'); fin.done(); }; api.hint(() => rack.querySelector('.cloth:not(.own):not(.dear)') || ok); api.ask('shop1'); await fin; return true;
};

/* ---- make your own flag: one row of colours for each stripe, one row of pictures for the middle ---- */
/* ---- autumn: chestnuts fall, the basket follows the finger. What falls beside it rolls away, and more will come ---- */
/* ---- savanna: hold a finger on a thirsty flower, water comes from the trunk ---- */
/* ---- the giraffe's beads: what comes next? ---- */
MINI.melt = async api => {
  const N = 20, fin = until(), hero = Icon.live(G.lookName({ form: 'fire' }), { yaw: 0 }), bl = Array.from({ length: N }, () => Object.assign(mk('iceb', mk('icein')), { hp: 1 })); let left = N; api.pips(5, 0); const wall = mk('melt', [mk('behind', hero.el), mk('icegrid', bl)]); api.root.replaceChildren(wall);
  let last = null; const rub = v => { const e = document.elementFromPoint(v.clientX, v.clientY), b = e && e.closest('.iceb'), q = wall.getBoundingClientRect(); if (Math.random() < .5) { const f = mk('flame'); f.style.left = v.clientX - q.x + 'px'; f.style.top = v.clientY - q.y + 'px'; wall.append(f); setTimeout(() => f.remove(), 500); } if (!b || b.hp <= 0) return; const d = last ? Math.hypot(v.clientX - last[0], v.clientY - last[1]) : 14; if (d < 5) return; last = [v.clientX, v.clientY]; b.hp -= .13 + Math.min(.14, d / 260); b.style.opacity = Math.max(0, b.hp) * .7 + .3; b.firstChild.style.transform = `scale(${.6 + .4 * Math.max(0, b.hp)})`; if (Math.random() < .3) Sound.fx('ice'); if (b.hp <= 0) { b.classList.add('melted'); Sound.fx('puff'); left--; api.pips(5, 5 - Math.ceil(left / 4)); if (left % 5 === 0) hero.do('giggle', .8); if (!left) fin.done(); } };
  api.root.onpointerdown = v => { last = null; rub(v); }; api.root.onpointermove = v => { if (v.buttons || v.pointerType === 'touch') rub(v); }; api.hint(() => bl.find(b => b.hp > 0)); api.ask('ifire'); api.demo(bl[0], bl[7]); await fin; hero.do('happy', 1.4); await api.sleep(1200); api.root.onpointerdown = api.root.onpointermove = null;
};

MINI.pipes = async api => {
  const W = 3, H = 3, path = [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]], fin = until(), DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]], cells = [], dirOf = (a, b) => DIR.findIndex(d => a[0] + d[0] === b[0] && a[1] + d[1] === b[1]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = path.findIndex(p => p[0] === x && p[1] === y); if (i < 0) { cells.push(mk('pipe none', pic('rockSnow'))); continue; } const inn = i ? dirOf(path[i], path[i - 1]) : 3, out = i < path.length - 1 ? dirOf(path[i], path[i + 1]) : 2, straight = (inn + 2) % 4 === out, c = document.createElement('canvas'); c.width = c.height = 160; const e = Object.assign(mk('pipe', c, 'button'), { i, inn, out, c, straight, rot: 0, shown: 0 }); cells.push(e); do e.rot = Math.random() * 4 | 0; while (straight ? e.rot % 2 === 0 : e.rot === 0); if (i === 0) e.rot = 0; e.shown = e.rot; }
  const ps = path.map((_, i) => cells.find(c => c.i === i)), right = e => e.straight ? e.rot % 2 === 0 : e.rot % 4 === 0;
  const draw = () => { let wet = true; ps.forEach(e => { wet = wet && right(e); e.wet = wet; const g = e.c.getContext('2d'); g.clearRect(0, 0, 160, 160); g.lineJoin = 'round'; const [ax, ay] = DIR[e.inn], [bx, by] = DIR[e.out]; for (const [w, c] of [[88, '#5d6b94'], [74, '#aab6d6'], [48, wet ? '#3f9fee' : '#4a5782'], ...(wet ? [[12, '#c9eeff']] : [])]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(80 + ax * 90, 80 + ay * 90); g.quadraticCurveTo(80, 80, 80 + bx * 90, 80 + by * 90); g.stroke(); } e.c.style.transform = `rotate(${e.shown * 90}deg)`; }); return wet; };
  const hero = Icon.live(G.lookName({ form: 'water' }), { yaw: .5 }); api.root.replaceChildren(mk('pipewrap', [mk('pipeside', hero.el), mk('pipes', cells), mk('pipeside', pic('icewall'))]));
  ps.forEach(e => e.onclick = () => { if (right(e)) { Sound.fx('tap'); again1(e, 'wiggle'); return; }   /* a good piece stays good */ e.rot = (e.rot + 1) % 4; e.shown++; Sound.fx('tap'); if (right(e)) { e.rot = 0; api.twinkle(e, 6); } const all = draw(); if (e.wet) Sound.fx('splash'); api.pips(5, Math.floor(ps.filter(p => p.wet).length / ps.length * 5)); if (all) fin.done(); }); draw(); api.pips(5, 0); api.hint(() => ps.find(e => !right(e))); api.ask('iwater'); api.demo(ps.find(e => !right(e))); await fin; hero.do('happy', 1.4); await api.sleep(1300);
};
