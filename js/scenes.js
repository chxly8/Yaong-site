// 공부방 3D 공간: 카페 · 도서관(2층) · 스터디카페
// - 사방이 벽으로 막힌 실내. 카메라는 방 안에서만 움직임.
// - 같은 색 가구는 한 덩어리로 합쳐서(merge) 폰에서도 가볍게.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Cat } from './cat3d.js';
import { MENU } from './data.js';

export const CAT_SCALE = 0.6;          // 방 안 고양이 크기
export const SEAT_Y = 0.45, DESK_Y = 0.68;   // 의자 높이 · 책상 높이 (고양이 비율에 맞춤)

/* ================= 재질 · 텍스처 ================= */
const mats = {};
export const M = (c, o) => { const k = c + (o ? JSON.stringify(o) : ''); return mats[k] || (mats[k] = new THREE.MeshLambertMaterial({ color: c, ...(o || {}) })); };
const tex = {};
function canvasTex(key, w, h, draw, { rx = 1, ry = 1, srgb = true } = {}) {
  if (!tex[key]) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; tex[key] = t; }
  const t = tex[key].clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return t;
}
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const TM = (key, w, h, draw, o = {}, mo = {}) => new THREE.MeshLambertMaterial({ map: canvasTex(key, w, h, draw, o), ...mo });

// 나무 마루
const woodFloor = (base, dark, rx, ry) => TM('wood' + base, 512, 512, (x, w, h) => {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  const rows = 8, rh = h / rows;
  for (let r = 0; r < rows; r++) {
    let cx = -(r * 97 % 230);
    while (cx < w) { const len = 180 + (r * 53 + cx) % 140; const sh = ((r * 31 + cx) % 7) / 7;
      x.fillStyle = `rgba(${sh > .5 ? '255,255,255' : '0,0,0'},${0.03 + sh * 0.04})`; x.fillRect(cx, r * rh, len, rh);
      for (let k = 0; k < 6; k++) { x.strokeStyle = 'rgba(80,45,20,.07)'; x.beginPath(); const yy = r * rh + 4 + k * rh / 6; x.moveTo(cx, yy); x.bezierCurveTo(cx + len * .3, yy + 2, cx + len * .6, yy - 2, cx + len, yy); x.stroke(); }
      x.fillStyle = dark; x.fillRect(cx, r * rh, 2, rh); cx += len; }
    x.fillStyle = dark; x.fillRect(0, r * rh, w, 2);
  }
}, { rx, ry });
// 카펫
const carpet = (base, fleck, rx, ry, pattern) => TM('carpet' + base + pattern, 256, 256, (x, w, h) => {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${fleck},${0.05 + rnd() * 0.08})`; x.fillRect(rnd() * w, rnd() * h, 2, 2); }
  if (pattern === 'tile') { x.strokeStyle = 'rgba(0,0,0,.12)'; x.lineWidth = 2; x.strokeRect(1, 1, w - 2, h - 2); }
  if (pattern === 'border') { x.strokeStyle = 'rgba(255,220,150,.18)'; x.lineWidth = 6; x.strokeRect(14, 14, w - 28, h - 28); }
}, { rx, ry });
// 벽돌
const brick = (rx, ry) => TM('brick', 512, 512, (x, w, h) => {
  x.fillStyle = '#d8cfc4'; x.fillRect(0, 0, w, h);
  const bh = 32, bw = 96;
  for (let r = 0; r < h / bh; r++) for (let c = -1; c < w / bw + 1; c++) {
    const ox = (r % 2) * bw / 2; const v = 150 + rnd() * 40;
    x.fillStyle = `rgb(${v + 40},${v - 20},${v - 50})`; x.fillRect(c * bw + ox + 3, r * bh + 3, bw - 6, bh - 6);
    x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(c * bw + ox + 3, r * bh + 3, bw - 6, 4);
  }
}, { rx, ry });
// 나무 패널 (벽 아랫부분)
const panel = (base, rx) => TM('panel' + base, 256, 256, (x, w, h) => {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 4; x.strokeRect(20, 20, w - 40, h - 40);
  x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 2; x.strokeRect(26, 26, w - 52, h - 52);
  x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, 0, 4, h);
}, { rx, ry: 1 });
// 세로 나무 슬랫 벽
const slats = (base, rx) => TM('slat' + base, 256, 256, (x, w, h) => {
  x.fillStyle = '#2b2b30'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) { x.fillStyle = base; x.fillRect(i * 32 + 4, 0, 24, h); x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(i * 32 + 4, 0, 4, h); }
}, { rx, ry: 1 });
// 책등 (책장 앞면)
const spines = (seed, rx, ry) => TM('spines' + seed, 512, 512, (x, w, h) => {
  const cols = ['#b23a48', '#2f5d8a', '#3f7d4e', '#c9a227', '#6b4a8a', '#d0703a', '#2e2e3a', '#8a5a3a', '#e8e0cf', '#4a8a8a', '#9a2f2f', '#3a4f7a'];
  x.fillStyle = '#5a3a22'; x.fillRect(0, 0, w, h);
  const rows = 4, rh = h / rows;
  for (let r = 0; r < rows; r++) {
    let cx = 6; const y0 = r * rh;
    x.fillStyle = '#3a2414'; x.fillRect(0, y0, w, 8);
    while (cx < w - 10) {
      const bw = 12 + rnd() * 18, bh = rh * (0.62 + rnd() * 0.3), c = cols[Math.floor(rnd() * cols.length)];
      if (rnd() < 0.06) { cx += 10; continue; }
      x.fillStyle = c; x.fillRect(cx, y0 + rh - bh, bw - 2, bh - 2);
      x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(cx, y0 + rh - bh, 3, bh - 2);
      x.fillStyle = 'rgba(255,225,150,.55)'; x.fillRect(cx + 2, y0 + rh - bh + 10, bw - 6, 2); x.fillRect(cx + 2, y0 + rh - 22, bw - 6, 2);
      cx += bw;
    }
  }
}, { rx, ry });
// 바깥 풍경 (창문 너머)
const outside = (kind) => TM('out' + kind, 512, 384, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, kind === 'eve' ? '#ffcf9e' : '#a9d8ff'); g.addColorStop(0.7, kind === 'eve' ? '#ffe8cc' : '#e3f3ff'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 4; i++) { const cx = 60 + i * 130, cy = 50 + (i % 2) * 30; x.beginPath(); x.arc(cx, cy, 22, 0, 7); x.arc(cx + 24, cy - 8, 26, 0, 7); x.arc(cx + 50, cy, 20, 0, 7); x.fill(); }
  for (let i = 0; i < 9; i++) { const bx = i * 62 - 10, bh = 120 + (i * 47 % 90); x.fillStyle = ['#c9d6e8', '#d8cfe6', '#e6d9c9', '#cfe0d6'][i % 4]; x.fillRect(bx, h - 80 - bh, 58, bh);
    x.fillStyle = 'rgba(255,255,255,.55)'; for (let r = 0; r < bh / 22 - 1; r++) for (let c = 0; c < 3; c++) x.fillRect(bx + 8 + c * 17, h - 80 - bh + 10 + r * 22, 10, 12); }
  for (let i = 0; i < 7; i++) { const tx = 30 + i * 80; x.fillStyle = '#7a5a3a'; x.fillRect(tx - 3, h - 110, 6, 40); x.fillStyle = ['#7cc47a', '#8fd18a', '#6ab36a'][i % 3]; x.beginPath(); x.arc(tx, h - 120, 30, 0, 7); x.fill(); }
  x.fillStyle = '#b9b2a8'; x.fillRect(0, h - 72, w, 72); x.fillStyle = '#d8d2c8'; x.fillRect(0, h - 72, w, 14);
}, {}, {});
// ---------- 창밖 하늘: 지금 시각에 맞춰 새벽·낮·노을·밤, 구름이 흐르고 해·달이 지나감 ----------
const SKY_KEYS = [ // [시각, 위쪽 색, 아래쪽 색, 구름 색, 구름 투명도]
  [0, '#0b1433', '#23305e', '#5a6690', 0.35], [4.6, '#101a40', '#2c3566', '#5a6690', 0.35],
  [5.6, '#3b3f86', '#c9a0c8', '#e9b8d0', 0.7], [6.6, '#7fa6e8', '#ffc9a8', '#fff0f0', 0.85],
  [8, '#4fa6f5', '#a8d6ff', '#ffffff', 0.9], [16, '#4aa2f2', '#b0daff', '#ffffff', 0.9],
  [17.4, '#6f8fd8', '#ffc58a', '#fff0dc', 0.88], [18.4, '#5a4f9a', '#ff8a5c', '#ffc2a0', 0.85],
  [19.3, '#26285e', '#8a5a8a', '#9a7aa8', 0.6], [20.2, '#0e1638', '#2a3264', '#5a6690', 0.4], [24, '#0b1433', '#23305e', '#5a6690', 0.35]];
const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const grayC = (c, amt, bright = 0.85) => { const v = c.startsWith('#') ? hx(c) : c.match(/\d+/g).map(Number); const L = (v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11) * bright; return `rgb(${v.map(q => Math.round(Math.min(255, q + (L - q) * amt))).join(',')})`; };
const lerpC = (a, b, k) => { const A = hx(a), B = hx(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`; };
let SKY = null;
// 파노라마 하늘 캔버스: 가로 = 방위 120°(반복), 세로 = 고도 -20°(아래) ~ +69°(위). 지평선은 y=297.
const HOR = 297;
function skyState() {
  if (SKY) return SKY;
  const c = document.createElement('canvas'); c.width = 512; c.height = 384;
  const stars = Array.from({ length: 90 }, () => [Math.random() * 512, Math.random() * 270, Math.random() * 1.5 + 0.4, Math.random() * 6]);
  const clouds = Array.from({ length: 9 }, () => { const y = 150 + Math.random() * 135; return { x: Math.random() * 512, y, s: 0.35 + (y - 150) / 135 * -0.15 + Math.random() * 0.3, v: 2 + Math.random() * 3 }; });
  const sea = Array.from({ length: 16 }, (_, i) => ({ x: i * 34 + Math.random() * 20, y: HOR + 18 + Math.random() * 60, s: 0.6 + Math.random() * 0.7 }));
  // 가까운 구름층 (창 밖 몇 미터 떨어진 곳에 떠 있음 → 보는 각도에 따라 움직여 보임)
  const cc = document.createElement('canvas'); cc.width = 512; cc.height = 256; const q = cc.getContext('2d');
  for (let i = 0; i < 4; i++) { const x0 = 30 + i * 128 + Math.random() * 40, y0 = 60 + Math.random() * 130, k = 0.55 + Math.random() * 0.5;
    for (const dx of [-512, 0, 512]) { const gx = x0 + dx; const gr = q.createRadialGradient(gx, y0, 4, gx, y0, 60 * k); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.6, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = gr;
      q.beginPath(); q.ellipse(gx, y0, 64 * k, 26 * k, 0, 0, 7); q.ellipse(gx + 34 * k, y0 - 14 * k, 44 * k, 28 * k, 0, 0, 7); q.ellipse(gx - 36 * k, y0 + 2 * k, 40 * k, 20 * k, 0, 0, 7); q.fill(); } }
  const skyTex = new THREE.CanvasTexture(c); skyTex.wrapS = THREE.RepeatWrapping; skyTex.colorSpace = THREE.NoColorSpace;
  const cloudTex = new THREE.CanvasTexture(cc); cloudTex.wrapS = THREE.RepeatWrapping; cloudTex.colorSpace = THREE.NoColorSpace;
  SKY = { c, tex: [skyTex], stars, clouds, sea, acc: 1, hour: null, wx: 'clear', U: { uSky: { value: skyTex }, uCloud: { value: cloudTex }, uT: { value: 0 }, uClock: { value: 0 }, uWx: { value: 0 }, uCC: { value: new THREE.Color(1, 1, 1) }, uCA: { value: 0.9 } } };
  return SKY;
}
function puff(x, cx, cy, s) { x.beginPath(); x.ellipse(cx, cy, 34 * s, 15 * s, 0, 0, 7); x.ellipse(cx + 30 * s, cy - 10 * s, 30 * s, 19 * s, 0, 0, 7); x.ellipse(cx + 58 * s, cy, 28 * s, 13 * s, 0, 0, 7); x.fill(); }
function drawSky(S, dt) {
  const x = S.c.getContext('2d'), w = 512, h = 384;
  const now = new Date(); const H = S.hour != null ? S.hour : now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  let i = 0; while (i < SKY_KEYS.length - 2 && SKY_KEYS[i + 1][0] <= H) i++;
  const A = SKY_KEYS[i], B = SKY_KEYS[i + 1], k = Math.min(1, Math.max(0, (H - A[0]) / (B[0] - A[0])));
  let top = lerpC(A[1], B[1], k), low = lerpC(A[2], B[2], k), cc = lerpC(A[3], B[3], k), ca = A[4] + (B[4] - A[4]) * k;
  // 흐림·비·눈: 하늘을 회색빛으로, 구름을 두껍게, 해·달·별은 가림
  const ov = S.wx === 'clear' ? 0 : S.wx === 'cloudy' ? 0.62 : S.wx === 'rain' ? 0.8 : 0.22;   // 눈은 살짝만 흐리게 (하늘이 너무 뿌옇지 않게)
  if (ov) { top = grayC(top, ov, S.wx === 'snow' ? 1.12 : 0.8); low = grayC(low, ov, S.wx === 'snow' ? 1.15 : 0.88); cc = grayC(cc, ov * 0.9, S.wx === 'rain' ? 0.72 : 0.9); ca = Math.min(1, ca + 0.25); }
  const g = x.createLinearGradient(0, 0, 0, HOR); g.addColorStop(0, top); g.addColorStop(1, low); x.fillStyle = g; x.fillRect(0, 0, w, HOR + 1);
  const night = H < 5.4 || H > 19.6 ? 1 : H < 6.4 ? (6.4 - H) : H > 18.8 ? (H - 18.8) / 0.8 : 0;
  if (night > 0 && ov < 0.5) for (const [sx, sy, r, ph] of S.stars) { x.fillStyle = `rgba(255,255,240,${Math.min(1, night) * (0.5 + 0.5 * Math.sin(performance.now() / 600 + ph))})`; x.beginPath(); x.arc(sx, sy, r, 0, 7); x.fill(); }
  // 해·달: 방위 따라 지나가며 고도가 바뀜
  const arc = p => [60 + p * 392, HOR - 20 - Math.sin(p * Math.PI) * 190];
  if (ov > 0.5) x.globalAlpha = 0.06;
  if (H > 5.5 && H < 19.2) { const [px, py] = arc((H - 5.5) / 13.7); const sg = x.createRadialGradient(px, py, 6, px, py, 70); sg.addColorStop(0, 'rgba(255,240,180,.9)'); sg.addColorStop(1, 'rgba(255,220,150,0)'); x.fillStyle = sg; x.fillRect(px - 70, py - 70, 140, 140); x.fillStyle = H > 17 || H < 7.2 ? '#ffb36b' : '#fff3b0'; x.beginPath(); x.arc(px, py, 16, 0, 7); x.fill(); }
  const mh = H >= 18 ? H - 18 : H + 6; if (mh < 13) { const [mx, my] = arc(mh / 13); x.fillStyle = 'rgba(255,250,220,.22)'; x.beginPath(); x.arc(mx, my, 24, 0, 7); x.fill(); const mc = S.moonC || (S.moonC = document.createElement('canvas')); mc.width = mc.height = 32; const m2 = mc.getContext('2d');
    m2.fillStyle = '#fff6d6'; m2.beginPath(); m2.arc(16, 16, 13, 0, 7); m2.fill(); m2.globalCompositeOperation = 'destination-out'; m2.beginPath(); m2.arc(22, 12, 11, 0, 7); m2.fill(); m2.globalCompositeOperation = 'source-over';
    x.globalAlpha = ov > 0.5 ? 0.05 : Math.max(0.35, Math.min(1, night + 0.3)); x.drawImage(mc, mx - 16, my - 16); x.globalAlpha = 1; }
  x.globalAlpha = 1;
  // 먼 구름 (지평선 가까울수록 작고 납작)
  for (const cl of S.clouds) { cl.x += cl.v * dt; if (cl.x > w + 40) cl.x -= w + 120;
    x.globalAlpha = ca * 0.9; x.fillStyle = cc; for (const dx of [0, -w]) puff(x, cl.x + dx, cl.y, cl.s); if (ov) for (const dx of [0, -w]) puff(x, cl.x + dx + 40, cl.y - 50, cl.s * 1.6); }
  x.globalAlpha = 1;
  // 지평선 아래: 높은 층에서 내려다본 구름바다와 옅은 안개
  const hz = x.createLinearGradient(0, HOR - 30, 0, h); const gz = c => ov ? grayC(c, ov, S.wx === 'snow' ? 1.0 : 0.8) : c; hz.addColorStop(0, low); hz.addColorStop(0.25, gz(lerpC(A[2], A[3], 0.5))); hz.addColorStop(1, gz(lerpC(A[1], B[1], k))); x.fillStyle = hz; x.fillRect(0, HOR - 1, w, h - HOR + 1);
  const fog = x.createLinearGradient(0, HOR - 40, 0, HOR + 8); fog.addColorStop(0, 'rgba(255,255,255,0)'); fog.addColorStop(1, `rgba(255,255,255,${0.12 * (1 - Math.min(1, night))})`); x.fillStyle = fog; x.fillRect(0, HOR - 40, w, 48);
  x.fillStyle = cc; x.globalAlpha = ca * 0.85; for (const p of S.sea) for (const dx of [0, -w, w]) puff(x, p.x + dx, p.y, p.s * (0.6 + (p.y - HOR) / 90)); x.globalAlpha = 1;
  { const bc = gz(lerpC(A[1], B[1], k)); const bt = x.createLinearGradient(0, h - 40, 0, h - 8); bt.addColorStop(0, 'rgba(0,0,0,0)'); bt.addColorStop(1, bc); x.fillStyle = bt; x.fillRect(0, h - 40, w, 32); x.fillStyle = bc; x.fillRect(0, h - 8, w, 8); }   // 맨 아래 줄은 한 가지 색 (아래를 볼 때 세로 줄무늬가 안 생기게)
  S.U.uCC.value.set(cc); S.U.uCA.value = ca * (ov ? 0.9 : 0.6); S.U.uWx.value = S.wx === 'rain' ? 1 : S.wx === 'snow' ? 2 : 0; S.ov = ov; S.H = H; S.U.uT.value += dt;
  for (const tx of S.tex) tx.needsUpdate = true;
  return night;
}
const SKY_V = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const SKY_F = `
  varying vec3 vW; uniform sampler2D uSky, uCloud; uniform float uT, uCA, uClock, uWx; uniform vec3 uCC, uOut, uTan;
  float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main(){
    vec3 d = normalize(vW - cameraPosition);
    float az = atan(d.x, -d.z), el = asin(clamp(d.y, -1.0, 1.0));
    vec3 c = texture2D(uSky, vec2(az / 2.0944, clamp((el + 0.35) / 1.55, 0.0, 1.0))).rgb;
    // 창 밖 6m에 떠 있는 가까운 구름층
    float dn = dot(d, uOut);
    if (dn > 0.05) {
      vec3 p = vW + d * (6.0 / dn);
      vec2 uv = vec2(dot(p, uTan) / 16.0 + uT * 0.004, (p.y + 1.5) / 9.0);
      if (uv.y > 0.0 && uv.y < 1.0) { float a = texture2D(uCloud, uv).a * uCA; c = mix(c, uCC, a); }
    }
    // 비: 비스듬히 떨어지는 빗줄기 두 겹 / 눈: 살랑살랑 내려오는 눈송이 두 겹
    if (uWx > 0.5 && uWx < 1.5) {
      for (int i = 0; i < 2; i++) { float fi = float(i);
        vec2 q = vec2(az * (70.0 + fi * 50.0) + el * 6.0, el * (7.0 + fi * 3.0) + uClock * (2.6 + fi * 0.9));
        vec2 id = floor(q), f = fract(q); float x0 = 0.15 + 0.7 * hs(id + fi * 7.0);
        float a = (1.0 - smoothstep(0.0, 0.05, abs(f.x - x0))) * step(0.45, hs(id + 3.1)) * smoothstep(0.0, 0.5, f.y) * (1.0 - smoothstep(0.55, 0.62, f.y));
        c = mix(c, vec3(0.86, 0.9, 0.98), a * (0.65 - fi * 0.2)); }
    } else if (uWx > 1.5) {
      for (int i = 0; i < 2; i++) { float fi = float(i);
        vec2 q = vec2(az * (26.0 + fi * 18.0), el * (26.0 + fi * 18.0) + uClock * (0.55 + fi * 0.3));
        vec2 id = floor(q), f = fract(q);
        vec2 c0 = vec2(0.25 + 0.5 * hs(id) + 0.18 * sin(uClock * 1.3 + hs(id + 5.0) * 6.28), 0.25 + 0.5 * hs(id + 1.7));
        float a = (1.0 - smoothstep(0.06 - fi * 0.02, 0.12 - fi * 0.03, length(f - c0))) * step(0.5, hs(id + 2.3));
        c = mix(c, vec3(1.0), a * 0.9); }
    }
    // 유리에 비친 은은한 빛
    c += vec3(0.05) * smoothstep(0.6, 1.0, abs(dot(d, uTan)));
    gl_FragColor = vec4(c, 1.0);
  }`;
export function skyMaterial(ry = 0) {
  const S = skyState();
  if (!S.drawn) { drawSky(S, 0); S.drawn = true; }
  const out = new THREE.Vector3(-Math.sin(ry), 0, -Math.cos(ry)), tan = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
  return new THREE.ShaderMaterial({ vertexShader: SKY_V, fragmentShader: SKY_F, uniforms: { ...S.U, uOut: { value: out }, uTan: { value: tan } } });
}
export function tickSky(dt) { const S = SKY; if (!S) return 0; S.U.uClock.value += dt; S.acc += dt; if (S.acc < 0.12) return S.night || 0; S.night = drawSky(S, S.acc); S.acc = 0; return S.night; }
export function setSkyHour(h) { skyState().hour = h; }   // 테스트용
// 창밖 시간·날씨 정하기: hour = null(현실) 또는 숫자, wx = clear|cloudy|rain|snow
export function setSkyEnv(hour, wx) { const S = skyState(); S.hour = hour; S.wx = wx || 'clear'; S.acc = 1; }
// 조명용: 지금 하늘이 얼마나 흐린지(0~0.8)
export function skyOvercast() { return SKY ? (SKY.wx === 'snow' ? 0.08 : SKY.ov || 0) : 0; }   // 눈 오는 날은 방 조명을 거의 그대로

// 칠판 메뉴판
const menuBoard = (title, items, accent) => TM('menu' + title, 512, 640, (x, w, h) => {
  x.fillStyle = '#20302a'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(255,255,255,${rnd() * 0.04})`; x.fillRect(rnd() * w, rnd() * h, 3, 1); }
  x.strokeStyle = '#c9a46a'; x.lineWidth = 14; x.strokeRect(7, 7, w - 14, h - 14);
  x.fillStyle = accent; x.font = '900 54px system-ui,sans-serif'; x.textAlign = 'center'; x.fillText(title, w / 2, 86);
  x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 2; x.setLineDash([6, 8]); x.beginPath(); x.moveTo(50, 112); x.lineTo(w - 50, 112); x.stroke(); x.setLineDash([]);
  x.textAlign = 'left'; x.font = '700 38px system-ui,sans-serif';
  items.forEach((it, i) => { x.fillStyle = '#fffbe8'; x.fillText(it, 52, 178 + i * 72); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(52, 192 + i * 72, w - 104, 2); });
}, {}, {});
const signTex = (text, bg, fg, w = 512, h = 128, font = 64) => TM('sign' + text + bg, w, h, (x, W, H) => {
  x.fillStyle = bg; x.fillRect(0, 0, W, H); x.fillStyle = fg; x.font = `900 ${font}px system-ui,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, W / 2, H / 2 + 3);
}, {}, {});
// 액자 그림 (직접 그린 추상화 · 고양이 실루엣)
const artTex = (n) => TM('art' + n, 256, 320, (x, w, h) => {
  const pal = [['#fbe3c8', '#ff9f4a', '#5b8fd9', '#2c2c3a'], ['#e6f2ea', '#5cc96b', '#ffcf3a', '#2c2c3a'], ['#f3e6ff', '#b48cff', '#ff8fb3', '#2c2c3a'], ['#fff4dc', '#e85a4f', '#3a6ea5', '#2c2c3a']][n % 4];
  x.fillStyle = pal[0]; x.fillRect(0, 0, w, h);
  if (n % 2 === 0) { x.fillStyle = pal[1]; x.beginPath(); x.arc(w * .38, h * .42, 70, 0, 7); x.fill(); x.fillStyle = pal[2]; x.fillRect(w * .45, h * .45, 90, 120); x.fillStyle = pal[3]; x.fillRect(30, h - 40, w - 60, 6); }
  else { // 고양이 실루엣
    x.fillStyle = pal[2]; x.fillRect(0, h * .7, w, h * .3);
    x.fillStyle = pal[3]; x.beginPath(); x.ellipse(w / 2, h * .62, 60, 54, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(w / 2 - 58, h * .55); x.lineTo(w / 2 - 50, h * .36); x.lineTo(w / 2 - 22, h * .5); x.fill(); x.beginPath(); x.moveTo(w / 2 + 58, h * .55); x.lineTo(w / 2 + 50, h * .36); x.lineTo(w / 2 + 22, h * .5); x.fill();
    x.fillStyle = pal[1]; x.beginPath(); x.arc(w * .78, h * .2, 26, 0, 7); x.fill();
  }
}, {}, {});
// 블라인드
const blindsTex = () => TM('blinds', 128, 256, (x, w, h) => { for (let i = 0; i < 32; i++) { x.fillStyle = i % 2 ? '#e9e6df' : '#d6d2c8'; x.fillRect(0, i * 8, w, 8); } }, { rx: 1, ry: 3 }, {});
// 사물함
const lockerTex = (rx, ry) => TM('locker', 256, 256, (x, w, h) => {
  x.fillStyle = '#e8ecf2'; x.fillRect(0, 0, w, h); x.strokeStyle = '#a9b3c4'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6);
  x.fillStyle = '#8b96a8'; x.fillRect(w - 50, h / 2 - 20, 12, 40); x.fillStyle = '#5b8fd9'; x.font = '700 40px system-ui'; x.fillText('●', 30, 60);
}, { rx, ry });

/* ================= 모양 모으기 (같은 재질은 한 덩어리로) ================= */
function kit(scene) {
  const buckets = new Map(), tmp = new THREE.Object3D(); let nBox = 0;
  const push = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, s = null) => {
    tmp.position.set(x, y, z); tmp.rotation.set(rx, ry, rz); tmp.scale.set(1, 1, 1); if (s) tmp.scale.set(...s); tmp.updateMatrix();
    const g = geo.clone(); g.applyMatrix4(tmp.matrix);
    if (window.__kitLog && (geo.type === 'BoxGeometry' || geo.type === 'PlaneGeometry')) { g.computeBoundingBox(); window.__kitLog.push({ t: geo.type, bb: g.boundingBox.clone(), rot: [rx, ry, rz], col: mat.color ? mat.color.getHexString() : '?', tex: !!mat.map, tr: !!mat.transparent }); }   // 테스트용 기록 (평소엔 꺼져 있음)
    const k = mat.uuid; if (!buckets.has(k)) buckets.set(k, { mat, list: [] }); buckets.get(k).list.push(g);
    // 올라설 수 있는 윗면 목록 (점프해서 탁자·책 위로 올라가기용)
    if ((geo.type === 'BoxGeometry' || geo.type === 'CylinderGeometry') && !mat.transparent) { g.computeBoundingBox(); const bb = g.boundingBox; const sh = geo.type === 'CylinderGeometry' ? 0.15 : 0; const ix = (bb.max.x - bb.min.x) * sh, iz = (bb.max.z - bb.min.z) * sh;   // 원기둥(원형 탁자)은 안쪽 사각형만
      (scene.userData.surfaces || (scene.userData.surfaces = [])).push({ x0: bb.min.x + ix, x1: bb.max.x - ix, z0: bb.min.z + iz, z1: bb.max.z - iz, y0: bb.min.y, y1: bb.max.y }); }
  };
  const K = {
    // 상자마다 0~4.5mm씩 크기를 살짝 다르게 → 맞닿은 가구 면이 같은 평면에서 지지직(z-파이팅)대지 않게
    box: (w, h, d, c, x, y, z, ry = 0, rx = 0, rz = 0) => { const e = 0.0015 * (nBox++ % 4); return push(new THREE.BoxGeometry(w + e, h + e, d + e), typeof c === 'string' ? M(c) : c, x, y, z, rx, ry, rz); },
    cyl: (rt, rb, h, c, x, y, z, seg = 16, rx = 0, rz = 0) => push(new THREE.CylinderGeometry(rt, rb, h, seg), typeof c === 'string' ? M(c) : c, x, y, z, rx, 0, rz),
    sph: (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => push(new THREE.SphereGeometry(r, 14, 10), typeof c === 'string' ? M(c) : c, x, y, z, 0, 0, 0, [sx, sy, sz]),
    geo: (g, c, x, y, z, rx = 0, ry = 0, rz = 0) => push(g, typeof c === 'string' ? M(c) : c, x, y, z, rx, ry, rz),
    // 그림자 (바닥에 깔리는 부드러운 그림자)
    shadow: (x, z, w, d, y = 0.012, a = 0.25) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), blobMat(a)); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = -1; scene.add(m); },
    done: () => { for (const { mat, list } of buckets.values()) { const g = mergeGeometries(list, false); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; scene.add(m); } buckets.clear(); },
  };
  return K;
}
let _blob = null;
const blobCache = {};
function blobMat(a) {
  if (!_blob) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 6, 32, 32, 32); g.addColorStop(0, 'rgba(60,40,20,1)'); g.addColorStop(1, 'rgba(60,40,20,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); _blob = new THREE.CanvasTexture(c); }
  return blobCache[a] || (blobCache[a] = new THREE.MeshBasicMaterial({ map: _blob, transparent: true, opacity: a, depthWrite: false }));
}
function plane(scene, w, h, mat, x, y, z, rx = 0, ry = 0) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); scene.add(m); return m; }

/* ---------- 방 껍데기: 바닥 · 벽 4면 · 천장 ---------- */
function shell(scene, K, { W, D, H, floor, wall, wallUpper, wainscot = 1.0, ceil = '#f6efe6', base = '#6b4a2e' }) {
  const fl = plane(scene, W, D, floor, 0, 0, 0, -Math.PI / 2); fl.userData.floor = true;
  const walls = [[0, -D / 2, 0, W], [0, D / 2, Math.PI, W], [-W / 2, 0, Math.PI / 2, D], [W / 2, 0, -Math.PI / 2, D]];
  for (const [x, z, ry, len] of walls) {
    plane(scene, len, H - wainscot, wallUpper || wall, x, wainscot + (H - wainscot) / 2, z, 0, ry);
    if (wainscot > 0) plane(scene, len, wainscot, wall, x, wainscot / 2, z, 0, ry);
    // 걸레받이
    const nx = Math.sin(ry), nz = Math.cos(ry);
    K.box(ry % Math.PI === 0 ? len : 0.06, 0.12, ry % Math.PI === 0 ? 0.06 : len, base, x + nx * 0.03, 0.06, z + nz * 0.03);
  }
  plane(scene, W, D, M(ceil), 0, H, 0, Math.PI / 2);
}
function windowOn(scene, K, { x, z, y = 1.0, w = 2.2, h = 2.0, ry = 0, frame = '#ffffff', view = 'day', sill = '#e9dfd2' }) {
  // ry: 0 = 앞쪽(+z)을 보는 뒷벽 창
  const ox = Math.sin(ry), oz = Math.cos(ry);
  const v = plane(scene, w, h, skyMaterial(ry), x + ox * 0.025, y + h / 2, z + oz * 0.025, 0, ry);
  const along = (d) => [x + Math.cos(ry) * d, z - Math.sin(ry) * d];
  // 틀
  const t = 0.09;
  for (const s of [-1, 1]) { const [px, pz] = along(s * w / 2); K.box(t, h + t, 0.14, frame, px, y + h / 2, pz, ry); }
  K.box(w + t, t, 0.14, frame, x, y + h, z, ry); K.box(w + t, t, 0.14, frame, x, y, z, ry);
  K.box(w * 0.98, 0.05, 0.1, frame, x, y + h * 0.62, z, ry);
  const [mx, mz] = along(0); K.box(0.05, h, 0.1, frame, mx, y + h / 2, mz, ry);
  K.box(w + 0.3, 0.06, 0.3, sill, x + ox * 0.1, y - 0.03, z + oz * 0.1, ry);
}
function frameArt(K, scene, n, x, y, z, ry, w = 0.9, h = 1.1) {
  K.box(w + 0.1, h + 0.1, 0.05, '#3a2a1e', x, y, z, ry);
  plane(scene, w, h, artTex(n), x + Math.sin(ry) * 0.03, y, z + Math.cos(ry) * 0.03, 0, ry);
}
function plantPot(K, x, z, s = 1, pot = '#e9e2d6') {
  K.cyl(0.26 * s, 0.2 * s, 0.5 * s, pot, x, 0.25 * s, z, 14);
  K.cyl(0.22 * s, 0.22 * s, 0.04 * s, '#5a4030', x, 0.49 * s, z, 12);
  const greens = ['#5aa86a', '#6fbf7a', '#4f9a5e'];
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.12 * s + (i % 3) * 0.05 * s; K.sph(0.2 * s, greens[i % 3], x + Math.cos(a) * r, (0.75 + (i % 4) * 0.18) * s, z + Math.sin(a) * r, 1, 1.25, 1); }
  K.shadow(x, z, 0.9 * s, 0.9 * s, 0.012, 0.22);
}
function tallPlant(K, x, z) {
  K.cyl(0.24, 0.2, 0.55, '#d98b5f', x, 0.27, z, 14);
  K.cyl(0.03, 0.03, 1.4, '#6b4a2e', x, 1.2, z, 6);
  for (let i = 0; i < 14; i++) { const a = i * 2.2, y = 1.3 + (i % 5) * 0.22; K.sph(0.18, i % 2 ? '#4f9a5e' : '#6fbf7a', x + Math.cos(a) * 0.3, y, z + Math.sin(a) * 0.3, 1.6, 0.35, 0.8); }
  K.shadow(x, z, 1, 1, 0.012, 0.2);
}
// 의자 (앉는 판 높이 SEAT_Y, 등받이는 뒤쪽)
function chair(K, x, z, yaw, c = '#a5784c', leg = '#5a3d26', style = 'wood', y0 = 0) {
  if (y0) { const K0 = K; K = { ...K0, box: (w, h, d, cc, px, py, pz, ...r) => K0.box(w, h, d, cc, px, py + y0, pz, ...r), cyl: (a, b, h, cc, px, py, pz, ...r) => K0.cyl(a, b, h, cc, px, py + y0, pz, ...r), shadow: (px, pz, w, d, y, a) => K0.shadow(px, pz, w, d, (y || 0.012) + y0, a) }; }
  const c0 = Math.cos(yaw), s0 = Math.sin(yaw);
  const P = (lx, lz) => [x + lx * c0 + lz * s0, z - lx * s0 + lz * c0];
  if (style === 'stool') { K.cyl(0.24, 0.24, 0.06, c, x, SEAT_Y - 0.03, z, 18); K.cyl(0.03, 0.04, SEAT_Y - 0.05, leg, x, (SEAT_Y - 0.05) / 2, z, 8); K.cyl(0.18, 0.2, 0.03, leg, x, 0.015, z, 16); return; }
  K.box(0.5, 0.06, 0.48, c, x, SEAT_Y - 0.03, z, yaw);
  for (const [lx, lz] of [[-0.21, -0.2], [0.21, -0.2], [-0.21, 0.2], [0.21, 0.2]]) { const [px, pz] = P(lx, lz); K.box(0.04, SEAT_Y - 0.06, 0.04, leg, px, (SEAT_Y - 0.06) / 2, pz); }
  const [bx, bz] = P(0, -0.27);
  if (style === 'office') { K.box(0.46, 0.5, 0.07, c, bx, SEAT_Y + 0.3, bz, yaw); }
  else { for (const lx of [-0.21, 0.21]) { const [px, pz] = P(lx, -0.24); K.box(0.04, 0.5, 0.04, leg, px, SEAT_Y + 0.22, pz); } K.box(0.48, 0.14, 0.04, c, bx, SEAT_Y + 0.4, bz, yaw); K.box(0.48, 0.06, 0.03, c, bx, SEAT_Y + 0.2, bz, yaw); }
  K.shadow(x, z, 0.7, 0.7, 0.011, 0.18);
}
// 자리 정보: 앉을 위치·방향, 책상 높이, 음료 놓을 곳
function seatAt(id, x, z, yaw, extra = {}) {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  return { id, x, z, y: SEAT_Y + (extra.lift || 0), yaw, desk: DESK_Y + (extra.lift || 0), table: [x + fx * 0.45, DESK_Y + (extra.lift || 0), z + fz * 0.45], cup: [x + fx * 0.36 + rx * 0.55, DESK_Y + (extra.lift || 0), z + fz * 0.36 + rz * 0.55], floor: extra.floor || 0, ...extra };
}

/* ================= 길찾기 ================= */
export function makeNav(bounds, obstacles, cell = 0.25) {
  const [x0, x1, z0, z1] = bounds; const nx = Math.ceil((x1 - x0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1;
  const blocked = new Uint8Array(nx * nz);
  const R = 0.3;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * cell, z = z0 + j * cell;
    for (const o of obstacles) {
      if (o.r != null ? Math.hypot(x - o.x, z - o.z) < o.r + R : (x > o.x0 - R && x < o.x1 + R && z > o.z0 - R && z < o.z1 + R)) { blocked[i + j * nx] = 1; break; }
    }
  }
  const toC = (x, z) => [Math.max(0, Math.min(nx - 1, Math.round((x - x0) / cell))), Math.max(0, Math.min(nz - 1, Math.round((z - z0) / cell)))];
  const free = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && !blocked[i + j * nx];
  const nearestFree = (i, j) => { if (free(i, j)) return [i, j]; for (let r = 1; r < 14; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if (Math.max(Math.abs(di), Math.abs(dj)) === r && free(i + di, j + dj)) return [i + di, j + dj]; return [i, j]; };
  const los = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.ceil(d / (cell * 0.5)); for (let k = 1; k < n; k++) { const [i, j] = toC(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); if (!free(i, j)) return false; } return true; };
  function path(from, to) {
    const s = nearestFree(...toC(from[0], from[1])), g = nearestFree(...toC(to[0], to[1]));
    const key = (i, j) => i + j * nx, open = [[s[0], s[1], 0, 0]], came = new Map(), cost = new Map([[key(...s), 0]]);
    let found = false, it = 0;
    while (open.length && it++ < 9000) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][3] < open[bi][3]) bi = k;
      const [i, j, c] = open.splice(bi, 1)[0];
      if (i === g[0] && j === g[1]) { found = true; break; }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const a = i + di, b = j + dj; if (!free(a, b)) continue; if (di && dj && (!free(i + di, j) || !free(i, j + dj))) continue;
        const nc = c + (di && dj ? 1.414 : 1), k = key(a, b);
        if (nc < (cost.get(k) ?? 1e9)) { cost.set(k, nc); came.set(k, [i, j]); open.push([a, b, nc, nc + Math.hypot(g[0] - a, g[1] - b)]); }
      }
    }
    const end = [x0 + g[0] * cell, z0 + g[1] * cell];
    if (!found) return [end];
    const pts = []; let cur = g; while (cur && !(cur[0] === s[0] && cur[1] === s[1])) { pts.unshift([x0 + cur[0] * cell, z0 + cur[1] * cell]); cur = came.get(key(...cur)); }
    const out = []; let a = from;
    for (let k = 0; k < pts.length; k++) { if (k === pts.length - 1 || !los(a, pts[k + 1])) { out.push(pts[k]); a = pts[k]; } }
    if (!out.length) out.push(end);
    if (blocked[key(...toC(to[0], to[1]))] === 0) out[out.length - 1] = [to[0], to[1]];
    return out;
  }
  // 나중에 놓는 물건(크리스마스 트리 등) 자리 막기
  const block = (bx, bz, br) => { for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * cell, z = z0 + j * cell; if (Math.hypot(x - bx, z - bz) < br + R) blocked[i + j * nx] = 1; } };
  // 격자 바깥(벽 쪽)은 막힘으로 — 예전엔 가장자리 칸으로 반올림돼서 벽을 뚫고 나갈 수 있었음
  const inside = (x, z) => x >= x0 - cell * 0.5 && x <= x1 + cell * 0.5 && z >= z0 - cell * 0.5 && z <= z1 + cell * 0.5;
  return { path, free: (x, z) => inside(x, z) && free(...toC(x, z)), inside, block };
}
// 공부방 가챠머신 자리 (필기구 · 책 · 컵홀더 · 이어폰)
const MACH_HALF = [0.36, 0.3];
function machineSpots(obs, list) { for (const m of list) { const [hw, hd] = Math.abs(Math.sin(m.ry)) > 0.5 ? [MACH_HALF[1], MACH_HALF[0]] : MACH_HALF; obs.push({ x0: m.x - hw, x1: m.x + hw, z0: m.z - hd, z1: m.z + hd }); } return list; }
export const seatApproach = s => s.front ? [s.x + Math.sin(s.yaw) * 0.75, s.z + Math.cos(s.yaw) * 0.75] : [s.x - Math.sin(s.yaw) * 0.72, s.z - Math.cos(s.yaw) * 0.72];
// 쉬는 자리 (소파·안락의자): 앞에서 다가가 앉고, 공부는 못 함
const restSeat = (id, x, z, yaw, y) => ({ id, x, z, y, yaw, desk: null, rest: true, front: true, floor: 0 });

/* ================= 음료 (메뉴마다 다른 컵) ================= */
export function buildDrink(menuName, size = 'grande') {
  const m = MENU.find(x => x.name === menuName) || MENU[0];
  const sc = { tall: 0.85, grande: 1, venti: 1.15 }[size] || 1;
  const g = new THREE.Group(), L = (c, o) => new THREE.MeshLambertMaterial({ color: c, ...(o || {}) });
  const clear = L('#eaf6ff', { transparent: true, opacity: 0.42, depthWrite: false });
  if (m.style === 'iced' || m.style === 'frap') {
    const hh = 0.3 * sc;
    g.add(mk(new THREE.CylinderGeometry(0.095 * sc, 0.07 * sc, hh, 18), clear, 0, hh / 2, 0));
    if (m.bottom) g.add(mk(new THREE.CylinderGeometry(0.074 * sc, 0.068 * sc, hh * 0.28, 16), L(m.bottom), 0, hh * 0.14 + 0.005, 0));
    { const b0 = m.bottom ? hh * 0.28 : 0.005, lh = hh * (m.bottom ? 0.55 : 0.82); const lq = mk(new THREE.CylinderGeometry(0.088 * sc, 0.072 * sc, lh, 16), L(m.liquid), 0, b0 + lh / 2, 0); lq.userData.liq = { b0, lh }; g.add(lq); g.userData.liq = { b0, lh }; }
    if (m.top) { const tp = mk(new THREE.CylinderGeometry(0.09 * sc, 0.088 * sc, hh * 0.12, 16), L(m.top), 0, hh * 0.86, 0); tp.userData.float = hh * 0.86; g.add(tp); }
    if (m.style === 'iced') for (let i = 0; i < 4; i++) g.add(mkf(new THREE.BoxGeometry(0.05 * sc, 0.05 * sc, 0.05 * sc), L('#ffffff', { transparent: true, opacity: 0.7 }), Math.cos(i * 1.7) * 0.04 * sc, hh * (0.62 + (i % 2) * 0.16), Math.sin(i * 1.7) * 0.04 * sc, i, i * 0.7));
    if (m.style === 'frap') {
      const dome = mk(new THREE.SphereGeometry(0.095 * sc, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), clear, 0, hh, 0); g.add(dome);
      g.add(mk(new THREE.SphereGeometry(0.08 * sc, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), L('#fffaf0'), 0, hh, 0));
      if (m.chips) for (let i = 0; i < 7; i++) g.add(mk(new THREE.SphereGeometry(0.012 * sc, 6, 4), L(m.chips), Math.cos(i) * 0.04 * sc, hh + 0.05 * sc, Math.sin(i * 2) * 0.04 * sc));
      if (m.fish) { const f = new THREE.Group(); f.add(mk(new THREE.SphereGeometry(0.03, 10, 6), L('#9fc3e0'), 0, 0, 0, 0, 0, 0, [1.8, 0.7, 0.6])); f.add(mk(new THREE.ConeGeometry(0.02, 0.04, 6), L('#9fc3e0'), -0.06, 0, 0, 0, 0, Math.PI / 2)); f.position.set(0, hh + 0.09 * sc, 0); g.add(f); }
    } else {
      g.add(mk(new THREE.CylinderGeometry(0.098 * sc, 0.098 * sc, 0.012, 18), clear, 0, hh + 0.004, 0));
    }
    if (m.drizzle) for (let i = 0; i < 3; i++) g.add(mk(new THREE.TorusGeometry(0.03 + i * 0.02, 0.006, 4, 14), L(m.drizzle), 0, hh * 0.93, 0, Math.PI / 2));
    g.add(mk(new THREE.CylinderGeometry(0.008, 0.008, hh * 0.9, 6), L(m.style === 'frap' ? '#5cc96b' : '#2e7d4f'), 0.03 * sc, hh * 0.95, 0, 0, 0, 0.12));
  } else if (m.style === 'hot') {
    const hh = 0.27 * sc;
    g.add(mk(new THREE.CylinderGeometry(0.09 * sc, 0.068 * sc, hh, 18), L('#ffffff'), 0, hh / 2, 0));
    g.add(mk(new THREE.CylinderGeometry(0.087 * sc, 0.08 * sc, hh * 0.36, 18), L('#c98b55'), 0, hh * 0.5, 0));   // 슬리브
    g.add(mk(new THREE.CylinderGeometry(0.094 * sc, 0.094 * sc, 0.03, 18), L('#ffffff'), 0, hh + 0.01, 0));
    g.add(mk(new THREE.CylinderGeometry(0.06 * sc, 0.08 * sc, 0.03, 18), L('#f4f0ea'), 0, hh + 0.035, 0));
    g.add(mk(new THREE.CircleGeometry(0.03 * sc, 14), L('#7a4a2a'), 0, hh * 0.46, 0.085 * sc)); for (let i = 0; i < 4; i++) g.add(mk(new THREE.CircleGeometry(0.013 * sc, 10), L('#7a4a2a'), (i - 1.5) * 0.022 * sc, hh * 0.46 + 0.035 * sc - Math.abs(i - 1.5) * 0.008 * sc, 0.086 * sc));   // 발바닥 로고
  } else { // tea: 머그
    const hh = 0.2 * sc;
    g.add(mk(new THREE.CylinderGeometry(0.1 * sc, 0.09 * sc, hh, 18), L('#ffffff'), 0, hh / 2, 0));
    { const t = mk(new THREE.CylinderGeometry(0.088 * sc, 0.088 * sc, 0.01, 18), L(m.liquid), 0, hh * 0.92, 0); t.userData.float = hh * 0.92; g.add(t); g.userData.liq = { b0: hh * 0.08, lh: hh * 0.84 }; }
    g.add(mk(new THREE.TorusGeometry(0.05 * sc, 0.014 * sc, 6, 14), L('#ffffff'), 0.11 * sc, hh * 0.5, 0, 0, 0, 0));
    g.add(mk(new THREE.BoxGeometry(0.035, 0.045, 0.004), L('#ffcf3a'), -0.07 * sc, hh * 0.35, 0.09 * sc));     // 티백 꼬리표
  }
  g.userData.straw = m.style === 'iced' || m.style === 'frap';
  g.add(mk(new THREE.CircleGeometry(0.13 * sc, 16), blobMat(0.2), 0, 0.003, 0, -Math.PI / 2));
  return g;
}
function mkf(...a) { const m = mk(...a); m.userData.float = m.position.y; return m; }
// 음료를 마신 만큼 내용물 높이를 줄임 (f: 1=가득, 0=빈 컵)
export function setDrinkLevel(g, f) {
  const L = g.userData.liq; if (!L) return; f = Math.max(0.04, Math.min(1, f));
  // 컵(그룹 전체)은 그대로, 안의 음료만 줄어듦
  g.traverse(o => { if (o === g) return; if (o.userData.liq) { o.scale.y = f; o.position.y = L.b0 + L.lh * f / 2; }
    else if (o.userData.float != null) { const top = L.b0 + L.lh; o.position.y = o.userData.float - (top - (L.b0 + L.lh * f)); o.visible = o.position.y > L.b0 - 0.005; } });
}
function mk(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, s = null) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); if (s) m.scale.set(...s); return m; }

/* ---------- 메뉴판용 음료 사진 (실제 나오는 3D 컵을 찍어서 붙임) ---------- */
let _snaps = null;
export function drinkSnapshots() {
  if (_snaps) return _snaps;
  _snaps = {};
  try {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(192, 192); r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace; r.setClearColor(0x000000, 0);
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 2.4)); const dl = new THREE.DirectionalLight(0xffffff, 1.4); dl.position.set(1, 2, 2); sc.add(dl);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 10); cam.position.set(0, 0.33, 0.95); cam.lookAt(0, 0.19, 0);
    for (const m of MENU) {
      const d = buildDrink(m.name, 'venti'); d.rotation.y = -0.4; sc.add(d); r.render(sc, cam);
      const c = document.createElement('canvas'); c.width = c.height = 192; c.getContext('2d').drawImage(r.domElement, 0, 0); _snaps[m.name] = c; sc.remove(d);
    }
    r.dispose(); r.forceContextLoss && r.forceContextLoss();
  } catch (e) { console.warn(e); }
  return _snaps;
}
const menuBoardPics = (title, items, accent) => TM('menuP' + title, 768, 576, (x, w, h) => {
  x.fillStyle = '#20302a'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(255,255,255,${rnd() * 0.04})`; x.fillRect(rnd() * w, rnd() * h, 3, 1); }
  x.strokeStyle = '#c9a46a'; x.lineWidth = 14; x.strokeRect(7, 7, w - 14, h - 14);
  x.fillStyle = accent; x.font = '900 52px system-ui,sans-serif'; x.textAlign = 'center'; x.fillText(title, w / 2, 70);
  const snaps = drinkSnapshots(), n = items.length, cols = Math.min(3, n), rows = Math.ceil(n / cols), cw = (w - 60) / cols, ch = (h - 110) / rows;
  items.forEach((name, i) => {
    const cx = 30 + (i % cols) * cw + cw / 2, cy = 100 + Math.floor(i / cols) * ch;
    x.fillStyle = 'rgba(255,255,255,.07)'; x.beginPath(); x.ellipse(cx, cy + ch * 0.62, cw * 0.32, 12, 0, 0, 7); x.fill();
    const s = Math.min(ch - 50, cw - 20, 170); if (snaps[name]) x.drawImage(snaps[name], cx - s / 2, cy, s, s);
    x.fillStyle = '#fffbe8'; x.font = `800 ${name.length > 7 ? 25 : 29}px system-ui,sans-serif`; x.fillText(name, cx, cy + ch - 14);
  });
}, {}, {});

/* ---------- 직원 고양이 앞치마 ---------- */
function apron() {
  const g = new THREE.Group(), gr = new THREE.MeshToonMaterial({ color: 0x1f6b4a });
  const sh = new THREE.Shape(); sh.moveTo(-0.34, 0); sh.lineTo(0.34, 0); sh.lineTo(0.4, -0.62); sh.quadraticCurveTo(0, -0.72, -0.4, -0.62); sh.lineTo(-0.34, 0);
  const a = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false }), gr); a.position.set(0, 0.86, 0.47); a.rotation.x = -0.22; g.add(a);
  const pm = new THREE.MeshBasicMaterial({ color: 0xfff7e6 }); const pad = new THREE.Mesh(new THREE.CircleGeometry(0.045, 16), pm); pad.position.set(0, 0.6, 0.535); pad.rotation.x = -0.22; g.add(pad); for (let i = 0; i < 4; i++) { const tt = new THREE.Mesh(new THREE.CircleGeometry(0.018, 10), pm); tt.position.set((i - 1.5) * 0.03, 0.66 - Math.abs(i - 1.5) * 0.012, 0.537); tt.rotation.x = -0.22; g.add(tt); }
  return g;
}

/* ---------- LP 플레이어 (턴테이블): 재생하면 판이 돌고 톤암이 올라감 ---------- */
function lpPlayer(scene, x, z, ry, cab = '#5a3a24') {
  const lp = new THREE.Group(); lp.userData.lp = true;
  lp.add(mk(new THREE.BoxGeometry(1.2, 0.8, 0.62), M(cab), 0, 0.4, 0));
  for (let i = 0; i < 6; i++) lp.add(mk(new THREE.BoxGeometry(0.03, 0.34, 0.3), M(['#e85a4f', '#5b8fd9', '#ffd25a', '#a6e3c4', '#2b2b30', '#ff8fae'][i]), -0.42 + i * 0.07, 0.4, 0.05, 0, 0, (i % 3 - 1) * 0.05));   // 판 꽂이
  lp.add(mk(new THREE.BoxGeometry(1.0, 0.1, 0.56), M('#c9a46a'), 0, 0.85, 0));
  lp.add(mk(new THREE.CylinderGeometry(0.27, 0.27, 0.025, 28), M('#3a3a40'), -0.12, 0.915, 0));
  const disc = new THREE.Group(); disc.position.set(-0.12, 0.935, 0);
  disc.add(mk(new THREE.CylinderGeometry(0.25, 0.25, 0.012, 32), M('#151518'), 0, 0, 0));
  for (const r of [0.2, 0.15]) disc.add(mk(new THREE.TorusGeometry(r, 0.003, 3, 32), M('#2e2e34'), 0, 0.007, 0, Math.PI / 2));
  disc.add(mk(new THREE.CylinderGeometry(0.08, 0.08, 0.014, 18), M('#ff8fae'), 0, 0.001, 0));
  disc.add(mk(new THREE.BoxGeometry(0.06, 0.016, 0.015), M('#fff7e6'), 0.03, 0.002, 0));   // 라벨 무늬(도는 게 보이게)
  lp.add(disc);
  const arm = new THREE.Group(); arm.position.set(0.3, 0.93, -0.18);
  arm.add(mk(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 12), M('#c9ced8'), 0, 0, 0));
  arm.add(mk(new THREE.BoxGeometry(0.025, 0.02, 0.36), M('#c9ced8'), 0, 0.03, 0.17));
  arm.add(mk(new THREE.BoxGeometry(0.05, 0.03, 0.07), M('#2b2b30'), 0, 0.02, 0.36));
  lp.add(arm);
  lp.add(mk(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 8), M('#5cc96b'), 0.4, 0.91, 0.2));   // 불빛
  const sign = plane(lp, 0.62, 0.18, signTex('LP · 음악', cab, '#fff7e6', 256, 80, 40), 0, 0.62, 0.32, 0, 0);
  lp.position.set(x, 0, z); lp.rotation.y = ry; lp.traverse(o => o.userData.lp = true); scene.add(lp);
  const spot = [x + Math.sin(ry) * 0.95, z + Math.cos(ry) * 0.95];
  return { lp, disc, arm, spot };
}
export function tickLP(W, dt, playing) {
  if (!W.disc) return;
  if (playing) W.disc.rotation.y += dt * 3.5;
  const want = playing ? -0.55 : 0; W.arm.rotation.y += (want - W.arm.rotation.y) * Math.min(1, dt * 4);
}

/* =========================================================
   카페 (큰 프랜차이즈 카페 느낌): 20 × 14 m
   뒤: 카운터·에스프레소 바·메뉴판 / 오른쪽: 통창 / 왼쪽: 소파 라운지
   ========================================================= */
export function buildCafe(scene) {
  const W = 20, D = 14, H = 4.6, K = kit(scene);
  shell(scene, K, { W, D, H, floor: woodFloor('#b88457', 'rgba(70,40,18,.55)', 5, 4), wall: panel('#5a3a24', 10), wallUpper: M('#efe4d4'), wainscot: 1.1, ceil: '#3a2e28' });
  const obs = [], seats = [];
  // 오른쪽 벽 벽돌 + 통창
  plane(scene, D, H - 1.1, brick(4, 1.5), W / 2 - 0.01, 1.1 + (H - 1.1) / 2, 0, 0, -Math.PI / 2);
  for (const z of [-4.2, -0.6, 3.0]) windowOn(scene, K, { x: W / 2 - 0.02, z, y: 0.9, w: 3.0, h: 2.6, ry: -Math.PI / 2, frame: '#2b2b30' });
  // 천장: 노출 덕트 + 나무 루버
  for (let i = -4; i <= 4; i++) K.box(0.12, 0.12, D, '#5a3a24', i * 2.2, H - 0.08, 0);
  K.cyl(0.32, 0.32, W - 1, '#8a8f96', 0, H - 0.6, -2.5, 16, 0, Math.PI / 2);

  /* --- 카운터 (뒤쪽 왼편) --- */
  const cz = -4.4, cx0 = -9.2, cx1 = -1.0, cw = cx1 - cx0, cmx = (cx0 + cx1) / 2;
  K.box(cw, 0.95, 0.9, '#1f4d3a', cmx, 0.475, cz);                       // 초록 앞판
  for (let i = 0; i < 10; i++) K.box(0.05, 0.8, 0.02, '#2a5f48', cx0 + 0.4 + i * cw / 10, 0.45, cz + 0.46);
  K.box(cw + 0.1, 0.07, 1.05, '#d9c3a3', cmx, 0.985, cz);                 // 상판
  obs.push({ x0: cx0, x1: cx1, z0: cz - 0.5, z1: cz + 0.55 });
  // 쇼케이스 (빵)
  const sx = -2.4;
  K.box(1.9, 0.08, 0.86, '#2b2b30', sx, 1.06, cz + 0.02);
  const gl = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.62, 0.82), new THREE.MeshLambertMaterial({ color: '#dff0ff', transparent: true, opacity: 0.28, depthWrite: false })); gl.position.set(sx, 1.41, cz + 0.02); scene.add(gl);
  K.box(1.8, 0.03, 0.78, '#f4efe6', sx, 1.3, cz + 0.02);
  const pastry = ['#d9a05b', '#c27a3a', '#f2d38a', '#8a4a2a', '#ffb3c6', '#e8c07a'];
  for (let i = 0; i < 12; i++) K.sph(0.08, pastry[i % 6], sx - 0.75 + (i % 6) * 0.3, i < 6 ? 1.14 : 1.36, cz + (i < 6 ? -0.1 : 0.12), 1.3, 0.7, 1);
  // 포스기 · 팁 통 · 컵 탑
  K.box(0.36, 0.26, 0.3, '#2b2b30', -5.2, 1.15, cz + 0.12, 0.3); K.box(0.32, 0.2, 0.02, '#9fd3ff', -5.2, 1.2, cz + 0.27, 0.3, -0.3);
  K.cyl(0.08, 0.08, 0.2, '#ffffff', -4.6, 1.12, cz + 0.25, 12);
  for (let i = 0; i < 3; i++) K.cyl(0.07, 0.055, 0.5, '#ffffff', -7.6 + i * 0.22, 1.27, cz - 0.15, 12);
  // 픽업 사인
  plane(scene, 1.2, 0.34, signTex('PICK UP', '#1f4d3a', '#fff7e6'), -1.3, 2.0, cz + 0.4, 0, 0).position.set(-1.6, 1.9, cz);
  K.box(1.24, 0.38, 0.04, '#2b2b30', -1.6, 1.9, cz - 0.03);
  // 뒤쪽 바: 에스프레소 머신 · 그라인더 · 선반
  const bz = -D / 2 + 0.45;
  K.box(cw, 0.95, 0.8, '#3a2a1e', cmx, 0.475, bz); K.box(cw, 0.06, 0.85, '#d9c3a3', cmx, 0.98, bz);
  for (const ex of [-7.6, -4.4]) {
    K.box(1.3, 0.62, 0.55, '#c9ced8', ex, 1.32, bz + 0.05); K.box(1.32, 0.1, 0.57, '#2b2b30', ex, 1.66, bz + 0.05);
    for (const gx of [-0.35, 0, 0.35]) { K.cyl(0.07, 0.07, 0.12, '#8a8f96', ex + gx, 1.08, bz + 0.33, 10); K.box(0.04, 0.04, 0.2, '#2b2b30', ex + gx, 1.06, bz + 0.44); }
    K.cyl(0.08, 0.08, 0.1, '#ffffff', ex - 0.3, 0.98 + 0.05, bz + 0.36, 10);
  }
  for (const gx of [-6.0, -2.9]) { K.box(0.3, 0.5, 0.3, '#2b2b30', gx, 1.26, bz); K.cyl(0.12, 0.08, 0.26, '#dfe6ee', gx, 1.64, bz, 10); }
  for (const yy of [1.3, 1.58]) { K.box(cw, 0.05, 0.3, '#6b4a2e', cmx, yy, -D / 2 + 0.17); for (let i = 0; i < 16; i++) K.cyl(0.07, 0.06, 0.18, ['#ffffff', '#1f4d3a', '#d9c3a3'][i % 3], cx0 + 0.4 + i * 0.5, yy + 0.12, -D / 2 + 0.17, 10); }
  // 메뉴판 3장 (메뉴 이름)
  const cats = [['COFFEE', MENU.filter(m => m.cat === '커피').map(m => m.name)], ['NON-COFFEE · TEA', MENU.filter(m => m.cat === '논커피' || m.cat === '티').map(m => m.name)], ['FRAPPUCCINO', MENU.filter(m => m.cat === '프라푸치노' || m.cat === '시그니처').map(m => m.name)]];
  cats.forEach(([title, items], i) => { const x = -7.6 + i * 2.75; K.box(2.62, 2.0, 0.06, '#5a3a24', x, 2.85, -D / 2 + 0.06); plane(scene, 2.5, 1.88, menuBoardPics(title, items, ['#ffcf6b', '#a6e3c4', '#ffb3c6'][i]), x, 2.85, -D / 2 + 0.1, 0, 0); });
  // 직원 고양이 (초록 앞치마 + 나비넥타이)
  const staff = new Cat('black'); staff.setScale(CAT_SCALE); staff.equip(['bow_tie']); staff.inner.add(apron());
  staff.root.position.set(-6.0, 0.45, cz - 0.85); K.box(cw, 0.45, 1.0, '#4a3628', cmx, 0.225, cz - 0.95); scene.add(staff.root);
  staff.root.traverse(o => { if (o.isMesh) o.userData.staffPart = true; }); staff.root.userData.staff = true;
  // 카운터 위 펜던트 조명
  for (let i = 0; i < 4; i++) pendant(scene, K, -8 + i * 2.2, H, cz + 0.1, 1.2, '#1f4d3a');
  /* --- 가운데: 원목 단체 테이블 --- */
  const tx = -0.6, tz = 0.4, tw = 6.4, td = 1.3;
  K.box(tw, 0.08, td, '#c99a64', tx, DESK_Y - 0.04, tz); K.box(tw - 0.4, 0.06, td - 0.3, '#9a6b3e', tx, DESK_Y - 0.12, tz);
  for (const lx of [-tw / 2 + 0.3, tw / 2 - 0.3]) { K.box(0.1, DESK_Y - 0.1, td - 0.2, '#2b2b30', tx + lx, (DESK_Y - 0.1) / 2, tz); }
  K.shadow(tx, tz, tw + 1, td + 1.2, 0.011, 0.25);
  obs.push({ x0: tx - tw / 2, x1: tx + tw / 2, z0: tz - td / 2, z1: tz + td / 2 });
  for (let i = 0; i < 4; i++) {
    const x = tx - 2.25 + i * 1.5;
    for (const side of [-1, 1]) { const z = tz + side * (td / 2 + 0.3), yaw = side < 0 ? 0 : Math.PI; chair(K, x, z, yaw, '#7a5236', '#2b2b30'); seats.push(seatAt('c' + seats.length, x, z, yaw)); obs.push({ x, z, r: 0.26 }); }
  }
  for (let i = 0; i < 3; i++) pendant(scene, K, tx - 2 + i * 2, H, tz, 1.6, '#c9a46a');
  // 꽃병
  /* --- 창가: 2인 테이블 4개 --- */
  for (const z of [-4.6, -2.0, 0.6, 3.2]) {
    const x = 7.6;
    K.box(0.95, 0.06, 0.95, '#e9dccb', x, DESK_Y - 0.03, z); K.cyl(0.05, 0.05, DESK_Y - 0.06, '#2b2b30', x, (DESK_Y - 0.06) / 2, z, 8); K.cyl(0.3, 0.32, 0.03, '#2b2b30', x, 0.015, z, 16);
    K.shadow(x, z, 1.6, 1.6, 0.011, 0.22); obs.push({ x0: x - 0.48, x1: x + 0.48, z0: z - 0.48, z1: z + 0.48 });
    for (const side of [-1, 1]) { const sx2 = x + side * 0.78, yaw = side < 0 ? Math.PI / 2 : -Math.PI / 2; chair(K, sx2, z, yaw, '#d9a273', '#5a3d26'); seats.push(seatAt('c' + seats.length, sx2, z, yaw)); obs.push({ x: sx2, z, r: 0.26 }); }
  }
  /* --- 앞쪽: 원형 2인 테이블 --- */
  for (const [x, z] of [[2.2, 3.6], [4.6, 4.4], [-3.4, 3.8]]) {
    K.cyl(0.5, 0.5, 0.05, '#f2ece2', x, DESK_Y - 0.025, z, 24); K.cyl(0.05, 0.05, DESK_Y - 0.05, '#2b2b30', x, (DESK_Y - 0.05) / 2, z, 8); K.cyl(0.28, 0.3, 0.03, '#2b2b30', x, 0.015, z, 16);
    K.shadow(x, z, 1.4, 1.4, 0.011, 0.22); obs.push({ x, z, r: 0.5 });
    for (const side of [-1, 1]) { const z2 = z + side * 0.82, yaw = side < 0 ? 0 : Math.PI; chair(K, x, z2, yaw, '#c97a5a', '#5a3d26'); seats.push(seatAt('c' + seats.length, x, z2, yaw)); obs.push({ x, z: z2, r: 0.26 }); }
  }
  /* --- 왼쪽 앞: 소파 라운지 --- */
  const lx = -7.4, lz = 2.8;
  K.box(4.6, 0.02, 3.6, M('#c96b4a'), lx, 0.01, lz);                                                   // 러그
  K.box(3.4, 0.42, 0.9, '#7a8a6a', lx, 0.21, lz - 1.2); K.box(3.4, 0.6, 0.28, '#6a7a5a', lx, 0.6, lz - 1.55); for (const s of [-1, 1]) K.box(0.28, 0.6, 0.9, '#6a7a5a', lx + s * 1.66, 0.35, lz - 1.2);
  for (let i = 0; i < 3; i++) K.box(1.0, 0.14, 0.75, '#8a9a7a', lx - 1.1 + i * 1.1, 0.48, lz - 1.15);
  K.box(0.36, 0.3, 0.1, '#ffcf6b', lx - 0.9, 0.7, lz - 1.35, 0.2, -0.2); K.box(0.36, 0.3, 0.1, '#ff8fb3', lx + 1.0, 0.7, lz - 1.35, -0.2, -0.2);
  for (const s of [-1, 1]) { const ax = lx + s * 1.6, az = lz + 0.8; K.box(0.9, 0.4, 0.85, '#c98b55', ax, 0.2, az); K.box(0.9, 0.55, 0.22, '#b07a48', ax, 0.62, az + 0.33); K.box(0.2, 0.55, 0.85, '#b07a48', ax - 0.4, 0.35, az); K.box(0.2, 0.55, 0.85, '#b07a48', ax + 0.4, 0.35, az); }
  K.cyl(0.5, 0.5, 0.06, '#6b4a2e', lx, 0.42, lz - 0.1, 24); K.cyl(0.06, 0.06, 0.4, '#2b2b30', lx, 0.2, lz - 0.1, 8);
  K.box(0.3, 0.04, 0.22, '#ffffff', lx + 0.12, 0.47, lz - 0.15, 0.4); K.cyl(0.06, 0.05, 0.12, '#ffffff', lx - 0.2, 0.51, lz - 0.05, 10);
  obs.push({ x0: lx - 1.85, x1: lx + 1.85, z0: lz - 1.75, z1: lz - 0.72 }, { x: lx, z: lz - 0.1, r: 0.55 });
  for (const s of [-1, 1]) obs.push({ x0: lx + s * 1.6 - 0.5, x1: lx + s * 1.6 + 0.5, z0: lz + 0.4, z1: lz + 1.25 });
  for (let i = 0; i < 3; i++) seats.push(restSeat('cr' + i, lx - 1.1 + i * 1.1, lz - 1.12, 0, 0.55));
  for (const s of [-1, 1]) seats.push(restSeat('ca' + s, lx + s * 1.6, lz + 0.74, Math.PI, 0.42));
  plantPot(K, -9.3, 1.2, 1.1); obs.push({ x: -9.3, z: 1.2, r: 0.5 });
  // 스탠드 조명
  K.cyl(0.02, 0.02, 1.6, '#2b2b30', lx + 2.3, 0.8, lz - 1.6, 6); K.cyl(0.18, 0.26, 0.3, '#fff1d6', lx + 2.3, 1.7, lz - 1.6, 14);
  /* --- 뒤쪽 오른편: 원두 선반 · 액자 · 조미료 바 --- */
  for (let i = 0; i < 3; i++) frameArt(K, scene, i, 1.8 + i * 1.6, 2.6, -D / 2 + 0.04, 0);
  K.box(3.2, 2.0, 0.45, '#6b4a2e', 7.0, 1.0, -D / 2 + 0.25); for (const yy of [0.55, 1.05, 1.55]) { K.box(3.1, 0.04, 0.42, '#8a6040', 7.0, yy, -D / 2 + 0.27); for (let i = 0; i < 7; i++) K.box(0.28, 0.36, 0.16, ['#3a2a1e', '#c9a46a', '#1f4d3a'][i % 3], 5.75 + i * 0.42, yy + 0.2, -D / 2 + 0.3); }
  obs.push({ x0: 5.3, x1: 8.7, z0: -D / 2, z1: -D / 2 + 0.6 });
  K.box(1.8, 0.95, 0.6, '#2b2b30', 3.4, 0.475, -D / 2 + 0.35); K.box(1.85, 0.05, 0.64, '#d9c3a3', 3.4, 0.97, -D / 2 + 0.35);
  for (let i = 0; i < 5; i++) K.cyl(0.05, 0.05, 0.18, ['#ffffff', '#c9a46a', '#8a8f96'][i % 3], 2.8 + i * 0.3, 1.08, -D / 2 + 0.35, 8);
  obs.push({ x0: 2.4, x1: 4.4, z0: -D / 2, z1: -D / 2 + 0.7 });
  // 화분
  tallPlant(K, 9.2, -6.2); tallPlant(K, -9.3, -0.4); plantPot(K, 9.2, 5.8, 1.1); plantPot(K, -0.6, -1.6 + 0.0, 0.7); plantPot(K, 0.4, -6.3, 0.9);
  obs.push({ x: 9.2, z: -6.2, r: 0.4 }, { x: -9.3, z: -0.4, r: 0.4 }, { x: 9.2, z: 5.8, r: 0.4 }, { x: -0.6, z: -1.6, r: 0.3 }, { x: 0.4, z: -6.3, r: 0.35 });
  // 벽 시계 · 와이파이 안내
  clock(K, scene, -9.95, 3.2, -3.5, Math.PI / 2);
  plane(scene, 1.4, 0.4, signTex('Wi-Fi  yaong-cafe', '#efe4d4', '#5a3a24', 512, 128, 50), -9.97, 2.3, 0.6, 0, Math.PI / 2);
  K.done();
  addLights(scene, '#ffe3bf', [[-5, 3.6, -3], [2, 3.6, 0.5], [7, 3.6, -1], [-6, 3.4, 3], [3, 3.4, 4]]);
  const machines = machineSpots(obs, [{ id: 'r_pen', x: -9.55, z: 4.5, ry: Math.PI / 2 }, { id: 'r_book', x: -9.55, z: 5.35, ry: Math.PI / 2 }, { id: 'r_sleeve', x: -9.55, z: 6.2, ry: Math.PI / 2 }]);
  return { machines, seats, nav: makeNav([-W / 2 + 0.4, W / 2 - 0.4, -4.4 + 0.6, D / 2 - 0.4], obs), bounds: [-W / 2 + 0.5, W / 2 - 0.5, -3.6, D / 2 - 0.5], spawn: [0.6, 2.5], staff,
    box: { x0: -W / 2 + 0.3, x1: W / 2 - 0.3, y0: 0.8, y1: H - 0.35, z0: -D / 2 + 0.3, z1: D / 2 - 0.25 }, cam: [2.5, 4.1, 6.6], camTarget: [-1.0, 0.4, -1.6], bg: '#3a2e28' };
}
function pendant(scene, K, x, H, z, drop, shade) {
  K.cyl(0.008, 0.008, drop, '#2b2b30', x, H - drop / 2, z, 4);
  K.cyl(0.08, 0.26, 0.24, shade, x, H - drop - 0.1, z, 16);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff3c9' })); bulb.position.set(x, H - drop - 0.2, z); scene.add(bulb);
}
function clock(K, scene, x, y, z, ry, k = 1) {
  K.cyl(0.36 * k, 0.36 * k, 0.06, '#2b2b30', x, y, z, 24, Math.PI / 2, ry === 0 ? 0 : Math.PI / 2);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.32 * k, 24), new THREE.MeshLambertMaterial({ map: canvasTex('clock', 128, 128, (c, w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2b2b30'; c.lineWidth = 4; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; c.beginPath(); c.moveTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); c.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58); c.stroke(); } c.lineWidth = 6; c.beginPath(); c.moveTo(64, 64); c.lineTo(64, 28); c.stroke(); c.lineWidth = 4; c.beginPath(); c.moveTo(64, 64); c.lineTo(94, 72); c.stroke(); }) }));
  face.position.set(x + Math.sin(ry) * 0.035, y, z + Math.cos(ry) * 0.035); face.rotation.y = ry; scene.add(face);
}
let _lights = [];
function addLights(scene, color, pts) { _lights = []; for (const [x, y, z] of pts) { const l = new THREE.PointLight(color, 6, 9, 1.6); l.position.set(x, y, z); scene.add(l); _lights.push(l); } }
export const roomLights = () => _lights;

/* =========================================================
   도서관 (2층 열람실): 22 × 16 m, 층고 6.6 m
   ========================================================= */
export function buildLibrary(scene) {
  const W = 22, D = 16, H = 6.6, UP = 2.8, K = kit(scene);
  const deckZ = -D / 2 + 3.8;   // 2층 바닥 앞 끝 (z = -4.2)
  shell(scene, K, { W, D, H, floor: carpet('#6a3a3a', '255,220,180', 4, 3, 'plain'), wall: panel('#6b4a2e', 12), wallUpper: M('#efe2cc'), wainscot: 1.4, ceil: '#e8dcc8' });
  const obs = [], seats = [];
  // 벽: 높은 아치 창 (오른쪽 벽, 1·2층)
  for (const z of [-0.4, 4.2]) windowOn(scene, K, { x: W / 2 - 0.02, z, y: 1.4, w: 2.0, h: 3.6, ry: -Math.PI / 2, frame: '#f4ece0', view: 'day' });
  // 2층 오른쪽 벽: 창문 대신 책장
  K.box(0.4, 2.6, 3.4, '#6b4a2e', W / 2 - 0.2, UP + 1.3, -6.05); plane(scene, 3.2, 2.4, spines(5, 1.4, 1), W / 2 - 0.41, UP + 1.3, -6.05, 0, -Math.PI / 2);
  K.box(0.46, 0.08, 3.5, '#5a3a24', W / 2 - 0.23, UP + 2.62, -6.05);
  // 왼쪽 벽: 벽 전체 책장 (1·2층)
  for (const y of [1.35, UP + 1.45]) { K.box(0.5, 2.6, D - 0.4, '#6b4a2e', -W / 2 + 0.26, y, 0); plane(scene, D - 0.8, 2.4, spines(y > 2 ? 2 : 1, 4, 1), -W / 2 + 0.52, y, 0, 0, Math.PI / 2); }
  obs.push({ x0: -W / 2, x1: -W / 2 + 0.6, z0: -D / 2, z1: D / 2 });
  // 2층 데크
  K.box(W - 0.6, 0.3, D / 2 + deckZ, '#7a5236', 0, UP - 0.15, (-D / 2 + deckZ) / 2);
  plane(scene, W - 0.6, D / 2 + deckZ, carpet('#3f5d4a', '220,240,200', 5, 1, 'tile'), 0, UP + 0.005, (-D / 2 + deckZ) / 2, -Math.PI / 2).userData.floor = true;
  K.box(W - 0.6, 0.18, 0.12, '#5a3a24', 0, UP - 0.36, deckZ);
  for (const x of [-7.5, -2.5, 2.5]) { K.cyl(0.18, 0.2, UP - 0.3, '#e9dccb', x, (UP - 0.3) / 2, deckZ - 0.3, 14); obs.push({ x, z: deckZ - 0.3, r: 0.25 }); }
  // 2층 난간 (기둥 + 손잡이)
  for (let x = -W / 2 + 0.5; x < 7.6; x += 0.32) K.cyl(0.025, 0.025, 0.9, '#f4ece0', x, UP + 0.45, deckZ - 0.05, 6);
  K.box(7.6 + W / 2 - 0.5, 0.08, 0.12, '#6b4a2e', (7.6 - W / 2 + 0.5) / 2, UP + 0.92, deckZ - 0.05);
  // 1층 데크 아래: 책장 줄
  K.box(W - 2, 2.4, 0.5, '#6b4a2e', 0, 1.2, -D / 2 + 0.3); plane(scene, W - 2.4, 2.2, spines(3, 6, 1), 0, 1.2, -D / 2 + 0.56, 0, 0);
  // 2층 정면(뒷벽): 아치 창 4개 + 창가 쿠션 벤치
  for (const x of [-7.5, -2.5, 2.5, 7.5]) archWindow(scene, K, x, UP + 0.75, -D / 2 + 0.03, 1.9, 2.0);
  // 계단 (오른쪽, 앞 → 뒤로 올라감)
  const stX = 8.6, stW = 1.6, stZ0 = 1.6, stZ1 = deckZ, steps = 14;
  for (let i = 0; i < steps; i++) { const z = stZ0 - (i + 0.5) * (stZ0 - stZ1) / steps, y = (i + 1) * UP / steps; K.box(stW, 0.08, (stZ0 - stZ1) / steps + 0.02, '#8a6040', stX, y - 0.04, z); K.box(stW, y - 0.08, 0.04, '#6b4a2e', stX, (y - 0.08) / 2, z + (stZ0 - stZ1) / steps / 2); }
  for (const s of [-1, 1]) { const rx = stX + s * stW / 2; for (let i = 0; i <= steps; i += 2) { const z = stZ0 - i * (stZ0 - stZ1) / steps, y = i * UP / steps; K.cyl(0.025, 0.025, 0.9, '#f4ece0', rx, y + 0.45, z, 6); }
    const len = Math.hypot(stZ0 - stZ1, UP); K.box(0.08, 0.08, len, '#6b4a2e', rx, UP / 2 + 0.92, (stZ0 + stZ1) / 2, 0, Math.atan2(UP, stZ0 - stZ1)); }
  obs.push({ x0: stX - stW / 2 - 0.1, x1: stX + stW / 2 + 0.1, z0: stZ1, z1: stZ0 - 0.3 });
  const heightAt = (x, z) => {
    if (x > stX - stW / 2 - 0.05 && x < stX + stW / 2 + 0.05 && z <= stZ0 && z >= stZ1) return (stZ0 - z) / (stZ0 - stZ1) * UP;
    if (z < deckZ) return UP;
    return 0;
  };
  // 1층 열람 테이블 2줄 (초록 스탠드)
  for (const tz of [-1.4, 2.4]) {
    const tx = -0.8, tw = 7.6, td = 1.4;
    K.box(tw, 0.08, td, '#9a6b3e', tx, DESK_Y - 0.04, tz); K.box(tw - 0.2, 0.02, td - 0.2, '#3f6b4f', tx, DESK_Y + 0.005, tz);
    for (const lx of [-tw / 2 + 0.25, tw / 2 - 0.25]) K.box(0.14, DESK_Y - 0.08, td - 0.2, '#6b4a2e', tx + lx, (DESK_Y - 0.08) / 2, tz);
    K.shadow(tx, tz, tw + 1, td + 1.4, 0.011, 0.28); obs.push({ x0: tx - tw / 2, x1: tx + tw / 2, z0: tz - td / 2, z1: tz + td / 2 });
    for (let i = 0; i < 4; i++) {
      const x = tx - 2.85 + i * 1.9;
      bankerLamp(scene, K, x, DESK_Y, tz);
      for (const side of [-1, 1]) { const z = tz + side * (td / 2 + 0.3), yaw = side < 0 ? 0 : Math.PI; chair(K, x, z, yaw, '#8a5a3a', '#4a3020'); seats.push(seatAt('l' + seats.length, x, z, yaw)); obs.push({ x, z, r: 0.26 }); }
    }
  }
  // 1층 왼쪽: 서가 줄 (양면 책장 3개)
  for (const z of [-2.6, 0.4, 3.4]) { K.box(3.2, 2.2, 0.6, '#6b4a2e', -7.6, 1.1, z); plane(scene, 3.0, 2.0, spines(10 + z, 1.2, 1), -7.6, 1.1, z + 0.31, 0, 0); plane(scene, 3.0, 2.0, spines(20 + z, 1.2, 1), -7.6, 1.1, z - 0.31, 0, Math.PI); obs.push({ x0: -9.2, x1: -6.0, z0: z - 0.3, z1: z + 0.3 }); }
  // 2층 열람석 (난간을 보고 앉음)
  for (const x of [-7.2, -3.6, 0, 3.6]) {
    const dz = -D / 2 + 2.4;
    K.box(2.6, 0.07, 0.9, '#9a6b3e', x, UP + DESK_Y - 0.035, dz); for (const s of [-1, 1]) K.box(0.08, DESK_Y - 0.07, 0.8, '#6b4a2e', x + s * 1.2, UP + (DESK_Y - 0.07) / 2, dz);
    bankerLamp(scene, K, x, UP + DESK_Y, dz + 0.15);
    for (const dx of [-0.6, 0.6]) { const sx = x + dx, sz = dz - 0.75; chair(K, sx, sz, 0, '#8a5a3a', '#4a3020', 'wood', UP); seats.push(seatAt('l' + seats.length, sx, sz, 0, { floor: 1, lift: UP })); }
  }
  // 2층 의자는 높이를 올려 다시 그림 (chair 함수는 바닥 기준)
  // 대출 데스크 (앞 왼쪽)
  const librarian = librarianDesk(scene, K, obs);
  // 지구본 · 안락의자 · 화분 · 시계 · 샹들리에
  globe(scene, K, 0.4, 6.5); obs.push({ x: 0.4, z: 6.5, r: 0.45 });
  for (const [x, z] of [[-2.8, 6.4], [-1.2, 6.4]]) { K.box(0.9, 0.4, 0.85, '#8a2f33', x, 0.2, z); K.box(0.9, 0.6, 0.2, '#7a2328', x, 0.65, z + 0.34); for (const s of [-1, 1]) K.box(0.14, 0.5, 0.85, '#7a2328', x + s * 0.45, 0.3, z); obs.push({ x0: x - 0.55, x1: x + 0.55, z0: z - 0.42, z1: z + 0.45 }); seats.push(restSeat('la' + x, x, z - 0.04, Math.PI, 0.42)); }
  K.cyl(0.3, 0.3, 0.04, '#6b4a2e', -2.0, 0.5, 5.7, 18); K.cyl(0.04, 0.04, 0.48, '#4a3020', -2.0, 0.25, 5.7, 8); obs.push({ x: -2.0, z: 5.7, r: 0.32 });
  tallPlant(K, 10.2, 6.6); tallPlant(K, -5.4, 7.4); plantPot(K, 6.6, UP > 0 ? -6.6 : 0, 1);
  obs.push({ x: 10.2, z: 6.6, r: 0.4 }, { x: -5.4, z: 7.4, r: 0.4 });
  clock(K, scene, 0, UP + 3.3, -D / 2 + 0.6, 0);
  for (const cx of [-3, 3]) chandelier(scene, K, cx, H, 1.6);
  plane(scene, 2.4, 0.5, signTex('조용히 · 쉿!', '#f4ece0', '#6b4a2e', 512, 128, 64), 0, 2.15, deckZ + 0.08, 0, 0);
  const LPl = lpPlayer(scene, 6.4, 5.9, Math.PI); obs.push({ x: 6.4, z: 5.9, r: 0.75 });
  K.done();
  addLights(scene, '#ffe9c4', [[-4, 2.4, -1], [3, 2.4, -1], [-4, 2.4, 3], [3, 2.4, 3], [-3, UP + 2.4, -6], [4, UP + 2.4, -6]]);
  const machines = machineSpots(obs, [{ id: 'r_pen', x: 10.5, z: 2.0, ry: -Math.PI / 2 }, { id: 'r_book', x: 10.5, z: 2.85, ry: -Math.PI / 2 }]);
  const navL = makeNav([-W / 2 + 0.6, W / 2 - 0.5, deckZ + 0.4, D / 2 - 0.4], obs);
  const onRamp = (x, z) => x > stX - stW / 2 + 0.15 && x < stX + stW / 2 - 0.15 && z <= stZ0 + 0.3 && z >= stZ1 - 0.3;
  // 조이스틱으로 걸을 수 있는 곳: 1층 바닥 · 계단 · 2층 데크
  const walkable = (x, z, y) => {
    if (onRamp(x, z)) return true;
    if (y > 1.2) return z < deckZ - 0.15 && z > -D / 2 + 0.9 && x > -W / 2 + 0.9 && x < W / 2 - 0.6 && !(z > -D / 2 + 1.95 && z < -D / 2 + 2.9 && Math.abs(((x + 7.2) % 3.6 + 3.6) % 3.6 - 1.8) > 0.4 && x < 4.9 && x > -8.6);
    return z > deckZ + 0.35 && navL.free(x, z);
  };
  return { machines, seats, nav: navL, walkable, heightAt, staff: librarian, staffKind: 'librarian', lp: LPl.lp, disc: LPl.disc, arm: LPl.arm, lpSpot: LPl.spot, upperZ: deckZ, stairs: { bottom: [stX, stZ0 + 0.4], top: [stX, stZ1 - 0.5] },
    bounds: [-W / 2 + 0.7, W / 2 - 0.6, -D / 2 + 1.2, D / 2 - 0.5], spawn: [3.4, 3.6],
    box: { x0: -W / 2 + 0.3, x1: W / 2 - 0.3, y0: 1.0, y1: H - 0.4, z0: -D / 2 + 0.4, z1: D / 2 - 0.25 }, cam: [3.0, 5.9, 7.6], camTarget: [-0.8, 1.2, -2.0], bg: '#e8dcc8' };
}
// 아치 창 (뒷벽, 방 안쪽 +z를 봄): 사각 창 + 반원 윗부분 + 창살 + 창턱
function archWindow(scene, K, x, y, z, w, h) {
  const r = w / 2, fr = '#f4ece0', fm = new THREE.MeshLambertMaterial({ color: fr });
  plane(scene, w, h, skyMaterial(0), x, y + h / 2, z + 0.02, 0, 0);
  const top = new THREE.Mesh(new THREE.CircleGeometry(r, 32, 0, Math.PI), skyMaterial(0)); top.position.set(x, y + h, z + 0.02); scene.add(top);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 8, 40, Math.PI), fm); ring.position.set(x, y + h, z + 0.06); ring.scale.z = 1.6; scene.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(r * 0.45, 0.03, 6, 28, Math.PI), fm); ring2.position.set(x, y + h, z + 0.06); scene.add(ring2);
  for (const s of [-1, 1]) K.box(0.12, h, 0.16, fr, x + s * r, y + h / 2, z + 0.06);
  K.box(0.05, h + r * 0.45, 0.08, fr, x, y + (h + r * 0.45) / 2, z + 0.06);
  for (const k of [0.33, 0.66]) K.box(w, 0.04, 0.08, fr, x, y + h * k, z + 0.06);
  K.box(w, 0.06, 0.08, fr, x, y + h, z + 0.06);
  for (const a of [Math.PI / 4, Math.PI * 3 / 4]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, r * 0.55, 0.07), fm); const rr = r * 0.72; m.position.set(x + Math.cos(a) * rr, y + h + Math.sin(a) * rr, z + 0.06); m.rotation.z = a - Math.PI / 2; scene.add(m); }
  K.box(w + 0.36, 0.08, 0.34, '#d9c3a3', x, y - 0.04, z + 0.17);
  K.box(w + 0.2, 0.12, 0.12, fr, x, y - 0.14, z + 0.06);
  // 커튼 묶음 양옆
  for (const s of [-1, 1]) { K.box(0.22, h + r * 0.6, 0.1, '#7a2328', x + s * (r + 0.24), y + (h + r * 0.6) / 2 - 0.05, z + 0.14); K.cyl(0.13, 0.13, 0.08, '#c9a227', x + s * (r + 0.24), y + h * 0.45, z + 0.2, 10, Math.PI / 2); }
  K.box(w + 0.9, 0.06, 0.06, '#c9a227', x, y + h + r * 0.6 + 0.02, z + 0.12);
}
// 사서 자리: L자 책상 + 모니터·키보드·프린터 + 목받이 있는 사무용 의자 + 안경 쓴 사서 고양이
function librarianDesk(scene, K, obs) {
  const cx = -9.25, cz = 5.7, dx = -8.35;     // 의자 위치, 책상 앞판 x
  // 책상 (상판 + 앞판 + 옆판) : 사서는 +x(방 안쪽)를 봄
  K.box(0.85, 0.06, 2.4, '#d9c3a3', dx, 0.78, cz); K.box(0.08, 0.78, 2.4, '#6b4a2e', dx + 0.39, 0.39, cz); for (const s of [-1, 1]) K.box(0.85, 0.78, 0.06, '#6b4a2e', dx, 0.39, cz + s * 1.17);
  K.box(0.5, 0.04, 2.5, '#d9c3a3', dx + 0.62, 1.12, cz); K.box(0.06, 0.34, 2.4, '#6b4a2e', dx + 0.42, 0.97, cz);   // 높은 접수대 선반
  plane(scene, 1.5, 0.4, signTex('대출 · 반납', '#3f5d4a', '#fff7e6', 512, 128, 60), dx + 0.44, 0.48, cz, 0, Math.PI / 2);
  // 모니터 (사서 쪽을 봄) · 키보드 · 마우스
  // 모니터는 사서 오른쪽 옆에 비스듬히 (손님 쪽에서 사서 얼굴이 보이게)
  { const mx = dx - 0.12, mz = cz + 0.78, ry = Math.atan2(cx - mx, cz - mz);   // 화면이 사서를 향하게 (틀과 화면 같은 각도)
    K.box(0.2, 0.02, 0.2, '#2b2b30', mx, 0.82, mz); K.box(0.04, 0.2, 0.04, '#2b2b30', mx, 0.92, mz);
    K.box(0.58, 0.36, 0.05, '#2b2b30', mx, 1.14, mz, ry);
    plane(scene, 0.52, 0.3, new THREE.MeshBasicMaterial({ color: '#bfe3ff' }), mx + Math.sin(ry) * 0.027, 1.14, mz + Math.cos(ry) * 0.027, 0, ry);
    plane(scene, 0.4, 0.04, new THREE.MeshBasicMaterial({ color: '#7fb3e8' }), mx + Math.sin(ry) * 0.028, 1.24, mz + Math.cos(ry) * 0.028, 0, ry); }
  K.box(0.2, 0.02, 0.44, '#3a3f4a', dx - 0.28, 0.82, cz + 0.32, 0.35); K.box(0.07, 0.025, 0.05, '#3a3f4a', dx - 0.25, 0.82, cz - 0.05);
  // 프린터 (옆 서랍장 위)
  K.box(0.6, 0.66, 0.55, '#6b4a2e', -9.6, 0.33, cz + 1.55); K.box(0.5, 0.26, 0.44, '#eceef2', -9.6, 0.79, cz + 1.55); K.box(0.36, 0.03, 0.3, '#3a3f4a', -9.6, 0.93, cz + 1.55); K.box(0.32, 0.02, 0.14, '#ffffff', -9.38, 0.85, cz + 1.55, 0, 0, 0.3); K.box(0.06, 0.04, 0.06, '#7ad18a', -9.66, 0.94, cz + 1.35);
  // 책 더미 · 도장 · 펜꽂이
  for (let i = 0; i < 3; i++) K.box(0.3, 0.06, 0.22, ['#b23a48', '#2f5d8a', '#c9a227'][i], dx - 0.05, 0.84 + i * 0.06, cz - 0.55, i * 0.2);
  K.cyl(0.05, 0.05, 0.12, '#3f5d4a', dx - 0.05, 0.87, cz - 0.85, 10); for (let i = 0; i < 3; i++) K.cyl(0.008, 0.008, 0.16, ['#2f5d8a', '#b23a48', '#222'][i], dx - 0.05 + (i - 1) * 0.02, 0.96, cz - 0.85, 4);
  // 목받이 있는 사무용 의자 (+x를 봄)
  const cy = SEAT_Y;
  K.cyl(0.03, 0.03, cy - 0.1, '#9aa0aa', cx, (cy - 0.1) / 2 + 0.06, cz, 8);
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; K.box(0.3, 0.03, 0.04, '#2b2b30', cx + Math.cos(a) * 0.15, 0.06, cz + Math.sin(a) * 0.15, -a); K.sph(0.035, '#2b2b30', cx + Math.cos(a) * 0.3, 0.035, cz + Math.sin(a) * 0.3); }
  K.box(0.52, 0.09, 0.5, '#3a4a5a', cx, cy - 0.045, cz);
  K.box(0.07, 0.95, 0.46, '#3a4a5a', cx - 0.29, cy + 0.42, cz);               // 높은 등받이
  K.box(0.09, 0.2, 0.34, '#2e3c4a', cx - 0.3, cy + 1.02, cz);                 // 목받이
  K.box(0.04, 0.12, 0.06, '#9aa0aa', cx - 0.3, cy + 0.88, cz);
  for (const s of [-1, 1]) { K.box(0.34, 0.04, 0.07, '#2b2b30', cx - 0.02, cy + 0.2, cz + s * 0.27); K.box(0.04, 0.2, 0.04, '#2b2b30', cx - 0.1, cy + 0.1, cz + s * 0.27); }
  K.shadow(cx, cz, 0.8, 0.8, 0.011, 0.2);
  obs.push({ x0: dx - 0.45, x1: dx + 0.9, z0: cz - 1.25, z1: cz + 1.25 }, { x0: -10.3, x1: -8.8, z0: cz - 0.6, z1: cz + 1.9 });
  // 사서 고양이 (샴냥이 + 동그란 안경) — 앉아서 가끔 타자
  const cat = new Cat('siamese'); cat.setScale(CAT_SCALE); cat.equip(['round_glasses']);
  cat.sit({ x: cx, z: cz, y: SEAT_Y, yaw: Math.PI / 2, desk: null }); scene.add(cat.root);
  cat.root.traverse(o => { if (o.isMesh) o.userData.staffPart = true; }); cat.root.userData.staff = true;
  return cat;
}
// 지구본: 나무 삼발이 받침 + 황동 자오선 고리 + 23.5° 기울어진 대륙 지도 구
let _globeTex = null;
function globeTex() {
  if (_globeTex) return _globeTex;
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#6aa8d8'); g.addColorStop(0.5, '#4f93c9'); g.addColorStop(1, '#6aa8d8'); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
  // 대략적인 대륙 모양 (경도·위도 → 픽셀)
  const land = [[[-130, 55], [-100, 65], [-70, 55], [-80, 30], [-100, 20], [-120, 35]], [[-80, 10], [-50, 0], [-40, -15], [-60, -40], [-72, -50], [-78, -10]],
    [[-10, 36], [10, 55], [40, 60], [60, 55], [100, 65], [140, 55], [130, 35], [105, 20], [80, 10], [60, 25], [40, 30], [20, 35]],
    [[-15, 30], [10, 35], [35, 30], [50, 10], [40, -20], [25, -35], [15, -30], [10, 0], [-15, 10]], [[115, -15], [150, -12], [152, -30], [135, -38], [115, -32]], [[-50, 75], [-25, 80], [-20, 70], [-45, 62]]];
  const P = ([lo, la]) => [(lo + 180) / 360 * 512, (90 - la) / 180 * 256];
  for (const poly of land) { x.fillStyle = '#9cc67a'; x.beginPath(); poly.forEach((p, i) => { const [px, py] = P(p); i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.closePath(); x.fill(); x.strokeStyle = '#7aa85a'; x.lineWidth = 3; x.stroke(); }
  x.fillStyle = '#e0c98a'; x.beginPath(); x.ellipse(...P([20, 22]), 30, 12, 0, 0, 7); x.fill();   // 사막
  x.fillStyle = '#f4f8fb'; x.fillRect(0, 0, 512, 12); x.fillRect(0, 244, 512, 12);           // 극지방
  x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(0, i * 256 / 6); x.lineTo(512, i * 256 / 6); x.stroke(); } for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(i * 512 / 12, 0); x.lineTo(i * 512 / 12, 256); x.stroke(); }
  _globeTex = new THREE.CanvasTexture(c); _globeTex.colorSpace = THREE.SRGBColorSpace; return _globeTex;
}
function globe(scene, K, x, z) {
  const wood = '#6b4a2e', brass = new THREE.MeshLambertMaterial({ color: '#c9a227' });
  // 삼발이 다리 + 받침 링
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; K.box(0.05, 0.74, 0.05, wood, x + Math.cos(a) * 0.2, 0.37, z + Math.sin(a) * 0.2, 0, -Math.sin(a) * 0.28, Math.cos(a) * 0.28); K.sph(0.04, wood, x + Math.cos(a) * 0.3, 0.03, z + Math.sin(a) * 0.3); }
  K.cyl(0.04, 0.05, 0.12, wood, x, 0.76, z, 10);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.035, 8, 40), new THREE.MeshLambertMaterial({ color: wood })); ring.rotation.x = Math.PI / 2; ring.position.set(x, 1.15, z); scene.add(ring);
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + 0.5; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.53, 6), new THREE.MeshLambertMaterial({ color: wood })); st.position.set(x + Math.cos(a) * 0.2, 0.975, z + Math.sin(a) * 0.2); st.rotation.set(Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85); scene.add(st); }
  // 기울어진 축 그룹: 구 + 자오선 반고리 + 축봉
  const tilt = new THREE.Group(); tilt.position.set(x, 1.15, z); tilt.rotation.z = 0.41; scene.add(tilt);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.33, 40, 28), new THREE.MeshLambertMaterial({ map: globeTex() })); tilt.add(ball); ball.rotation.y = 1.2;
  const mer = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.014, 6, 48, Math.PI * 1.15), brass); mer.rotation.z = Math.PI * 0.425; tilt.add(mer);
  const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.8, 6), brass); tilt.add(axis);
  for (const s of [-1, 1]) { const cap = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), brass); cap.position.y = s * 0.4; tilt.add(cap); }
  K.shadow(x, z, 0.9, 0.9, 0.011, 0.22);
}
function bankerLamp(scene, K, x, y, z) {
  K.cyl(0.08, 0.1, 0.03, '#c9a227', x, y + 0.015, z, 12); K.cyl(0.012, 0.012, 0.3, '#c9a227', x, y + 0.17, z, 6);
  K.cyl(0.05, 0.05, 0.36, '#2f7a4f', x, y + 0.34, z, 12, 0, Math.PI / 2);
  const g = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.08), new THREE.MeshBasicMaterial({ color: '#fff3c9' })); g.position.set(x, y + 0.31, z); scene.add(g);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0.22, depthWrite: false })); pool.rotation.x = -Math.PI / 2; pool.scale.set(1.3, 0.8, 1); pool.position.set(x, y + 0.006, z); scene.add(pool);
}
function chandelier(scene, K, x, H, drop) {
  K.cyl(0.01, 0.01, drop, '#c9a227', x, H - drop / 2, 0, 4); K.cyl(0.5, 0.5, 0.04, '#c9a227', x, H - drop, 0, 20);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3c9' })); b.position.set(x + Math.cos(a) * 0.5, H - drop + 0.1, Math.sin(a) * 0.5); scene.add(b); }
}

/* =========================================================
   스터디카페 (조용한 1인석 독서실 + 라운지): 20 × 15 m
   ========================================================= */
export function buildStudyCafe(scene, mySeatNum, seatNames = {}) {
  const W = 20, D = 16, H = 4.2, K = kit(scene);
  shell(scene, K, { W, D, H, floor: carpet('#4a4f5a', '200,210,230', 10, 7, 'tile'), wall: M('#2f3542'), wallUpper: M('#eef0f3'), wainscot: 0.9, ceil: '#f4f5f7', base: '#22262f' });
  const obs = [], seats = [];
  // 뒷벽: 나무 슬랫 + 블라인드 창
  plane(scene, W, H - 0.9, slats('#a77a52', 20), 0, 0.9 + (H - 0.9) / 2, -D / 2 + 0.02, 0, 0);
  for (const x of [-6, 0, 6]) { windowOn(scene, K, { x, z: -D / 2 + 0.03, y: 1.3, w: 3.0, h: 1.8, ry: 0, frame: '#2b2b30' }); plane(scene, 2.9, 0.62, blindsTex(), x, 2.78, -D / 2 + 0.12, 0, 0); }
  plane(scene, 2.2, 0.5, signTex('정숙 · 집중 공간', '#22262f', '#ffffff', 512, 128, 56), -9.98, 2.6, 0, 0, Math.PI / 2);
  // 천장 LED 라인 조명
  for (let i = -3; i <= 3; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, D - 2), new THREE.MeshBasicMaterial({ color: '#ffffff' })); l.position.set(i * 2.7, H - 0.02, 0); scene.add(l); }
  // 1인석 24자리: 4줄 × 6칸, 앉으면 카메라(앞)를 봄. 칸막이는 반투명 유리
  const glassM = new THREE.MeshLambertMaterial({ color: '#dfe9f5', transparent: true, opacity: 0.3, depthWrite: false });
  const lampConeM = new THREE.MeshBasicMaterial({ color: '#fff4c8', transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide });
  const cols = 6, rowsZ = [-5.6, -3.0, -0.4, 2.2];
  let n = 1;
  const spots = [];
  for (const rz of rowsZ) for (let c = 0; c < cols; c++) spots.push([-6.6 + c * 2.0, rz]);
  for (const rz of [-5.6, -3.0]) for (const x of [6.3, 8.3]) spots.push([x, rz]);   // 오른쪽 뒤 4자리 (포커스룸 자리)
  for (const [x, rz] of spots) {
    const mine = n === mySeatNum;
    const dz = rz + 0.5;                      // 책상 가운데
    K.box(1.9, 0.06, 0.8, '#e9e2d6', x, DESK_Y - 0.03, dz); K.box(1.9, DESK_Y - 0.06, 0.04, '#22262f', x, (DESK_Y - 0.06) / 2, dz + 0.38);
    for (const s of [-1, 1]) { K.box(0.05, DESK_Y - 0.06, 0.76, '#22262f', x + s * 0.93, (DESK_Y - 0.06) / 2, dz); }
    // 칸막이 (앞 낮은 유리, 옆 높은 패널)
    const gf = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 0.03), glassM); gf.position.set(x, DESK_Y + 0.25, dz + 0.4); scene.add(gf);
    for (const s of [-1, 1]) K.box(0.04, 0.78, 0.86, '#c9ced8', x + s * 0.97, DESK_Y + 0.38, dz - 0.02);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.34, 18, 1, true), lampConeM); cone.position.set(x + 0.62, DESK_Y + 0.17, dz + 0.08); scene.add(cone);
    // LED 스탠드 · 콘센트
    K.box(0.12, 0.02, 0.12, '#2b2b30', x + 0.68, DESK_Y + 0.01, dz + 0.22); K.cyl(0.012, 0.012, 0.34, '#2b2b30', x + 0.68, DESK_Y + 0.18, dz + 0.22, 6); K.box(0.04, 0.02, 0.32, '#2b2b30', x + 0.68, DESK_Y + 0.35, dz + 0.08);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.006, 0.28), new THREE.MeshBasicMaterial({ color: '#fffbe8' })); led.position.set(x + 0.68, DESK_Y + 0.337, dz + 0.08); scene.add(led);
    K.box(0.14, 0.07, 0.02, '#ffffff', x - 0.6, DESK_Y + 0.1, dz + 0.37);
    // 좌석 번호
    const tag = plane(scene, 0.2, 0.13, signTex(String(n), mine ? '#ff9f4a' : '#22262f', '#ffffff', 128, 80, 56), x - 0.97, DESK_Y + 0.84, dz + 0.42, 0, 0);
    // 이름표: 앞 유리 아래 아크릴 명패 (번호 + 닉네임) — 누구 자리인지 보이게
    { const nm = seatNames[n]?.nick || ''; const nt = TM('seatname' + n + nm + (mine ? 'm' : ''), 384, 96, (c, W2, H2) => { c.clearRect(0, 0, W2, H2);
        c.fillStyle = mine ? '#fff1e0' : '#ffffff'; c.beginPath(); c.roundRect(4, 4, W2 - 8, H2 - 8, 18); c.fill(); c.lineWidth = 6; c.strokeStyle = mine ? '#ff9f4a' : '#9aa3b5'; c.stroke();
        c.fillStyle = mine ? '#ff9f4a' : '#4a5468'; c.beginPath(); c.roundRect(14, 16, 72, H2 - 32, 12); c.fill();
        c.fillStyle = '#fff'; c.font = '900 44px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), 50, H2 / 2 + 2);
        c.fillStyle = nm ? '#2b2b30' : '#a0a6b2'; let fs = 44; c.font = `800 ${fs}px sans-serif`; const label = nm || '빈자리'; while (c.measureText(label).width > W2 - 120 && fs > 22) { fs -= 2; c.font = `800 ${fs}px sans-serif`; }
        c.textAlign = 'left'; c.fillText(label, 100, H2 / 2 + 2); }, {}, {});
      nt.transparent = true; plane(scene, 0.8, 0.2, nt, x - 0.45, DESK_Y + 0.13, dz + 0.425, 0, 0); }
    // 의자 (사무용)
    const sz = rz - 0.12;
    chair(K, x, sz, 0, mine ? '#ff9f4a' : '#4a5468', '#22262f', 'office');
    K.shadow(x, dz, 2.2, 1.4, 0.011, 0.2);
    obs.push({ x0: x - 0.98, x1: x + 0.98, z0: dz - 0.42, z1: dz + 0.42 }, { x, z: sz, r: 0.26 });
    seats.push({ ...seatAt('s' + n, x, sz, 0), num: n, mine }); n++;
  }
  // 입구 쪽(앞 오른편): 키오스크 · 사물함 · 라운지
  K.box(0.6, 1.3, 0.4, '#22262f', 8.2, 0.65, 5.4); K.box(0.5, 0.36, 0.04, '#9fd3ff', 8.2, 1.15, 5.6, 0, -0.2);
  plane(scene, 0.9, 0.3, signTex('KIOSK', '#22262f', '#9fd3ff', 256, 96, 48), 8.2, 1.62, 5.62, 0, 0);
  obs.push({ x: 8.2, z: 5.4, r: 0.45 });
  K.box(0.5, 2.2, 5.0, '#c9ced8', W / 2 - 0.26, 1.1, 1.0); plane(scene, 4.8, 2.0, lockerTex(6, 4), W / 2 - 0.52, 1.1, 1.0, 0, -Math.PI / 2);
  obs.push({ x0: W / 2 - 0.6, x1: W / 2, z0: -1.6, z1: 3.6 });
  // 라운지 (앞 왼쪽): 커피머신 · 스낵 · 높은 테이블
  K.box(2.4, 0.95, 0.6, '#e9e2d6', -8.4, 0.475, 6.9); K.box(2.45, 0.05, 0.64, '#2b2b30', -8.4, 0.97, 6.9);
  K.box(0.5, 0.6, 0.45, '#2b2b30', -9.0, 1.3, 6.9); K.box(0.3, 0.2, 0.02, '#9fd3ff', -9.0, 1.4, 6.66);
  for (let i = 0; i < 4; i++) K.box(0.2, 0.26, 0.14, ['#ff8fae', '#ffcf6b', '#a6e3c4', '#9fd3ff'][i], -8.0 + i * 0.26, 1.13, 6.95);
  obs.push({ x0: -9.7, x1: -7.1, z0: 6.5, z1: 7.4 });
  plane(scene, 3.4, 0.6, signTex('STUDY CAFE  야옹', '#22262f', '#ffd25a', 768, 128, 70), 0, 2.85, D / 2 - 0.02, 0, Math.PI);
  // 복합기 · 정수기 (오른쪽 가운데)
  K.box(0.8, 0.9, 0.6, '#e9ebef', 6.6, 0.45, 0.6); K.box(0.82, 0.12, 0.62, '#c9ced8', 6.6, 0.96, 0.6); K.box(0.6, 0.04, 0.4, '#3a3f4a', 6.6, 1.03, 0.55); K.box(0.22, 0.08, 0.02, '#9fd3ff', 6.85, 0.98, 0.92);
  K.box(0.5, 0.06, 0.36, '#ffffff', 6.6, 0.62, 0.95);
  K.box(0.4, 1.1, 0.4, '#f4f5f7', 7.7, 0.55, 0.6); K.cyl(0.15, 0.15, 0.36, '#bfe3ff', 7.7, 1.3, 0.6, 14); K.box(0.12, 0.08, 0.06, '#2b2b30', 7.7, 0.9, 0.82);
  K.cyl(0.16, 0.14, 0.5, '#4a5468', 8.3, 0.25, 0.6, 12); K.cyl(0.16, 0.14, 0.5, '#3d9e52', 8.66, 0.25, 0.6, 12);
  plane(scene, 0.9, 0.24, signTex('PRINT · WATER', '#22262f', '#ffffff', 384, 96, 40), 7.2, 1.85, 0.32, 0, Math.PI);
  obs.push({ x0: 6.1, x1: 8.9, z0: 0.25, z1: 1.0 });
  // 앞쪽 가운데: 잠깐 쉬는 벤치 소파 + 작은 테이블 + 잡지꽂이
  for (const bx of [-3.2, 0.2]) { K.box(2.6, 0.42, 0.7, '#4a5468', bx, 0.21, 7.3); K.box(2.6, 0.6, 0.18, '#3d4555', bx, 0.62, 7.6); K.box(2.4, 0.1, 0.62, '#5a6478', bx, 0.47, 7.28);
    K.cyl(0.32, 0.32, 0.04, '#e9e2d6', bx, 0.5, 6.4, 20); K.cyl(0.04, 0.04, 0.48, '#2b2b30', bx, 0.25, 6.4, 8); K.cyl(0.08, 0.06, 0.1, '#ffffff', bx + 0.1, 0.57, 6.4, 10); K.shadow(bx, 7.0, 3.0, 1.8, 0.011, 0.18); }
  for (const bx of [-3.2, 0.2]) { obs.push({ x0: bx - 1.35, x1: bx + 1.35, z0: 6.92, z1: 7.95 }, { x: bx, z: 6.4, r: 0.38 }); for (const dx of [-0.72, 0.72]) seats.push(restSeat('sb' + bx + dx, bx + dx, 7.22, Math.PI, 0.52)); }
  K.box(0.9, 1.2, 0.3, '#a77a52', 3.2, 0.6, 7.75); for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) K.box(0.24, 0.3, 0.03, ['#ff8fae', '#9fd3ff', '#ffd25a', '#a6e3c4'][(r + i) % 4], 2.92 + i * 0.28, 0.3 + r * 0.38, 7.58, -0.15);
  obs.push({ x0: 2.7, x1: 3.7, z0: 7.5, z1: 8 });
  // 왼쪽 벽: 참고서 책장
  K.box(0.36, 1.6, 2.6, '#6b4a2e', -9.78, 0.8, 0.0); plane(scene, 2.5, 1.5, spines(7, 2, 1), -9.58, 0.8, 0.0, 0, Math.PI / 2);
  obs.push({ x0: -10, x1: -9.4, z0: -1.4, z1: 1.4 });
  tallPlant(K, -9.2, -6.6); tallPlant(K, 4.75, -7.2); plantPot(K, -9.3, 3.0, 1); plantPot(K, 9.2, 6.6, 1);
  obs.push({ x: -9.2, z: -6.6, r: 0.4 }, { x: 4.75, z: -7.2, r: 0.4 }, { x: -9.3, z: 3.0, r: 0.35 }, { x: 9.2, z: 6.6, r: 0.35 });
  clock(K, scene, -3, 1.85, -D / 2 + 0.06, 0, 1.45);   // 창문 사이, 눈높이 가까이 크게 (잘 보이게)
  K.done();
  addLights(scene, '#f4f7ff', [[-4, 3.0, -3], [3, 3.0, -3], [-4, 3.0, 2.5], [3, 3.0, 2.5], [8, 3, 5]]);
  const machines = machineSpots(obs, [{ id: 'r_pen', x: -9.55, z: 3.95, ry: Math.PI / 2 }, { id: 'r_book', x: -9.55, z: 4.8, ry: Math.PI / 2 }, { id: 'r_ear', x: -9.55, z: 5.65, ry: Math.PI / 2 }]);
  return { machines, seats, nav: makeNav([-W / 2 + 0.5, W / 2 - 0.5, -D / 2 + 0.5, D / 2 - 0.5], obs), bounds: [-W / 2 + 0.6, W / 2 - 0.6, -D / 2 + 0.7, D / 2 - 0.6], spawn: [5.0, 3.9],
    box: { x0: -W / 2 + 0.3, x1: W / 2 - 0.3, y0: 0.8, y1: H - 0.3, z0: -D / 2 + 0.3, z1: D / 2 - 0.25 }, cam: [1.5, 3.85, 7.6], camTarget: [-0.6, 0.0, -2.0], bg: '#2f3542' };
}

/* =========================================================
   보드게임카페 냥냥: 14 × 10 m (상점가 가게의 두 배) — 실제 보드게임카페 참고
   벽 가득 게임 상자 선반 · 카운터(대여·간식) · 2인석 2개 · 4인석 4개 · 대기 소파 · 게임 규칙 칠판
   ========================================================= */
// 게임 상자 선반 앞면 (가로로 눕힌 상자 · 세운 상자 섞어서)
const gameShelf = (seed, rx = 1) => TM('gshelf' + seed, 512, 512, (x, w, h) => {
  const cols = ['#e8473c', '#3a6ad8', '#ffd25a', '#3fae6a', '#a06ad8', '#ff8fae', '#2a3a6a', '#ff9a3a', '#6ac8d8', '#f2efe6', '#8a5a3a', '#1f4d3a'];
  x.fillStyle = '#6b4a2e'; x.fillRect(0, 0, w, h);
  const rows = 4, rh = h / rows; let k = seed * 7;
  for (let r = 0; r < rows; r++) {
    x.fillStyle = '#4a3220'; x.fillRect(0, r * rh + rh - 10, w, 10);
    let cx = 6;
    while (cx < w - 10) {
      const lay = (k * 13 + r) % 5 < 3, c = cols[k++ % cols.length];
      if (lay) { // 눕힌 상자 몇 개 쌓기
        const bw = 70 + (k * 17) % 40; let y = r * rh + rh - 10;
        for (let s = 0; s < 3; s++) { const bh = 18 + (k * 7 + s) % 10; y -= bh; x.fillStyle = cols[(k + s * 5) % cols.length]; x.fillRect(cx, y, bw, bh - 2); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(cx + 6, y + 5, bw * 0.4, 3); }
        cx += bw + 6;
      } else { // 세운 상자 (책처럼 꽂힘)
        const bw = 30 + (k * 11) % 26, bh = rh * (0.62 + ((k * 7) % 4) * 0.08);
        x.fillStyle = c; x.fillRect(cx, r * rh + rh - 10 - bh, bw, bh);
        x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(cx + 3, r * rh + rh - 10 - bh + 8, bw - 6, 4); x.fillRect(cx + 3, r * rh + rh - 22, bw - 6, 3);
        cx += bw + 2;
      }
    }
  }
}, { rx, ry: 1 });
// 바닥 체크무늬 타일 (보드게임판 느낌)
const checkFloor = () => TM('bgfloor', 256, 256, (x, w, h) => {
  const n = 4, c = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = (i + j) % 2 ? '#e9dcc4' : '#f6eedd'; x.fillRect(i * c, j * c, c, c); }
  x.strokeStyle = 'rgba(120,90,60,.15)'; x.lineWidth = 2; for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo(i * c, 0); x.lineTo(i * c, h); x.stroke(); x.beginPath(); x.moveTo(0, i * c); x.lineTo(w, i * c); x.stroke(); }
}, { rx: 7, ry: 5 });
// 테이블 위 표지판(게임 이름·인원) — 화면에서 내용 바꿈
export function boardTableSign(text, sub, color = '#2a3a6a') {
  const c = document.createElement('canvas'); c.width = 320; c.height = 120; const x = c.getContext('2d');
  x.fillStyle = 'rgba(255,255,255,.96)'; x.beginPath(); x.roundRect(4, 4, 312, 112, 26); x.fill(); x.lineWidth = 6; x.strokeStyle = color; x.stroke();
  x.fillStyle = color; x.font = '900 44px Pretendard, "Apple SD Gothic Neo", sans-serif'; x.textAlign = 'center'; x.fillText(text, 160, 56);
  x.fillStyle = '#6b5a4a'; x.font = '700 30px Pretendard, "Apple SD Gothic Neo", sans-serif'; x.fillText(sub, 160, 96);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function buildBoardCafe(scene) {
  const W = 14, D = 10, H = 3.6, K = kit(scene);
  shell(scene, K, { W, D, H, floor: checkFloor(), wall: panel('#2a3a6a', 7), wallUpper: M('#fbf4e6'), wainscot: 0.9, ceil: '#f3ead8', base: '#2a3a6a' });
  const obs = [], seats = [], tables = [];
  // 뒷벽: 게임 상자 선반 두 칸 (천장까지)
  for (const [x0, w, seed] of [[-6.85, 5.6, 1], [-0.95, 4.6, 2]]) {
    const cx = x0 + w / 2; K.box(w, 2.6, 0.5, '#5a3a22', cx, 1.3, -D / 2 + 0.27);
    plane(scene, w - 0.1, 2.5, gameShelf(seed, Math.round(w / 2.2)), cx, 1.3, -D / 2 + 0.53, 0, 0);
    obs.push({ x0: x0, x1: x0 + w, z0: -D / 2, z1: -D / 2 + 0.6 });
  }
  // 왼쪽 벽: 선반 + 규칙 칠판
  K.box(0.5, 2.4, 3.4, '#5a3a22', -W / 2 + 0.27, 1.2, -1.6); plane(scene, 3.3, 2.3, gameShelf(3, 2), -W / 2 + 0.53, 1.2, -1.6, 0, Math.PI / 2);
  obs.push({ x0: -W / 2, x1: -W / 2 + 0.6, z0: -3.3, z1: 0.1 });
  plane(scene, 2.2, 1.3, signTex('오늘의 게임 · 원카드 · 종치기 · 맞고 · 고스톱', '#2f4a3a', '#ffffff', 1024, 256, 46), -W / 2 + 0.03, 2.0, 2.6, 0, Math.PI / 2);
  K.box(0.06, 1.42, 2.32, '#8a5a3a', -W / 2 + 0.02, 2.0, 2.6);
  // 카운터 (오른쪽 뒤): 대여 · 간식 · 계산대
  K.box(2.6, 1.0, 0.7, '#2a3a6a', 5.3, 0.5, -3.0); K.box(2.7, 0.06, 0.8, '#f2d7a6', 5.3, 1.03, -3.0);
  K.box(0.7, 1.0, 1.6, '#2a3a6a', 6.3, 0.5, -4.1); K.box(0.8, 0.06, 1.7, '#f2d7a6', 6.3, 1.03, -4.1);
  K.box(0.36, 0.26, 0.3, '#2b2b30', 4.6, 1.19, -3.05, 0.3); K.box(0.32, 0.18, 0.02, '#9ad0ff', 4.62, 1.28, -2.92, 0.3);
  for (let i = 0; i < 4; i++) K.cyl(0.11, 0.11, 0.2, ['#ffd25a', '#ff8fae', '#9ad0ff', '#a6e3c4'][i], 5.2 + i * 0.32, 1.16, -3.0, 12);   // 간식 통
  plane(scene, 2.4, 0.55, signTex('보드게임 대여 · 간식', '#2a3a6a', '#ffd25a', 768, 160, 64), 5.3, 2.4, -D / 2 + 0.03, 0, 0);
  obs.push({ x0: 3.95, x1: 6.7, z0: -3.4, z1: -2.6 }, { x0: 5.9, x1: W / 2, z0: -D / 2, z1: -2.6 });
  // 오른쪽 벽: 창문 두 개 + 대기 소파
  for (const z of [-0.6, 2.6]) windowOn(scene, K, { x: W / 2 - 0.02, z, y: 1.0, w: 2.2, h: 1.8, ry: -Math.PI / 2, frame: '#2a3a6a' });
  K.box(0.8, 0.42, 2.6, '#ff9a6a', 6.45, 0.21, 2.6); K.box(0.25, 0.75, 2.6, '#ff9a6a', 6.85, 0.6, 2.6); for (const z of [1.5, 3.7]) K.box(0.8, 0.6, 0.22, '#ff9a6a', 6.45, 0.3, z);
  obs.push({ x0: 5.95, x1: W / 2, z0: 1.2, z1: 4.0 });
  for (const z of [2.0, 3.1]) seats.push(restSeat('sofa' + z, 6.3, z, -Math.PI / 2, 0.42));
  // 앞벽: 입구 · 간판
  plane(scene, 3.2, 0.62, signTex('보드게임카페 냥냥', '#ffd25a', '#2a3a6a', 768, 150, 78), 0, 2.7, D / 2 - 0.03, 0, Math.PI);
  K.box(1.3, 2.2, 0.08, '#2a3a6a', 0, 1.1, D / 2 - 0.04); K.box(1.1, 2.0, 0.02, '#cfe8ff', 0, 1.05, D / 2 - 0.09);
  // 테이블: b1·b2 = 2인석(왼쪽), b3~b6 = 4인석(가운데)
  const T = [{ id: 'b1', x: -4.6, z: 3.3, cap: 2 }, { id: 'b2', x: -4.6, z: 0.8, cap: 2 },
    { id: 'b3', x: -1.7, z: 2.6, cap: 4 }, { id: 'b4', x: 2.0, z: 2.6, cap: 4 }, { id: 'b5', x: -1.7, z: -1.6, cap: 4 }, { id: 'b6', x: 2.0, z: -1.6, cap: 4 }];
  const felt = ['#3f7d4e', '#2f5d8a', '#3f7d4e', '#8a3a48', '#2f5d8a', '#8a3a48'];
  T.forEach((t, ti) => {
    const sz = t.cap === 2 ? [1.1, 0.95] : [1.2, 1.2];
    K.box(sz[0], 0.06, sz[1], '#8a5a3a', t.x, DESK_Y - 0.03, t.z); K.box(sz[0] - 0.14, 0.012, sz[1] - 0.14, felt[ti], t.x, DESK_Y + 0.006, t.z);   // 상판 + 펠트
    K.cyl(0.06, 0.08, DESK_Y - 0.06, '#5a3a22', t.x, (DESK_Y - 0.06) / 2, t.z, 10); K.cyl(0.32, 0.36, 0.04, '#5a3a22', t.x, 0.02, t.z, 18);
    K.shadow(t.x, t.z, sz[0] + 0.6, sz[1] + 0.6, 0.011, 0.2);
    obs.push({ x0: t.x - sz[0] / 2, x1: t.x + sz[0] / 2, z0: t.z - sz[1] / 2, z1: t.z + sz[1] / 2 });
    const spots = t.cap === 2 ? [[-0.95, 0, Math.PI / 2], [0.95, 0, -Math.PI / 2]] : [[0, 0.92, Math.PI], [-0.92, 0, Math.PI / 2], [0, -0.92, 0], [0.92, 0, -Math.PI / 2]];
    spots.forEach(([dx, dz, yaw], i) => { chair(K, t.x + dx, t.z + dz, yaw, ['#ffd25a', '#9ad0ff', '#ff8fae', '#a6e3c4'][i]); seats.push(seatAt(`${t.id}-${i}`, t.x + dx, t.z + dz, yaw, { props: false, bg: t.id, bgIdx: i })); });
    tables.push({ ...t, top: DESK_Y + 0.02 });
  });
  // 화분 · 조명
  tallPlant(K, -6.4, 4.4); plantPot(K, 6.4, -1.9, 1); plantPot(K, -3.5, 4.5, 0.9);
  obs.push({ x: -6.4, z: 4.4, r: 0.4 }, { x: 6.4, z: -1.9, r: 0.35 }, { x: -3.5, z: 4.5, r: 0.3 });
  for (const t of T) pendant(scene, K, t.x, H, t.z, 1.25, ['#ffd25a', '#9ad0ff', '#ff8fae', '#a6e3c4', '#ffb070', '#c9a6ff'][T.indexOf(t)]);
  K.done();
  addLights(scene, '#fff1dc', [[-5, 3.0, 2], [-1.7, 3.0, 2.6], [2.0, 3.0, 2.6], [-1.7, 3.0, -1.6], [2.0, 3.0, -1.6], [5.5, 3.0, -2]]);
  return { machines: [], seats, tables, nav: makeNav([-W / 2 + 0.4, W / 2 - 0.4, -D / 2 + 0.4, D / 2 - 0.4], obs), bounds: [-W / 2 + 0.5, W / 2 - 0.5, -D / 2 + 0.7, D / 2 - 0.5], spawn: [0.15, 0.5],
    box: { x0: -W / 2 + 0.3, x1: W / 2 - 0.3, y0: 0.8, y1: H - 0.3, z0: -D / 2 + 0.3, z1: D / 2 - 0.25 }, cam: [1.2, 4.6, 8.4], camTarget: [0, 0.3, 1.4], bg: '#f3ead8' };
}
