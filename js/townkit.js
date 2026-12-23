// 상점가 마을 · 가게 외관 · 가게 내부(공부방의 1/2 크기) 만들기 도구
import { FEATURES } from './data.js';
import * as THREE from 'three';
import { xmasTree, presentPile, sleigh, reindeer, snowman, wreath, stringLights, garland, candyCane } from './xmas3d.js';
import { xmasShopOpen } from './theme.js';
import { SHOPS, GACHA_MACHINES } from './catalog.js';
import { buildMachine } from './gachamachine.js';
import { stickerDataUrl } from './icons.js';
import { homeBgUrl } from './homebg.js';
import { buildBagModel } from './items3d.js';

/* ---------- 재질 · 텍스처 ---------- */
const mc = {};
export const LM = (c, o) => { const k = c + (o ? JSON.stringify(o) : ''); return mc[k] || (mc[k] = new THREE.MeshLambertMaterial({ color: c, ...(o || {}) })); };
export const TM = c => mc['t' + c] || (mc['t' + c] = new THREE.MeshToonMaterial({ color: c }));
export const mk = (geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = null) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); if (s) m.scale.set(...(Array.isArray(s) ? s : [s, s, s])); return m; };
export const box = (w, hh, d) => new THREE.BoxGeometry(w, hh, d);
export const cyl = (a, b, hh, s = 20) => new THREE.CylinderGeometry(a, b, hh, s);
export const sph = (r, w = 16, hh = 12) => new THREE.SphereGeometry(r, w, hh);
const tc = {};
export function canvasTex(key, w, hh, draw, rep = null) {
  if (key && tc[key]) return tc[key];
  const c = document.createElement('canvas'); c.width = w; c.height = hh; draw(c.getContext('2d'), w, hh);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  if (key) tc[key] = t; return t;
}
const TMat = (key, w, hh, draw, rep, o = {}) => new THREE.MeshLambertMaterial({ map: canvasTex(key, w, hh, draw, rep), ...o });
export function rr(x, X, Y, W, H, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath(); }
export const signTex = (text, bg, fg = '#fff', w = 512, hh = 128, font = 58) => canvasTex('sg' + text + bg + fg + w, w, hh, (x) => { x.fillStyle = bg; rr(x, 4, 4, w - 8, hh - 8, hh * 0.28); x.fill(); x.strokeStyle = '#ffffffb0'; x.lineWidth = 6; x.stroke(); x.fillStyle = fg; x.font = `900 ${font}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, hh / 2 + 3); });
const cobble = (base, rep) => canvasTex('cob' + base + rep, 256, 256, (x, w) => { x.fillStyle = base; x.fillRect(0, 0, w, w); let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const c = new THREE.Color(base).offsetHSL(0, 0, (r() - 0.5) * 0.08); x.fillStyle = c.getStyle(); rr(x, i * 32 + (j % 2) * 16 + 2, j * 32 + 2, 28, 28, 7); x.fill(); } }, [rep, rep]);
const brick = (base, line, rep) => canvasTex('br' + base + rep.join(), 256, 256, (x, w) => { x.fillStyle = line; x.fillRect(0, 0, w, w); for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) { const c = new THREE.Color(base).offsetHSL(0, 0, ((i * 7 + j * 3) % 5 - 2) * 0.015); x.fillStyle = c.getStyle(); x.fillRect(i * 64 + (j % 2) * 32 + 2, j * 32 + 2, 60, 28); } }, rep);
const siding = (base, rep) => canvasTex('sd' + base + rep.join(), 128, 128, (x, w) => { x.fillStyle = base; x.fillRect(0, 0, w, w); x.fillStyle = 'rgba(0,0,0,.07)'; for (let j = 0; j < 8; j++) x.fillRect(0, j * 16 + 14, w, 2); x.fillStyle = 'rgba(255,255,255,.18)'; for (let j = 0; j < 8; j++) x.fillRect(0, j * 16, w, 2); }, rep);
const woodFloor = (a, b, rep) => canvasTex('wf' + a + rep.join(), 256, 256, (x, w) => { for (let j = 0; j < 8; j++) { x.fillStyle = j % 2 ? a : b; x.fillRect(0, j * 32, w, 32); x.fillStyle = 'rgba(0,0,0,.08)'; x.fillRect(0, j * 32, w, 2); x.fillRect(((j * 97) % 200) + 20, j * 32, 2, 32); } }, rep);
const tiles = (a, b, n, rep) => canvasTex('tl' + a + b + n + rep.join(), 256, 256, (x, w) => { const s = w / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { x.fillStyle = (i + j) % 2 ? a : b; x.fillRect(i * s, j * s, s, s); } x.strokeStyle = 'rgba(0,0,0,.06)'; x.lineWidth = 2; for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, w); x.moveTo(0, i * s); x.lineTo(w, i * s); x.stroke(); } }, rep);
const wallpaper = (base, dot, kind, rep) => canvasTex('wp' + base + dot + kind + rep.join(), 256, 256, (x, w) => { x.fillStyle = base; x.fillRect(0, 0, w, w); x.fillStyle = dot;
  if (kind === 'stripe') for (let i = 0; i < 8; i++) x.fillRect(i * 32, 0, 14, w);
  else if (kind === 'dots') for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(i * 32 + (j % 2) * 16 + 8, j * 32 + 8, 4, 0, 7); x.fill(); }
  else if (kind === 'check') { x.globalAlpha = 0.35; for (let i = 0; i < 8; i++) { x.fillRect(i * 32, 0, 16, w); x.fillRect(0, i * 32, w, 16); } x.globalAlpha = 1; }
  else if (kind === 'hearts') { x.font = '22px serif'; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) x.fillText('♥', i * 44 + (j % 2) * 22, j * 44 + 26); }
  else if (kind === 'stars') { x.font = '20px serif'; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) x.fillText('✦', i * 44 + (j % 2) * 22, j * 44 + 26); }
}, rep);
const roofTiles = (c, rep) => canvasTex('rf' + c + rep.join(), 128, 128, (x, w) => { x.fillStyle = c; x.fillRect(0, 0, w, w); const d = new THREE.Color(c).multiplyScalar(0.82).getStyle(); for (let j = 0; j < 8; j++) for (let i = 0; i < 5; i++) { x.fillStyle = d; x.beginPath(); x.arc(i * 32 + (j % 2) * 16, j * 16 + 16, 15, 0, Math.PI); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(i * 32 + (j % 2) * 16, j * 16 + 13, 14, 0, Math.PI); x.fill(); } }, rep);
const stripeTex = (a, b) => canvasTex('st' + a + b, 128, 32, (x) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? a : b; x.fillRect(i * 16, 0, 16, 32); } x.fillStyle = 'rgba(0,0,0,.1)'; x.fillRect(0, 28, 128, 4); });

/* ---------- 작은 소품 ---------- */
export function lampPost(x, z, h = 2.6) { const g = new THREE.Group(); g.position.set(x, 0, z); g.add(mk(cyl(0.1, 0.14, 0.2, 10), LM('#3d3a44'), [0, 0.1, 0])); g.add(mk(cyl(0.045, 0.06, h, 8), LM('#3d3a44'), [0, h / 2, 0])); g.add(mk(cyl(0.16, 0.08, 0.1, 8), LM('#3d3a44'), [0, h + 0.05, 0])); g.add(mk(sph(0.17, 12, 10), new THREE.MeshBasicMaterial({ color: '#fff3c4' }), [0, h + 0.24, 0])); g.add(mk(new THREE.ConeGeometry(0.22, 0.16, 8), LM('#3d3a44'), [0, h + 0.46, 0])); return g; }
let XM = false;   // 크리스마스 버전으로 마을을 짓는 중
function xpine(x, z, s) {   // 크리스마스: 눈 쌓인 전나무 + 장식 볼
  const g = new THREE.Group(); g.position.set(x, 0, z); g.userData.obR = 0.32 * s; g.add(mk(cyl(0.09 * s, 0.13 * s, 0.6 * s, 8), LM('#7a4e2c'), [0, 0.3 * s, 0]));
  [[0.7, 0.9, 0.95], [0.55, 0.8, 1.45], [0.38, 0.7, 1.9]].forEach(([r, hh, y], i) => { g.add(mk(new THREE.ConeGeometry(r * s, hh * s, 12), LM(['#2f7a46', '#358a4e', '#3c9a56'][i]), [0, y * s, 0])); g.add(mk(new THREE.ConeGeometry(r * s * 0.55, hh * s * 0.38, 12), LM('#fbfdff'), [0, (y + hh * 0.31) * s, 0])); });
  for (let i = 0; i < 7; i++) { const a = i * 2.3, k = i / 7, r = (0.62 - k * 0.38) * s, y = (0.75 + k * 1.1) * s; g.add(mk(sph(0.06 * s, 8, 6), LM(['#e8323a', '#ffd34d', '#5aa8ff', '#ff8fb8'][i % 4]), [Math.cos(a) * r, y, Math.sin(a) * r])); }
  g.add(mk(sph(0.09 * s, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe066' }), [0, 2.3 * s, 0]));
  return g;
}
export function tree(x, z, s = 1, c = '#8fd07a') { if (XM) return xpine(x, z, s); const g = new THREE.Group(); g.position.set(x, 0, z); g.userData.obR = 0.32 * s; g.add(mk(cyl(0.09 * s, 0.14 * s, 1.1 * s, 8), LM('#8a5a3a'), [0, 0.55 * s, 0])); const leaf = LM(c), leaf2 = LM(new THREE.Color(c).offsetHSL(0.02, 0, 0.06).getStyle()); g.add(mk(sph(0.66 * s, 14, 10), leaf, [0, 1.45 * s, 0])); g.add(mk(sph(0.46 * s, 12, 8), leaf2, [0.34 * s, 1.75 * s, 0.14 * s])); g.add(mk(sph(0.42 * s, 12, 8), leaf2, [-0.32 * s, 1.68 * s, -0.12 * s])); return g; }
export function planterTree(x, z, s = 1) { const g = tree(0, 0, s * 0.85, '#9ad687'); g.position.set(x, 0, z); g.add(mk(box(0.8 * s, 0.42 * s, 0.8 * s), LM('#d9c3a5'), [0, 0.21 * s, 0])); g.add(mk(box(0.68 * s, 0.05, 0.68 * s), LM('#7a5a3a'), [0, 0.42 * s, 0])); return g; }
export function bush(x, z, s = 1, c = '#7cc46a') { const g = new THREE.Group(); g.position.set(x, 0, z); g.userData.obR = 0.45 * s; for (const [dx, dz, r] of [[0, 0, 0.42], [0.32, 0.1, 0.32], [-0.3, 0.05, 0.34], [0.05, -0.25, 0.3]]) g.add(mk(sph(r * s, 12, 8), LM(c), [dx * s, r * s * 0.8, dz * s])); return g; }
export function flowerBed(x, z, w, d, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.userData.obRect = [w / 2, d / 2];
  g.add(mk(box(w, 0.28, d), LM('#c9b08c'), [0, 0.14, 0])); g.add(mk(box(w - 0.16, 0.06, d - 0.16), LM('#6b4a2e'), [0, 0.28, 0]));
  let s = Math.abs(Math.round(x * 131 + z * 71)) % 2147483646 + 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const cols = ['#ff9eb5', '#ffe066', '#ffffff', '#c9a8ff', '#ff8a6b'];
  const n = Math.round(w * d * 9);
  for (let i = 0; i < n; i++) { const fx = (r() - 0.5) * (w - 0.3), fz = (r() - 0.5) * (d - 0.3); g.add(mk(sph(0.07, 6, 4), LM('#6fbf5a'), [fx, 0.34, fz], [0, 0, 0], [1.4, 0.7, 1.4])); g.add(mk(sph(0.055, 6, 4), LM(cols[i % 5]), [fx, 0.42, fz])); }
  return g;
}
export function bench(x, z, ry) { const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = ry; b.userData.obRect = [0.85, 0.32]; b.userData.bench = true; for (let i = 0; i < 3; i++) b.add(mk(box(1.6, 0.05, 0.12), LM('#c98b55'), [0, 0.45, -0.16 + i * 0.16])); for (let i = 0; i < 2; i++) b.add(mk(box(1.6, 0.11, 0.04), LM('#c98b55'), [0, 0.66 + i * 0.16, -0.26], [-0.12, 0, 0])); for (const s of [-1, 1]) { b.add(mk(box(0.06, 0.45, 0.46), LM('#3d3a44'), [s * 0.7, 0.22, -0.02])); b.add(mk(box(0.05, 0.42, 0.05), LM('#3d3a44'), [s * 0.7, 0.66, -0.26], [-0.12, 0, 0])); } return b; }
export function fence(x0, z0, x1, z1, c = '#ffffff') { const g = new THREE.Group(); const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / 0.35)); const ry = Math.atan2(x1 - x0, z1 - z0); for (let i = 0; i <= n; i++) { const t = i / n; g.add(mk(box(0.07, 0.62, 0.05), LM(c), [x0 + (x1 - x0) * t, 0.31, z0 + (z1 - z0) * t], [0, ry, 0])); } for (const y of [0.22, 0.48]) g.add(mk(box(0.04, 0.06, L), LM(c), [(x0 + x1) / 2, y, (z0 + z1) / 2], [0, ry, 0])); return g; }
function bunting(a, b, cols) { const g = new THREE.Group(); const n = 14; const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.45, a[2] + (b[2] - a[2]) * t)); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.012, 4), LM('#8a7a6a')));
  for (let i = 1; i < n; i++) { const p = pts[i], q = pts[i + 1]; const f = mk(new THREE.ConeGeometry(0.13, 0.28, 3), LM(cols[i % cols.length], { side: THREE.DoubleSide }), [p.x, p.y - 0.14, p.z], [Math.PI, Math.atan2(q.x - p.x, q.z - p.z) + Math.PI / 2, 0], [1, 1, 0.12]); g.add(f); }
  return g; }

/* ---------- 분수대 ---------- */
const WATER_V = `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const WATER_F = `uniform float uT; uniform float uA; varying vec2 vUv; varying vec3 vW;
void main(){ float r = sin(length(vW.xz)*14.0 - uT*3.0)*0.5 + sin(vW.x*9.0 + uT*1.7)*0.25 + sin(vW.z*11.0 - uT*2.1)*0.25;
  vec3 c = mix(vec3(0.45,0.78,0.95), vec3(0.85,0.97,1.0), smoothstep(0.35, 0.9, r*0.5+0.5)); gl_FragColor = vec4(c, uA); }`;
const FALL_F = `uniform float uT; varying vec2 vUv; void main(){ float s = fract(vUv.y*3.0 + uT*1.6 + sin(vUv.x*40.0)*0.08); float a = 0.42 + 0.3*smoothstep(0.6, 1.0, s); vec3 c = mix(vec3(0.7,0.9,1.0), vec3(1.0), smoothstep(0.7,1.0,s)); gl_FragColor = vec4(c, a*(0.6+0.4*vUv.y)); }`;
export function fountain() {
  const g = new THREE.Group(), stone = LM('#efe4d4'), stone2 = LM('#e2d3bd'), U = { uT: { value: 0 } };
  const water = (r, y, a = 0.88) => { const m = new THREE.ShaderMaterial({ vertexShader: WATER_V, fragmentShader: WATER_F, uniforms: { uT: U.uT, uA: { value: a } }, transparent: true }); return mk(new THREE.CircleGeometry(r, 48), m, [0, y, 0], [-Math.PI / 2, 0, 0]); };
  // 아래 큰 물받이: 꽃잎 모양 테두리
  g.add(mk(cyl(2.55, 2.65, 0.22, 48), stone2, [0, 0.11, 0]));
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.add(mk(new THREE.TorusGeometry(0.62, 0.14, 8, 18, Math.PI), stone, [Math.cos(a) * 2.12, 0.5, Math.sin(a) * 2.12], [0, -a + Math.PI / 2, 0], [1, 0.75, 1])); g.add(mk(cyl(0.14, 0.17, 0.62, 10), stone, [Math.cos(a + Math.PI / 12) * 2.5, 0.31, Math.sin(a + Math.PI / 12) * 2.5])); }
  g.add(mk(new THREE.TorusGeometry(2.5, 0.13, 10, 64), stone, [0, 0.6, 0], [Math.PI / 2, 0, 0]));
  g.add(mk(cyl(2.42, 2.42, 0.5, 48, 1, true), stone2, [0, 0.35, 0]));
  g.add(water(2.4, 0.5));
  // 연잎 · 꽃
  for (const [x, z, s] of [[1.2, 0.9, 1], [-1.4, -0.6, 0.8], [0.4, -1.7, 0.9], [-0.9, 1.5, 0.7]]) { g.add(mk(new THREE.CircleGeometry(0.22 * s, 14, 0.4, Math.PI * 1.8), LM('#7cc46a', { side: THREE.DoubleSide }), [x, 0.52, z], [-Math.PI / 2, 0, 0])); g.add(mk(sph(0.07 * s, 8, 6), LM('#ffb3c6'), [x + 0.05, 0.57, z])); }
  // 기둥 + 가운데 접시
  g.add(mk(cyl(0.32, 0.46, 1.0, 16), stone, [0, 1.0, 0])); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.add(mk(box(0.08, 0.9, 0.1), stone2, [Math.cos(a) * 0.36, 1.0, Math.sin(a) * 0.36], [0, -a, 0])); }
  const bowl = (r, y) => { g.add(mk(new THREE.SphereGeometry(r, 32, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), stone, [0, y, 0], [0, 0, 0], [1, 0.45, 1])); g.add(mk(new THREE.TorusGeometry(r, 0.07, 8, 40), stone, [0, y, 0], [Math.PI / 2, 0, 0])); g.add(water(r - 0.05, y - 0.01)); };
  bowl(1.25, 1.62); g.add(mk(cyl(0.18, 0.26, 0.62, 14), stone, [0, 1.95, 0])); bowl(0.62, 2.3);
  // 떨어지는 물줄기 (접시 가장자리 → 아래)
  const fall = (r, y0, y1, n = 1) => { const m = new THREE.ShaderMaterial({ vertexShader: WATER_V, fragmentShader: FALL_F, uniforms: { uT: U.uT }, transparent: true, depthWrite: false, side: THREE.DoubleSide }); const c = mk(new THREE.CylinderGeometry(r, r * 1.08, y0 - y1, 40, 1, true), m, [0, (y0 + y1) / 2, 0]); c.renderOrder = 3; g.add(c); };
  fall(1.27, 1.6, 0.52); fall(0.64, 2.28, 1.64);
  // 꼭대기: 물 뿜는 고양이 조각 (하얀 돌)
  const cat = new THREE.Group(); cat.position.y = 2.32; const ws = LM('#f8f4ec');
  cat.add(mk(sph(0.24, 16, 12), ws, [0, 0.22, 0], [0, 0, 0], [1, 0.9, 0.95])); cat.add(mk(sph(0.27, 16, 12), ws, [0, 0.58, 0.02], [0, 0, 0], [1.25, 0.85, 1]));
  for (const s of [-1, 1]) cat.add(mk(new THREE.ConeGeometry(0.1, 0.18, 4), ws, [s * 0.18, 0.82, 0], [0, Math.PI / 4, -s * 0.2]));
  cat.add(mk(sph(0.06, 8, 6), ws, [0.24, 0.12, -0.12])); cat.add(mk(cyl(0.035, 0.03, 0.28, 6), ws, [0.28, 0.24, -0.18], [0.4, 0, -0.5]));
  cat.add(mk(sph(0.03, 6, 4), LM('#6b5a4a'), [-0.09, 0.6, 0.24])); cat.add(mk(sph(0.03, 6, 4), LM('#6b5a4a'), [0.09, 0.6, 0.24]));
  g.add(cat);
  // 위로 솟는 물방울
  const drops = []; const dm = new THREE.MeshBasicMaterial({ color: '#e6f7ff', transparent: true, opacity: 0.85 });
  for (let i = 0; i < 36; i++) { const d = mk(sph(0.035, 6, 4), dm); d.userData.ph = i / 36; d.userData.a = (i * 2.399) % (Math.PI * 2); g.add(d); drops.push(d); }
  g.userData.tick = (t) => { U.uT.value = t; for (const d of drops) { const k = (t * 0.55 + d.userData.ph) % 1; const rr2 = 0.08 + k * 0.62; d.position.set(Math.cos(d.userData.a) * rr2, 3.25 + k * 0.5 - k * k * 1.3, Math.sin(d.userData.a) * rr2); } };
  return g;
}

/* ---------- 가게 외관 ---------- */
// 가게 컨셉별 외관 (실제 동네 가게 느낌: 큰 쇼윈도 · 문 · 차양 · 간판 · 화분 · 2층 창 · 지붕)
const STYLE = {
  s_mongle:  { wall: ['siding', '#fff3e6'], trim: '#8a5a3a', roof: '#c96a4a', awn: ['#f6c99a', '#ffffff'], door: '#8a5a3a', deco: 'pole', win: 'salon' , lay: 'left', roofType: 'gable' , awnType: 'stripe' , upN: 2, upShape: 'rect', signType: 'board'},
  s_poppop:  { wall: ['siding', '#ffd6ec'], trim: '#5a2a6a', roof: '#7a5ac8', awn: ['#ff9fd0', '#ffffff'], door: '#5a2a6a', deco: 'neon', win: 'salon' , lay: 'center', roofType: 'flat' , awnType: 'canopy' , upN: 3, upShape: 'round', signType: 'letters'},
  s_twinkle: { wall: ['brick', '#ffe3a8'], trim: '#6a4a1a', roof: '#e8a33a', awn: ['#ffe08a', '#ffffff'], door: '#c98b55', deco: 'stars', win: 'acc' , lay: 'right', roofType: 'barrel' , awnType: 'round' , upN: 1, upShape: 'arch', signType: 'board'},
  s_petal:   { wall: ['siding', '#ffe8ef'], trim: '#7a3a4a', roof: '#e88aa0', awn: ['#ffc4d6', '#ffffff'], door: '#ffffff', deco: 'flowers', win: 'acc' , lay: 'center', roofType: 'gable' , awnType: 'none', bay: 1 , upN: 2, upShape: 'arch', signType: 'hanging'},
  s_school:  { wall: ['brick', '#c9d8f0'], trim: '#2a3a6a', roof: '#3a4a7a', awn: ['#a8c4ff', '#ffffff'], door: '#2a3a6a', deco: 'flag', win: 'clothes' , lay: 'center', roofType: 'flat' , awnType: 'canopy' , upN: 3, upShape: 'rect', signType: 'letters'},
  s_pajama:  { wall: ['siding', '#e4f6d8'], trim: '#3a6a2a', roof: '#7cc46a', awn: ['#c8f0b0', '#ffffff'], door: '#ffffff', deco: 'cloud', win: 'clothes' , lay: 'left', roofType: 'barrel' , awnType: 'round' , upN: 1, upShape: 'round', signType: 'board'},
  s_hats:    { wall: ['brick', '#efdcc4'], trim: '#6a4a2a', roof: '#a8744a', awn: ['#e8d4b8', '#a8744a'], door: '#6a4a2a', deco: 'hat', win: 'clothes' , lay: 'right', roofType: 'gable' , awnType: 'stripe' , upN: 2, upShape: 'rect', signType: 'hanging'},
  s_bags:    { wall: ['siding', '#fff0d6'], trim: '#7a4a1a', roof: '#d88a3a', awn: ['#ffd59a', '#ffffff'], door: '#7a4a1a', deco: 'bag', win: 'bag' , lay: 'center', roofType: 'barrel' , awnType: 'none', bay: 1 , upN: 3, upShape: 'arch', signType: 'board'},
  s_interior:{ wall: ['siding', '#e8f4e8'], trim: '#2a5a3a', roof: '#4a8a5a', awn: ['#d8ecd8', '#2a5a3a'], door: '#2a5a3a', deco: 'lamp', win: 'room' , lay: 'left', roofType: 'flat' , awnType: 'canopy', bay: 1 , upN: 1, upShape: 'rect', signType: 'letters'},
  s_emoji:   { wall: ['brick', '#fff6c4'], trim: '#7a5a1a', roof: '#ffc23d', awn: ['#fff0a8', '#ffffff'], door: '#ff9a3c', deco: 'bigcat', win: 'emoji' , lay: 'right', roofType: 'flat' , awnType: 'round' , upN: 2, upShape: 'round', signType: 'board'},
  s_board:   { wall: ['siding', '#d6e8ff'], trim: '#2a3a6a', roof: '#3a6ad8', awn: ['#ffd25a', '#2a3a6a'], door: '#2a3a6a', deco: 'dice', win: 'room', lay: 'center', roofType: 'gable', awnType: 'stripe', upN: 3, upShape: 'round', signType: 'letters' },
  s_xmas:    { wall: ['brick', '#f6e2d0'], trim: '#2f6a3e', roof: '#c8323a', awn: ['#e8484f', '#ffffff'], door: '#2f6a3e', deco: 'xmas', win: 'room', lay: 'center', roofType: 'gable', awnType: 'stripe', upN: 2, upShape: 'arch', signType: 'letters' },
  s_gacha:   { wall: ['brick', '#ffd8d8'], trim: '#6a2a2a', roof: '#e85a5a', awn: ['#ffb0b0', '#ffffff'], door: '#6a2a2a', deco: 'capsule', win: 'gacha' , lay: 'center', roofType: 'gable' , awnType: 'stripe' , upN: 3, upShape: 'round', signType: 'letters'},
};
export const SHOP_W = 6.4, SHOP_D = 5.2;
function windowTex(S, kind) {
  return canvasTex('win' + S.id, 256, 192, (x, w, hh) => {
    const g = x.createLinearGradient(0, 0, 0, hh); g.addColorStop(0, '#fff8ee'); g.addColorStop(1, new THREE.Color(S.color).lerp(new THREE.Color('#ffffff'), 0.4).getStyle()); x.fillStyle = g; x.fillRect(0, 0, w, hh);
    x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.moveTo(20, 0); x.lineTo(70, 0); x.lineTo(10, hh); x.lineTo(-40, hh); x.fill();   // 유리 반사
    const shelf = (y) => { x.fillStyle = '#c99a6b'; x.fillRect(10, y, w - 20, 6); };
    const pal = ['#ff9eb5', '#9ad7ff', '#ffe08a', '#a6e3c4', '#cdb4ff', '#ffb066'];
    if (kind === 'salon') { for (let i = 0; i < 3; i++) { x.fillStyle = '#ffffff'; rr(x, 22 + i * 76, 30, 56, 80, 26); x.fill(); x.strokeStyle = '#e8c08a'; x.lineWidth = 5; x.stroke(); for (let k = 0; k < 6; k++) { x.fillStyle = '#ffe9a8'; x.beginPath(); x.arc(22 + i * 76 + 28 + Math.cos(k) * 30, 70 + Math.sin(k) * 42, 4, 0, 7); x.fill(); } } shelf(140); pal.forEach((c, i) => { x.fillStyle = c; rr(x, 20 + i * 38, 110, 18, 30, 4); x.fill(); }); }
    else if (kind === 'acc') { x.fillStyle = '#f0e2cc'; x.fillRect(16, 16, w - 32, 110); x.fillStyle = '#d9c4a5'; for (let j = 0; j < 5; j++) for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(30 + i * 25, 30 + j * 22, 2, 0, 7); x.fill(); } for (let i = 0; i < 9; i++) { x.fillStyle = pal[i % 6]; x.beginPath(); x.arc(30 + i * 25, 52 + (i % 3) * 22, 8, 0, 7); x.fill(); } shelf(150); }
    else if (kind === 'clothes') { x.fillStyle = '#9a9aa6'; x.fillRect(20, 30, w - 40, 5); for (let i = 0; i < 7; i++) { x.fillStyle = pal[(i + S.id.length) % 6]; x.beginPath(); x.moveTo(30 + i * 30, 40); x.lineTo(54 + i * 30, 40); x.lineTo(58 + i * 30, 110); x.lineTo(26 + i * 30, 110); x.fill(); } shelf(150); }
    else if (kind === 'bag') { for (let r = 0; r < 2; r++) { shelf(80 + r * 70); for (let i = 0; i < 5; i++) { x.fillStyle = pal[(i + r * 2) % 6]; rr(x, 22 + i * 44, 32 + r * 70, 32, 46, 9); x.fill(); x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 3; x.beginPath(); x.arc(38 + i * 44, 34 + r * 70, 9, Math.PI, 0); x.stroke(); } } }
    else if (kind === 'room') { x.fillStyle = '#e9d8b8'; x.fillRect(0, 120, w, 72); x.fillStyle = '#a8c47a'; rr(x, 40, 90, 120, 50, 14); x.fill(); x.fillStyle = '#fff4c4'; x.beginPath(); x.moveTo(200, 40); x.lineTo(230, 40); x.lineTo(240, 70); x.lineTo(190, 70); x.fill(); x.fillStyle = '#8a6a4a'; x.fillRect(213, 70, 4, 70); }
    else if (kind === 'emoji') { for (let i = 0; i < 4; i++) { x.fillStyle = ['#ffe7b3', '#c9c9cf', '#ffb3c6', '#a9d6ff'][i]; x.beginPath(); x.arc(40 + i * 60, 80, 24, 0, 7); x.fill(); x.fillStyle = '#5b3f24'; x.beginPath(); x.arc(32 + i * 60, 76, 3, 0, 7); x.arc(48 + i * 60, 76, 3, 0, 7); x.fill(); } shelf(130); }
    else if (kind === 'gacha') { for (let i = 0; i < 3; i++) { x.fillStyle = pal[i * 2]; rr(x, 22 + i * 76, 90, 56, 70, 8); x.fill(); x.fillStyle = 'rgba(220,240,255,.85)'; x.beginPath(); x.arc(50 + i * 76, 66, 28, 0, 7); x.fill(); for (let k = 0; k < 5; k++) { x.fillStyle = pal[(k + i) % 6]; x.beginPath(); x.arc(40 + i * 76 + (k % 3) * 9, 70 + Math.floor(k / 3) * 10, 6, 0, 7); x.fill(); } } }
  });
}
// 간판 글자판: 바로 뒤 판자와 깜빡이며 겹치지 않게 앞으로 당겨 그림
export function liftSigns(root) { root.traverse(o => { if (o.isMesh && o.geometry && o.geometry.type === 'PlaneGeometry' && o.material && o.material.map && o.material.transparent) { o.material.polygonOffset = true; o.material.polygonOffsetFactor = -4; o.material.polygonOffsetUnits = -4; o.renderOrder = 2; } }); }
export function buildFacade(S) {
  const st = STYLE[S.id], W = SHOP_W, D = SHOP_D, H1 = 3.2, H2 = 1.6, g = new THREE.Group();
  const wallMat = new THREE.MeshLambertMaterial({ map: st.wall[0] === 'brick' ? brick(st.wall[1], '#e9dccb', [3, 2.2]) : siding(st.wall[1], [3, 3]) });
  const sideMat = new THREE.MeshLambertMaterial({ map: st.wall[0] === 'brick' ? brick(st.wall[1], '#e9dccb', [2.4, 2.2]) : siding(st.wall[1], [2.4, 3]) });
  const trim = LM(st.trim), white = LM('#fffaf2'), H = H1 + H2;
  // 몸통 (앞면은 문·창문 구멍을 남기고 조각으로)
  g.add(mk(box(W, H, D), sideMat, [0, H / 2, 0]));
  const fz = D / 2 + 0.02;
  g.add(mk(new THREE.PlaneGeometry(W, H), wallMat, [0, H / 2, fz]));
  // 기초 · 2층 띠
  g.add(mk(box(W + 0.12, 0.34, D + 0.12), LM('#d8c8b2'), [0, 0.17, 0]));
  g.add(mk(box(W + 0.16, 0.16, D + 0.16), trim, [0, H1 + 0.08, 0]));
  const rt = st.roofType || 'gable';
  if (rt === 'gable') {
  // 지붕 (박공) + 처마
    const roofMat = new THREE.MeshLambertMaterial({ map: roofTiles(st.roof, [3, 2]), side: THREE.DoubleSide });
    const rh = 1.5, ov = 0.35;
    for (const s of [-1, 1]) { const len = Math.hypot(W / 2 + ov, rh); const rf = mk(box(len, 0.1, D + 2 * ov), roofMat, [s * (W / 4 + ov / 2 - 0.02), H + rh / 2, 0], [0, 0, -s * Math.atan2(rh, W / 2 + ov)]); g.add(rf); }
    const gable = new THREE.Shape(); gable.moveTo(-W / 2, 0); gable.lineTo(W / 2, 0); gable.lineTo(0, rh); gable.closePath();
    for (const s of [-1, 1]) g.add(mk(new THREE.ShapeGeometry(gable), sideMat, [0, H, s * (D / 2 + 0.01)], [0, s < 0 ? Math.PI : 0, 0]));
    g.add(mk(box(0.16, 0.16, D + 2 * ov + 0.05), trim, [0, H + rh + 0.04, 0]));
  }
  else if (rt === 'flat') {   // 평지붕 + 난간 + 옥상 간판
    g.add(mk(box(W + 0.3, 0.12, D + 0.3), trim, [0, H + 0.06, 0])); for (const [x, z, w, d] of [[0, D / 2 + 0.1, W + 0.3, 0.12], [0, -D / 2 - 0.1, W + 0.3, 0.12], [W / 2 + 0.1, 0, 0.12, D + 0.3], [-W / 2 - 0.1, 0, 0.12, D + 0.3]]) g.add(mk(box(w, 0.5, d), new THREE.MeshLambertMaterial({ map: (st.wall[0] === 'brick' ? brick : (c, l, r) => siding(c, r))(st.wall[1], '#e9dccb', [2, 0.4]) }), [x, H + 0.3, z]));
    const rs = new THREE.Group(); rs.position.set(0, H + 0.9, D / 2 - 0.3); rs.add(mk(box(0.06, 0.8, 0.06), LM('#3d3a44'), [-1.4, -0.2, -0.1])); rs.add(mk(box(0.06, 0.8, 0.06), LM('#3d3a44'), [1.4, -0.2, -0.1])); rs.add(mk(box(3.3, 0.72, 0.1), LM('#fffaf2'), [0, 0.2, 0])); rs.add(mk(new THREE.PlaneGeometry(3.1, 0.6), new THREE.MeshBasicMaterial({ transparent: true, map: signTex(S.name, st.roof, '#fff', 768, 144, 72) }), [0, 0.2, 0.06])); g.add(rs);
  } else {   // 둥근 지붕 (아치)
    const bar = mk(new THREE.CylinderGeometry(W / 2 + 0.25, W / 2 + 0.25, D + 0.6, 32, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshLambertMaterial({ map: roofTiles(st.roof, [4, 2]), side: THREE.DoubleSide }), [0, H, 0], [Math.PI / 2, 0, Math.PI / 2], [1, 1, 0.45]); g.add(bar);
    const half = new THREE.Shape(); half.absarc(0, 0, W / 2, 0, Math.PI, false); half.closePath();
    for (const sz of [-1, 1]) g.add(mk(new THREE.ShapeGeometry(half, 24), sideMat, [0, H, sz * (D / 2 + 0.01)], [0, sz < 0 ? Math.PI : 0, 0], [1, 0.45, 1]));
  }
  // 박공 동그란 창
  if (rt !== 'flat') { const ry2 = rt === 'barrel' ? H + 0.55 : H + 0.62, rr2 = rt === 'barrel' ? 0.3 : 0.36; g.add(mk(new THREE.CircleGeometry(rr2, 24), LM('#bfe3ff'), [0, ry2, fz + 0.01])); g.add(mk(new THREE.TorusGeometry(rr2, 0.05, 8, 24), white, [0, ry2, fz + 0.02])); }
  // 2층 창문: 가게마다 개수·모양이 다름 (네모 · 아치 · 동그라미), 화분 상자는 네모 창에만
  const upN = st.upN || 2, ush = st.upShape || 'rect';
  for (let k = 0; k < upN; k++) { const x = (k - (upN - 1) / 2) * (upN === 3 ? 1.9 : upN === 2 ? 3.2 : 0), y = H1 + 0.85;
    if (ush === 'round') { g.add(mk(new THREE.TorusGeometry(0.4, 0.07, 8, 28), white, [x, y, fz + 0.04])); g.add(mk(new THREE.CircleGeometry(0.38, 28), LM('#cfe9ff'), [x, y, fz + 0.03])); g.add(mk(box(0.04, 0.74, 0.02), white, [x, y, fz + 0.05])); g.add(mk(box(0.74, 0.04, 0.02), white, [x, y, fz + 0.05])); continue; }
    if (ush === 'arch') { g.add(mk(box(0.9, 0.7, 0.06), white, [x, y - 0.12, fz + 0.02])); g.add(mk(new THREE.CircleGeometry(0.45, 20, 0, Math.PI), white, [x, y + 0.23, fz + 0.02])); g.add(mk(new THREE.PlaneGeometry(0.74, 0.6), LM('#cfe9ff'), [x, y - 0.14, fz + 0.06])); g.add(mk(new THREE.CircleGeometry(0.37, 20, 0, Math.PI), LM('#cfe9ff'), [x, y + 0.16, fz + 0.06])); g.add(mk(box(0.04, 0.9, 0.02), white, [x, y, fz + 0.07])); continue; }
    g.add(mk(box(1.0, 0.9, 0.06), white, [x, y, fz + 0.02])); g.add(mk(new THREE.PlaneGeometry(0.84, 0.74), LM('#cfe9ff'), [x, y, fz + 0.06])); g.add(mk(box(0.05, 0.74, 0.02), white, [x, y, fz + 0.07])); g.add(mk(box(1.12, 0.1, 0.18), white, [x, H1 + 0.36, fz + 0.08]));
    g.add(mk(box(1.0, 0.2, 0.24), LM('#c98b55'), [x, H1 + 0.24, fz + 0.14])); for (let i = 0; i < 5; i++) g.add(mk(sph(0.08, 8, 6), LM(['#ff9eb5', '#ffe066', '#ffffff', '#ff8a6b', '#c9a8ff'][i]), [x - 0.38 + i * 0.19, H1 + 0.38, fz + 0.16]));
    for (const sx of [-1, 1]) g.add(mk(box(0.3, 0.9, 0.05), LM(st.awn[0]), [x + sx * 0.66, y, fz + 0.04])); }
  // 쇼윈도 + 문: 가게마다 배치가 다름 (가운데 문 · 왼쪽 문 · 오른쪽 문)
  const wt = windowTex(S, st.win), lay = st.lay || 'center';
  const doorX = lay === 'left' ? -1.95 : lay === 'right' ? 1.95 : 0;
  const wins = lay === 'center' ? [[-1.85, 2.0], [1.85, 2.0]] : [[-doorX * 0.5 - (doorX > 0 ? 0.0 : 0), 3.6]];
  for (const [x, ww] of wins) { const arch = st.win === 'acc' || st.win === 'room';
    g.add(mk(box(ww, 1.75, 0.1), trim, [x, 1.5, fz + 0.03])); g.add(mk(new THREE.PlaneGeometry(ww - 0.18, 1.57), new THREE.MeshBasicMaterial({ map: wt }), [x, 1.5, fz + 0.09]));
    for (let k = 1; k < Math.round(ww / 1.0); k++) g.add(mk(box(0.05, 1.57, 0.03), trim, [x - ww / 2 + k * ww / Math.round(ww / 1.0), 1.5, fz + 0.1]));
    if (arch) { g.add(mk(new THREE.CircleGeometry(ww / 2, 24, 0, Math.PI), trim, [x, 2.37, fz + 0.03], [0, 0, 0], [1, 0.32, 1])); g.add(mk(new THREE.CircleGeometry(ww / 2 - 0.1, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#fff4dc' }), [x, 2.38, fz + 0.07], [0, 0, 0], [1, 0.28, 1])); }
    g.add(mk(box(ww + 0.15, 0.12, 0.3), white, [x, 0.6, fz + 0.15])); }
  const door = new THREE.Group(); door.position.set(doorX, 0, fz + 0.02); g.add(door);
  door.add(mk(box(1.42, 2.46, 0.12), trim, [0, 1.38, 0])); door.add(mk(box(1.18, 2.24, 0.08), LM(st.door), [0, 1.3, 0.04])); door.add(mk(new THREE.PlaneGeometry(0.86, 1.0), LM('#d6efff'), [0, 1.72, 0.09])); door.add(mk(sph(0.05, 8, 6), LM('#d9b84a'), [0.42, 1.2, 0.12]));
  door.add(mk(box(1.7, 0.12, 0.55), LM('#d8c8b2'), [0, 0.06, 0.32])); door.add(mk(box(1.0, 0.05, 0.4), LM(S.color), [0, 0.13, 0.34]));
  door.add(mk(new THREE.PlaneGeometry(0.5, 0.2), new THREE.MeshBasicMaterial({ transparent: true, map: signTex(['OPEN', '영업중', 'WELCOME', '어서오세요'][S.id.length % 4], '#ffffff', st.trim, 256, 96, 40) }), [0, 2.02, 0.1]));
  // 돌출 간판 (길에서 잘 보이게 벽에서 튀어나온 작은 간판)
  { const bx = doorX + (doorX >= 0 ? 0.95 : -0.95); const bl = new THREE.Group(); bl.position.set(bx, 2.45, fz + 0.45); bl.add(mk(box(0.05, 0.05, 0.7), LM('#3d3a44'), [0, 0.38, -0.2])); bl.add(mk(box(0.06, 0.62, 0.62), trim, [0, 0, 0])); const st2 = signTex(S.name.replace(/ /g, ''), st.trim, '#fff', 256, 256, S.name.length > 6 ? 40 : 48);
    for (const sx of [-1, 1]) bl.add(mk(new THREE.PlaneGeometry(0.56, 0.56), new THREE.MeshBasicMaterial({ map: st2, transparent: true }), [sx * 0.035, 0, 0], [0, sx * Math.PI / 2, 0])); g.add(bl); }
  // 간판 + 차양
  const sgt = st.signType || 'board';
  if (sgt === 'board') { g.add(mk(box(4.4, 0.78, 0.14), trim, [0, H1 - 0.12, fz + 0.12])); g.add(mk(new THREE.PlaneGeometry(4.2, 0.64), new THREE.MeshBasicMaterial({ transparent: true, map: signTex(S.name, st.trim, '#ffffff', 768, 128, 68) }), [0, H1 - 0.12, fz + 0.22])); }
  else if (sgt === 'letters') { const lt = canvasTex('lt' + S.id, 768, 128, (x, w, hh) => { x.font = '900 86px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 14; x.strokeStyle = '#ffffff'; x.strokeText(S.name, w / 2, hh / 2 + 4); x.fillStyle = st.trim; x.fillText(S.name, w / 2, hh / 2 + 4); }); g.add(mk(box(4.3, 0.74, 0.06), LM('#fffaf2'), [0, H1 - 0.12, fz + 0.1])); g.add(mk(new THREE.PlaneGeometry(4.1, 0.68), new THREE.MeshBasicMaterial({ map: lt, transparent: true }), [0, H1 - 0.12, fz + 0.16])); }
  else { const hs = new THREE.Group(); hs.position.set(0, H1 - 0.05, fz + 0.1); for (const sx of [-1, 1]) hs.add(mk(cyl(0.012, 0.012, 0.3, 4), LM('#3d3a44'), [sx * 1.4, 0.15, 0])); hs.add(mk(box(3.2, 0.56, 0.08), trim, [0, -0.27, 0])); hs.add(mk(new THREE.PlaneGeometry(2.9, 0.42), new THREE.MeshBasicMaterial({ transparent: true, map: signTex(S.name, st.trim, '#ffffff', 768, 112, 64) }), [0, -0.28, 0.06])); g.add(hs); }
  const at = st.awnType || 'stripe';
  for (const [x, ww] of wins) {
    if (st.bay) { g.add(mk(box(ww + 0.1, 1.85, 0.42), trim, [x, 1.5, fz + 0.2])); g.add(mk(new THREE.PlaneGeometry(ww - 0.1, 1.6), new THREE.MeshBasicMaterial({ map: wt }), [x, 1.5, fz + 0.415])); g.add(mk(box(ww + 0.3, 0.1, 0.6), white, [x, 2.48, fz + 0.24])); g.add(mk(box(ww + 0.3, 0.14, 0.6), white, [x, 0.55, fz + 0.24])); }
    if (at === 'stripe') { const aw = mk(new THREE.PlaneGeometry(ww + 0.3, 0.9), new THREE.MeshLambertMaterial({ map: (() => { const t = stripeTex(st.awn[0], st.awn[1]).clone(); t.needsUpdate = true; t.wrapS = THREE.RepeatWrapping; t.repeat.set(Math.round(ww), 1); return t; })(), side: THREE.DoubleSide }), [x, 2.62, fz + 0.38], [-Math.PI / 2 + 0.95, 0, 0]); g.add(aw);
      const n = Math.round((ww + 0.3) / 0.385); for (let i = 0; i < n; i++) g.add(mk(new THREE.CircleGeometry(0.19, 12, Math.PI, Math.PI), LM(i % 2 ? st.awn[1] : st.awn[0], { side: THREE.DoubleSide }), [x - (ww + 0.3) / 2 + 0.19 + i * 0.385, 2.3, fz + 0.73])); }
    if (at === 'canopy') { g.add(mk(box(ww + 0.4, 0.12, 0.85), LM(st.awn[0]), [x, 2.62, fz + 0.45], [0.18, 0, 0])); g.add(mk(box(ww + 0.4, 0.2, 0.05), LM(st.trim), [x, 2.5, fz + 0.88])); for (const sx of [-1, 1]) g.add(mk(cyl(0.015, 0.015, 0.9, 4), LM('#3d3a44'), [x + sx * (ww / 2), 2.95, fz + 0.45], [-0.85, 0, 0])); }
    if (at === 'round') { const dome = mk(new THREE.CylinderGeometry(0.5, 0.5, ww + 0.3, 20, 1, false, 0, Math.PI), new THREE.MeshLambertMaterial({ map: (() => { const t = stripeTex(st.awn[0], st.awn[1]).clone(); t.needsUpdate = true; t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1); return t; })(), side: THREE.DoubleSide }), [x, 2.38, fz + 0.12], [0, 0, Math.PI / 2], [1, 1, 0.9]); g.add(dome); g.add(mk(box(ww + 0.34, 0.06, 0.06), LM(st.trim), [x, 2.38, fz + 0.57])); }
    if (at === 'none') { for (const sx of [-1, 1]) { const sh2 = mk(box(0.45, 1.7, 0.06), LM(st.awn[0]), [x + sx * (ww / 2 + 0.26), 1.5, fz + 0.066]); g.add(sh2); for (let k = 0; k < 6; k++) g.add(mk(box(0.38, 0.03, 0.02), LM(st.trim), [x + sx * (ww / 2 + 0.26), 0.82 + k * 0.27, fz + 0.106])); }
      g.add(mk(box(ww, 0.24, 0.3), LM('#c98b55'), [x, 0.45, fz + 0.5])); for (let i = 0; i < Math.round(ww * 4); i++) g.add(mk(sph(0.08, 8, 6), LM(['#ff9eb5', '#ffe066', '#ffffff', '#ff8a6b', '#c9a8ff'][i % 5]), [x - ww / 2 + 0.15 + i * 0.25, 0.62, fz + 0.52])); }
  }
  // 문 옆 화분 · 벽 등
  for (const s of [-1, 1]) { if (lay !== 'center' && Math.sign(s) !== Math.sign(-doorX)) continue; const p = new THREE.Group(); p.position.set(doorX + s * 0.98, 0, fz + 0.4); p.add(mk(cyl(0.2, 0.15, 0.36, 12), LM('#f2e6d6'), [0, 0.18, 0])); for (let i = 0; i < 5; i++) p.add(mk(sph(0.11, 8, 6), LM('#7cc46a'), [Math.cos(i * 1.3) * 0.09, 0.42 + (i % 2) * 0.1, Math.sin(i * 1.3) * 0.09])); g.add(p);
    g.add(mk(cyl(0.07, 0.05, 0.16, 8), LM('#3d3a44'), [doorX + s * 0.88, 2.5, fz + 0.12])); g.add(mk(sph(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3c4' }), [doorX + s * 0.88, 2.42, fz + 0.14])); }
  // 컨셉 장식
  const dx = W / 2 - 0.12;
  if (st.deco === 'pole') { const pole = new THREE.Group(); pole.position.set(doorX < 0 ? dx + 0.15 : -dx - 0.15, 1.6, fz + 0.1); pole.add(mk(cyl(0.1, 0.1, 1.1, 16), new THREE.MeshBasicMaterial({ map: canvasTex('pole', 64, 64, (x) => { for (let i = 0; i < 8; i++) { x.fillStyle = ['#e84a5a', '#ffffff', '#3a6ad8', '#ffffff'][i % 4]; x.save(); x.translate(0, i * 8); x.transform(1, 0.5, 0, 1, 0, 0); x.fillRect(-32, 0, 128, 8); x.restore(); } }, [1, 2]) }))); pole.add(mk(sph(0.12, 10, 8), white, [0, 0.62, 0])); pole.add(mk(sph(0.12, 10, 8), white, [0, -0.62, 0])); pole.userData.spin = pole.children[0]; g.add(pole); g.userData.anim = pole; }
  if (st.deco === 'neon') g.add(mk(new THREE.TorusGeometry(0.42, 0.04, 8, 32), new THREE.MeshBasicMaterial({ color: '#ff5ad8' }), [0, H + 0.62, fz + 0.04]));
  if (st.deco === 'stars' || st.deco === 'flowers') for (let i = 0; i < 7; i++) { const a = i / 6; g.add(mk(sph(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: st.deco === 'stars' ? '#fff3a0' : ['#ffb3c6', '#ffffff'][i % 2] }), [-2.0 + a * 4, H1 - 0.6 + Math.sin(a * Math.PI) * -0.0, fz + 0.24])); }
  if (st.deco === 'flowers') for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.add(mk(sph(0.11, 8, 6), LM(['#ffb3c6', '#ffffff', '#ff8fb8'][i % 3]), [s * (W / 2 + 0.05), 0.4 + i * 0.42, fz - 0.05]));
  if (st.deco === 'flag') { g.add(mk(cyl(0.025, 0.025, 1.2, 6), LM('#9aa4b8'), [dx, 2.8, fz + 0.4], [0.6, 0, 0])); g.add(mk(new THREE.PlaneGeometry(0.6, 0.38), LM('#a8c4ff', { side: THREE.DoubleSide }), [dx + 0.3, 3.1, fz + 0.65], [0.6, 0, 0])); }
  if (st.deco === 'cloud') { for (const [x, y, r] of [[-0.6, 0, 0.36], [0, 0.12, 0.44], [0.6, 0, 0.36]]) g.add(mk(sph(r, 14, 10), LM('#ffffff'), [x, H + 0.6 + y, fz + 0.2], [0, 0, 0], [1, 0.8, 0.4])); }
  if (st.deco === 'hat') { const h = new THREE.Group(); h.position.set(0, H + 0.62, fz + 0.2); h.add(mk(cyl(0.5, 0.5, 0.06, 24), LM('#e8c87a'), [0, 0, 0], [Math.PI / 2, 0, 0])); h.add(mk(cyl(0.26, 0.3, 0.3, 20), LM('#e8c87a'), [0, 0.08, 0.15], [Math.PI / 2, 0, 0])); h.add(mk(cyl(0.305, 0.305, 0.08, 20), LM('#e84a5a'), [0, 0.0, 0.08], [Math.PI / 2, 0, 0])); g.add(h); }
  if (st.deco === 'bag') { const b = buildBagModel({ b: 'pack', c: '#ffd59a', face: 'bear' }); b.position.set(0, H + 0.62, fz + 0.3); b.rotation.y = Math.PI; b.scale.setScalar(0.85); g.add(b); }
  if (st.deco === 'dice') {   // 지붕 위 큰 주사위 두 개
    const pip = n => canvasTex('dice' + n, 128, 128, (x, w) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, w); x.fillStyle = n === 1 ? '#e8473c' : '#2a3a6a'; const P = { 1: [[64, 64]], 2: [[34, 34], [94, 94]], 3: [[30, 30], [64, 64], [98, 98]], 4: [[34, 34], [94, 34], [34, 94], [94, 94]], 5: [[30, 30], [98, 30], [64, 64], [30, 98], [98, 98]], 6: [[34, 28], [94, 28], [34, 64], [94, 64], [34, 100], [94, 100]] }[n]; for (const [px, py] of P) { x.beginPath(); x.arc(px, py, n === 1 ? 20 : 13, 0, 7); x.fill(); } });
    const mats = [1, 6, 2, 5, 3, 4].map(n => new THREE.MeshLambertMaterial({ map: pip(n) }));
    for (const [x, y, ry, rz, s] of [[-0.45, H + 0.95, 0.5, 0.2, 0.7], [0.5, H + 0.82, -0.3, -0.1, 0.55]]) g.add(mk(box(s, s, s), mats, [x, y, fz - 0.2], [0.15, ry, rz]));
  }
  if (st.deco === 'lamp') { g.add(mk(cyl(0.03, 0.03, 0.5, 6), LM('#3d3a44'), [dx - 0.2, 2.95, fz + 0.3])); g.add(mk(new THREE.ConeGeometry(0.22, 0.24, 12, 1, true), LM('#4a8a5a', { side: THREE.DoubleSide }), [dx - 0.2, 2.62, fz + 0.3])); g.add(mk(sph(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3c4' }), [dx - 0.2, 2.55, fz + 0.3])); }
  if (st.deco === 'bigcat') { const img = new Image(); const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; img.onload = () => t.needsUpdate = true; img.src = stickerDataUrl('e_love', 256); g.add(mk(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ map: t, transparent: true }), [0, H + 0.6, fz + 0.06])); }
  if (st.deco === 'capsule') { const c = new THREE.Group(); c.position.set(0, H + 0.6, fz + 0.3); c.add(mk(new THREE.SphereGeometry(0.42, 20, 10, 0, 6.29, 0, Math.PI / 2), TM('#ff7a8a'))); c.add(mk(new THREE.SphereGeometry(0.42, 20, 10, 0, 6.29, Math.PI / 2, Math.PI / 2), TM('#ffffff'))); c.rotation.z = 0.35; g.add(c); g.userData.anim2 = c; }
  if (st.deco === 'xmas') { const t = xmasTree(1.5); t.position.set(-SHOP_W / 2 + 0.7, H + 0.05, fz - 0.6); g.add(t); g.userData.xtree = t; const p = presentPile(3, 0.35, 4); p.position.set(SHOP_W / 2 - 0.8, H + 0.05, fz - 0.5); g.add(p); const wr = wreath(0.42); wr.position.set(0, H + 0.55, fz + 0.15); g.add(wr); const ls = stringLights([-SHOP_W / 2 + 0.2, H - 0.1, fz + 0.2], [SHOP_W / 2 - 0.2, H - 0.1, fz + 0.2], 18, 0.25); g.add(ls); g.userData.xlights = ls; }
  // 가게 앞 물건 (가게마다 다름)
  const og = (x, z) => { const q = new THREE.Group(); q.position.set(x, 0, fz + z); g.add(q); return q; };
  const ox = lay === 'center' ? 2.5 : -doorX * 0.75, sideX = lay === 'center' ? -2.5 : -doorX * 0.25;
  if (S.id === 's_mongle' || S.id === 's_poppop') { const a = og(sideX, 0.75); a.rotation.y = 0.3; for (const sx of [-1, 1]) a.add(mk(box(0.6, 0.85, 0.04), LM('#3d3a44'), [0, 0.45, sx * 0.13], [sx * 0.18, 0, 0])); a.add(mk(new THREE.PlaneGeometry(0.5, 0.6), new THREE.MeshBasicMaterial({ map: canvasTex('chalk' + S.id, 128, 160, (x) => { x.fillStyle = '#2f3a36'; x.fillRect(0, 0, 128, 160); x.fillStyle = '#fff'; x.font = '800 22px sans-serif'; x.textAlign = 'center'; x.fillText('오늘의', 64, 40); x.fillText(S.id === 's_poppop' ? '컬러' : '커트', 64, 70); x.fillStyle = '#ffd25a'; x.fillText('추천!', 64, 104); x.fillStyle = '#ff9eb5'; x.beginPath(); x.arc(64, 132, 10, 0, 7); x.fill(); }) }), [0, 0.5, 0.165], [-0.18, 0, 0])); }
  if (S.id === 's_twinkle') { const t = og(ox, 0.85); t.add(mk(box(1.0, 0.06, 0.55), LM('#c99a6b'), [0, 0.7, 0])); for (const sx of [-1, 1]) t.add(mk(box(0.05, 0.7, 0.5), LM('#8a5a3a'), [sx * 0.45, 0.35, 0])); for (let i = 0; i < 3; i++) { t.add(mk(cyl(0.14, 0.11, 0.12, 10), LM('#e8c87a'), [-0.3 + i * 0.3, 0.79, 0])); for (let k = 0; k < 3; k++) t.add(mk(sph(0.04, 6, 4), TM(['#ff9eb5', '#ffe066', '#9ad7ff'][(k + i) % 3]), [-0.3 + i * 0.3 + (k - 1) * 0.05, 0.87, (k % 2) * 0.04])); } }
  if (S.id === 's_petal') for (let i = 0; i < 3; i++) { const b = og(ox - 0.35 + i * 0.35, 0.7); b.add(mk(cyl(0.15, 0.12, 0.34, 10), LM('#c9ced8'), [0, 0.17, 0])); for (let k = 0; k < 6; k++) b.add(mk(sph(0.07, 6, 4), LM(['#ffb3c6', '#ffffff', '#ffe066', '#c9a8ff'][(k + i) % 4]), [Math.cos(k) * 0.08, 0.44 + (k % 2) * 0.07, Math.sin(k) * 0.08])); }
  if (S.id === 's_school' || S.id === 's_hats' || S.id === 's_pajama') { const r = og(ox, 0.8); for (const sx of [-1, 1]) r.add(mk(cyl(0.025, 0.025, 1.3, 6), LM('#c9ced8'), [sx * 0.5, 0.65, 0])); r.add(mk(cyl(0.02, 0.02, 1.0, 6), LM('#c9ced8'), [0, 1.28, 0], [0, 0, Math.PI / 2])); const cols = S.id === 's_pajama' ? ['#9ad46a', '#ffe066', '#ffb3c6', '#7a9ab8'] : S.id === 's_hats' ? ['#d8404a', '#e8c87a', '#3a6ad8', '#7a5ac8'] : ['#2a3550', '#f6f6f2', '#3a8a5a', '#a8a8b0']; cols.forEach((c, i) => r.add(mk(box(0.18, 0.5, 0.06), TM(c), [-0.33 + i * 0.22, 0.98, 0]))); }
  if (S.id === 's_bags') { const st3 = og(ox, 0.8); st3.add(mk(cyl(0.03, 0.03, 1.1, 6), LM('#8a5a3a'), [0, 0.55, 0])); st3.add(mk(cyl(0.22, 0.24, 0.04, 12), LM('#8a5a3a'), [0, 0.02, 0])); const b = buildBagModel({ b: 'tote', c: '#efe6d2' }); b.scale.setScalar(0.7); b.position.set(0, 0.95, 0.06); st3.add(b); }
  if (S.id === 's_interior') { const so = og(ox, 0.45); so.add(mk(box(1.4, 0.4, 0.4), LM('#c98b55'), [0, 0.2, 0])); for (let i = 0; i < 4; i++) so.add(mk(new THREE.ConeGeometry(0.16, 0.5, 8), LM('#5fae5a'), [-0.5 + i * 0.33, 0.62, 0])); }
  if (S.id === 's_emoji') { const img = new Image(); const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; img.onload = () => t.needsUpdate = true; img.src = stickerDataUrl('e_thumb', 256); const sd = og(ox, 0.75); sd.add(mk(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide }), [0, 0.75, 0])); sd.add(mk(box(0.4, 0.06, 0.25), LM('#ffc23d'), [0, 0.045, 0])); }
  if (S.id === 's_gacha') for (const sx of [-1, 1]) { const m = buildMachine(sx < 0 ? 'g_bean' : 'g_store', 'yellow'); m.scale.setScalar(0.55); m.position.set(sx * 2.55, 0, fz + 0.3); g.add(m); m.traverse(o => { o.userData.machine = undefined; }); }
  // 옆 골목 쪽 홈통 · 에어컨
  g.add(mk(cyl(0.05, 0.05, H, 8), LM('#bcae9a'), [-W / 2 - 0.02, H / 2, D / 2 - 0.08])); g.add(mk(box(0.6, 0.45, 0.35), LM('#e9e9ee'), [W / 2 + 0.2, 1.0, -0.8]));
  g.userData.door = [doorX, D / 2 + 0.6];   // 문 앞 (가게 로컬)
  g.traverse(o => { if (o.isMesh) o.userData.facade = S.id; });
  door.traverse(o => { o.userData.door = S.id; });
  liftSigns(g); return g;
}

/* ---------- 마을 ---------- */
// 십자 길 (폭 5) + 광장(반지름 7) + 가게 11곳. 가게는 길에서 보도만큼 떨어져 서로 3칸 이상 띄움
export const TOWN = { RW: 2.6, SIDE: 1.6, PLAZA: 7.2, ARM: { N: 33, E: 33, W: 33, S: 16 } };
// 보드게임카페: 상점가 건물이지만 안은 따로 큰 맵(#/room/boardcafe)
export const BOARD_SHOP = { id: 's_board', name: '보드게임카페 냥냥', kind: '보드게임카페', color: '#7fb0ff', sign: '#2a3a6a', board: true };
export const LAYOUT = [
  ['s_mongle', 'N', -1, 14], ['s_poppop', 'N', 1, 14], ['s_school', 'N', -1, 24.5], ['s_pajama', 'N', 1, 24.5],
  ['s_twinkle', 'E', -1, 14], ['s_petal', 'E', 1, 14], ['s_hats', 'E', -1, 24.5], ['s_bags', 'E', 1, 24.5],
  ['s_interior', 'W', -1, 14], ['s_emoji', 'W', 1, 14], ['s_gacha', 'W', -1, 24.5], ...(FEATURES.boardCafe ? [['s_board', 'W', 1, 24.5]] : xmasShopOpen() ? [['s_xmas', 'W', 1, 24.5]] : []),
];
export const ARMV = { N: [0, -1], E: [1, 0], W: [-1, 0], S: [0, 1] };
export function shopFrame(arm, side, t) {
  const [ax, az] = ARMV[arm]; const px = -az * side, pz = ax * side;
  const d = TOWN.RW + TOWN.SIDE + SHOP_D / 2 + 0.4;
  return { cx: ax * t + px * d, cz: az * t + pz * d, yaw: Math.atan2(-px, -pz), fx: -px, fz: -pz };
}
export function buildTown(scene, { xmas = false } = {}) {
  XM = xmas;
  const { RW, SIDE, PLAZA, ARM } = TOWN, obstacles = [], doors = [], anims = [], fadeables = [];
  const regOb = x => { if (x.userData.obR) obstacles.push({ x: x.position.x, z: x.position.z, r: x.userData.obR }); if (x.userData.obRect) obstacles.push({ rect: true, cx: x.position.x, cz: x.position.z, yaw: x.rotation.y, hw: x.userData.obRect[0], hd: x.userData.obRect[1] }); };
  const _add = scene.add.bind(scene); scene.add = (...o) => { for (const x of o) if (x && x.isGroup && !x.userData.door) { fadeables.push(x); regOb(x); } return _add(...o); };
  { const gp = mk(new THREE.PlaneGeometry(140, 140), LM(xmas ? '#f3f8fb' : '#b6e09c'), [0, -0.02, 0], [-Math.PI / 2, 0, 0]); gp.userData.floor = true; scene.add(gp); }   // 잔디도 눌러서 걸어갈 수 있게
  // 잔디 무늬 (조금 진한 잔디 조각)
  for (let i = 0; i < 70; i++) { const a = i * 2.4, r = 12 + (i * 7.3) % 34; const p = mk(new THREE.CircleGeometry(1.2 + (i % 3) * 0.6, 12), LM(xmas ? '#e6eef3' : '#a8d68e'), [Math.cos(a) * r, -0.015, Math.sin(a) * r], [-Math.PI / 2, 0, 0]); scene.add(p); }
  // 길: 돌길(가운데) + 보도(양옆, 밝은 블록) + 연석
  const road = new THREE.MeshLambertMaterial({ map: cobble('#e9d6b6', 1) });
  for (const arm of ['N', 'E', 'W', 'S']) {
    const [ax, az] = ARMV[arm], L = ARM[arm];
    // 길·보도는 광장 가장자리부터 시작 → 네 갈래가 광장 안에서 서로 겹쳐 지지직(z-파이팅)대지 않게
    const r0 = RW, Lr = L - r0, s0 = Math.sqrt(Math.max(0, PLAZA * PLAZA - (RW + SIDE) * (RW + SIDE))) - 0.05, Ls = L - s0;
    const rt = road.map.clone(); rt.needsUpdate = true; rt.repeat.set(RW * 2 / 2.2, Lr / 2.2);
    const rm = mk(new THREE.PlaneGeometry(RW * 2, Lr), new THREE.MeshLambertMaterial({ map: rt }), [ax * (r0 + Lr / 2), 0.0, az * (r0 + Lr / 2)], [-Math.PI / 2, 0, ax ? Math.PI / 2 : 0]); rm.userData.floor = true; scene.add(rm);
    for (const s of [-1, 1]) {
      const st = tiles('#f6efe4', '#efe4d2', 4, [1, Ls / 1.6]).clone(); st.needsUpdate = true; st.repeat.set(1, Ls / 1.6);
      const sw = mk(new THREE.PlaneGeometry(SIDE, Ls), new THREE.MeshLambertMaterial({ map: st }), [ax * (s0 + Ls / 2) + (ax ? 0 : s * (RW + SIDE / 2)), 0.06, az * (s0 + Ls / 2) + (ax ? s * (RW + SIDE / 2) : 0)], [-Math.PI / 2, 0, ax ? Math.PI / 2 : 0]); sw.userData.floor = true; scene.add(sw);
      scene.add(mk(box(ax ? Ls : 0.14, 0.12, ax ? 0.14 : Ls), LM('#d6c7b0'), [ax * (s0 + Ls / 2) + (ax ? 0 : s * RW), 0.06, az * (s0 + Ls / 2) + (ax ? s * RW : 0)]));
    }
  }
  // 광장
  const pt = canvasTex('plaza2', 1024, 1024, (x, w) => { x.fillStyle = '#f3e4c8'; x.fillRect(0, 0, w, w); for (let r = 1; r < 15; r++) { const n = 8 + r * 6; for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2; x.fillStyle = (i + r) % 2 ? '#ecd9b6' : '#f6e9d0'; x.beginPath(); x.arc(w / 2, w / 2, r * 34, a0, a0 + Math.PI * 2 / n - 0.01); x.arc(w / 2, w / 2, r * 34 - 32, a0 + Math.PI * 2 / n - 0.01, a0, true); x.fill(); } } x.strokeStyle = '#e2a8a8'; x.lineWidth = 10; x.beginPath(); x.arc(w / 2, w / 2, 470, 0, 7); x.stroke(); });
  const pz = mk(new THREE.CircleGeometry(PLAZA, 64), new THREE.MeshLambertMaterial({ map: pt }), [0, 0.03, 0], [-Math.PI / 2, 0, 0]); pz.userData.floor = true; scene.add(pz);
  { // 분수 옆 빨간 우체통: 누르면 관리자에게 개선사항·피드백 편지
    const mb = new THREE.Group(); mb.position.set(-2.1, 0, 3.9); mb.rotation.y = 0.45; mb.userData.obR = 0.45; mb.userData.mailbox = true;
    const red = LM('#ff5a5a'), dk = LM('#3d3a44');
    mb.add(mk(cyl(0.07, 0.09, 0.62, 10), dk, [0, 0.31, 0])); mb.add(mk(cyl(0.22, 0.24, 0.06, 16), dk, [0, 0.03, 0]));
    mb.add(mk(box(0.62, 0.66, 0.5), red, [0, 0.95, 0])); mb.add(mk(new THREE.CylinderGeometry(0.31, 0.31, 0.5, 20, 1, false, 0, Math.PI), red, [0, 1.28, 0], [Math.PI / 2, 0, Math.PI / 2]));
    mb.add(mk(box(0.66, 0.05, 0.54), LM('#e04848'), [0, 1.28, 0])); mb.add(mk(box(0.4, 0.05, 0.02), dk, [0, 1.12, 0.26]));
    mb.add(mk(new THREE.PlaneGeometry(0.46, 0.18), new THREE.MeshBasicMaterial({ transparent: true, map: signTex('우체통', '#ffffff', '#ff5a5a', 256, 96, 52) }), [0, 0.88, 0.256]));
    mb.add(mk(box(0.22, 0.14, 0.02), LM('#ffffff'), [0, 0.68, 0.256])); mb.add(mk(new THREE.PlaneGeometry(0.2, 0.12), new THREE.MeshBasicMaterial({ transparent: true, map: signTex('의견♥', '#fff7ec', '#e04848', 128, 80, 36) }), [0, 0.68, 0.268]));
    const flag = new THREE.Group(); flag.position.set(0.33, 1.1, 0.1); flag.add(mk(box(0.03, 0.36, 0.03), dk, [0, 0.12, 0])); flag.add(mk(box(0.03, 0.14, 0.2), LM('#ffd25a'), [0, 0.25, -0.1])); mb.add(flag);
    for (let i = 0; i < 3; i++) { const lt = new THREE.Group(); lt.position.set(-0.05 + i * 0.05, 1.18 + i * 0.02, 0.27); lt.rotation.z = -0.25 + i * 0.25; lt.add(mk(box(0.16, 0.11, 0.008), LM(['#fff7ec', '#ffe3ef', '#e9f4ff'][i]))); mb.add(lt); }
    mb.userData.tick = t => { flag.rotation.x = Math.sin(t * 2) * 0.12; };
    mb.traverse(o => { o.userData.mailbox = true; }); scene.add(mb); anims.push(mb);
  }
  const F = fountain(); scene.add(F); anims.push(F); obstacles.push({ x: 0, z: 0, r: 2.75 });
  if (xmas) {   // 크리스마스: 분수 자리에 대형 트리 + 선물 더미
    F.visible = false; obstacles.push({ x: 0, z: 0, r: 3.25 });
    const T = new THREE.Group(); T.add(xmasTree(7.2)); T.add(presentPile(12, 3.0, 3)); const tl = new THREE.PointLight('#ffd59a', 3.0, 14, 1.4); tl.position.set(0, 3.2, 0); T.add(tl);
    T.userData.tick = t => { T.children[0].userData.tick(t); tl.intensity = 2.8 + Math.sin(t * 2.4) * 0.35; }; scene.add(T); anims.push(T);
    // 광장 입구마다 지팡이 사탕 기둥 + 기둥 사이 가랜드
    for (const [ax, az] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) { const px = -az, pz = ax, r = PLAZA + 0.7, w = RW + 0.45; const posts = [-1, 1].map(s => [ax * r + px * w * s, az * r + pz * w * s]);
      posts.forEach(([x, z], k) => { const c = candyCane(1.9); c.position.set(x, 0, z); c.rotation.y = Math.atan2(ax, az) + (k ? Math.PI : 0); scene.add(c); obstacles.push({ x, z, r: 0.22 }); });
      const gl = garland([posts[0][0], 2.0, posts[0][1]], [posts[1][0], 2.0, posts[1][1]], 14, 0.35, 10); scene.add(gl); anims.push(gl); }
    // 남쪽 잔디: 산타 썰매와 루돌프 두 마리 · 남서쪽: 눈사람 둘 · 동서 잔디: 선물 더미
    const sl = sleigh(1.25); sl.position.set(7.2, 0, 12.6); sl.rotation.y = Math.PI; scene.add(sl); obstacles.push({ x: 7.2, z: 12.7, r: 1.0 }, { x: 7.2, z: 11.8, r: 0.7 });
    for (const [x, z] of [[6.7, 10.2], [7.7, 10.2], [6.7, 8.9], [7.7, 8.9]].slice(0, 2)) { const r = reindeer(1.0); r.position.set(x, 0, z); r.rotation.y = Math.PI; scene.add(r); anims.push(r); obstacles.push({ x, z, r: 0.55 }); }
    for (const [x, z, s, ry] of [[-7.2, 12.2, 1.1, 0.4], [-8.6, 10.8, 0.85, 0.8]]) { const sm = snowman(s); sm.position.set(x, 0, z); sm.rotation.y = ry; scene.add(sm); obstacles.push({ x, z, r: 0.5 * s }); }
    for (const [x, z, n] of [[-11.5, 5.4, 4], [11.5, 5.4, 4], [-9.6, 11.6, 3]]) { const pp = presentPile(n, 0.5, n); pp.position.set(x, 0, z); scene.add(pp); obstacles.push({ x, z, r: 0.8 }); }
  }
  // 광장 둘레: 꽃밭 4개 (길 사이 모서리) + 벤치 + 가로등
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, r = PLAZA - 1.1; const fx = Math.cos(a) * r, fz = Math.sin(a) * r; scene.add(flowerBed(fx, fz, 2.6, 1.2, -a + Math.PI / 2)); obstacles.push({ x: fx, z: fz, r: 1.35 });
    const ba = a + 0.55, bb = a - 0.55; for (const q of [ba, bb]) { const bx = Math.cos(q) * (PLAZA - 1.2), bz = Math.sin(q) * (PLAZA - 1.2); scene.add(bench(bx, bz, -q - Math.PI / 2)); obstacles.push({ x: bx, z: bz, r: 0.75 }); }
    const lx = Math.cos(a) * (PLAZA + 0.3), lz = Math.sin(a) * (PLAZA + 0.3); scene.add(lampPost(lx, lz, 2.9)); obstacles.push({ x: lx, z: lz, r: 0.25 }); }
  // 광장 바깥 큰 나무 · 덤불 (모서리 잔디)
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; for (const [r, s] of [[PLAZA + 3.2, 1.5], [PLAZA + 6.5, 1.3]]) { scene.add(tree(Math.cos(a) * r, Math.sin(a) * r, s)); } scene.add(bush(Math.cos(a + 0.3) * (PLAZA + 1.6), Math.sin(a + 0.3) * (PLAZA + 1.6), 1.1)); scene.add(bush(Math.cos(a - 0.3) * (PLAZA + 1.6), Math.sin(a - 0.3) * (PLAZA + 1.6), 1.0, '#8ccf74')); }
  // 가게
  const shops = [];
  for (const [sid, arm, side, t] of LAYOUT) {
    const S = SHOPS.find(s => s.id === sid) || BOARD_SHOP, fr = shopFrame(arm, side, t), f = buildFacade(S);
    f.position.set(fr.cx, 0, fr.cz); f.rotation.y = fr.yaw; scene.add(f); if (f.userData.anim || f.userData.anim2) anims.push(f);
    if (f.userData.xtree) { f.userData.tick = t => { f.userData.xtree.userData.tick(t); f.userData.xlights.userData.tick(t); }; anims.push(f); }
    const c = Math.cos(fr.yaw), s2 = Math.sin(fr.yaw), dl = f.userData.door;
    const doorPos = [fr.cx + dl[0] * c + dl[1] * s2, fr.cz - dl[0] * s2 + dl[1] * c];
    doors.push({ id: sid, x: doorPos[0], z: doorPos[1], yaw: fr.yaw, fr });
    if (xmas) { const wr = wreath(0.28); wr.position.set(dl[0], 2.62, dl[1] + 0.12); f.add(wr);
      if (!f.userData.xtree) { const ls = stringLights([-SHOP_W / 2 + 0.15, 4.72, SHOP_D / 2 + 0.12], [SHOP_W / 2 - 0.15, 4.72, SHOP_D / 2 + 0.12], 20, 0.3); f.add(ls); f.userData.tick = t => ls.userData.tick(t); if (!anims.includes(f)) anims.push(f); } }
    obstacles.push({ shop: sid, fr, hw: SHOP_W / 2 + 0.25, hd: SHOP_D / 2 + 0.55 });
    shops.push({ S, fr, facade: f });
    // 가게 옆 골목: 나무 화분 · 울타리 · 덤불 (가게끼리 붙어 보이지 않게)
    for (const sx of [-1, 1]) { const lx = sx * (SHOP_W / 2 + 1.5), lz = -0.2; const wx = fr.cx + lx * c + lz * s2, wz = fr.cz - lx * s2 + lz * c; scene.add(planterTree(wx, wz, 1.05)); obstacles.push({ x: wx, z: wz, r: 0.55 }); }
    const bx = -(SHOP_D / 2 + 0.9), bwx = fr.cx + bx * s2, bwz = fr.cz + bx * c; scene.add(bush(bwx, bwz, 1.3));
    // 보도 위 가로등 · 벤치 (가게 사이)
  }
  // 길 따라: 가게 사이마다 가로등, 길 끝에 작은 공원 울타리
  for (const arm of ['N', 'E', 'W']) { const [ax, az] = ARMV[arm]; for (const t of [9, 19.25, 29.6]) for (const s of [-1, 1]) { const px = -az * s, pz2 = ax * s, x = ax * t + px * (RW + 0.35), z = az * t + pz2 * (RW + 0.35); scene.add(lampPost(x, z)); obstacles.push({ x, z, r: 0.22 }); }
    // 끝 막음: 꽃밭 + 울타리 + 표지판
    const L = ARM[arm], ex = ax * (L - 0.6), ez = az * (L - 0.6); scene.add(flowerBed(ex, ez, ax ? 1.1 : RW * 2 + 1, ax ? RW * 2 + 1 : 1.1)); obstacles.push({ x0: ex - (ax ? 0.6 : RW + 0.6), x1: ex + (ax ? 0.6 : RW + 0.6), z0: ez - (ax ? RW + 0.6 : 0.6), z1: ez + (ax ? RW + 0.6 : 0.6) });
    for (const t of [19.25]) { const x = ax * t, z = az * t; // 길 위 가랜드
      scene.add(bunting([x - az * (RW + 0.35), 3.0, z + ax * (RW + 0.35)], [x + az * (RW + 0.35), 3.0, z - ax * (RW + 0.35)], xmas ? ['#e8323a', '#2f8a4a', '#ffd34d', '#ffffff', '#e8323a'] : ['#ff9eb5', '#ffe066', '#9ad7ff', '#a6e3c4', '#cdb4ff'])); if (xmas) { const sl2 = stringLights([x - az * (RW + 0.35), 2.7, z + ax * (RW + 0.35)], [x + az * (RW + 0.35), 2.7, z - ax * (RW + 0.35)], 16, 0.5); scene.add(sl2); anims.push(sl2); } }
  }
  // 남쪽 입구: 아치 문 + 화분
  { const g = new THREE.Group(); g.position.set(0, 0, ARM.S - 0.4); for (const s of [-1, 1]) { g.add(mk(box(0.5, 3.6, 0.5), LM('#fffaf2'), [s * (RW + 0.45), 1.8, 0])); g.add(mk(box(0.62, 0.2, 0.62), LM('#e9dccb'), [s * (RW + 0.45), 3.65, 0])); scene.add(planterTree(s * (RW + 1.5), ARM.S - 1.4, 1)); obstacles.push({ x: s * (RW + 0.45), z: ARM.S - 0.4, r: 0.4 }, { x: s * (RW + 1.5), z: ARM.S - 1.4, r: 0.55 }); }
    const arc = new THREE.TorusGeometry(RW + 0.45, 0.16, 8, 32, Math.PI); g.add(mk(arc, LM('#ff9a6b'), [0, 3.6, 0])); g.add(mk(new THREE.PlaneGeometry(4.0, 0.7), new THREE.MeshBasicMaterial({ transparent: true, map: signTex('똥꼬양이 상점가', '#ff9a6b', '#fff', 768, 128, 70) }), [0, 4.6, 0.12])); g.add(mk(new THREE.PlaneGeometry(4.0, 0.7), new THREE.MeshBasicMaterial({ transparent: true, map: signTex('똥꼬양이 상점가', '#ff9a6b', '#fff', 768, 128, 70) }), [0, 4.6, -0.12], [0, Math.PI, 0])); scene.add(g); }
  // 남쪽 길 양옆: 꽃밭 · 벤치
  for (const s of [-1, 1]) { const x = s * (RW + SIDE + 1.2); scene.add(flowerBed(x, 11.5, 1.2, 4.2)); scene.add(bench(s * (RW + SIDE - 0.25), 9.3, s > 0 ? -Math.PI / 2 : Math.PI / 2)); obstacles.push({ x: s * (RW + SIDE - 0.25), z: 9.3, r: 0.75 }); }
  // 길 사이 잔디밭: 작은 공원 (연못 · 소풍 자리 · 꽃 정원 · 그네), 울타리
  const park = (cx, cz, kind) => {
    const g2 = new THREE.Group(); g2.position.set(cx, 0, cz); scene.add(g2);
    if (kind === 'pond') obstacles.push({ x: cx, z: cz, r: 3.1 });
    if (kind === 'garden') { obstacles.push({ x0: cx - 2.9, x1: cx + 2.9, z0: cz - 0.55, z1: cz + 0.55 }, { x: cx, z: cz - 2.6, r: 1.35 }); }
    if (kind === 'swing') obstacles.push({ x0: cx - 1.35, x1: cx + 1.35, z0: cz - 0.75, z1: cz + 0.75 });
    if (kind === 'pond') { g2.add(mk(new THREE.CircleGeometry(3.2, 40), LM('#d8c8a8'), [0, 0.01, 0], [-Math.PI / 2, 0, 0])); g2.add(mk(new THREE.CircleGeometry(2.9, 40), new THREE.MeshLambertMaterial({ color: '#8fd0f0' }), [0, 0.03, 0], [-Math.PI / 2, 0, 0])); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; g2.add(mk(sph(0.32 + (i % 3) * 0.08, 8, 6), LM('#cfc4b0'), [Math.cos(a) * 3.0, 0.08, Math.sin(a) * 3.0], [0, 0, 0], [1, 0.5, 1])); }
      for (const [x, z] of [[0.8, 0.6], [-1.2, -0.4], [0.2, -1.4]]) g2.add(mk(new THREE.CircleGeometry(0.3, 14, 0.4, 5.6), LM('#7cc46a'), [x, 0.04, z], [-Math.PI / 2, 0, 0]));
      const duck = new THREE.Group(); duck.position.set(-0.6, 0.06, 0.9); duck.add(mk(sph(0.2, 10, 8), LM('#ffe066'), [0, 0.12, 0], [0, 0, 0], [1.3, 0.8, 1])); duck.add(mk(sph(0.13, 10, 8), LM('#ffe066'), [0.18, 0.3, 0])); duck.add(mk(new THREE.ConeGeometry(0.05, 0.1, 6), LM('#ff9a3c'), [0.32, 0.29, 0], [0, 0, -Math.PI / 2])); g2.add(duck); g2.userData.duck = duck; anims.push(g2);
      g2.userData.tick = (t) => { duck.position.set(Math.cos(t * 0.3) * 1.5, 0.06, Math.sin(t * 0.3) * 1.5); duck.rotation.y = -t * 0.3 - Math.PI / 2; }; }
    if (kind === 'picnic') { g2.add(mk(new THREE.PlaneGeometry(2.2, 1.8), new THREE.MeshLambertMaterial({ map: canvasTex('picnic', 64, 64, (x) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = (i + j) % 2 ? '#ff8a8a' : '#ffffff'; x.fillRect(i * 16, j * 16, 16, 16); } }) }), [0, 0.02, 0], [-Math.PI / 2, 0, 0.3])); g2.add(mk(box(0.5, 0.3, 0.35), LM('#c98b55'), [0.4, 0.17, 0.2])); g2.add(mk(new THREE.TorusGeometry(0.18, 0.025, 6, 16, Math.PI), LM('#8a5a3a'), [0.4, 0.32, 0.2])); g2.add(mk(cyl(0.05, 0.05, 2.4, 6), LM('#ffffff'), [-1.6, 1.2, -0.6])); g2.add(mk(new THREE.ConeGeometry(1.5, 0.6, 16, 1, true), LM('#ff9eb5', { side: THREE.DoubleSide }), [-1.6, 2.5, -0.6])); }
    if (kind === 'garden') { for (let i = 0; i < 3; i++) g2.add(flowerBed(-2 + i * 2, 0, 1.6, 1.0, 0)); const gz = new THREE.Group(); gz.position.set(0, 0, -2.6); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; gz.add(mk(cyl(0.06, 0.06, 2.0, 6), LM('#fffaf2'), [Math.cos(a) * 1.2, 1.0, Math.sin(a) * 1.2])); } gz.add(mk(new THREE.ConeGeometry(1.6, 0.9, 6), LM('#e88aa0'), [0, 2.45, 0])); gz.add(mk(cyl(1.2, 1.2, 0.12, 6), LM('#e9dccb'), [0, 0.06, 0])); g2.add(gz); }
    if (kind === 'swing') { for (const sx of [-1, 1]) { g2.add(mk(cyl(0.06, 0.06, 2.4, 6), LM('#e85a5a'), [sx * 1.1, 1.1, -0.3], [0.25, 0, 0])); g2.add(mk(cyl(0.06, 0.06, 2.4, 6), LM('#e85a5a'), [sx * 1.1, 1.1, 0.3], [-0.25, 0, 0])); } g2.add(mk(cyl(0.05, 0.05, 2.3, 6), LM('#e85a5a'), [0, 2.25, 0], [0, 0, Math.PI / 2])); for (const sx of [-0.5, 0.5]) { for (const q of [-0.18, 0.18]) g2.add(mk(cyl(0.01, 0.01, 1.6, 4), LM('#9aa4b8'), [sx + q, 1.45, 0])); g2.add(mk(box(0.46, 0.05, 0.2), LM('#ffe066'), [sx, 0.65, 0])); } g2.add(mk(new THREE.CircleGeometry(1.8, 24), LM('#e9d6b6'), [0, 0.01, 0], [-Math.PI / 2, 0, 0])); }
    return g2;
  };
  park(19, -19, 'pond'); park(-19, -19, 'picnic'); park(18, 16, 'garden'); park(-17, 16, 'swing');
  for (const [cx, cz] of [[19, -19], [-19, -19], [18, 16], [-17, 16]]) { for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4; scene.add(tree(cx + Math.cos(a) * 5.4, cz + Math.sin(a) * 5.4, 1.15 + (i % 2) * 0.2)); } scene.add(bush(cx + 3.6, cz - 3.4, 1.2)); scene.add(bush(cx - 3.8, cz + 3.2, 1.1, '#8ccf74')); }
  // 가게 뒤 산울타리
  for (const sh of shops) { const fr = sh.fr; const c = Math.cos(fr.yaw), s2 = Math.sin(fr.yaw); for (let i = -2; i <= 2; i++) { const lx = i * 1.4, lz = -SHOP_D / 2 - 1.6; scene.add(bush(fr.cx + lx * c + lz * s2, fr.cz - lx * s2 + lz * c, 0.9, i % 2 ? '#7cc46a' : '#8ccf74')); } }
  // 마을 뒤 낮은 언덕 · 멀리 집들 (배경)
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + 0.2, r = 48; scene.add(mk(sph(9 + (i % 3) * 3, 16, 10), LM(i % 2 ? '#a3d48b' : '#99cd80'), [Math.cos(a) * r, -4, Math.sin(a) * r], [0, 0, 0], [1.6, 0.7, 1.2])); }
  scene.add = _add; liftSigns(scene);
  XM = false;
  return { obstacles, doors, anims, shops, fadeables };
}

/* ---------- 가게 내부 (10 × 7, 공부방의 1/2) ---------- */
export const IW = 10, ID = 7, IH = 3.4;
// 실제 가게 인테리어 참고: 미용실(거울 스테이션·샴푸대·대기 소파) · 소품샵(타공판 벽·유리 진열장) · 옷가게(행거·탈의실) · 가방점(벽 큐브 선반) · 인테리어샵(쇼룸) · 캐릭터샵(대형 인형) · 뽑기방(기계 줄)
const INSIDE = {
  s_mongle:  { floor: () => woodFloor('#e9cfa8', '#e2c49a', [3, 2]), wall: () => wallpaper('#fff6ea', '#f3e2cc', 'stripe', [4, 1.4]), base: '#c99a6b' },
  s_poppop:  { floor: () => tiles('#ffffff', '#ffe0f0', 8, [3, 2]), wall: () => wallpaper('#fff0f8', '#ffd6ec', 'dots', [4, 1.4]), base: '#b48cff' },
  s_twinkle: { floor: () => woodFloor('#f2dcb6', '#ecd2a8', [3, 2]), wall: () => wallpaper('#fffaf0', '#ffe8a8', 'stars', [4, 1.4]), base: '#e8a33a' },
  s_petal:   { floor: () => tiles('#fff8fa', '#ffe8ef', 6, [3, 2]), wall: () => wallpaper('#fff7f9', '#ffd1dc', 'hearts', [4, 1.4]), base: '#e88aa0' },
  s_school:  { floor: () => woodFloor('#d8c4a4', '#cfba98', [3, 2]), wall: () => wallpaper('#eef3fb', '#dbe5f6', 'check', [4, 1.4]), base: '#2a3a6a' },
  s_pajama:  { floor: () => tiles('#fbfff6', '#e8f6d8', 6, [3, 2]), wall: () => wallpaper('#f6fff0', '#e0f3d2', 'dots', [4, 1.4]), base: '#7cc46a' },
  s_hats:    { floor: () => woodFloor('#c9a27a', '#bf986e', [3, 2]), wall: () => wallpaper('#f8efe2', '#ead9c0', 'stripe', [4, 1.4]), base: '#6a4a2a' },
  s_bags:    { floor: () => woodFloor('#ecd2a8', '#e4c89c', [3, 2]), wall: () => wallpaper('#fff7ea', '#ffe6c0', 'check', [4, 1.4]), base: '#d88a3a' },
  s_interior:{ floor: () => woodFloor('#d9c4a0', '#d0ba94', [3, 2]), wall: () => wallpaper('#f4faf4', '#dcefdc', 'stripe', [4, 1.4]), base: '#4a8a5a' },
  s_emoji:   { floor: () => tiles('#fffbe6', '#fff0b0', 8, [3, 2]), wall: () => wallpaper('#fffdf0', '#fff0a8', 'hearts', [4, 1.4]), base: '#ffc23d' },
  s_xmas:    { floor: () => woodFloor('#b88a5e', '#a87c52', [3, 2]), wall: () => wallpaper('#fff4ec', '#f2d6c8', 'stripe', [4, 1.4]), base: '#c8323a' },
  s_gacha:   { floor: () => tiles('#ffffff', '#ffe2e2', 8, [3, 2]), wall: () => wallpaper('#fff6f6', '#ffd8d8', 'dots', [4, 1.4]), base: '#e85a5a' },
};
export function buildInterior(S, kind) {
  const g = new THREE.Group(), cfg = INSIDE[S.id], hw = IW / 2, hd = ID / 2, blocks = [];
  const floorM = new THREE.MeshLambertMaterial({ map: cfg.floor() }), wallM = new THREE.MeshLambertMaterial({ map: cfg.wall() }), base = LM(cfg.base), white = LM('#fffaf2');
  const add = (m) => { g.add(m); return m; };
  const fl = add(mk(new THREE.PlaneGeometry(IW, ID), floorM, [0, 0, 0], [-Math.PI / 2, 0, 0])); fl.userData.floor = true;
  add(mk(new THREE.PlaneGeometry(IW, IH), wallM, [0, IH / 2, -hd]));
  add(mk(new THREE.PlaneGeometry(ID, IH), wallM, [-hw, IH / 2, 0], [0, Math.PI / 2, 0]));
  add(mk(new THREE.PlaneGeometry(ID, IH), wallM, [hw, IH / 2, 0], [0, -Math.PI / 2, 0]));
  add(mk(box(IW, 0.14, 0.04), base, [0, 0.07, -hd + 0.02])); add(mk(box(0.04, 0.14, ID), base, [-hw + 0.02, 0.07, 0])); add(mk(box(0.04, 0.14, ID), base, [hw - 0.02, 0.07, 0]));
  add(mk(box(IW, 0.1, 0.06), base, [0, IH - 0.05, -hd + 0.03]));
  // 천장 가장자리 + 펜던트 조명
  for (const x of [-3.6, 3.6]) { add(mk(cyl(0.01, 0.01, 0.3, 4), LM('#3d3a44'), [x, IH - 0.15, 1.0]));   // 간판을 가리지 않게 양옆에만
 add(mk(new THREE.ConeGeometry(0.26, 0.24, 16, 1, true), LM(cfg.base, { side: THREE.DoubleSide }), [x, IH - 0.4, 1.0])); add(mk(sph(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff4cc' }), [x, IH - 0.49, 1.0])); }
  // 출입문: 오른쪽 벽 앞쪽 (카메라는 앞에서 봄)
  const door = new THREE.Group(); door.position.set(hw - 0.01, 0, hd - 1.3); door.rotation.y = -Math.PI / 2; g.add(door);
  door.add(mk(box(1.3, 2.4, 0.08), base, [0, 1.2, 0])); door.add(mk(box(1.1, 2.24, 0.04), LM('#fffaf2'), [0, 1.14, 0.03])); door.add(mk(new THREE.PlaneGeometry(0.8, 1.0), LM('#d6efff'), [0, 1.55, 0.06])); door.add(mk(sph(0.05, 8, 6), LM('#d9b84a'), [-0.42, 1.1, 0.08]));
  door.add(mk(new THREE.PlaneGeometry(0.8, 0.22), new THREE.MeshBasicMaterial({ transparent: true, map: signTex('나가기', '#ffffff', cfg.base, 256, 80, 46) }), [0, 2.5, 0.06]));
  add(mk(new THREE.PlaneGeometry(1.4, 0.9), LM('#f2b8a8'), [hw - 0.6, 0.005, hd - 1.3], [-Math.PI / 2, 0, 0]));   // 문 매트
  door.traverse(o => o.userData.exit = true);
  // 벽 간판 (뒷벽)
  add(mk(new THREE.PlaneGeometry(3.6, 0.6), new THREE.MeshBasicMaterial({ transparent: true, map: signTex(S.name, cfg.base, '#ffffff', 768, 128, 66) }), [0, IH - 0.55, -hd + 0.02]));
  const out = { g, blocks, staff: [0, -hd + 1.2], staffYaw: 0, talk: [0, -hd + 2.6], spots: [], seats: [], exit: [hw - 0.7, hd - 1.3], spawn: [hw - 1.0, hd - 1.3], machines: [] };
  const counter = (x, z, w = 2.6) => { const c = new THREE.Group(); c.position.set(x, 0, z); c.add(mk(box(w, 0.86, 0.66), white, [0, 0.43, 0])); c.add(mk(box(w + 0.1, 0.06, 0.74), base, [0, 0.89, 0])); c.add(mk(box(w, 0.2, 0.02), LM(S.color), [0, 0.62, 0.34])); c.add(mk(box(0.34, 0.24, 0.26), LM('#3d3a44'), [-w / 2 + 0.4, 1.04, 0])); c.add(mk(box(0.3, 0.02, 0.2), LM('#9fd3ff'), [-w / 2 + 0.4, 1.17, 0.05], [-0.5, 0, 0]));
    const cat = new THREE.Group(); cat.position.set(w / 2 - 0.5, 0.94, 0.1); cat.rotation.set(-0.45, -0.3, 0); cat.add(mk(box(0.46, 0.04, 0.34), LM('#ffffff'))); cat.add(mk(box(0.48, 0.05, 0.36), base, [0, -0.03, 0])); cat.add(mk(new THREE.PlaneGeometry(0.44, 0.32), new THREE.MeshBasicMaterial({ map: canvasTex('catalog' + S.id, 128, 96, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 96); x.fillStyle = cfg.base; x.font = '900 26px sans-serif'; x.textAlign = 'center'; x.fillText('카탈로그', 64, 56); }) }), [0, 0.027, 0], [-Math.PI / 2, 0, 0]));
    cat.traverse(o => o.userData.catalog = S.id); c.add(cat); c.traverse(o => { if (!o.userData.catalog) o.userData.npcShop = S.id; }); g.add(c); blocks.push({ x0: x - w / 2 - 0.05, x1: x + w / 2 + 0.05, z0: z - 0.6, z1: z + 0.38 }); };
  const shelfWall = (x, z, w, rows, ry = 0, cols = ['#ffd1dc', '#ffe8a3', '#c7e9ff', '#d7f5c8', '#e5d4ff']) => { const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = ry; s.add(mk(box(w, 2.3, 0.42), LM('#fffaf2'), [0, 1.15, 0])); for (let r = 0; r < rows; r++) { s.add(mk(box(w - 0.08, 0.05, 0.4), base, [0, 0.45 + r * 0.55, 0.02])); for (let i = 0; i < Math.floor(w / 0.32); i++) s.add(mk(box(0.22, 0.28 - (i % 2) * 0.06, 0.22), TM(cols[(i + r) % cols.length]), [-w / 2 + 0.22 + i * 0.32, 0.62 + r * 0.55 - (i % 2) * 0.03, 0.04])); } g.add(s); return s; };
  const pedestal = (x, z) => { out.spots.push([x, z]); blocks.push({ x0: x - 0.46, x1: x + 0.46, z0: z - 0.46, z1: z + 0.46 }); };
  const plant = (x, z, s = 1) => { add(mk(cyl(0.24 * s, 0.18 * s, 0.42 * s, 12), LM('#f2e6d6'), [x, 0.21 * s, z])); for (let i = 0; i < 7; i++) add(mk(sph(0.16 * s, 8, 6), LM('#7cc46a'), [x + Math.cos(i * 0.9) * 0.14 * s, 0.55 * s + (i % 3) * 0.14 * s, z + Math.sin(i * 0.9) * 0.14 * s])); blocks.push({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3 }); };
  const rug = (x, z, w, d, c) => add(mk(new THREE.CircleGeometry(1, 40), LM(c), [x, 0.008, z], [-Math.PI / 2, 0, 0], [w, d, 1]));
  const sofa = (x, z, ry, c) => { const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = ry; s.add(mk(box(1.8, 0.42, 0.8), LM(c), [0, 0.21, 0])); s.add(mk(box(1.8, 0.6, 0.22), LM(c), [0, 0.6, -0.3])); for (const q of [-1, 1]) s.add(mk(box(0.22, 0.56, 0.8), LM(c), [q * 0.88, 0.38, 0])); s.add(mk(box(1.5, 0.12, 0.6), LM(new THREE.Color(c).lerp(new THREE.Color('#fff'), 0.25).getStyle()), [0, 0.47, 0.05])); g.add(s); const c2 = Math.abs(Math.sin(ry)) > 0.5; blocks.push(c2 ? { x0: x - 0.45, x1: x + 0.45, z0: z - 0.95, z1: z + 0.95 } : { x0: x - 0.95, x1: x + 0.95, z0: z - 0.45, z1: z + 0.45 }); };
  const mirrorStation = (x, z, ry = 0) => { const m = new THREE.Group(); m.position.set(x, 0, z); m.rotation.y = ry; m.add(mk(box(1.2, 1.6, 0.08), LM('#e8c08a'), [0, 1.5, 0])); m.add(mk(box(1.04, 1.44, 0.03), new THREE.MeshPhongMaterial({ color: '#e6f4ff', shininess: 120 }), [0, 1.5, 0.05])); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; m.add(mk(sph(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3c4' }), [Math.cos(a) * 0.58, 1.5 + Math.sin(a) * 0.78, 0.07])); } m.add(mk(box(1.2, 0.06, 0.4), white, [0, 0.82, 0.2])); for (let i = 0; i < 4; i++) m.add(mk(cyl(0.035, 0.035, 0.16 + (i % 2) * 0.06, 8), TM(['#ff9eb5', '#9ad7ff', '#ffe08a', '#a6e3c4'][i]), [-0.4 + i * 0.12, 0.93, 0.25]));
    // 미용 의자: 거울을 보고 앉음 (등받이는 뒤쪽) — 누르면 가서 앉아 머리를 받을 수 있음
    const chairG = new THREE.Group(); chairG.position.set(0, 0, 0.85); m.add(chairG); const cm = LM('#3d3a44');
    chairG.add(mk(cyl(0.3, 0.3, 0.12, 18), cm, [0, 0.42, 0])); chairG.add(mk(cyl(0.27, 0.27, 0.02, 18), LM('#5a5764'), [0, 0.485, 0])); chairG.add(mk(box(0.58, 0.62, 0.1), cm, [0, 0.78, 0.27], [-0.12, 0, 0]));
    for (const q of [-1, 1]) chairG.add(mk(box(0.07, 0.06, 0.42), LM('#c9ced8'), [q * 0.3, 0.6, 0.02]));
    chairG.add(mk(cyl(0.05, 0.08, 0.36, 8), LM('#c9ced8'), [0, 0.18, 0])); chairG.add(mk(cyl(0.28, 0.28, 0.03, 16), LM('#c9ced8'), [0, 0.015, 0])); chairG.add(mk(box(0.32, 0.03, 0.12), LM('#c9ced8'), [0, 0.14, -0.3]));
    const si = out.seats.length; chairG.traverse(o => { if (o.isMesh) o.userData.seat = si + 1; });
    out.seats.push({ x: x + 0.85 * Math.sin(ry), z: z + 0.85 * Math.cos(ry), yaw: ry + Math.PI, y: 0.42, ax: x + 1.55 * Math.sin(ry), az: z + 1.55 * Math.cos(ry), salon: true }); g.add(m); blocks.push(ry ? { x0: x - 0.1, x1: x + 1.25, z0: z - 0.62, z1: z + 0.62 } : { x0: x - 0.62, x1: x + 0.62, z0: z - 0.1, z1: z + 1.25 }); };
  const rack = (x, z, w, cols, ry = 0) => { const r = new THREE.Group(); r.position.set(x, 0, z); r.rotation.y = ry; for (const s of [-1, 1]) { r.add(mk(cyl(0.03, 0.03, 1.6, 8), LM('#c9ced8'), [s * w / 2, 0.8, 0])); r.add(mk(box(0.3, 0.04, 0.4), LM('#c9ced8'), [s * w / 2, 0.02, 0])); } r.add(mk(cyl(0.025, 0.025, w, 8), LM('#c9ced8'), [0, 1.58, 0], [0, 0, Math.PI / 2]));
    cols.forEach((c, i) => { const hx = -w / 2 + 0.2 + i * (w - 0.4) / Math.max(1, cols.length - 1); r.add(mk(new THREE.TorusGeometry(0.05, 0.008, 4, 10, Math.PI), LM('#9aa4b8'), [hx, 1.6, 0])); const shirt = new THREE.Shape(); shirt.moveTo(-0.16, 0); shirt.lineTo(0.16, 0); shirt.lineTo(0.2, -0.12); shirt.lineTo(0.15, -0.16); shirt.lineTo(0.14, -0.62); shirt.lineTo(-0.14, -0.62); shirt.lineTo(-0.15, -0.16); shirt.lineTo(-0.2, -0.12); shirt.closePath(); r.add(mk(new THREE.ExtrudeGeometry(shirt, { depth: 0.08, bevelEnabled: false }), TM(c), [hx, 1.54, -0.04], [0, Math.PI / 2, 0])); }); g.add(r); const vert = Math.abs(Math.sin(ry)) > 0.5; blocks.push(vert ? { x0: x - 0.3, x1: x + 0.3, z0: z - w / 2 - 0.2, z1: z + w / 2 + 0.2 } : { x0: x - w / 2 - 0.2, x1: x + w / 2 + 0.2, z0: z - 0.3, z1: z + 0.3 }); };
  const fitting = (x, z) => { const f = new THREE.Group(); f.position.set(x, 0, z); f.add(mk(box(1.3, 2.4, 0.06), white, [0, 1.2, -0.65])); for (const s of [-1, 1]) f.add(mk(box(0.06, 2.4, 1.3), white, [s * 0.65, 1.2, 0])); f.add(mk(cyl(0.02, 0.02, 1.3, 6), LM('#c9ced8'), [0, 2.35, 0.65], [0, 0, Math.PI / 2])); for (let i = 0; i < 7; i++) f.add(mk(box(0.18, 2.1, 0.05), LM(i % 2 ? '#a8c4ff' : '#c4d6ff'), [-0.54 + i * 0.18, 1.25, 0.66 + (i % 2) * 0.03])); add(f); f.add(mk(new THREE.PlaneGeometry(0.8, 0.2), new THREE.MeshBasicMaterial({ transparent: true, map: signTex('탈의실', '#2a3a6a', '#fff', 256, 64, 40) }), [0, 2.6, 0.66])); blocks.push({ x0: x - 0.72, x1: x + 0.72, z0: z - 0.72, z1: z + 0.75 }); };
  const glassCase = (x, z, w = 1.4) => { const c = new THREE.Group(); c.position.set(x, 0, z); c.add(mk(box(w, 0.7, 0.6), white, [0, 0.35, 0])); c.add(mk(box(w, 0.4, 0.6), LM('#dff0ff', { transparent: true, opacity: 0.35, depthWrite: false }), [0, 0.9, 0])); c.add(mk(box(w + 0.02, 0.03, 0.62), base, [0, 1.11, 0])); for (let i = 0; i < 5; i++) c.add(mk(sph(0.06, 8, 6), TM(['#ff9eb5', '#ffe066', '#9ad7ff', '#c9a8ff', '#a6e3c4'][i]), [-w / 2 + 0.2 + i * (w - 0.4) / 4, 0.76, 0])); g.add(c); blocks.push({ x0: x - w / 2 - 0.05, x1: x + w / 2 + 0.05, z0: z - 0.35, z1: z + 0.35 }); };
  const pegboard = (x, z, w, ry = 0) => { const p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.y = ry; p.add(mk(new THREE.PlaneGeometry(w, 1.6), new THREE.MeshLambertMaterial({ map: canvasTex('peg', 128, 128, (q) => { q.fillStyle = '#f0e2cc'; q.fillRect(0, 0, 128, 128); q.fillStyle = '#c9b08c'; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { q.beginPath(); q.arc(8 + i * 16, 8 + j * 16, 2.2, 0, 7); q.fill(); } }, [w / 0.6, 1.6 / 0.6]) }), [0, 1.6, 0.01]));
    for (let j = 0; j < 3; j++) for (let i = 0; i < Math.floor(w / 0.4); i++) { const c = ['#ff9eb5', '#ffe066', '#9ad7ff', '#c9a8ff', '#ff8a6b', '#a6e3c4'][(i + j * 2) % 6]; p.add(mk(cyl(0.006, 0.006, 0.1, 4), LM('#9aa4b8'), [-w / 2 + 0.25 + i * 0.4, 2.15 - j * 0.48, 0.06], [Math.PI / 2, 0, 0])); p.add(mk(j === 1 ? new THREE.TorusGeometry(0.07, 0.022, 6, 12) : sph(0.07, 8, 6), TM(c), [-w / 2 + 0.25 + i * 0.4, 2.05 - j * 0.48, 0.1])); } g.add(p); };
  // 가게별 꾸미기
  const id = S.id;
  if (id === 's_mongle' || id === 's_poppop') {
    if (id === 's_poppop') { for (const z of [-2.2, -0.6]) mirrorStation(-hw + 0.06, z, Math.PI / 2); counter(-0.9, -hd + 1.55, 2.4); out.staff = [-0.9, -hd + 0.95]; out.talk = [-0.9, -hd + 2.75]; }
    else { for (const x of [-3.4, -1.9]) mirrorStation(x, -hd + 0.06); counter(1.9, -hd + 1.55, 2.4); out.staff = [1.9, -hd + 0.95]; out.talk = [1.9, -hd + 2.75]; }
    // 샴푸대 (왼쪽 벽)
    const sh = new THREE.Group(); if (id === 's_poppop') { sh.position.set(2.4, 0, -hd + 0.5); } else { sh.position.set(-hw + 0.5, 0, 0.6); sh.rotation.y = Math.PI / 2; } sh.add(mk(box(0.9, 0.9, 0.5), white, [0, 0.45, -0.1])); sh.add(mk(new THREE.SphereGeometry(0.3, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), white, [0, 1.0, 0.05])); sh.add(mk(box(0.7, 0.4, 1.0), LM('#3d3a44'), [0, 0.5, 0.65])); sh.add(mk(box(0.7, 0.5, 0.14), LM('#3d3a44'), [0, 0.75, 0.2], [0.4, 0, 0])); g.add(sh); blocks.push(id === 's_poppop' ? { x0: 1.9, x1: 2.9, z0: -hd, z1: -hd + 1.8 } : { x0: -hw, x1: -hw + 1.8, z0: 0.1, z1: 1.1 });
    sofa(4.05, -0.35, -Math.PI / 2, id === 's_poppop' ? '#ff9fd0' : '#c9a27a'); rug(3.0, -0.35, 1.1, 0.9, id === 's_poppop' ? '#ffd6ec' : '#f2dcb6');
    if (id !== 's_poppop') shelfWall(-hw + 0.24, -1.2, 1.6, 3, Math.PI / 2); else shelfWall(-hw + 0.24, 1.6, 1.4, 3, Math.PI / 2, ['#ff9fd0', '#b48cff', '#9ad7ff']);
    if (id === 's_poppop') { ['#ff6b6b', '#ffb84d', '#ffe066', '#6bd17a', '#5aa8ff', '#a77bff'].forEach((c, i) => add(mk(box(0.34, 0.5, 0.02), new THREE.MeshBasicMaterial({ color: c }), [3.6 + (i % 3) * 0.42, 1.45 + Math.floor(i / 3) * 0.6, -hd + 0.03]))); add(mk(new THREE.TorusGeometry(0.42, 0.04, 8, 32), new THREE.MeshBasicMaterial({ color: '#ff5ad8' }), [1.0, 1.9, -hd + 0.05])); }
    else { add(mk(new THREE.PlaneGeometry(1.2, 0.9), new THREE.MeshBasicMaterial({ transparent: true, map: signTex('예약 환영', '#c99a6b', '#fff', 384, 96, 48) }), [0.2, 2.0, -hd + 0.03])); }
    plant(hw - 0.5, -hd + 0.5);
    for (const p of (id === 's_poppop' ? [[-1.6, 0.9], [0.4, 0.9], [-2.6, 2.5], [-0.6, 2.5]] : [[-1.2, 0.9], [0.8, 0.9], [-2.2, 2.5], [-0.2, 2.5]])) pedestal(...p);
  } else if (id === 's_twinkle' || id === 's_petal') {
    const cx0 = id === 's_petal' ? -2.6 : 2.7; pegboard(id === 's_petal' ? 1.4 : -1.2, -hd + 0.01, 5.2); counter(cx0, -hd + 1.4, 2.2); out.staff = [cx0, -hd + 0.82]; out.talk = [cx0, -hd + 2.6];
    if (id === 's_petal') { glassCase(0.6, -0.4); glassCase(2.6, -0.4); } else { glassCase(-2.6, -0.4); glassCase(-0.6, -0.4); }
    const tb = new THREE.Group(); tb.position.set(-3.6, 0, 1.8); tb.add(mk(cyl(0.6, 0.6, 0.06, 24), LM(id === 's_petal' ? '#ffffff' : '#c99a6b'), [0, 0.78, 0])); tb.add(mk(cyl(0.06, 0.08, 0.76, 8), base, [0, 0.38, 0])); for (let i = 0; i < 6; i++) tb.add(mk(sph(0.07, 8, 6), TM(['#ff9eb5', '#ffe066', '#9ad7ff'][i % 3]), [Math.cos(i) * 0.35, 0.86, Math.sin(i) * 0.35])); g.add(tb); blocks.push({ x0: -4.25, x1: -2.95, z0: 1.15, z1: 2.45 });
    if (id === 's_petal') { for (let i = 0; i < 5; i++) { const x = -hw + 0.5, z = -1.6 + i * 0.7; add(mk(cyl(0.2, 0.16, 0.4, 12), LM('#c9ced8'), [x, 0.2, z])); for (let k = 0; k < 5; k++) add(mk(sph(0.08, 8, 6), LM(['#ffb3c6', '#ffffff', '#ffe066', '#c9a8ff', '#ff8fb8'][(k + i) % 5]), [x + Math.cos(k * 1.3) * 0.1, 0.5 + (k % 2) * 0.08, z + Math.sin(k * 1.3) * 0.1])); } blocks.push({ x0: -hw, x1: -hw + 0.8, z0: -1.9, z1: 1.3 }); for (let i = 0; i < 12; i++) add(mk(sph(0.08, 8, 6), LM(['#ffb3c6', '#ffffff'][i % 2]), [-4 + i * 0.7, IH - 0.25 - Math.sin(i / 11 * Math.PI) * 0.3, -hd + 0.08])); }
    else { const mir = new THREE.Group(); mir.position.set(-hw + 0.3, 0, 0.8); mir.rotation.y = Math.PI / 2; mir.add(mk(box(0.8, 1.6, 0.06), LM('#e8a33a'), [0, 1.3, 0])); mir.add(mk(box(0.68, 1.48, 0.02), new THREE.MeshPhongMaterial({ color: '#e6f4ff', shininess: 120 }), [0, 1.3, 0.04])); g.add(mir); }
    plant(hw - 0.5, -hd + 0.5);
    for (const p of (id === 's_petal' ? [[-0.6, 1.0], [1.4, 1.0], [0.4, 2.6], [-1.6, 2.6]] : [[0.2, 0.9], [2.2, 1.0], [-1.8, 1.7], [1.2, 2.6]])) pedestal(...p);
  } else if (id === 's_school' || id === 's_pajama' || id === 's_hats') {
    const cols = id === 's_pajama' ? ['#9ad46a', '#a8744a', '#fff4f6', '#6ac46a', '#ffe066', '#7a9ab8'] : id === 's_hats' ? ['#d8404a', '#e8c87a', '#3a6ad8', '#2c2f45', '#fbf8f4', '#7a5ac8'] : ['#2a3550', '#f6f6f2', '#3a8a5a', '#a8a8b0', '#d8c49a', '#4a6ab8'];
    if (id === 's_pajama') rack(-hw + 0.5, 0.6, 2.2, cols, Math.PI / 2); else { rack(-3.2, -hd + 0.5, 2.6, cols); rack(-hw + 0.5, -0.4, 2.4, cols.slice().reverse(), Math.PI / 2); }
    const cx1 = id === 's_school' ? 0.9 : 2.6; counter(cx1, -hd + 1.4, 2.2); out.staff = [cx1, -hd + 0.82]; out.talk = [cx1, -hd + 2.6];
    if (id === 's_school') fitting(-hw + 0.9, 2.4); else if (id === 's_pajama') { const bed = new THREE.Group(); bed.position.set(-2.6, 0, -hd + 0.9); bed.add(mk(box(1.8, 0.4, 1.2), white, [0, 0.2, 0])); bed.add(mk(box(1.7, 0.2, 1.1), LM('#c8f0b0'), [0, 0.5, 0])); bed.add(mk(box(0.5, 0.18, 0.8), LM('#ffffff'), [-0.55, 0.66, 0])); for (let i = 0; i < 4; i++) bed.add(mk(sph(0.16, 10, 8), LM(['#ffe066', '#ffffff', '#ffb3c6', '#9ad46a'][i]), [0.1 + i * 0.18, 0.72, -0.2 + (i % 2) * 0.3])); g.add(bed); blocks.push({ x0: -3.55, x1: -1.65, z0: -hd + 0.25, z1: -hd + 1.55 }); for (let i = 0; i < 5; i++) add(mk(sph(0.2, 10, 8), LM(['#ffe066', '#ffffff', '#ffb3c6', '#9ad46a', '#a8744a'][i]), [-3.9 + (i % 3) * 0.3, 0.2 + Math.floor(i / 3) * 0.3, 2.6])); blocks.push({ x0: -4.3, x1: -3.0, z0: 2.3, z1: 2.95 }); }
    else { for (let i = 0; i < 3; i++) { const x = -3.8 + i * 1.1, z = 2.6; add(mk(cyl(0.03, 0.03, 1.4, 6), LM('#8a5a3a'), [x, 0.7, z])); add(mk(cyl(0.18, 0.2, 0.04, 12), LM('#8a5a3a'), [x, 0.02, z])); add(mk(cyl(0.22, 0.22, 0.04, 16), TM(cols[i]), [x, 1.4, z])); add(mk(cyl(0.13, 0.15, 0.16, 14), TM(cols[i]), [x, 1.5, z])); } blocks.push({ x0: -4.1, x1: -1.3, z0: 2.3, z1: 2.9 }); }
    const tbl = new THREE.Group(); tbl.position.set(id === 's_pajama' ? 0.3 : -0.2, 0, -0.5); tbl.add(mk(box(1.6, 0.7, 0.9), LM('#fffaf2'), [0, 0.35, 0])); for (let i = 0; i < 4; i++) tbl.add(mk(box(0.4, 0.06, 0.32), TM(cols[i]), [-0.5 + (i % 2) * 0.55, 0.73 + Math.floor(i / 2) * 0.06, -0.15 + Math.floor(i / 2) * 0.3])); g.add(tbl); { const tx = id === 's_pajama' ? 0.3 : -0.2; blocks.push({ x0: tx - 0.85, x1: tx + 0.85, z0: -1.0, z1: 0.0 }); }
    plant(hw - 0.5, -hd + 0.5);
    for (const p of [[0.6, 1.0], [2.6, 1.2], [-1.6, 1.5], [-0.4, 2.6]]) pedestal(...p);
  } else if (id === 's_bags') {
    // 벽 큐브 선반에 가방
    const cube = new THREE.Group(); cube.position.set(-1.6, 0, -hd + 0.25); g.add(cube); const looks = [['pack', '#ff9eb5'], ['pack', '#9ad7ff'], ['tote', '#efe6d2'], ['pack', '#a6e3c4'], ['cross', '#a85a3a'], ['pack', '#ffe066'], ['randoseru', '#d8404a'], ['lunch', '#7ab8e8']];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { const x = -1.5 + i * 1.0, y = 0.55 + r * 1.05; cube.add(mk(box(0.96, 1.0, 0.03), LM('#f3e2c8'), [x, y + 0.45, -0.21])); for (const sx of [-1, 1]) cube.add(mk(box(0.04, 1.0, 0.46), LM('#fffaf2'), [x + sx * 0.48, y + 0.45, 0])); cube.add(mk(box(0.96, 0.04, 0.46), LM('#fffaf2'), [x, y - 0.05, 0])); cube.add(mk(box(0.96, 0.04, 0.46), LM('#fffaf2'), [x, y + 0.95, 0])); const L = looks[r * 4 + i]; const b = buildBagModel({ b: L[0], c: L[1] }); b.userData.back = null; b.scale.setScalar(0.6); b.position.set(x, y + 0.38, 0.02); b.rotation.y = Math.PI; cube.add(b); }
    blocks.push({ x0: -3.7, x1: 0.5, z0: -hd, z1: -hd + 0.55 });
    counter(2.7, -hd + 1.4, 2.2); out.staff = [2.7, -hd + 0.82]; out.talk = [2.7, -hd + 2.6];
    const tbl = new THREE.Group(); tbl.position.set(-0.6, 0, 1.0); tbl.add(mk(cyl(0.8, 0.8, 0.06, 28), LM('#c98b55'), [0, 0.72, 0])); tbl.add(mk(cyl(0.1, 0.16, 0.7, 10), LM('#8a5a3a'), [0, 0.36, 0])); const b2 = buildBagModel({ b: 'pack', c: '#ffd59a', face: 'chick' }); b2.scale.setScalar(0.6); b2.position.set(0, 0.98, 0); g.add(tbl); tbl.add(b2); blocks.push({ x0: -1.45, x1: 0.25, z0: 0.15, z1: 1.85 });
    shelfWall(-hw + 0.24, 1.2, 1.8, 3, Math.PI / 2, ['#a85a3a', '#efe6d2', '#d8404a', '#7ab8e8']); plant(hw - 0.5, -hd + 0.5);
    for (const p of [[0.8, 0.9], [2.8, 1.1], [-3.2, 0.4], [-0.2, 2.5]]) pedestal(...p);
  } else if (id === 's_interior') {
    // 쇼룸: 벽에 액자(홈 배경) · 소파 · 러그 · 스탠드 · 책장
    ['bookcafe', 'sakura', 'rooftop', 'xmas', 'aqua'].forEach((b, i) => { const t = new THREE.TextureLoader().load(homeBgUrl(b, 320, 240)); t.colorSpace = THREE.SRGBColorSpace; const x = -3.4 + i * 1.6; add(mk(box(1.3, 1.0, 0.05), LM('#c9a27a'), [x, 2.0, -hd + 0.03])); add(mk(new THREE.PlaneGeometry(1.18, 0.88), new THREE.MeshBasicMaterial({ map: t }), [x, 2.0, -hd + 0.065])); });
    sofa(-2.4, -1.6, 0, '#a8c47a'); rug(-2.4, -0.7, 1.7, 1.0, '#e8dcc0'); add(mk(cyl(0.4, 0.4, 0.05, 20), LM('#c98b55'), [-2.4, 0.42, -0.5])); add(mk(cyl(0.05, 0.05, 0.4, 8), LM('#8a5a3a'), [-2.4, 0.2, -0.5])); blocks.push({ x0: -2.85, x1: -1.95, z0: -0.95, z1: -0.05 });
    add(mk(cyl(0.03, 0.03, 1.6, 6), LM('#3d3a44'), [-hw + 0.5, 0.8, -hd + 0.5])); add(mk(new THREE.ConeGeometry(0.28, 0.3, 16, 1, true), LM('#fff3c4', { side: THREE.DoubleSide }), [-hw + 0.5, 1.66, -hd + 0.5]));
    shelfWall(-hw + 0.24, 1.4, 1.8, 3, Math.PI / 2, ['#c98b55', '#a8c47a', '#efe6d2']);
    counter(2.7, -hd + 1.4, 2.2); out.staff = [2.7, -hd + 0.82]; out.talk = [2.7, -hd + 2.6]; plant(hw - 0.5, -hd + 0.5); plant(-0.6, -hd + 0.5, 1.2);
    for (const p of [[0.6, 1.0], [2.6, 1.2], [-1.4, 1.4], [-0.4, 2.6]]) pedestal(...p);
  } else if (id === 's_emoji') {
    // 캐릭터샵: 대형 고양이 인형 · 스티커 벽 · 인형 선반
    ['e_thumb', 'e_love', 'e_pass', 'e_best', 'e_shy', 'e_party'].forEach((e, i) => { const img = new Image(); const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; img.onload = () => t.needsUpdate = true; img.src = stickerDataUrl(e, 256); const x = -4 + i * 1.3, y = i % 2 ? 1.25 : 1.85; add(mk(new THREE.CircleGeometry(0.5, 28), LM('#ffffff'), [x, y, -hd + 0.03])); add(mk(new THREE.PlaneGeometry(0.85, 0.85), new THREE.MeshBasicMaterial({ map: t, transparent: true }), [x, y, -hd + 0.05])); });
    const big = new THREE.Group(); big.position.set(-3.0, 0, 1.9); const yc = LM('#ffe7b3'); big.add(mk(sph(0.62, 18, 14), yc, [0, 0.62, 0], [0, 0, 0], [1, 0.95, 0.9])); big.add(mk(sph(0.7, 18, 14), yc, [0, 1.5, 0], [0, 0, 0], [1.25, 0.85, 0.95])); for (const s of [-1, 1]) { big.add(mk(new THREE.ConeGeometry(0.24, 0.42, 4), yc, [s * 0.42, 2.1, 0], [0, Math.PI / 4, -s * 0.15])); big.add(mk(sph(0.08, 8, 6), LM('#5b3f24'), [s * 0.28, 1.55, 0.62])); big.add(mk(sph(0.1, 8, 6), LM('#ffb3c6'), [s * 0.55, 1.38, 0.52], [0, 0, 0], [1, 0.6, 0.4])); } big.rotation.y = 0.4; g.add(big); blocks.push({ x0: -3.8, x1: -2.2, z0: 1.1, z1: 2.7 });
    shelfWall(-hw + 0.24, -1.4, 1.8, 3, Math.PI / 2, ['#ffe7b3', '#c9c9cf', '#ffb3c6', '#a9d6ff']);
    counter(2.7, -hd + 1.4, 2.2); out.staff = [2.7, -hd + 0.82]; out.talk = [2.7, -hd + 2.6]; plant(hw - 0.5, -hd + 0.5);
    for (const p of [[0.6, 0.9], [2.6, 1.1], [-1.4, 0.9], [-0.4, 2.6]]) pedestal(...p);
  } else if (id === 's_xmas') {
    // 크리스마스 상점: 벽난로와 양말 · 큰 트리 · 특별 뽑기 기계 · 선물 더미
    const fp = new THREE.Group(); fp.position.set(-0.8, 0, -hd + 0.3); g.add(fp);
    fp.add(mk(box(2.0, 1.3, 0.5), LM('#b8573e'), [0, 0.65, 0])); fp.add(mk(box(2.2, 0.12, 0.62), white, [0, 1.36, 0.03])); fp.add(mk(box(1.1, 0.8, 0.1), LM('#2a1a14'), [0, 0.45, 0.22]));
    for (let i = 0; i < 5; i++) fp.add(mk(sph(0.1 + (i % 2) * 0.04, 8, 6), new THREE.MeshBasicMaterial({ color: ['#ffb347', '#ff7a2a', '#ffd34d'][i % 3] }), [-0.3 + i * 0.15, 0.22 + (i % 2) * 0.08, 0.2]));
    for (let i = 0; i < 4; i++) { const st = new THREE.Group(); st.position.set(-0.75 + i * 0.5, 1.1, 0.33); st.add(mk(box(0.2, 0.32, 0.08), LM(['#e8323a', '#2f8a4a', '#e8323a', '#2f8a4a'][i]), [0, 0, 0])); st.add(mk(box(0.24, 0.08, 0.1), white, [0, 0.16, 0])); st.add(mk(box(0.16, 0.1, 0.08), LM(['#e8323a', '#2f8a4a', '#e8323a', '#2f8a4a'][i]), [0.06, -0.16, 0])); fp.add(st); }
    const wr = wreath(0.36); wr.position.set(0, 2.05, 0.08); fp.add(wr);
    blocks.push({ x0: -1.9, x1: 0.3, z0: -hd, z1: -hd + 0.65 });
    const tr = xmasTree(2.6); tr.position.set(-hw + 1.0, 0, -hd + 1.0); g.add(tr); out.ticks = [tr]; const pl = presentPile(6, 0.8, 1); pl.position.set(-hw + 1.0, 0, -hd + 1.0); g.add(pl); blocks.push({ x0: -hw, x1: -hw + 2.0, z0: -hd, z1: -hd + 2.0 });
    GACHA_MACHINES.filter(m => m.where === 'xmas').forEach(M => { const m = buildMachine(M.id, kind); m.position.set(-hw + 0.55, 0, 1.3); m.rotation.y = Math.PI / 2; m.scale.setScalar(0.95); g.add(m); out.machines.push(m); blocks.push({ x0: -hw, x1: -hw + 0.95, z0: 0.85, z1: 1.75 }); });
    counter(2.7, -hd + 1.4, 2.2); out.staff = [2.7, -hd + 0.82]; out.talk = [2.7, -hd + 2.6];
    rug(0.4, 1.4, 2.2, 1.2, '#f2d0c8');
    add(mk(new THREE.PlaneGeometry(2.6, 0.45), new THREE.MeshBasicMaterial({ transparent: true, map: signTex('12월 25일까지 한정!', '#c8323a', '#fff', 640, 112, 54) }), [2.6, 2.45, -hd + 0.03]));
    const ls = stringLights([-hw + 0.2, IH - 0.35, -hd + 0.05], [hw - 0.2, IH - 0.35, -hd + 0.05], 22, 0.3); g.add(ls); out.ticks.push(ls);
    for (const p of [[0.6, 0.6], [2.4, 0.9], [-1.4, 0.9], [-0.4, 2.5], [1.6, 2.6]]) pedestal(...p);
  } else if (id === 's_gacha') {
    // 뽑기방: 뒷벽에 4대, 왼쪽 벽에 2대 · 동전 교환기 · 네온 · 벤치
    const spots = [[-3.3, -hd + 0.55, 0], [-2.1, -hd + 0.55, 0], [-0.9, -hd + 0.55, 0], [0.3, -hd + 0.55, 0], [-hw + 0.55, -0.6, Math.PI / 2], [-hw + 0.55, 0.65, Math.PI / 2]];
    GACHA_MACHINES.filter(m => m.where === 'gacha').forEach((M, i) => { const [x, z, ry] = spots[i]; const m = buildMachine(M.id, kind); m.position.set(x, 0, z); m.rotation.y = ry; m.scale.setScalar(0.95); g.add(m); out.machines.push(m); const vert = Math.abs(Math.sin(ry)) > 0.5; blocks.push(vert ? { x0: x - 0.38, x1: x + 0.38, z0: z - 0.46, z1: z + 0.46 } : { x0: x - 0.46, x1: x + 0.46, z0: z - 0.38, z1: z + 0.38 }); });
    const ex = new THREE.Group(); ex.position.set(2.2, 0, -hd + 0.4); ex.add(mk(box(0.7, 1.6, 0.5), LM('#3a6ad8'), [0, 0.8, 0])); ex.add(mk(box(0.5, 0.3, 0.02), LM('#9fd3ff'), [0, 1.25, 0.26])); ex.add(mk(new THREE.PlaneGeometry(0.6, 0.18), new THREE.MeshBasicMaterial({ transparent: true, map: signTex('동전 교환', '#3a6ad8', '#fff', 256, 72, 40) }), [0, 1.48, 0.26])); g.add(ex); blocks.push({ x0: 1.8, x1: 2.6, z0: -hd, z1: -hd + 0.7 });
    add(mk(new THREE.PlaneGeometry(2.4, 0.5), new THREE.MeshBasicMaterial({ transparent: true, map: signTex('손잡이를 돌려봐!', '#ff5a7a', '#fff', 640, 128, 64) }), [-1.5, 2.45, -hd + 0.03]));
    out.staff = [3.6, -hd + 0.9]; out.staffYaw = -0.6; out.talk = [2.8, -hd + 1.9]; plant(hw - 0.5, 0.75);
    rug(-1.2, 1.1, 2.4, 1.2, '#ffe0e0');
    const ps = new THREE.Group(); ps.position.set(hw - 0.26, 0, -0.9); ps.rotation.y = -Math.PI / 2; ps.add(mk(box(2.0, 2.0, 0.42), LM('#fffaf2'), [0, 1.0, 0])); for (let r = 0; r < 3; r++) { ps.add(mk(box(1.92, 0.04, 0.4), base, [0, 0.5 + r * 0.55, 0.02])); for (let i = 0; i < 5; i++) { const c = ['#ff7a8a', '#ffd25a', '#7fd0ff', '#a6e3a0', '#c9a8ff'][(i + r) % 5]; ps.add(mk(sph(0.09, 12, 8), TM(c), [-0.76 + i * 0.38, 0.62 + r * 0.55, 0.06])); ps.add(mk(new THREE.SphereGeometry(0.091, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), TM('#ffffff'), [-0.76 + i * 0.38, 0.62 + r * 0.55, 0.06])); } } ps.add(mk(new THREE.PlaneGeometry(1.6, 0.3), new THREE.MeshBasicMaterial({ transparent: true, map: signTex('캡슐 진열장', '#e85a5a', '#fff', 384, 72, 40) }), [0, 2.15, 0.22])); g.add(ps); blocks.push({ x0: hw - 0.5, x1: hw, z0: -1.95, z1: 0.15 });
    for (const [x, c, t] of [[1.6, '#ffb0b0', '이번 주 인기!'], [3.6, '#b0d8ff', '시크릿 도전!']]) { add(mk(box(1.1, 0.8, 0.04), base, [x, 2.1, -hd + 0.03])); add(mk(new THREE.PlaneGeometry(1.0, 0.7), new THREE.MeshBasicMaterial({ map: canvasTex('poster' + t, 200, 140, (q) => { q.fillStyle = c; q.fillRect(0, 0, 200, 140); q.fillStyle = '#fff'; q.font = '900 26px sans-serif'; q.textAlign = 'center'; q.fillText(t, 100, 40); for (let i = 0; i < 4; i++) { q.fillStyle = ['#ff7a8a', '#ffd25a', '#7fd0ff', '#a6e3a0'][i]; q.beginPath(); q.arc(40 + i * 40, 92, 14, 0, 7); q.fill(); } }) }), [x, 2.1, -hd + 0.06])); }
  }
  // 공통 꾸미기: 벽시계 · 액자 · 높은 선반 · 걸이 화분 · 바깥 바닥 (빈 배경 안 보이게)
  if (id !== 's_gacha') {
    const clk = new THREE.Group(); clk.position.set(-hw + 0.03, 2.6, 1.6); clk.rotation.y = Math.PI / 2; clk.add(mk(cyl(0.28, 0.28, 0.05, 24), base, [0, 0, 0], [Math.PI / 2, 0, 0])); clk.add(mk(new THREE.CircleGeometry(0.24, 24), white, [0, 0, 0.03])); clk.add(mk(box(0.02, 0.16, 0.01), LM('#3d3a44'), [0, 0.06, 0.04])); clk.add(mk(box(0.12, 0.02, 0.01), LM('#3d3a44'), [0.05, 0, 0.04])); g.add(clk);
    for (const [z, c] of [[-1.6, '#ffd1dc'], [-0.5, '#c7e9ff']]) { add(mk(box(0.04, 0.7, 0.55), base, [hw - 0.03, 2.1, z])); add(mk(new THREE.PlaneGeometry(0.45, 0.6), LM(c), [hw - 0.06, 2.1, z], [0, -Math.PI / 2, 0])); add(mk(sph(0.1, 8, 6), LM(cfg.base), [hw - 0.07, 2.1, z])); }
    add(mk(box(2.4, 0.05, 0.3), base, [-1.0, 2.6, -hd + 0.16])); for (let i = 0; i < 6; i++) add(mk(i % 2 ? cyl(0.07, 0.07, 0.18, 10) : box(0.14, 0.2, 0.14), TM(['#ffd1dc', '#ffe8a3', '#c7e9ff', '#d7f5c8', '#e5d4ff', '#ffb066'][i]), [-2.0 + i * 0.4, 2.72, -hd + 0.16]));
    const hp = new THREE.Group(); hp.position.set(-hw + 0.5, IH - 0.6, -hd + 0.5); hp.add(mk(cyl(0.005, 0.005, 0.5, 4), LM('#8a7a6a'), [0, 0.3, 0])); hp.add(mk(cyl(0.16, 0.12, 0.2, 10), LM('#f2e6d6'))); for (let i = 0; i < 6; i++) hp.add(mk(sph(0.08, 6, 4), LM('#7cc46a'), [Math.cos(i) * 0.14, -0.1 - (i % 3) * 0.12, Math.sin(i) * 0.14])); g.add(hp);
  }
  add(mk(new THREE.PlaneGeometry(40, 30), LM('#e9dccb'), [0, -0.01, hd + 15], [-Math.PI / 2, 0, 0]));
  liftSigns(g); return out;
}
