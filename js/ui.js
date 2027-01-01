/* Everything laid over the world: talking box, buttons, title, children, mountains, album, settings and the ending. */
import { $, sleep, mk, Store, FACES } from './core.js';
import { G } from './world.js';
import { Icon, svg } from './icon.js';
import { Sound } from './audio.js';
import { LINES, WHO } from './lines.js';
import { Mini } from './mini.js';
import { HILLS, hill } from './hills/index.js';
import { ride } from './ride.js';
import { clamp } from './kit.js';
import { A } from './alive.js';
import { Art } from './draw.js';
const hu = () => Store.set.lang === 'hu', L = (a, b) => hu() ? a : b, line = id => LINES[id][hu() ? 1 : 2], again1 = (e, c) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };
export function subtitle(id) { const s = $('sub'); if (!id || !Store.set.subs) return s.classList.remove('on'); s.textContent = line(id); s.classList.add('on'); }
const face = who => who === 'pihe' ? G.lookName() : who === 'owl' ? 'guide' : who === 'hkid' ? 'hkid:' + ({ button: 'red', roly: 'yellow', snooze: 'blue', brave: 'green', tiny: 'purple' }[A.loud] || 'red') : who === 'moon' ? 'moonbig' : who === 'mole' ? 'moleA' : who;
const btn = (cls, ...kids) => mk('btn ' + cls, kids.map(k => typeof k === 'string' ? svg(k) : k), 'button');
const speakSub = id => { subtitle(id); return Sound.speak(id).then(ok => { if (ok) subtitle(null); return ok; }); };

export const UI = {
  next: null,
  /* the wardrobe: twelve stars buy everything, the rest is for meals in the hut. One thing per slot can be worn */
  clothes: [{ id: 'flowers', slot: 'head', cost: 1 }, { id: 'bow', slot: 'head', cost: 1 }, { id: 'beanie', slot: 'head', cost: 1 }, { id: 'shades', slot: 'eyes', cost: 1 }, { id: 'crown', slot: 'head', cost: 2 }, { id: 'wizard', slot: 'head', cost: 2 }, { id: 'scarf', slot: 'neck', cost: 2 }, { id: 'cape', slot: 'back', cost: 2 }],
  hud(pop) {
    if (!G.map || !G.kid) return; const g = G.hill.gear; $('bagbtn').style.display = g.length ? '' : 'none'; $('bagdots').replaceChildren(...g.map(([f]) => mk('bagdot' + (G.has(f) ? ' on' : '')))); $('starn').textContent = G.purse(); if (pop) again1($('stars'), 'yay'); UI.alt(); UI.tray();
  },
  /* what has to be gathered here: grey until it is found */
  tray() { const t = $('tray'), L = G.map.tray && !G.demo ? G.map.tray(G) : null, k = L ? JSON.stringify(L) + G.map.name : ''; if (k === UI.trayK) return; UI.trayK = k; t.classList.toggle('on', !!(L && L.length)); document.body.classList.toggle('hastray', !!(L && L.length)); if (L) t.replaceChildren(...L.map(([pic, on]) => mk(on ? 'got' : '', Icon.el(pic)))); },
  /* the little mountain that shows how high she is */
  alt() { const n = G.hill.order.length, i = G.hill.order.indexOf(G.map.name), k = clamp((i + (1 - G.hero.y / G.map.h)) / (n - .3)); $('altdot').style.bottom = 6 + k * 78 + '%'; },
  mode() { document.body.classList.toggle('busy', G.busy > 0); if (G.busy) { G.joy = null; UI.action(null); G.near = null; $('bubble').classList.remove('on'); } },
  action(e) { const b = $('act'); if (!e) { b.classList.remove('on'); return; } b.replaceChildren(svg(e.icon || (e.npc ? 'talk' : 'paw'))); b.classList.add('on'); },
  /* an arrow on the edge of the screen when the next task is out of sight */
  edge(s, t) { const e = $('edge'); if (!s) return e.classList.remove('on'); const W = innerWidth, H = innerHeight, m = 46, out = s[2] > 1 || s[0] < m || s[0] > W - m || s[1] < 70 || s[1] > H - 60; e.classList.toggle('on', out && !G.busy); if (!out) return; let x = s[0], y = s[1]; const dx = t.x + t.w / 2 - G.hero.x, dy = t.y + t.h - G.hero.y; if (s[2] > 1) { x = W / 2 + dx * 60; y = H; } const cx = W / 2, cy = H * .5, a = Math.atan2(y - cy, x - cx), k = Math.min((W / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (H / 2 - 120) / Math.abs(Math.sin(a) || 1e-6)); e.style.transform = `translate(${cx + Math.cos(a) * k}px,${cy + Math.sin(a) * k}px) rotate(${a}rad)`; },
  /* one spoken line in the box; tap to go on. null hides the box */
  talk(id) {
    const box = $('talk'); if (!id) { box.classList.remove('on'); UI.next = null; G.speaker = null; return; } const who = LINES[id][0]; box.classList.add('on'); box.classList.toggle('nosub', !Store.set.subs); box.classList.toggle('narr', who === 'nar'); G.speaker = who;
    if (UI.faceOf !== face(who)) { UI.faceOf = face(who); $('face').replaceChildren(who === 'nar' ? '' : Icon.el(face(who), { head: 1 })); } $('name').textContent = who === 'nar' ? '' : WHO[who][hu() ? 0 : 1]; $('text').textContent = line(id); again1($('text'), 'in');
    return new Promise(res => { let over = false; const born = performance.now(), go = () => { if (over) return; over = true; UI.next = null; G.speaker = null; res(); }; UI.next = () => { if (performance.now() - born < 350) return; Sound.stopVoice(); go(); }; Sound.speak(id).then(() => setTimeout(go, 550 * (window.FAST || 1))); });
  },
  /* short remark that does not stop the game. Resolves true if nothing else was said meanwhile */
  bubble(id) { const b = $('bubble'), who = LINES[id][0]; b.replaceChildren(who === 'nar' ? svg('voice') : Icon.el(face(who), { head: 1 }), Store.set.subs ? mk('', line(id), 'span') : ''); again1(b, 'on'); G.speaker = who; const k = UI.bk = {}; return Sound.speak(id).then(() => { if (UI.bk === k && !G.busy) G.speaker = null; return new Promise(r => setTimeout(() => { const mine = UI.bk === k && !G.busy; if (UI.bk === k) b.classList.remove('on'); r(mine); }, 600)); }); },
  async fade(on) { $('fade').classList.toggle('on', on); await sleep(430); },
  again: again1,
  flash() { again1($('flash'), 'go'); },
  /* a small picture flies from the world to a button */
  fly(what, x, y, to) { const r = to.getBoundingClientRect(), e = mk('flyer', what === 'star' ? svg('star') : Icon.el(what)); e.style.transform = `translate(${x}px,${y}px) scale(1.5)`; $('ui').append(e); requestAnimationFrame(() => requestAnimationFrame(() => { e.style.transform = `translate(${r.x + r.width / 2}px,${r.y + r.height / 2}px) scale(.6)`; e.style.opacity = .4; })); setTimeout(() => { e.remove(); again1(to, 'yay'); }, 750); },
  newSticker(id, x, y) { const s = G.stickers(G.hill).find(s => s.id === id), r = $('albtn').getBoundingClientRect(), e = mk('newst', Icon.el(s.pic)); $('ui').append(e); setTimeout(() => { e.style.transform = `translate(${r.x + r.width / 2 - innerWidth / 2}px,${r.y + r.height / 2 - innerHeight * .4}px) scale(.12) rotate(200deg)`; setTimeout(() => { e.remove(); again1($('albtn'), 'yay'); }, 520); }, 1300 * (window.FAST || 1)); if (!Sound.speaking && !G.busy && !G.kid.s1) { G.kid.s1 = 1; UI.bubble('sticker'); } },
  reward(item) { const it = G.hill.gear.find(x => x[0] === item), e = mk('reward', [mk('rays'), Icon.el(it[1](G))]); $('ui').append(e); setTimeout(() => { e.remove(); again1($('bagbtn'), 'yay'); }, 1900); },
  reward2(pic) { const e = mk('reward', [mk('rays'), Icon.el(pic)]); $('ui').append(e); setTimeout(() => e.remove(), 1900); },
  confetti(box) { for (let i = 0; i < 44; i++) { const c = mk('conf'); c.style.cssText = `left:${Math.random() * 100}%;background:${['#e8483f', '#ffd23f', '#4a90ee', '#58bb63', '#f571a5', '#9262d8'][i % 6]};animation-delay:${Math.random() * .6}s;--dx:${Math.random() * 160 - 80}px;border-radius:${i % 3 ? 3 : 9}px`; box.append(c); setTimeout(() => c.remove(), 2900); } },

  /* the backpack: colour = she has it, grey = still to find. Tapping a thing tells you about it */
  bag(open) {
    const box = $('bagbox'); if (!open) { box.classList.remove('on'); G.paused = false; return; } if (Mini.open || UI.screen) return;
    G.paused = true; G.path = null; G.joy = null; const miss = G.hill.gear.find(([f]) => !G.has(f));
    $('bagitems').replaceChildren(...G.hill.gear.map(it => { const got = G.has(it[0]), e = mk('bagitem' + (got ? ' got' : it === miss ? ' next' : ''), [Icon.el(it[1](G)), mk('badge', got ? svg('ok') : '?')], 'button'); e.onclick = () => { Sound.fx(got ? 'good' : 'tap'); speakSub(got ? 'bagok' : it[2]); }; return e; }));
    box.classList.add('on'); Sound.fx('open'); if (!miss) speakSub('bagall'); else speakSub('bag1').then(ok => ok && box.classList.contains('on') && speakSub(miss[2]));
  },

  /* ---- full screens: title, children, mountains ---- */
  screen: null,
  show(name) { for (const n of ['title', 'kids', 'hills', 'album']) $(n).classList.toggle('on', n === name); UI.screen = name; document.body.classList.toggle('atscreen', !!name); document.body.dataset.at = name || ''; if (name) { $('bubble').classList.remove('on'); UI.edge(null); } },
  /* a living picture of the game behind the title */
  backdrop() { const k = Store.me, h = hill(k && k.last) || hill('kekes'); G.demo = true; G.busy = 1; if (A.owner !== k) { A.forget(); A.owner = k; } G.hill = h; G.st = G.fresh(h); G.dressed = ''; G.enter(h.start, 'down'); const a = G.hero; a.x = G.map.spawn[0]; a.want = a.face = .12; G.place(); G.shot = { kind: 'title' }; G.cut = true; G.paused = false; UI.mode(); Sound.music('title'); },
  async title() { UI.backdrop(); UI.words(); UI.show('title'); },
  words() { document.documentElement.lang = Store.set.lang; $('logo').innerHTML = L('<b>Pihe</b><span>és a négy hegy</span>', '<b>Pihe</b><span>and the Four Mountains</span>'); for (const b of document.querySelectorAll('[data-lang]')) b.classList.toggle('sel', b.dataset.lang === Store.set.lang); for (const k of ['voice', 'music', 'subs']) $('t-' + k).classList.toggle('off', !Store.set[k]); const W = L({ voice: 'Hang', music: 'Zene', subs: 'Felirat', reset: 'Ez a hegy elölről: tartsd nyomva!', home: 'Hegyek', kidsb: 'Ki játszik?', size: Store.big ? 'Nagy hegymászó' : 'Kicsi hegymászó', gone: 'Játékos törlése: tartsd nyomva!' }, { voice: 'Voice', music: 'Music', subs: 'Subtitles', reset: 'Restart this mountain: hold!', home: 'Mountains', kidsb: 'Who is playing?', size: Store.big ? 'Big climber' : 'Little climber', gone: 'Delete this player: hold!' }); for (const e of document.querySelectorAll('[data-w]')) e.textContent = W[e.dataset.w]; const inn = !!G.kid && !UI.screen; $('reset').style.display = inn ? '' : 'none'; $('gone').style.display = G.kid && UI.screen === 'hills' ? '' : 'none'; $('home').style.display = inn ? '' : 'none'; $('sizeb').style.display = $('kidsb').style.display = G.kid && UI.screen !== 'title' ? '' : 'none'; UI.names && UI.names(); },
  setLang(l) { Store.set.lang = l; Sound.set('lang', l); Store.save(); UI.words(); if (UI.screen === 'hills') UI.hills(true); },

  /* who is playing: up to three children, each with an animal and their own progress */
  kids(quiet) {
    UI.show('kids'); const box = $('kidlist'); $('kidpick').replaceChildren(); box.style.display = '';
    box.replaceChildren(...[0, 1, 2].map(i => { const k = Store.kids[i], e = mk('kid' + (k ? '' : ' empty') + (i === Store.cur ? ' sel' : ''), k ? [Icon.el(k.face, { head: 1 }), mk('kidsize', svg(k.mode === 'big' ? 'map' : 'star')), mk('kidflags', HILLS.map(h => mk('kf' + (k.won[h.id] ? ' on' : ''))))] : svg('plus'), 'button'); e.setAttribute('aria-label', k ? k.face : L('Új játékos', 'New player')); e.onclick = () => { Sound.unlock(); if (k) { Sound.fx('good'); Store.cur = i; Store.save(); UI.hills(); } else if (i <= Store.kids.length) UI.newKid(); else UI.newKid(); }; return e; })); if (!quiet) speakSub('who');
  },
  newKid() {
    Sound.fx('tap'); $('kidlist').style.display = 'none'; const used = Store.kids.map(k => k.face), pick = $('kidpick');
    pick.replaceChildren(mk('faces', FACES.filter(f => !used.includes(f)).map(f => { const b = mk('kid', Icon.el(f, { head: 1 }), 'button'); b.dataset.face = f; b.onclick = () => { Sound.fx('good'); UI.newSize(f); }; return b; }))); subtitle(null); speakSub('who');
  },
  newSize(f, done) { const pick = $('kidpick'), mkb = (m, cls) => { const b = mk('sizeb ' + cls, [mk('sizepic', Icon.el(f, { mood: 'happy' })), mk('sizetext', m === 'small' ? L('Kicsi', 'Little') : L('Nagy', 'Big')), mk('sizedots', Array.from({ length: m === 'small' ? 1 : 3 }, () => svg('star')))], 'button'); b.dataset.size = m; b.onclick = () => { if (Store.kids.length < 3) Store.kids.push(Store.kid(f, m)); Store.cur = Store.kids.length - 1; Store.save(); Sound.fx('win'); UI.confetti($('kids')); speakSub(m === 'small' ? 'small' : 'big').then(() => UI.screen === 'kids' && UI.hills()); pick.classList.add('wait'); setTimeout(() => pick.classList.remove('wait'), 1500); }; return b; }; pick.replaceChildren(mk('sizes', [mkb('small', 'little'), mkb('big', 'grown')])); speakSub('size'); },

  /* four mountains */
  hills(quiet) {
    UI.show('hills'); UI.words(); $('hwho').replaceChildren(Icon.el(G.kid.face, { head: 1 })); $('hstar').replaceChildren(svg('star'), mk('', String(G.purse()), 'span')); let chosen = null;
    $('hillist').replaceChildren(...HILLS.map(h => { const st = G.kid.hills[h.id], won = G.kid.won[h.id], got = st ? st.stars.length : 0, all = G.stickers(h), n = all.filter(s => G.kid.stick[s.id]).length, e = mk('hill h-' + h.id + (won ? ' won' : ''), [mk('hpic', [Icon.el('peak:' + h.id, { low: 1, yaw: 0 }), won ? mk('hflag', won.img ? Object.assign(new Image(), { src: won.img, className: 'himg' }) : won.c.map(c => { const s = mk('hs'); s.style.background = { red: '#e8483f', orange: '#ff9340', yellow: '#ffd23f', green: '#58bb63', blue: '#4a90ee', purple: '#9262d8', pink: '#f571a5', white: '#fff' }[c]; return s; })) : '']), mk('hname', h.name[hu() ? 0 : 1]), mk('hhigh', h.height), mk('hcount', [svg('star'), mk('', got + '/' + h.stars, 'span'), svg('book'), mk('', n + '/' + all.length, 'span')])], 'button'); e.dataset.hill = h.id; if (won) { const b = mk('hsled', svg('sled'), 'span'); b.setAttribute('role', 'button'); b.setAttribute('aria-label', L('Szánkózás', 'Sled ride')); b.onclick = ev => { ev.stopPropagation(); if (!chosen) { chosen = h; UI.sled(h); } }; e.append(b); } e.onclick = async () => { if (chosen === h) { Sound.stopVoice(); return; } if (chosen) return; chosen = h; Sound.fx('good'); e.classList.add('go'); await speakSub(h.line); if (UI.screen === 'hills') UI.play(h); else chosen = null; }; return e; }));
    if (!quiet && G.demo) Sound.music('title'); if (!quiet) speakSub(G.kid.o0 ? (G.kid.w0 ? 'w4' : 'owl0') : 'owl0'); G.kid.o0 = 1; G.kid.w0 = 0;
  },
  async play(h, fresh) {
    Sound.load(Store.set.lang).catch(() => { }); await UI.fade(true); subtitle(null); const k = G.kid; k.last = h.id; const old = k.hills[h.id]; await Art.load(); if (old && h.v && old.v !== h.v) { if (h.migrate && old.v === 2) { h.migrate(old); old.v = h.v; } else { k.bonus += old.stars.length; delete k.hills[h.id]; } } if (fresh || !k.hills[h.id]) k.hills[h.id] = G.fresh(h); G.demo = false; G.hill = h; G.st = { ...G.fresh(h), ...k.hills[h.id] }; k.hills[h.id] = G.st; if (!h.order.includes(G.st.map)) { G.st.map = h.order[h.order.length - 1]; G.st.x = null; } G.shot = null; G.dressed = ''; G.busy = 0; G.bow = null; UI.show(null); UI.faceOf = null; const first = !G.st.flags.begun; Sound.opt.first = ['h_up', 'star1', 'ok1', 'ok2', 'ok3', 'ok4']; G.enter(G.st.map, G.st.x != null ? 'load' : 'down'); G.paused = false; UI.mode(); await UI.fade(false);
    if (first) { G.st.flags.begun = true; G.st.flags['seen_' + G.st.map] = true; G.scene(async g => { G.shot = { kind: 'wide', t: 0 }; G.cut = true; const s = g.map.intro(g); await sleep(2600); await s; G.shot = null; if (h.opening) await h.opening(g); if (!Art.has('pal')) { await A.firka(); g.shot = null; } if (g.kid) g.kid.met = true; g.save(); }).then(() => setTimeout(() => G.hint(), 500)); } else if (!Art.has('pal')) G.scene(async g => { await A.firka(); });
  },
  /* straight onto the sled, whenever a mountain has been climbed */
  async sled(h) { Sound.fx('good'); Sound.stopVoice(); await UI.fade(true); subtitle(null); await Art.load(); G.demo = false; G.hill = h; G.st = { ...G.fresh(h), ...G.kid.hills[h.id] }; G.busy = 1; UI.show(null); UI.mode(); await ride(h); G.kid.last = h.id; Store.save(); G.busy = 0; UI.backdrop(); UI.hills(true); await UI.fade(false); },
  async toHills(quiet) { G.save(); Sound.stopVoice(); await UI.fade(true); UI.backdrop(); UI.hills(quiet); await UI.fade(false); },

  /* the sticker album */
  album(id) {
    const from = UI.albumFrom ??= UI.screen; id ??= G.demo ? (G.kid.last || 'kekes') : G.hill.id; UI.show('album'); G.path = null; if (!G.demo) G.paused = true; const h = hill(id), all = G.stickers(h), n = all.filter(s => G.kid.stick[s.id]).length;
    $('atabs').replaceChildren(...HILLS.map(q => { const b = mk('atab h-' + q.id + (q === h ? ' sel' : ''), Icon.el('peak:' + q.id, { low: 1, yaw: 0 }), 'button'); b.dataset.tab = q.id; b.onclick = () => { Sound.fx('tap'); UI.album(q.id); }; return b; })); $('acount').replaceChildren(mk('', h.name[hu() ? 0 : 1], 'b'), mk('', `${n} / ${all.length}`, 'span'));
    $('apage').className = 'h-' + h.id; $('apage').replaceChildren(...all.map((s, i) => { const got = G.kid.stick[s.id], e = mk('stk' + (got ? ' got' : ''), got ? Icon.el(s.pic) : [Icon.el(s.pic), mk('q', '?')], 'button'); e.dataset.id = s.id; e.style.setProperty('--r', (i * 37 % 11 - 5) + 'deg'); e.onclick = () => { again1(e, got ? 'yay' : 'wiggle'); Sound.fx(got ? 'sticker' : 'knock'); if (got && s.line) speakSub(s.line); }; return e; })); $('apage').scrollTop = 0; if (UI.albumOpen !== 1) { UI.albumOpen = 1; Sound.fx('open'); speakSub(n === all.length ? 'albumall' : 'album'); }
    UI.albumBack = () => { UI.albumOpen = 0; UI.albumFrom = undefined; subtitle(null); Sound.stopVoice(); if (from) UI.hills(true); else { UI.show(null); G.paused = false; } };
  },

  /* the ending: on the peak above the clouds, flag flying, fireworks, and a sled waiting */
  async finale() {
    const h = G.hill, p = G.ents.find(e => e.pole); G.busy++; UI.mode(); await UI.fade(true); G.hero.x = p.px - .75; G.hero.y = p.pz + .55; G.hero.want = G.hero.face = 0; G.place(); A.party(G.hero.x, G.hero.y - .25); G.shot = { kind: 'orbit', x: p.px - .1 + (p.w > 1 ? .35 : 0), z: p.pz + .2 }; G.cut = true; Sound.music('win'); const name = mk('peakname', [mk('', h.name[hu() ? 0 : 1], 'b'), mk('', h.height, 'span')]), box = mk('finale', name); name.firstChild.style.fontSize = `min(${Math.min(17, 150 / h.name[hu() ? 0 : 1].length)}vw,13vh)`; $('ui').append(box); await UI.fade(false); Sound.fx('win'); UI.confetti(box);
    const fw = setInterval(() => { const a = Math.random() * 6.3, c = ['#ff8573', '#ffe169', '#9cc8ff', '#9be08f', '#ffb0cf'][Math.random() * 5 | 0], x = p.px + Math.cos(a) * 6, y = G.hy + 4 + Math.random() * 3, z = p.pz + Math.sin(a) * 6; G.sparks.burst(x, y, z, [c, '#fff'], 34, { v: 5, s: .34, k: 1, g: 2.2, life: 1.5 }); if (Math.random() < .5) Sound.fx('pop'); if (!G.hero.actor.act) G.hero.actor.do(['happy', 'dance', 'spin', 'wave'][Math.random() * 4 | 0], 1.8); }, 750);
    for (const id of h.win) await UI.talk(id); await UI.talk('ride'); UI.talk(null); const go = btn('green huge', 'sled'), stay = btn('big', 'home'); go.setAttribute('aria-label', L('Szánkózás lefelé', 'Sled ride down')); stay.setAttribute('aria-label', L('Hegyek', 'Mountains')); box.append(mk('endbtns', [stay, go]));
    const pick = await new Promise(r => { go.onclick = () => r('ride'); stay.onclick = () => r('home'); }); Sound.fx('good'); clearInterval(fw); await UI.fade(true); box.remove(); if (pick === 'ride') await ride(h); G.shot = null; G.busy--; G.kid.w0 = 1; G.st.x = null; G.st.map = h.order[h.order.length - 1]; Store.save(); UI.backdrop(); UI.hills(); await UI.fade(false);
  },
};
