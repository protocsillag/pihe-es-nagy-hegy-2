import { K2 } from './k2.js'; import { KEKES } from './kekes.js'; import { FUJI } from './fuji.js'; import { KILI } from './kili.js';
export const HILLS = [KEKES, FUJI, KILI, K2];
export const hill = id => HILLS.find(h => h.id === id);
/* how many stars there are to find: the ones on the ground and one for every toy */
for (const h of HILLS) h.stars = h.order.reduce((s, n) => { const m = h.maps[n]; return s + m.rows.join('').split('*').length - 1 + Object.values(m.ents || {}).filter(e => e.toy).length; }, 0);
