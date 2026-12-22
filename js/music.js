// 직접 만든 곡: 브라우저에서 즉석 합성하는 로파이·재즈·빗소리 (저작권 걱정 없음)
import { TRACKS } from './data.js';
import { xmasOn } from './theme.js';
// 크리스마스 버전: 같은 곡 자리에 캐롤 편곡이 나옴 (모두 저작권이 끝난 옛 캐롤 멜로디를 직접 편곡)
const TUNES = {
  jingle: { bar: 4, notes: [[64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],[65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],[64,1],[62,1],[62,1],[64,1],[62,2],[67,2],
    [64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],[65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],[67,1],[67,1],[65,1],[62,1],[60,4]] },
  deck: { bar: 4, notes: (() => { const A = [[67,1.5],[65,.5],[64,1],[62,1],[60,1],[62,1],[64,1],[60,1],[62,.5],[64,.5],[65,.5],[62,.5],[64,1.5],[62,.5],[60,1],[59,1],[60,2]];
    const B = [[62,1.5],[64,.5],[65,1],[62,1],[64,1.5],[65,.5],[67,1],[62,1],[64,.5],[66,.5],[67,1],[69,.5],[71,.5],[72,1],[71,1],[69,1],[67,2]]; return [...A, ...A, ...B, ...A]; })() },
  silent: { bar: 6, unit: 0.5, notes: [[67,3],[69,1],[67,2],[64,6],[67,3],[69,1],[67,2],[64,6],[74,4],[74,2],[71,6],[72,4],[72,2],[67,6],[69,4],[69,2],[72,3],[71,1],[69,2],[67,3],[69,1],[67,2],[64,6],
    [69,4],[69,2],[72,3],[71,1],[69,2],[67,3],[69,1],[67,2],[64,6],[74,4],[74,2],[77,3],[74,1],[71,2],[72,6],[76,6],[72,3],[67,1],[64,2],[67,3],[65,1],[62,2],[60,12]] },
  wish: { bar: 3, lead: 1, notes: [[67,1],[72,1],[72,.5],[74,.5],[72,.5],[71,.5],[69,1],[69,1],[69,1],[74,1],[74,.5],[76,.5],[74,.5],[72,.5],[71,1],[67,1],[67,1],[76,1],[76,.5],[77,.5],[76,.5],[74,.5],[72,1],[69,1],[67,.5],[67,.5],[69,1],[74,1],[71,1],[72,2]] },
  joy: { bar: 4, notes: [[72,1],[71,.75],[69,.25],[67,1.5],[65,.5],[64,1],[62,1],[60,3],[67,1],[69,3],[69,1],[71,3],[71,1],[72,4],
    [72,1],[71,.75],[69,.25],[67,1.5],[65,.5],[64,1],[62,1],[60,3],[67,1],[69,3],[69,1],[71,3],[71,1],[72,4]] },
};
const CAROL = {
  lofi1: { name: '징글벨 로파이', tune: 'jingle', bpm: 84, mood: 'lofi', bells: 1 },
  lofi2: { name: '펄럭펄럭 크리스마스 (Deck the Halls)', tune: 'deck', bpm: 80, mood: 'lofi' },
  rain: { name: '고요한 밤 오르골', tune: 'silent', bpm: 120, mood: 'music' },
  jazz: { name: '위 위시 유 재즈', tune: 'wish', bpm: 132, mood: 'jazz', bells: 1 },
  chip: { name: '8비트 기쁘다 구주 오셨네', tune: 'joy', bpm: 120, mood: 'chip', bells: 1 },
};
// 마디마다 어울리는 화음 고르기 (I · IV · V · vi · ii)
const CHORDS = [[0, 4, 7], [5, 9, 12], [7, 11, 14], [9, 12, 16], [2, 5, 9]];
function plan(T) {
  const tu = TUNES[T.tune], u = tu.unit || 1, ev = []; let b = 0;
  for (const [n, d] of tu.notes) { ev.push({ b, n, d }); b += d; }
  const total = b, barLen = tu.bar, bars = []; let prev = 0;
  for (let s = -(tu.lead || 0), k = 0; s < total; s += barLen, k++) {
    const w = new Array(12).fill(0); for (const e of ev) { const ov = Math.min(e.b + e.d, s + barLen) - Math.max(e.b, s); if (ov > 0) w[e.n % 12] += ov * (e.b >= s && e.b < s + 0.01 ? 1.6 : 1); }
    let best = 0, bs = -1; CHORDS.forEach((c, i) => { const sc = c.reduce((a, q) => a + w[q % 12], 0) + (i === 0 ? 0.3 : 0) + (i === prev ? 0.2 : 0); if (sc > bs) { bs = sc; best = i; } });
    if (s + barLen >= total) best = 0; prev = best; bars.push({ b: Math.max(0, s), c: CHORDS[best], len: Math.min(barLen, s + barLen) - Math.max(0, s) });
  }
  return { ev, bars, total, u, barLen };
}
const PLANS = {};
let xs = null;   // 지금 재생 중인 캐롤 { P, t0, i, j, loop }
function bell(freq, t, dur, vol) { tone(freq, t, Math.min(dur, 1.2), 'sine', vol, 5000); tone(freq * 2, t, Math.min(dur, 0.5) * 0.6, 'sine', vol * 0.35, 6000); tone(freq * 3.01, t, 0.25, 'sine', vol * 0.12, 7000); }
function scheduleCarol() {
  const C = CAROL[cur.id]; const P = PLANS[C.tune] || (PLANS[C.tune] = plan(C)); const spb = 60 / C.bpm * P.u;
  if (!xs || xs.tune !== C.tune) xs = { tune: C.tune, t0: ctx.currentTime + 0.1, i: 0, j: 0, loop: 0 };
  const horizon = ctx.currentTime + 0.3, base = () => xs.t0 + xs.loop * P.total * spb;
  for (let guard = 0; guard < 64; guard++) {
    const ne = P.ev[xs.i], nb = P.bars[xs.j];
    const te = ne ? base() + ne.b * spb : Infinity, tb = nb ? base() + nb.b * spb : Infinity;
    if (!ne && !nb) { xs.loop++; xs.i = 0; xs.j = 0; continue; }
    if (Math.min(te, tb) > horizon) break;
    if (tb <= te) {   // 마디 시작: 화음 · 베이스 · 방울
      const root = 48, c = nb.c, len = nb.len * spb;
      if (C.mood === 'music') { for (let k = 0; k < nb.len; k++) tone(NOTE(root + 12 + c[k % 3] + (k >= 3 ? 12 : 0)), tb + k * spb, spb * 2.2, 'sine', 0.035, 2600); }
      else c.forEach((n, q) => tone(NOTE(root + 12 + n), tb + q * 0.012, len * 0.92, C.mood === 'chip' ? 'square' : 'triangle', C.mood === 'chip' ? 0.018 : 0.04, C.mood === 'jazz' ? 1800 : 1300));
      tone(NOTE(root - 12 + c[0]), tb, len * 0.5, 'sine', C.mood === 'music' ? 0.1 : 0.17, 500);
      if (C.mood !== 'music') for (let k = 0; k < nb.len; k++) { const tk = tb + k * spb; if (C.mood !== 'jazz' && k === 0) kick(tk, C.mood === 'chip' ? 0.3 : 0.32); if (C.bells) { noiseHit(tk, 0.07, 8200, 0.06); noiseHit(tk + spb / 2, 0.05, 9000, 0.035); } else noiseHit(tk, 0.04, 7000, 0.03);
        if (C.mood === 'jazz' && k % 2 === 1) noiseHit(tk, 0.12, 2400, 0.08, 'bandpass'); }
      xs.j++;
    } else {   // 멜로디
      const f = NOTE(ne.n + 12), d = ne.d * spb;
      if (C.mood === 'chip') tone(f, te, d * 0.85, 'square', 0.03, 3200);
      else if (C.mood === 'jazz') { tone(f, te, d * 0.9, 'triangle', 0.06, 2400); tone(f * 2, te, d * 0.4, 'sine', 0.015, 3000); }
      else bell(f, te, d, C.mood === 'music' ? 0.06 : 0.05);
      xs.i++;
    }
  }
}
export function trackName(id) { const T = TRACKS.find(t => t.id === id); if (!T) return ''; return xmasOn() && CAROL[id] ? CAROL[id].name : T.name; }

let ctx = null, master = null, timer = null, cur = null, step = 0, nextT = 0, rainNode = null;
const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
// 코드 진행 (도수 → 반음)
const PROG = {
  lofi: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]],
  rain: [[0, 3, 7, 10], [5, 8, 12, 15], [3, 7, 10, 14], [7, 10, 14, 17]],
  jazz: [[2, 5, 9, 12], [7, 11, 14, 17], [0, 4, 7, 11], [9, 13, 16, 19]],
  chip: [[0, 4, 7, 12], [5, 9, 12, 17], [7, 11, 14, 19], [0, 4, 7, 12]],
};
function ensure() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 0.5;
  const comp = ctx.createDynamicsCompressor(); master.connect(comp).connect(ctx.destination);
}
function env(node, t, a, d, peak) { node.gain.setValueAtTime(0.0001, t); node.gain.exponentialRampToValueAtTime(peak, t + a); node.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(freq, t, dur, type, vol, lp = 2400) {
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = type; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.value = lp;
  o.connect(f).connect(g).connect(master); env(g, t, 0.02, dur, vol); o.start(t); o.stop(t + dur + 0.1);
}
function noiseHit(t, dur, freq, vol, type = 'highpass') {
  const b = ctx.createBuffer(1, Math.max(1, ctx.sampleRate * dur | 0), ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  const s = ctx.createBufferSource(); s.buffer = b; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol; s.connect(f).connect(g).connect(master); s.start(t);
}
function kick(t, vol = 0.5) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); env(g, t, 0.005, 0.2, vol); o.connect(g).connect(master); o.start(t); o.stop(t + 0.3); }
function rain(on) {
  if (on && !rainNode) {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1200; f.Q.value = 0.4;
    const g = ctx.createGain(); g.gain.value = 0.06; s.connect(f).connect(g).connect(master); s.start(); rainNode = s;
  } else if (!on && rainNode) { rainNode.stop(); rainNode = null; }
}
function schedule() {
  const T = cur; if (!T) return;
  if (xmasOn() && CAROL[T.id]) return scheduleCarol();
  const spb = 60 / T.bpm / 2; // 8분음표
  while (nextT < ctx.currentTime + 0.25) {
    const bar = Math.floor(step / 8) % 4, s8 = step % 8, ch = PROG[T.mood][bar], root = 48 + T.key;
    const swing = (T.mood === 'lofi' || T.mood === 'jazz') && s8 % 2 ? spb * 0.18 : 0;
    const t = nextT + swing;
    if (s8 === 0) ch.forEach((n, i) => tone(NOTE(root + 12 + n), t + i * 0.015, spb * 7, T.mood === 'chip' ? 'square' : 'triangle', T.mood === 'chip' ? 0.025 : 0.05, T.mood === 'jazz' ? 1800 : 1200));
    if (s8 === 0 || s8 === 5) tone(NOTE(root - 12 + ch[0] + (s8 === 5 ? 7 : 0)), t, spb * 2.5, 'sine', 0.18, 500);
    if (T.mood !== 'rain') {
      if (s8 === 0 || s8 === 3 && T.mood !== 'jazz') kick(t, T.mood === 'chip' ? 0.35 : 0.45);
      if (s8 === 4) noiseHit(t, 0.18, 1800, 0.18, 'bandpass');
      noiseHit(t, 0.04, 7000, s8 % 2 ? 0.03 : 0.05);
    }
    // 멜로디 (단순한 펜타토닉 즉흥)
    if (Math.random() < (T.mood === 'chip' ? 0.6 : 0.35)) {
      const pent = [0, 2, 4, 7, 9]; const n = root + 24 + pent[Math.floor(Math.random() * 5)] + (Math.random() < .3 ? 12 : 0);
      tone(NOTE(n), t, spb * 1.6, T.mood === 'chip' ? 'square' : 'sine', T.mood === 'chip' ? 0.03 : 0.05, 2600);
    }
    step++; nextT += spb;
  }
}
export const Music = {
  tracks: TRACKS,
  current: () => cur?.id || null,
  name: id => trackName(id),
  // 크리스마스 버전을 켜고 끄면 지금 곡을 새로 시작
  refresh() { if (cur && timer) { const id = cur.id; cur = null; this.play(id); } },
  play(id) {
    ensure(); ctx.resume();
    const T = TRACKS.find(t => t.id === id); if (!T) return this.stop();
    if (cur && cur.id === id && timer) return;
    cur = T; step = 0; nextT = ctx.currentTime + 0.1; xs = null; rain(T.mood === 'rain' && !xmasOn());
    clearInterval(timer); timer = setInterval(schedule, 80);
  },
  stop() { clearInterval(timer); timer = null; cur = null; if (ctx) rain(false); },
  setVolume(v) { ensure(); master.gain.value = v; },
  unlock() { ensure(); ctx.resume(); },
};
