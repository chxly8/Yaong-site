// 직접 만든 곡: 브라우저에서 즉석 합성하는 로파이·재즈·빗소리 (저작권 걱정 없음)
import { TRACKS } from './data.js';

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
  play(id) {
    ensure(); ctx.resume();
    const T = TRACKS.find(t => t.id === id); if (!T) return this.stop();
    if (cur && cur.id === id && timer) return;
    cur = T; step = 0; nextT = ctx.currentTime + 0.1; rain(T.mood === 'rain');
    clearInterval(timer); timer = setInterval(schedule, 80);
  },
  stop() { clearInterval(timer); timer = null; cur = null; if (ctx) rain(false); },
  setVolume(v) { ensure(); master.gain.value = v; },
  unlock() { ensure(); ctx.resume(); },
};
