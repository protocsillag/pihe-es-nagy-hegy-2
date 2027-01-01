/* Small helpers shared by all mountains.
   Things on a map: spr = model, act = what happens on the big button, npc = who it is, fun = remark after a poke, fx = its sound,
   toy = how many pokes until its star, lines = what is said each time, pic = picture in the sticker album, time/slide = a short trick. */
import { G } from '../world.js';
import { UI } from '../ui.js';
import { Sound } from '../audio.js';
import { sleep } from '../core.js';
import { A } from '../alive.js';
import { M } from '../models.js';
import { Store } from '../core.js';
export { G, UI, Sound, sleep, A, Store };
export const kids = { bush: () => M.get('redbush') };
export const near = (...f) => g => f.every(x => g.has(x));
export const cheer = async g => { Sound.fx('win'); g.hero.actor.do('happy', 1.5); const p = g.partner; if (p && p.actor) p.actor.do('happy', 1.5); g.sparks.burst(g.hero.x, g.hy + 1.4, g.hero.y, ['#ffe169', '#ff8fb0', '#8fd0ff', '#9be08f'], 40, { k: 1, s: .28, v: 4 }); await sleep(1300); };
export const give = async (g, item) => { g.flag(item); UI.reward(item); await cheer(g); };
export const seeWay = async g => { await g.say('way'); setTimeout(() => g.hint(), 200); };
/* the shared ending on every summit */
export const plant = async (g, line) => { if (g.has('won')) return UI.finale(); let f; if (line) await g.say(line); if (await g.mini('draw', { kind: 'flag', out: v => f = v })) { g.st.flagArt = f; g.flag('won'); if (g.kid) g.kid.won[g.hill.id] = f; await cheer(g); if (g.hill.epilogue) await g.hill.epilogue(g); await UI.finale(); } };
export const lamp = (id, on) => ({ id, spr: on, glow: 1, deco: 'crystal' });
