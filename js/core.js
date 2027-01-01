/* Who is playing and what they have done. Everything is kept on this device only. */
export const $ = id => document.getElementById(id);
export const sleep = ms => new Promise(r => setTimeout(r, ms * (window.FAST || 1)));
export const mk = (cls = '', kids = [], tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.append(...[].concat(kids)); return e; };
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
export const FACES = ['bunny', 'frog', 'penguin', 'lion', 'dragon', 'lamb'];
const KEY = 'pihe4';
export const Store = {
  set: { lang: 'hu', voice: true, music: true, subs: true }, kids: [], cur: -1,
  load() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) { Object.assign(this.set, d.set); this.kids = (d.kids || []).map(k => ({ ...this.kid('bunny', 'small'), ...k })); this.cur = d.cur < this.kids.length ? d.cur ?? -1 : -1; } } catch (e) { } },
  save() { try { localStorage.setItem(KEY, JSON.stringify({ set: this.set, kids: this.kids, cur: this.cur })); } catch (e) { } },
  kid: (face, mode) => ({ face, mode, hills: {}, owned: [], worn: [], eaten: 0, bonus: 0, stick: {}, won: {}, look: {}, last: null, met: false }),
  get me() { return this.kids[this.cur]; }, get big() { return !!this.me && this.me.mode === 'big'; },
};
