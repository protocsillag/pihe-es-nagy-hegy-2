/* Sound: recorded voices, little synth effects, and an orchestra that plays written tunes and grows towards the top. */
import { LINES } from './lines.js';
import { VOICES, PACKS, GAIN } from '../voice/index.js';
export const Sound = (() => {
  const LOUD = .55, SOFT = .14; let ac, master, meter, quiet, tag, mouth, echo, musicBus, voiceBus, sfxBus, tune = null, timer = 0, current = null;
  const opt = { voice: true, music: true, lang: 'hu' }, packs = {}, bufs = {};
  function unlock() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createDynamicsCompressor(); master.connect(ac.destination); meter = ac.createAnalyser(); master.connect(meter);
      musicBus = ac.createGain(); voiceBus = ac.createGain(); sfxBus = ac.createGain(); musicBus.gain.value = LOUD; sfxBus.gain.value = .6; voiceBus.gain.value = 1.5;
      for (const b of [musicBus, voiceBus, sfxBus]) b.connect(master); mouth = ac.createAnalyser(); mouth.fftSize = 512; voiceBus.connect(mouth);
      echo = ac.createConvolver(); echo.buffer = room(); const wet = ac.createGain(); wet.gain.value = .55; echo.connect(wet); wet.connect(musicBus);
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
    }
    if (ac.state !== 'running') ac.resume().catch(() => { });
    /* iPhones mute Web Audio when the side switch is on silent, unless a media element is playing: keep a soundless one going */
    if (!quiet) { quiet = new Audio(silence()); quiet.loop = true; quiet.setAttribute('playsinline', ''); }
    if (quiet.paused) quiet.play().catch(() => { });
    if (!tag) { tag = new Audio(silence()); tag.setAttribute('playsinline', ''); tag.play().catch(() => { }); }
  }
  function silence() { const n = 8000, b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), w = (o, s) => [...s].forEach((c, i) => b[o + i] = c.charCodeAt(0)); w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); return URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); }
  /* touch screens only allow sound from the END of a touch, so listen to every kind of tap */
  for (const n of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(n, unlock, true);
  document.addEventListener('visibilitychange', () => { if (ac) { if (document.hidden) { ac.suspend(); quiet && quiet.pause(); } else { ac.resume().catch(() => { }); quiet && quiet.play().catch(() => { }); } } });

  /* voices: every line is its own small mp3, voice/<language>/<line id>.mp3, listed in voice/index.js */
  const url = (lang, id) => `voice/${lang}/${id}.mp3`, raw = {}, late = ms => new Promise((_, no) => setTimeout(() => no(Error('late')), ms));
  const get = u => raw[u] ??= fetch(u, { signal: AbortSignal.timeout && AbortSignal.timeout(30000) }).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).catch(e => { delete raw[u]; throw e; });
  /* in the published build the lines travel in a few packs, cut apart here */
  const file = (lang, id) => { const p = PACKS[lang] && PACKS[lang][id]; return p ? get(`voice/${lang}-${p[0]}.mp3`).then(b => b.slice(p[1], p[2])) : get(url(lang, id)); };
  /* fetch the lines ahead of time, in story order and only two at once, so a line she needs right now is never stuck behind them */
  const load = lang => packs[lang] ??= (async () => { const ids = Object.keys(LINES).filter(i => VOICES[lang].includes(i)); const pri = opt.first || []; ids.sort((a, b) => pri.includes(b) - pri.includes(a)); let bad = 0; const run = async () => { while (ids.length && bad < 4 && opt.lang === lang) await file(lang, ids.shift()).then(() => { bad = 0; }, () => { bad++; }); }; await Promise.all([run(), run()]); if (ids.length) delete packs[lang]; })();
  function buffer(lang, id) {
    const k = lang + id; if (bufs[k]) return bufs[k]; const keys = Object.keys(bufs); if (keys.length > 60) delete bufs[keys[0]];
    return bufs[k] = file(lang, id).then(b => ac.decodeAudioData(b.slice(0))).catch(e => { delete bufs[k]; throw e; });
  }
  function stopVoice() { if (current) { const c = current; current = null; try { c.src && c.src.stop(); } catch (e) { } clearTimeout(c.t); c.res(false); duck(false); } }
  function duck(on) { if (ac) musicBus.gain.setTargetAtTime(opt.music ? (on ? SOFT : LOUD) : 0, ac.currentTime, .15); }
  /* resolves when the line has been spoken (or would have been, if voices are off) */
  function speak(id) {
    stopVoice(); const text = LINES[id][opt.lang === 'hu' ? 1 : 2];
    return new Promise(res => {
      const me = current = { res, t: 0 }, end = () => { if (current === me) { current = null; clearTimeout(me.t); duck(false); res(true); } }, wait = () => me.t = setTimeout(end, (700 + text.length * 65) * (window.FAST || 1));
      if (!opt.voice || !ac || !VOICES[opt.lang].includes(id)) return wait();
      Promise.race([buffer(opt.lang, id), late(5000)]).then(b => { if (current !== me) return; duck(true); const s = ac.createBufferSource(); const g = ac.createGain(); g.gain.value = GAIN[opt.lang][id] || 1; s.buffer = b; s.connect(g); g.connect(voiceBus); s.onended = end; me.src = s; s.start(); me.t = setTimeout(end, b.duration * 1000 + 1500); }, () => { delete bufs[opt.lang + id]; delete raw[url(opt.lang, id)]; if (current === me) viaElement(me, id, end, wait); });
    });
  }

  /* second way to speak, if the line does not arrive in time or cannot be decoded: a plain audio element, which the first tap has already allowed to play */
  async function viaElement(me, id, end, wait) {
    let src = url(opt.lang, id); if (PACKS[opt.lang]) try { src = URL.createObjectURL(new Blob([await file(opt.lang, id)], { type: 'audio/mpeg' })); } catch (e) { return current === me && wait(); }
    if (current !== me) return; if (!tag) return wait(); tag.onended = end; tag.onerror = () => current === me && wait(); tag.src = src; me.src = { stop: () => tag.pause() }; me.t = setTimeout(() => { if (current === me && !tag.currentTime) { tag.pause(); end(); } else me.t = setTimeout(end, 12000); }, 5000);
    tag.play().then(() => { if (current !== me) return tag.pause(); duck(true); }, () => { if (current === me) { clearTimeout(me.t); wait(); } });
  }

  /* effects */
  function tone(f, t0, d, type = 'triangle', v = .3, to, bus) { if (!ac) return; const t = ac.currentTime + t0, o = ac.createOscillator(), g = ac.createGain(); if (type[0] === 'p') o.setPeriodicWave(pulse(+type.slice(1) / 100)); else o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(bus || sfxBus); o.start(t); o.stop(t + d + .02); }
  /* the thin, buzzy pulse waves of old handheld consoles */
  const waves = {}; const pulse = w => waves[w] ??= (() => { const n = 24, a = new Float32Array(n), b = new Float32Array(n); for (let k = 1; k < n; k++) a[k] = 2 / (k * Math.PI) * Math.sin(k * Math.PI * w); return ac.createPeriodicWave(a, b); })();
  let nb; function hiss(t0, d, f = 1200, v = .2, bus) { if (!ac) return; if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } const t = ac.currentTime + t0, s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; q.type = 'bandpass'; q.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(q); q.connect(g); g.connect(bus || sfxBus); s.start(t, Math.random()); s.stop(t + d + .02); }
  const m2f = m => 440 * 2 ** ((m - 69) / 12);
  const FX = {
    tap: () => tone(620, 0, .07, 'square', .1, 820), pick: () => tone(420, 0, .09, 'triangle', .3, 640), drop: () => { tone(300, 0, .1, 'triangle', .35, 200); hiss(0, .05, 900, .15); },
    good: () => [72, 76, 79].forEach((m, i) => tone(m2f(m), i * .07, .22, 'triangle', .3)), oops: () => { tone(330, 0, .16, 'triangle', .22, 290); tone(270, .14, .2, 'triangle', .2, 235); },
    win: () => [67, 72, 76, 79, 76, 79, 84].forEach((m, i) => { tone(m2f(m), i * .1, .32, 'triangle', .3); tone(m2f(m + 12), i * .1, .16, 'square', .05); }),
    star: () => [84, 88, 91, 96].forEach((m, i) => tone(m2f(m), i * .06, .4, 'sine', .25)), step: () => hiss(0, .04, 700, .05), bump: () => tone(140, 0, .1, 'triangle', .3, 90),
    open: () => { hiss(0, .4, 500, .3); tone(110, 0, .5, 'triangle', .4, 180); }, ice: () => { for (let i = 0; i < 4; i++) tone(1400 + Math.random() * 900, i * .04, .12, 'sine', .12); hiss(0, .15, 3500, .15); },
    splash: () => { hiss(0, .3, 1400, .3); tone(500, 0, .2, 'sine', .2, 900); }, quack: () => { tone(420, 0, .12, 'sawtooth', .12, 300); tone(400, .18, .14, 'sawtooth', .12, 280); }, bell: () => { tone(880, 0, 1.4, 'sine', .3); tone(1320, 0, .9, 'sine', .15); tone(740, .5, 1.4, 'sine', .3); },
    boing: () => tone(200, 0, .28, 'triangle', .35, 620), snore: () => { hiss(0, .7, 220, .5); hiss(1, .7, 180, .5); }, pump: () => { hiss(0, .22, 900, .3); tone(160, 0, .2, 'triangle', .3, 260); }, puff: () => hiss(0, .5, 500, .3),
    frog: () => { for (let i = 0; i < 3; i++) tone(180, i * .13, .1, 'sawtooth', .14, 320); }, hoot: () => { tone(420, 0, .22, 'sine', .4, 380); tone(420, .32, .5, 'sine', .4, 340); }, baa: () => { for (let i = 0; i < 6; i++) tone(470 - i * 8, i * .07, .08, 'sawtooth', .13, 430); }, knock: () => { for (const t of [0, .16]) { tone(190, t, .09, 'triangle', .5, 120); hiss(t, .04, 900, .2); } },
    motor: () => { for (let i = 0; i < 14; i++) tone(70 + i * 5, i * .06, .07, 'sawtooth', .2, 90 + i * 6); }, crunch: () => { for (const t of [0, .09, .2]) hiss(t, .06, 1600 + Math.random() * 1200, .35); }, giggle: () => [79, 83, 79, 84, 81].forEach((m, i) => tone(m2f(m), i * .08, .08, 'triangle', .28, m2f(m + 3))), squeak: () => { for (let i = 0; i < 3; i++) tone(1500, i * .1, .07, 'sine', .16, 2200); }, tune: () => [72, 76, 79, 76, 81, 79, 76, 72, 74, 76, 72].forEach((m, i) => tone(m2f(m), i * .14, .2, 'square', .08)),
    leaves: () => { for (let i = 0; i < 4; i++) hiss(i * .07, .12, 2600 + Math.random() * 1500, .13); }, chirp: () => { for (let i = 0; i < 4; i++) tone(2100 + Math.random() * 500, i * .09, .06, 'sine', .14, 2900); }, trumpet: () => { tone(300, 0, .16, 'sawtooth', .14, 420); tone(420, .17, .5, 'sawtooth', .16, 520); }, drum: () => { for (const [t, f] of [[0, 110], [.18, 110], [.3, 160], [.42, 110]]) { tone(f, t, .22, 'sine', .6, f * .6); hiss(t, .04, 500, .3); } }, whoosh: () => { hiss(0, .5, 900, .3); hiss(.08, .4, 1800, .15); }, yawn: () => tone(520, 0, .9, 'sine', .18, 250), pop: () => { tone(300, 0, .09, 'sine', .4, 900); }, dig: () => { for (let i = 0; i < 4; i++) hiss(i * .13, .08, 700, .22); }, sneeze: () => { tone(500, 0, .3, 'triangle', .15, 700); hiss(.34, .2, 2500, .4); tone(700, .34, .15, 'triangle', .25, 300); }, chime: i => { const m = [72, 74, 76, 79, 81, 84, 86, 88][((i || 0) % 8 + 8) % 8]; tone(m2f(m), 0, .6, 'sine', .28); tone(m2f(m + 12), 0, .35, 'sine', .09); }, snow: () => hiss(0, .07, 2400, .06), sticker: () => { hiss(0, .12, 3000, .2); [79, 83, 86, 91].forEach((m, i) => tone(m2f(m), .1 + i * .07, .3, 'triangle', .22)); }, wow: () => [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => tone(m2f(m), i * .05, .7, 'triangle', .16)),
    magic: () => { for (let i = 0; i < 18; i++) tone(m2f(60 + [0, 2, 4, 7, 9][i % 5] + 12 * (i / 5 | 0)), i * .075, .5, 'sine', .16); }, volt: () => { for (let i = 0; i < 5; i++) tone(200 + Math.random() * 900, i * .04, .05, 'square', .1); },
    note: i => { const m = [60, 64, 67, 72][i]; tone(m2f(m), 0, .7, 'sine', .4); tone(m2f(m + 12), 0, .5, 'triangle', .15); tone(m2f(m + 19), 0, .3, 'sine', .08); },
  };
  const fx = (n, a) => { try { if (ac) FX[n](a); } catch (e) { } };


  /* a soft hall for the music */
  function room() { const n = ac.sampleRate * 1.9 | 0, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { l += ((Math.random() * 2 - 1) - l) * .35; d[i] = l * (1 - i / n) ** 3.2 * .5; } } return b; }
  /* ---- instruments: each is worked out once into a short recording, then replayed at every pitch ---- */
  const SR = 22050, two = Math.PI * 2, rec = {}, part = (d, ps, dec, att = .004) => (f, i) => { const t = i / SR; let s = 0; for (const [k, a, q] of ps) s += a * Math.sin(two * f * k * t) * Math.exp(-t * dec * (q || 1)); return s * Math.min(1, t / att); };
  const string = (len, bright, decay) => ({ len, make(f, n) { const p = SR / f, N = Math.floor(p), buf = new Float32Array(N + 2), o = new Float32Array(n); let l = 0; for (let i = 0; i < N + 2; i++) { l += ((Math.random() * 2 - 1) - l) * bright; buf[i] = l; } let k = 0, prev = 0; const fr = p - N; for (let i = 0; i < n; i++) { const a = buf[k], b = buf[(k + 1) % (N + 1)], y = (a * (1 - fr) + b * fr); o[i] = y; prev = prev * .5 + y * .5; buf[k] = prev * decay; k = (k + 1) % (N + 1); } let m = 0; for (const x of o) m = Math.max(m, Math.abs(x)); for (let i = 0; i < n; i++) o[i] *= .8 / m; return o; } });
  const INST = {
    box: { len: 1.8, f: part(0, [[1, .7], [3.01, .22, 2.2], [5.9, .1, 4]], 2.6) }, bell: { len: 2.6, f: part(0, [[1, .5], [2.0, .3, 1.2], [2.76, .2, 2], [5.4, .12, 4]], 1.7) }, marimba: { len: .9, f: part(0, [[1, .9], [3.93, .25, 3.5], [9.2, .08, 9]], 6) }, mbira: { len: 1.3, f: part(0, [[1, .75], [2.02, .15, 1.5], [5.8, .2, 5], [6.3, .12, 6]], 3.6) },
    flute: { len: 2.4, sus: 1, f: (f, i) => { const t = i / SR, v = 1 + .005 * Math.sin(two * 5.1 * t) * Math.min(1, t * 2); return (.62 * Math.sin(two * f * t * v) + .16 * Math.sin(two * 2 * f * t * v) + .05 * Math.sin(two * 3 * f * t) + (Math.random() - .5) * .05) * Math.min(1, t / .06); } },
    horn: { len: 2.4, sus: 1, f: (f, i) => { const t = i / SR; let s = 0; const br = Math.min(1, t / .1); for (let k = 1; k < 8; k++) s += Math.sin(two * f * k * t) / k ** (2.1 - br * .7); return s * .5 * Math.min(1, t / .04); } },
    pad: { len: 4, sus: 1, f: (f, i) => { const t = i / SR; let s = 0; for (const d of [-.0035, 0, .0041]) for (let k = 1; k < 7; k++) s += Math.sin(two * f * k * (1 + d) * t + d * 900) / k ** 1.9; return s * .24 * Math.min(1, t / .5); } }, bass: { len: 1.4, f: part(0, [[1, .9], [2, .25, 1.6], [3, .1, 2.5]], 2.4, .008) },
    harp: string(1.8, .55, .995), koto: string(1.8, .95, .9965), cimbalom: string(1.5, 1, .9955),
  };
  function sample(name, midi) { const base = midi < 55 ? 48 : midi < 67 ? 60 : 72, k = name + base; if (!rec[k]) { const I = INST[name], n = SR * I.len | 0, f = m2f(base), b = ac.createBuffer(1, n, SR), d = b.getChannelData(0), o = I.make ? I.make(f, n) : null; for (let i = 0; i < n; i++) d[i] = (o ? o[i] : I.f(f, i)) * Math.min(1, (n - i) / 800); rec[k] = b; } return [rec[k], 2 ** ((midi - base) / 12)]; }
  function play(name, midi, t, d, v, wet = .5) { const [b, r] = sample(name, midi), s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = r; g.gain.setValueAtTime(v, t); if (INST[name].sus) { g.gain.setValueAtTime(v, t + Math.max(.02, d - .05)); g.gain.exponentialRampToValueAtTime(.0008, t + d + .3); } s.connect(g); g.connect(musicBus); if (wet) { const w = ac.createGain(); w.gain.value = wet; g.connect(w); w.connect(echo); } s.start(t); if (INST[name].sus) s.stop(t + d + .35); }
  const thump = (t, f, v) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f * 1.8, t); o.frequency.exponentialRampToValueAtTime(f, t + .07); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .28); o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + .3); };

  /* ---- tunes. Digits are steps of the scale, ' an octave up, , an octave down, - holds, . rests; one bar between bars ---- */
  const MAJ = [0, 2, 4, 5, 7, 9, 11], DOR = [0, 2, 3, 5, 7, 9, 10], MIN = [0, 2, 3, 5, 7, 8, 10], LYD = [0, 2, 4, 6, 7, 9, 11];
  const PIHE_A = "5 - 3 5 1' - - 7|6 - 5 - 3 - - -|4 - 3 4 6 - - 5|3 - 2 - - - . .|5 - 3 5 1' - 2' -|3' - 2' 1' 6 - - -|4 - 6 5 3 - 2 -|1 - - - - - . .", PIHE_B = "6 - 6 1' 6 - 5 -|4 - 5 6 5 - - -|3 - 3 5 3 - 2 -|1 - 2 3 2 - - -|6 - 6 1' 2' - 1' -|3' - 2' 1' 5 - - -|4 - 5 6 7 - 2' -|1' - - - - - . .", CA = [1, 6, 4, 5, 1, 4, 5, 1], CB = [4, 1, 6, 5, 4, 1, 5, 1], pihe = { sc: MAJ, mel: [PIHE_A, PIHE_B], ch: [CA, CB] };
  const SONGS = {
    title: { ...pihe, bpm: 84, root: 60, lead: 'box', two: 'flute', arp: 'harp', beat: 0, floor: .35 }, base: { ...pihe, bpm: 104, root: 62, lead: 'marimba', two: 'flute', arp: 'harp', beat: 1 },
    forest: { bpm: 92, root: 57, sc: DOR, lead: 'flute', two: 'harp', arp: 'harp', beat: 1, mel: ["1 - 5 - 4 3 4 -|5 - - - . . . .|4 - 3 2 3 - 1 -|2 - - - . . . .|1 - 5 - 4 3 4 -|5 - 7 - 6 - - -|5 4 3 - 2 - 7, -|1 - - - - - . .", "5 - 7 - 1' - 7 5|6 - - - . . . .|4 - 5 - 6 - 5 4|5 - - - . . . .|7 - 6 5 6 - 4 -|5 - 4 3 4 - - -|3 - 2 1 2 - 7, -|1 - - - - - . ."], ch: [[1, 1, 4, 7, 1, 4, 7, 1], [1, 4, 4, 1, 3, 4, 7, 1]] },
    cave: { bpm: 66, root: 57, sc: MIN, lead: 'bell', two: 'box', arp: 'box', beat: 0, mel: ["5 - - - 3 - - -|4 - - - 2 - - -|3 - - 4 5 - - -|. . . . . . . .|6 - - - 5 - - -|4 - - - 3 - - -|2 - - 3 1 - - -|. . . . . . . ."], ch: [[1, 7, 3, 3, 6, 4, 5, 1]] },
    ice: { bpm: 80, root: 64, sc: LYD, lead: 'box', two: 'flute', arp: 'bell', beat: 0, mel: ["3 - - 5 - - 7 -|6 - - - - - 5 -|4 - - 3 - - 2 -|5 - - - - - - -|3 - - 5 - - 1' -|7 - - - 6 - - -|2 - - 4 - - 3 -|1 - - - - - . .", "5 - - 6 - - 7 -|1' - - - 7 - 6 -|5 - - 3 - - 6 -|5 - - - - - - -|6 - - 7 - - 1' -|2' - - - 1' - - -|7 - - 5 - - 2 -|1 - - - - - . ."], ch: [[1, 6, 2, 5, 1, 3, 2, 1], [1, 6, 3, 5, 6, 2, 5, 1]] },
    ridge: { bpm: 74, root: 59, sc: MAJ, lead: 'box', two: 'flute', arp: 'harp', beat: 0, mel: ["3 - 4 - 5 -|1' - - - 7 -|6 - 5 - 3 -|4 - - - - -|2 - 3 - 4 -|6 - - - 5 -|4 - 3 - 2 -|1 - - - - -", "5 - 6 - 7 -|1' - - - 5 -|6 - 1' - 6 -|5 - - - - -|4 - 5 - 6 -|5 - - - 3 -|2 - 3 - 2 -|1 - - - - -"], ch: [[1, 1, 6, 4, 2, 4, 5, 1], [5, 1, 4, 1, 4, 1, 5, 1]] },
    summit: { ...pihe, bpm: 100, root: 65, lead: 'horn', two: 'bell', arp: 'harp', beat: 2, floor: .8 }, win: { ...pihe, bpm: 112, root: 65, lead: 'horn', two: 'bell', arp: 'harp', beat: 2, floor: 1 }, ride: { ...pihe, bpm: 152, root: 62, lead: 'marimba', two: 'flute', arp: 'koto', beat: 3, floor: 1 },
    kekes: { bpm: 96, root: 57, sc: MIN, lead: 'cimbalom', two: 'flute', arp: 'harp', beat: 1, mel: ["1' - 1' 7 5 - 5 -|7 - 5 4 5 - - -|1' - 7 5 4 - 5 -|4 - 3 - 5 - - -|4 - 4 3 1 - 1 -|3 - 1 7, 1 - - -|4 - 3 1 7, - 1 -|7, - 5, - 1 - - -", "5 - 5 4 5 - 7 -|1' - 7 - 5 - - -|7 - 7 5 4 - 5 -|3 - - - 1 - - -|1 - 3 4 5 - 4 3|4 - 3 - 1 - - -|3 - 1 7, 5, - 7, -|1 - - - - - . ."], ch: [[1, 3, 1, 5, 4, 1, 7, 1], [1, 3, 7, 1, 1, 4, 7, 1]] },
    mist: { bpm: 72, root: 57, sc: MIN, lead: 'flute', two: 'cimbalom', arp: 'harp', beat: 0, mel: ["1' - - 7 5 - - -|7 - 5 4 5 - - -|4 - - 3 1 - - -|3 - 1 7, 1 - - -"], ch: [[1, 3, 4, 1]] },
    fuji: { bpm: 84, root: 62, sc: MAJ, lead: 'koto', two: 'flute', arp: 'harp', beat: 0, mel: ["5 - 6 - 5 - 3 -|2 - 3 - 5 - - -|6 - 1' - 6 - 5 -|3 - - - - - . .|5 - 6 - 1' - 2' -|1' - 6 - 5 - - -|3 - 5 - 3 - 2 -|1 - - - - - . .", "1' - 2' - 3' - 2' 1'|6 - 1' - 6 - - -|5 - 6 - 5 - 3 2|3 - - - - - . .|6 - 5 - 6 - 1' -|2' - 1' - 6 - - -|5 - 3 - 2 - 3 -|1 - - - - - . ."], ch: [[1, 5, 6, 1, 4, 6, 5, 1], [1, 4, 6, 1, 4, 2, 5, 1]] },
    dusk: { bpm: 66, root: 57, sc: MAJ, lead: 'flute', two: 'koto', arp: 'bell', beat: 0, mel: ["6 - - 5 6 - - -|1' - 6 - 5 - - -|3 - - 5 6 - 5 -|3 - - - - - . .|2 - - 3 5 - - -|6 - 5 - 3 - - -|2 - 3 - 5 - 2 -|1 - - - - - . ."], ch: [[6, 4, 1, 6, 2, 4, 5, 1]] },
    kili: { bpm: 126, root: 62, sc: MAJ, lead: 'mbira', two: 'flute', arp: 'marimba', beat: 4, mel: ["1' . 5 1' . 6 5 . 3 5 . .|6 . 4 6 . 5 4 . 2 . . .|5 . 3 5 . 6 1' . 6 5 . .|4 . 3 2 . 3 5 . . . . .|1' . 5 1' . 6 5 . 3 5 . .|6 . 4 6 . 5 4 . 2 . . .|5 . 3 5 . 6 1' . 2' 1' . .|7 . 5 2 . 3 1 . . . . .", "3' - - 2' - 1' 6 - - - . .|1' - - 6 - 5 3 - - - . .|4 - - 5 - 6 1' - - 6 - 5|5 - - - - - . . . . . .|3' - - 2' - 1' 6 - - - . .|1' - - 6 - 5 3 - - - . .|4 - - 3 - 2 5 - - 7, - 2|1 - - - - - . . . . . ."], ch: [[1, 4, 1, 5, 1, 4, 1, 5], [6, 4, 4, 1, 6, 4, 5, 1]] },
  };
  const deg = (s, d, o = 0) => { const n = 7; return s.root + 12 * (o + Math.floor((d - 1) / n)) + s.sc[(((d - 1) % n) + n) % n]; };
  function read(m) { return m.split('|').map(bar => { const k = bar.trim().split(/\s+/), o = []; k.forEach((x, i) => { if (x === '.' || x === '-') return; let l = 1; while (k[i + l] === '-') l++; o.push({ i, l, d: +x[0] + (x[1] === "'" ? 7 : x[1] === ',' ? -7 : 0) }); }); return { n: k.length, o }; }); }
  function tick() {
    if (!ac || !tune || ac.state !== 'running') return; const s = tune.s; if (tune.next < ac.currentTime) tune.next = ac.currentTime + .08;
    while (tune.next < ac.currentTime + .5) {
      tune.k += (Math.max(s.floor || 0, tune.want) - tune.k) * .5; const K = tune.k, secs = tune.parts.length, si = [0, 0, 1, 0][tune.bar / 8 % 4 | 0] % secs, P = tune.parts[si], bi = tune.bar % P.length, bar = P[bi], ch = s.ch[si][bi % s.ch[si].length], e = 60 / s.bpm / (bar.n === 12 ? 3 : 2), t = tune.next, hu = () => (Math.random() - .5) * .012, turn = tune.bar % 32;
      if (opt.music) {
        const rest = s.floor ? false : turn >= 24 && K < .5;   /* a breather, so that it never nags */
        if (!rest) for (const n of bar.o) { play(s.lead, deg(s, n.d, INST[s.lead].low || 0), t + n.i * e + hu(), n.l * e, (s.lead === 'horn' ? .13 : s.lead === 'flute' ? .2 : .3) * (n.i % 4 ? .85 : 1)); if (K > .55 && (turn >= 8 || K > .8)) play(s.two, deg(s, n.d + (turn >= 16 ? 2 : 0), s.two === 'bell' ? 1 : 0), t + n.i * e + hu(), n.l * e, (s.two === 'flute' ? .1 : .07) * Math.min(1, (K - .5) * 3)); }
        for (const d of [ch, ch + 2, ch + 4]) play('pad', deg(s, d, -1) + (deg(s, d, -1) < 50 ? 12 : 0), t, bar.n * e, .055 + K * .025, .4);
        if (K > .18) for (let i = 0; i < bar.n; i++) { if (K < .5 && i % 2) continue; play(s.arp, deg(s, ch + [0, 4, 7, 4, 9, 7, 4, 2, 7, 4, 9, 4][i], 0) - (s.root > 61 ? 0 : 0), t + i * e + hu(), e * 2, .075 * Math.min(1, K * 2.2)); }
        if (K > .32) for (const [i, d] of bar.n === 6 ? [[0, ch]] : bar.n === 12 ? [[0, ch], [6, ch + 4], [10, ch]] : [[0, ch], [4, ch + 4]]) play('bass', deg(s, d, -2) + (deg(s, d, -2) < 34 ? 12 : 0), t + i * e, e * 3, .34 * Math.min(1, K * 1.6), 0);
        if (s.beat && K > .4) for (let i = 0; i < bar.n; i++) { const on = bar.n === 12 ? i % 3 === 0 : i % 4 === 0, b = t + i * e - ac.currentTime; hiss(b, .035, 7000, (i % 2 ? .05 : .03) * (K + .3), musicBus); if (s.beat === 1 && i === 4) hiss(b, .1, 1900, .09, musicBus); if (s.beat >= 2 && on) thump(t + i * e, 58, .5 * K); if (s.beat === 3 && i % 4 === 2) hiss(b, .12, 1800, .16, musicBus); if (s.beat === 4 && [0, 4, 6, 9, 10].includes(i)) thump(t + i * e, i % 6 ? 140 : 75, .34 * K); }
        if (s.beat === 2 && bi === 7 && K > .7) for (let i = 0; i < 6; i++) play('bell', deg(s, 1 + i * 2, 1), t + bar.n * e * .5 + i * e * .5, e, .07);
      }
      tune.next += bar.n * e; tune.bar++;
    }
  }
  function music(name) { if (tune && tune.name === name) return; const s = SONGS[name] || SONGS.base; if (ac && tune) { musicBus.gain.cancelScheduledValues(ac.currentTime); musicBus.gain.setTargetAtTime(0, ac.currentTime, .15); setTimeout(() => duck(!!current), 450); } tune = { name, s, parts: s.mel.map(read), next: ac ? ac.currentTime + .5 : 0, bar: 0, k: s.floor || .2, want: .2 }; clearInterval(timer); timer = setInterval(tick, 110); }

  function set(k, v) { opt[k] = v; if (k === 'music') duck(false); if (k === 'lang' && ac) load(v).catch(() => { }); if (k === 'voice' && !v) stopVoice(); }
  return { unlock, speak, stopVoice, fx, music, set, opt, load, get speaking() { return !!current; }, lips() { if (!mouth || !current) return 0; const a = new Uint8Array(mouth.fftSize); mouth.getByteTimeDomainData(a); let s = 0; for (const v of a) s += (v - 128) ** 2; return Math.min(1, Math.sqrt(s / a.length) / 26); }, build: k => { if (tune) tune.want = k; }, level() { const a = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(a); return Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length); }, get state() { return ac && ac.state; } };
})();
