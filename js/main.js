/* Start-up: input, settings and the frame loop. */
import { $, Store } from './core.js';
import { G } from './world.js';
import { UI } from './ui.js';
import { Icon, svg } from './icon.js';
import { Sound } from './audio.js';
import { Mini } from './mini.js';
import './mini2.js';
import { HILLS, hill } from './hills/index.js';
import { FUR } from './kit.js';
import { A } from './alive.js';
import { Art } from './draw.js';
import { DRAWN } from './models.js';

G.alive = A; DRAWN.canvas = Art.canvas; Store.load(); for (const k of ['voice', 'music', 'lang']) Sound.set(k, Store.set[k]);
const icon = (id, n) => $(id).prepend(typeof n === 'string' ? svg(n) : n); for (const [id, n] of [['gearbtn', 'gear'], ['tset', 'gear'], ['hset', 'gear'], ['bagbtn', 'bag'], ['closebag', 'ok'], ['albtn', 'book'], ['halbum', 'book'], ['hdraw', 'crayon'], ['stars', 'star'], ['play', 'play'], ['closeset', 'ok'], ['t-voice', 'voice'], ['t-music', 'music'], ['t-subs', 'sub'], ['home', 'map'], ['kidsb', 'home'], ['sizeb', 'star'], ['reset', 'redo'], ['gone', 'trash'], ['aback', 'ok'], ['kback', 'home']]) icon(id, n);
let ok = true; try { G.boot($('game')); } catch (e) { ok = false; console.error(e); $('nogl').classList.add('on'); }
for (const b of document.querySelectorAll('[data-lang]')) { b.prepend(svg(b.dataset.lang)); b.onclick = () => { Sound.unlock(); UI.setLang(b.dataset.lang); Sound.speak(b.closest('#title') ? 'title2' : 'ok2'); }; }

document.addEventListener('pointerdown', () => Sound.unlock(), true); document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault()); document.addEventListener('touchmove', e => { if (!e.target.closest || !e.target.closest('.scroll')) e.preventDefault(); }, { passive: false }); document.addEventListener('gesturestart', e => e.preventDefault());
/* a finger on the world */
{ const c = $('game'); let id = null; c.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; try { c.setPointerCapture(id); } catch (_) { } G.tapAt(e.clientX, e.clientY); }); c.addEventListener('pointermove', e => { if (e.pointerId === id) G.dragTo(e.clientX, e.clientY); }); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, e => { if (e.pointerId === id) { id = null; G.lift(); } }); }
for (const n of ['talk', 'shade']) $(n).addEventListener('pointerdown', () => UI.next && UI.next());
$('act').addEventListener('pointerdown', e => { e.preventDefault(); if (G.near) { Sound.fx('tap'); G.path = null; G.act(G.near); } }); $('hint').addEventListener('pointerdown', e => { e.preventDefault(); if (G.near && G.near.act) G.near = null; G.wake(); G.hint(); }); $('edge').addEventListener('pointerdown', () => G.hint());
/* round stick */
{ const pad = $('joy'), nub = $('nub'); let id = null; const mv = e => { const r = pad.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.x - R) / R, y = (e.clientY - r.y - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } nub.style.transform = `translate(${x * R * .55}px,${y * R * .55}px)`; G.joy = l < .22 ? [0, 0] : [x / Math.max(.6, Math.min(1, l)), y / Math.max(.6, Math.min(1, l))]; }; pad.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; try { pad.setPointerCapture(id); } catch (_) { } mv(e); }); pad.addEventListener('pointermove', e => e.pointerId === id && mv(e)); for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => { if (e.pointerId === id) { id = null; G.joy = null; nub.style.transform = ''; } }); }
addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { if (UI.next) UI.next(); else if (G.near && !G.busy) G.act(G.near); if (!UI.screen && !Mini.open) e.preventDefault(); } else G.keys.add(e.key); }); addEventListener('keyup', e => G.keys.delete(e.key)); addEventListener('blur', () => G.keys.clear());

$('play').onclick = () => { Sound.unlock(); Sound.fx('good'); Sound.load(Store.set.lang).catch(() => { }); UI.kids(); }; $('kback').onclick = () => { Sound.fx('tap'); Sound.stopVoice(); if ($('kidlist').style.display === 'none') UI.kids(true); else UI.show('title'); }; $('hwho').onclick = () => { Sound.fx('tap'); UI.kids(); };
$('stars').onclick = $('hstar').onclick = () => { if (Mini.open || (G.busy && !UI.screen)) return; Sound.fx('star'); if (UI.screen) G.mini('shop').then(() => UI.hills(true)); else G.scene(g => g.mini('shop')); };
$('albtn').onclick = $('halbum').onclick = () => { if (!UI.screen && G.busy) return; UI.album(); }; $('aback').onclick = () => { Sound.fx('tap'); UI.albumBack(); };
$('flip').addEventListener('pointerdown', e => { e.preventDefault(); A.flip(); }); $('hdraw').onclick = async () => { Sound.unlock(); if (Mini.open) return; Sound.fx('tap'); if (await G.mini('draw', { kind: 'pal' })) { A.forget(); UI.hills(true); } };
const closeBag = () => { Sound.fx('tap'); Sound.stopVoice(); $('sub').classList.remove('on'); UI.bag(false); }; $('bagbtn').onclick = () => { if (!G.busy) UI.bag(true); }; $('closebag').onclick = closeBag; $('bagbox').addEventListener('click', e => e.target.id === 'bagbox' && closeBag());

/* settings */
const openSet = () => { Sound.unlock(); Sound.fx('tap'); UI.words(); $('settings').classList.add('on'); G.paused = true; }, closeSet = () => { $('settings').classList.remove('on'); G.paused = false; }; for (const id of ['gearbtn', 'tset', 'hset']) $(id).onclick = openSet; $('closeset').onclick = () => { Sound.fx('tap'); closeSet(); };
for (const k of ['voice', 'music', 'subs']) $('t-' + k).onclick = () => { Store.set[k] = !Store.set[k]; if (k !== 'subs') Sound.set(k, Store.set[k]); Sound.fx('tap'); Store.save(); UI.words(); };
$('home').onclick = () => { if (G.busy) return; Sound.fx('tap'); closeSet(); UI.toHills(); }; $('kidsb').onclick = async () => { Sound.fx('tap'); closeSet(); if (!UI.screen) await UI.toHills(true); UI.kids(); }; $('sizeb').onclick = () => { const k = G.kid; k.mode = k.mode === 'big' ? 'small' : 'big'; Store.save(); Sound.fx('good'); UI.words(); Sound.speak(k.mode === 'big' ? 'big' : 'small'); };
const hold = (id, f) => { let tm; const r = $(id); r.addEventListener('pointerdown', () => { r.classList.add('holding'); tm = setTimeout(() => { r.classList.remove('holding'); closeSet(); Sound.stopVoice(); f(); }, 2000); }); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) r.addEventListener(n, () => { clearTimeout(tm); r.classList.remove('holding'); }); };
hold('reset', () => !G.busy && UI.play(G.hill, true)); hold('gone', () => { Store.kids.splice(Store.cur, 1); Store.cur = -1; Store.save(); UI.kids(); });
addEventListener('pagehide', () => { if (G.map && !G.demo) G.save(); });

/* quality follows the device: if frames come late, draw fewer pixels, then drop the shadows */
let last = 0, altT = 0, slow = 0, n = 0; const tune = ms => { n++; slow += (ms - slow) * .04; if (n < 90) return; if (slow > 27) { n = 0; if (G.q > 1.05) { G.q = Math.max(1, G.q - .3); G.resize(); } else if (!G.low) { G.low = true; G.r.shadowMap.enabled = false; G.stage.traverse(o => o.material && (o.material.needsUpdate = true)); } else if (G.q > .8) { G.q -= .15; G.resize(); } } };
export const frame = dt => { if (G.scene2) { G.scene2.step(dt); G.scene2.draw(); Icon.flush(4); return; } if (!G.map) return; if (Mini.open) { Icon.flush(12); Icon.frame(dt); return; } if (UI.wasMini) UI.wasMini = 0; if (!G.paused) { G.update(dt); altT += dt; if (altT > 1 && !G.demo) { altT = 0; UI.alt(); } } Icon.flush(8); Icon.frame(dt); if (UI.screen !== 'album') G.draw(dt); };
const loop = now => { requestAnimationFrame(loop); if (window.STEP) return; const ms = now - last, dt = Math.min(.05, ms / 1000 || 0); last = now; try { frame(dt); } catch (e) { if (!loop.said) { loop.said = 1; console.error(e); } } if (ms < 200) tune(ms); };
if (ok) { $('hint').append(Icon.el('dot')); Art.load().then(() => UI.title()).then(() => { $('boot').classList.add('gone'); setTimeout(() => $('boot')?.remove(), 700); }); requestAnimationFrame(loop); }
/* a new version of the page may arrive while a child is playing: keep the place */
try { window.claude?.hot?.snapshot?.(() => { if (!G.demo) G.save(); return { hill: G.demo ? null : G.hill.id, cur: Store.cur }; }); window.claude?.hot?.ready?.then?.(d => { if (d && d.hill && Store.me) UI.play(hill(d.hill)); }); } catch (e) { }
if ('serviceWorker' in navigator && window.PWA) navigator.serviceWorker.register('sw.js').catch(() => { });
window.G = G; window.UI = UI; window.Store = Store; window.Mini = Mini; window.Sound = Sound; window.HILLS = HILLS; window.frame = frame; window.Icon = Icon; window.A = A; window.Art = Art;
