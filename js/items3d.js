// 상점가 아이템 3D 모델 — 머리 · 모자 · 옷 · 악세사리 · 가방 · 피규어 · 키링 · 공부방 소품
// 머리/모자/옷은 고양이 몸 거리장에서 껍질을 만들어서 몸에 딱 맞게 입힘 (귀 끝까지 감싸는 후드·비니)
import * as THREE from 'three';
import { meshWear, meshSDF, shell, smin, smax, ell2, sdEll, sdCap, sdSuper, len3, HE, CATF, headSurface, headArc } from './sdfmesh.js';
import { ITEM, SLOT_OF } from './catalog.js';

/* ---------- 천 · 머리카락 재질 (고양이와 같은 빛) ---------- */
const CV = `varying vec3 vL; varying vec3 vN; varying vec3 vV;
void main(){ vL = position; vec4 wp = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = cameraPosition - wp.xyz; gl_Position = projectionMatrix*viewMatrix*wp; }`;
const CF = `precision highp float;
varying vec3 vL; varying vec3 vN; varying vec3 vV;
uniform vec3 uC1, uC2, uC3; uniform float uPat, uDes, uSide, uHighlight, uSheen, uAnim;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
vec3 hue(float t){ return clamp(abs(mod(t*6.0+vec3(0.0,4.0,2.0),6.0)-3.0)-1.0,0.0,1.0); }
void main(){
  vec3 n = length(vN) > 1e-4 ? normalize(vN) : vec3(0.0,1.0,0.0); if(!gl_FrontFacing) n = -n; vec3 v = normalize(vV); vec3 p = vL; vec3 c = uC1;
  float ang = atan(p.x, p.z);
  if (uSide != 0.0) {                      // 소매: 발(손) 끝은 열어 둠
    vec3 q = normalize(p); float s = q.x*uSide;
    if (s > 0.93) discard;
    if (uDes > 0.5 && s > 0.84) c = uC2;  // 소매 끝단 색
  } else {
    float front = step(0.0, p.z);
    if (uDes == 1.0) {                     // 블레이저: 가슴 V 셔츠 + 넥타이
      float vw = (1.02 - p.y) * 0.42; if (front > 0.5 && abs(p.x) < vw && p.y > 0.42) { c = vec3(0.98); if (abs(p.x) < 0.045 + (0.95 - p.y)*0.04 && p.y < 0.97) c = uC2; }
      if (front > 0.5 && abs(abs(p.x) - 0.22) < 0.03 && p.y < 0.45 && p.y > 0.2) c *= 0.8;
    } else if (uDes == 2.0) {              // 세일러: 등 칼라 + 앞 V + 줄
      float col = 0.0;
      if (p.z < 0.05 && p.y > 0.72) col = 1.0;
      if (front > 0.5 && p.y > 0.6 && abs(p.x) > (0.98 - p.y)*0.55 - 0.02 && abs(p.x) < (0.98 - p.y)*0.55 + 0.17) col = 1.0;
      if (col > 0.5) { c = uC2; float e = p.z < 0.05 ? abs(p.y - 0.76) : abs(abs(p.x) - (0.98 - p.y)*0.55 - 0.13); if (e < 0.018) c = vec3(0.98); }
      else if (front > 0.5 && abs(p.x) < (0.98 - p.y)*0.55 && p.y > 0.6) c = mix(uC1, uC2, 0.12);
    } else if (uDes == 3.0) {              // 체육복: 옆줄 + 지퍼
      if (abs(abs(p.x) - 0.5) < 0.05 && abs(p.z) < 0.25) c = uC2;
      if (front > 0.5 && abs(p.x) < 0.012 && p.y > 0.3) c = mix(uC1, vec3(1.0), 0.6);
    } else if (uDes == 4.0) {              // 후드티: 캥거루 주머니
      if (front > 0.5 && p.z > 0.28 && p.y > 0.24 && p.y < 0.5 && abs(p.x) < 0.3 - (p.y - 0.24)*0.25) c *= 0.88;
    } else if (uDes == 5.0) {              // 조끼: 셔츠 위 V넥 조끼
      c = uC2; if (p.y < 0.97 && !(front > 0.5 && abs(p.x) < (1.0 - p.y)*0.38 && p.y > 0.55)) c = uC1;
      if (c == uC1 && fract(p.y*14.0) < 0.1) c *= 0.9;
    } else if (uDes == 6.0) {              // 멜빵바지
      c = uC2;
      if (p.y < 0.6) c = uC1;
      if (front > 0.5 && abs(p.x) < 0.27 && p.y < 0.86) c = uC1;
      if (abs(abs(p.x) - 0.2) < 0.045 && p.y > 0.6) c = uC1;
      if (front > 0.5 && abs(abs(p.x) - 0.2) < 0.03 && abs(p.y - 0.8) < 0.03) c = vec3(1.0, 0.85, 0.3);
    } else if (uDes == 7.0) {              // 셔츠 + 넥타이
      c = uC1; if (front > 0.5 && abs(p.x) < 0.045 + (0.95 - p.y)*0.04 && p.y > 0.45 && p.y < 0.97) c = uC2;
      if (front > 0.5 && abs(p.x) < 0.01 && p.y < 0.45) c *= 0.85;
    } else if (uDes == 8.0) {              // 롱패딩: 가로 퀼팅
      if (fract(p.y*7.0) < 0.07) c *= 0.7;
      if (front > 0.5 && abs(p.x) < 0.012) c = mix(uC1, vec3(0.8), 0.5);
    } else if (uDes == 9.0) {              // 앞치마
      if (p.z < 0.12 && !(p.y > 0.9)) discard;
      if (front > 0.5 && p.y > 0.3 && p.y < 0.48 && abs(p.x) < 0.3) { if (abs(p.y - 0.48) < 0.012 || abs(abs(p.x) - 0.3) < 0.012) c *= 0.75; }
    } else if (uDes == 10.0) {             // 산타 옷
      if (p.y < 0.2 || (front > 0.5 && abs(p.x) < 0.06)) c = uC2;
      if (abs(p.y - 0.4) < 0.04) { c = vec3(0.12); if (front > 0.5 && abs(p.x) < 0.07) c = vec3(1.0, 0.82, 0.25); }
    } else if (uDes == 11.0) {             // 동물잠옷 배
      if (front > 0.5 && length(vec2(p.x/0.36, (p.y - 0.48)/0.34)) < 1.0) c = uC2;
    } else if (uDes == 12.0) {             // 판다 잠옷 (머리쪽 귀/몸 흰색, 아래 검정)
      if (p.y < 0.36) c = uC2;
    } else if (uDes == 13.0) {             // 펭귄: 흰 얼굴/배
      if (front > 0.5 && length(vec2(p.x/0.42, (p.y - 0.5)/0.4)) < 1.0) c = uC2;
    } else if (uDes == 20.0) {             // 캡슐 모자: 위 색 + 흰 줄
      c = p.y > 1.74 ? uC1 : vec3(0.97); if (abs(p.y - 1.74) < 0.025) c = vec3(1.0);
    } else if (uDes == 21.0) {             // 후드 안쪽(얼굴 둘레) 색
      if (!gl_FrontFacing) c = uC2;
    } else if (uDes == 22.0) {             // 곰/판다 후드 귀 안쪽
      if (p.y > 1.9 && p.z > 0.02) c = uC2;
    }
  }
  if (uPat == 1.0) { if (fract(p.y*6.0) < 0.5) c = uC2; }                                   // 가로 줄무늬
  else if (uPat == 2.0) { vec2 g = vec2(ang*4.0, p.y*7.0); vec2 f = fract(g) - 0.5; if (length(f) < 0.18) c = uC2; }   // 물방울
  else if (uPat == 3.0) { float a = step(0.5, fract(p.x*5.0+0.25)), b = step(0.5, fract(p.y*5.0)); c = mix(c, uC2, 0.5*(a+b)); if (a*b > 0.5) c = mix(uC2, vec3(0.0), 0.2); }   // 체크
  else if (uPat == 4.0) { float r = sin(ang*44.0); c *= 0.9 + 0.1*smoothstep(-0.6, 0.6, r); if (fract(p.y*22.0) < 0.12) c *= 0.95; }   // 니트 골
  else if (uPat == 5.0) { float k = h21(floor(vec2(ang*18.0, p.y*18.0))); c *= 0.93 + 0.07*k; }  // 보송보송
  else if (uPat == 6.0) { c = mix(c, hue(fract(ang/6.2832 + 0.5)), 0.8); } // 무지개 머리 (빙 둘러)
  else if (uPat == 7.0) { vec2 f = fract(vec2(ang*3.0, p.y*9.0)) - 0.5; if (length(f) < 0.14) c = vec3(1.0, 0.95, 0.7); }  // 딸기 씨
  else if (uPat == 8.0) {                                                                      // 머리카락: 위는 밝게 · 끝으로 갈수록 진하게 · 가는 결
    c = mix(uC2, c, smoothstep(0.0, 1.0, p.y)); c *= mix(0.92, 1.06, smoothstep(1.1, 1.85, p.y));
    float st = abs(sin(ang*46.0 + sin(p.y*7.0)*0.6)); c *= 0.93 + 0.07*smoothstep(0.0, 0.25, st);
    float cl = abs(sin(ang*8.0 + p.y*1.4)); c *= 0.91 + 0.09*smoothstep(0.05, 0.6, cl);   // 다발 사이 그늘
    if (!gl_FrontFacing) c *= 0.72; }
  vec3 L = normalize(vec3(0.3,0.75,0.85)); float dif = dot(n, L);
  float sh = mix(0.80, 1.0, smoothstep(-0.35, 0.6, dif)); sh *= mix(0.9, 1.0, smoothstep(-0.6, 0.2, n.y));
  vec3 col = c * sh;
  float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.5);
  col += vec3(0.9) * rim * 0.14 * smoothstep(-0.3,0.5,n.y+0.3);
  col += vec3(1.0) * pow(clamp(dot(n, normalize(L+v)),0.0,1.0), 20.0) * uSheen;
  if (uPat == 8.0) col += vec3(1.0) * 0.16 * smoothstep(0.55, 0.9, dot(n, normalize(L+v))) * smoothstep(1.45, 1.7, p.y) * (1.0 - smoothstep(1.85, 2.0, p.y));   // 천사 링
  col = mix(col, vec3(0.55,0.95,0.6), uHighlight*0.35*rim);
  gl_FragColor = vec4(min(col, vec3(1.0)), 1.0);
}`;
const col3 = c => { const k = new THREE.Color(c || '#ffffff'); k.convertLinearToSRGB(); return new THREE.Vector3(k.r, k.g, k.b); };   // 고양이 셰이더처럼 sRGB 값 그대로
export function clothMat({ c = '#ffffff', c2 = '#ffffff', c3 = '#ffffff', pat = 0, des = 0, side = 0, sheen = 0.06, double = false } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: CV, fragmentShader: CF, side: double ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: { uC1: { value: col3(c) }, uC2: { value: col3(c2) }, uC3: { value: col3(c3) }, uPat: { value: pat }, uDes: { value: des }, uSide: { value: side }, uHighlight: { value: 0 }, uSheen: { value: sheen }, uAnim: { value: 0 } },
  });
}
const PATS = { stripe: 1, dots: 2, check: 3, knit: 4, fluffy: 5, rainbow: 6, seeds: 7, hair: 8 };
const T = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, ...o });
const mk = (geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = null) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); if (s) m.scale.set(...(Array.isArray(s) ? s : [s, s, s])); return m; };
const Gs = {
  sph: (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h), cyl: (a, b, hh, s = 20) => new THREE.CylinderGeometry(a, b, hh, s),
  cone: (r, hh, s = 18) => new THREE.ConeGeometry(r, hh, s), tor: (r, t, a = Math.PI * 2, rs = 10, ts = 28) => new THREE.TorusGeometry(r, t, rs, ts, a), box: (x, y, z) => new THREE.BoxGeometry(x, y, z),
};
function rbox(w, hh, d, r) {
  const sh = new THREE.Shape(), x = -w / 2, y = -hh / 2;
  sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + hh - r); sh.quadraticCurveTo(x + w, y + hh, x + w - r, y + hh);
  sh.lineTo(x + r, y + hh); sh.quadraticCurveTo(x, y + hh, x, y + hh - r); sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.001, d - r * 0.6), bevelEnabled: true, bevelSize: r * 0.3, bevelThickness: r * 0.3, bevelSegments: 3, curveSegments: 6 });
  g.translate(0, 0, -(d - r * 0.6) / 2); return g;
}
function starShape(r) { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? r * 0.45 : r; i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } return sh; }
function heartShape(r) { const sh = new THREE.Shape(); sh.moveTo(0, -r); sh.bezierCurveTo(r * 1.4, -r * 0.1, r * 0.7, r, 0, r * 0.45); sh.bezierCurveTo(-r * 0.7, r, -r * 1.4, -r * 0.1, 0, -r); return sh; }
const ext = (sh, d) => new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: d * 0.25, bevelThickness: d * 0.25, bevelSegments: 2 });
const star = (r, c) => mk(ext(starShape(r), r * 0.35), T(c));
const heart = (r, c) => mk(ext(heartShape(r), r * 0.4), T(c));
function bow(color, s = 1) { const g = new THREE.Group(), m = T(color); g.add(mk(Gs.sph(0.09 * s), m, [-0.09 * s, 0, 0], [0, 0, 0.25], [1.25, 0.8, 0.5])); g.add(mk(Gs.sph(0.09 * s), m, [0.09 * s, 0, 0], [0, 0, -0.25], [1.25, 0.8, 0.5])); g.add(mk(Gs.sph(0.045 * s), T(new THREE.Color(color).multiplyScalar(0.82)), [0, 0, 0.012])); return g; }
// 가늘어지는 관 (꼬리머리 · 땋은머리 · 드릴)
function taperTube(pts, r0, r1, seg = 40, rs = 12, flat = 1, prof = null) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, seg, 1, rs, false), P = g.attributes.position, fr = curve.computeFrenetFrames(seg, false);
  for (let i = 0; i <= seg; i++) { const t = i / seg, c = curve.getPointAt(t), r = r0 + (r1 - r0) * t, rr = Math.max(0.003, prof ? r * prof(t) : r * (1 - Math.pow(t, 6) * 0.85));
    for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j, a = j / rs * Math.PI * 2, N = fr.normals[i], B = fr.binormals[i], ca = -Math.cos(a);
      P.setXYZ(k, c.x + (N.x * ca * flat + B.x * Math.sin(a)) * rr, c.y + (N.y * ca * flat + B.y * Math.sin(a)) * rr, c.z + (N.z * ca * flat + B.z * Math.sin(a)) * rr); } }   // three.js 와 같은 감김 방향 (-cos)
  g.computeVertexNormals();
  // 끝 마개
  return g;
}

/* ---------- 거리장 껍질을 한 프레임에 하나씩 만듦 (화면 멈춤 방지) ---------- */
const geoCache = new Map(); const queue = []; let busy = false;
function wearGeo(key, gk, f) {
  if (geoCache.has(key)) return geoCache.get(key);
  const p = new Promise(res => queue.push(() => res(meshWear(gk, f))));
  geoCache.set(key, p); pump(); return p;
}
function pump() { if (busy || !queue.length) return; busy = true; setTimeout(() => { const job = queue.shift(); try { job(); } catch (e) { console.error(e); } busy = false; pump(); }, 0); }
export const wearReady = () => new Promise(res => { const chk = () => (!queue.length && !busy) ? res() : setTimeout(chk, 30); chk(); });
function shellMesh(key, gk, f, mat) { const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.frustumCulled = false; wearGeo(key, gk, f).then(g => { m.geometry = g; }); return m; }

/* ---------- 머리 모양 ---------- */
// 얼굴: 눈 y≈1.33 (위 1.49), 이마 무늬 1.69, 머리 꼭대기 1.80, 귀 끝 2.10
const HAIR = {
  // fr: 앞머리 라인 · L/Lb: 옆/뒤 끝 높이 · t: 두께 · n/amp/sh: 앞머리 다발 수·깊이·뾰족함 · nb/ab: 옆뒤 다발 · puff: 정수리 볼륨 · roll: 끝 안말림 · flare: 끝 바깥 뻗침
  bob:     { fr: 'straight', L: 1.06, Lb: 1.1, t: 0.092, n: 7, amp: 0.05, sh: 1.2, nb: 14, ab: 0.03, puff: 0.045, roll: 0.035 },
  bangs:   { fr: 'blunt', L: 1.1, Lb: 1.1, t: 0.092, n: 14, amp: 0.012, sh: 1, nb: 22, ab: 0.008, puff: 0.040 },
  hime:    { fr: 'blunt', L: 1.12, Lb: 1.1, t: 0.081, n: 14, amp: 0.01, sh: 1, nb: 22, ab: 0.008, puff: 0.035, x: ['hime', 'back'] },
  pony:    { sl: 1.26, fr: 'side', L: 1.38, Lb: 1.42, t: 0.069, n: 5, amp: 0.07, sh: 1.6, nb: 10, ab: 0.03, puff: 0.045, x: ['pony'] },
  half:    { sl: 1.0, fr: 'side', L: 1.06, Lb: 1.08, t: 0.081, n: 5, amp: 0.065, sh: 1.5, nb: 12, ab: 0.035, puff: 0.045, flare: 0.03, x: ['halftie'] },
  braids:  { sl: 1.2, fr: 'part', L: 1.28, Lb: 1.24, t: 0.069, n: 6, amp: 0.035, sh: 1.3, nb: 12, ab: 0.02, puff: 0.035, x: ['braids'] },
  bun:     { sl: 1.24, fr: 'part', L: 1.36, Lb: 1.42, t: 0.069, n: 6, amp: 0.04, sh: 1.4, nb: 12, ab: 0.02, puff: 0.035, x: ['bun'] },
  wave:    { fr: 'part', L: 1.04, Lb: 1.08, t: 0.092, n: 6, amp: 0.06, sh: 1.3, nb: 10, ab: 0.05, puff: 0.055, wav: 1, flare: 0.05, x: ['locks', 'back'] },
  short:   { sl: 1.32, fr: 'side', L: 1.4, Lb: 1.34, t: 0.075, n: 6, amp: 0.085, sh: 2.2, nb: 12, ab: 0.06, sh2: 2, puff: 0.065 },
  perm:    { fr: 'straight', L: 1.1, Lb: 1.12, t: 0.103, n: 7, amp: 0.04, sh: 1, nb: 12, ab: 0.04, puff: 0.065, bump: 1 },
  ribbon:  { sl: 1.0, fr: 'side', L: 1.06, Lb: 1.08, t: 0.081, n: 5, amp: 0.06, sh: 1.5, nb: 12, ab: 0.03, puff: 0.045, roll: 0.03, x: ['halftie', 'bigbow'] },
  twinbun: { sl: 1.22, fr: 'straight', L: 1.3, Lb: 1.34, t: 0.075, n: 7, amp: 0.045, sh: 1.3, nb: 12, ab: 0.02, puff: 0.040, x: ['twinbun'] },
  twintail:{ fr: 'straight', L: 1.2, Lb: 1.06, t: 0.065, fl: 0, old: 1, x: ['twintail'] },
  mint:    { fr: 'heavy', L: 1.16, Lb: 1.04, t: 0.07, fl: 0, jag: 1.4, old: 1, x: ['mint'] },
  cotton:  { fr: 'heavy', L: 1.08, Lb: 1.1, t: 0.161, n: 6, amp: 0.03, sh: 1, nb: 10, ab: 0.03, puff: 0.085, bump: 2 },
  rainbow: { sl: 1.28, fr: 'side', L: 1.32, Lb: 1.28, t: 0.075, n: 6, amp: 0.075, sh: 2, nb: 12, ab: 0.05, puff: 0.055, pat: 'rainbow' },
  long:    { fr: 'part', L: 1.08, Lb: 1.08, t: 0.075, n: 8, amp: 0.05, sh: 1.6, nb: 16, ab: 0.03, puff: 0.035, x: ['locks', 'back'] },
  starup:  { sl: 1.26, fr: 'side', L: 1.34, Lb: 1.4, t: 0.069, n: 5, amp: 0.06, sh: 1.6, nb: 10, ab: 0.03, puff: 0.045, x: ['bun', 'stars'] },
  mohawk:  { fr: 'none', L: 1.4, Lb: 1.3, t: 0.03, n: 1, amp: 0, nb: 1, ab: 0, x: ['mohawk'] },
  afro:    { fr: 'none', L: 1.1, Lb: 1.1, t: 0.08, afro: 1 },
  drill:   { sl: 1.18, fr: 'straight', L: 1.26, Lb: 1.26, t: 0.075, n: 7, amp: 0.04, sh: 1.3, nb: 12, ab: 0.02, puff: 0.045, x: ['drills'] },
  catbun:  { sl: 1.26, fr: 'side', L: 1.32, Lb: 1.38, t: 0.069, n: 5, amp: 0.06, sh: 1.6, nb: 10, ab: 0.03, puff: 0.045, x: ['catbun'] },
  mane:    { fr: 'none', L: 1.1, Lb: 1.1, t: 0.08, mane: 1 },
  bowl:    { fr: 'bowl', L: 1.46, Lb: 1.4, t: 0.103, n: 30, amp: 0.006, sh: 1, nb: 30, ab: 0.006, puff: 0.055, roll: 0.03 },
};
const FR = {
  blunt: x => 1.53, bowl: x => 1.5,
  straight: x => 1.545, heavy: x => 1.53, side: x => 1.52 + 0.16 * (x + 0.8) / 1.6, part: x => 1.72 - 0.26 * Math.min(1, Math.abs(x) / 0.55) + 0.0, none: x => 1.78,
};
// 새 머리 모양: 매끈한 볼륨 + 끝이 동글게 모이는 큰 다발 (게임 캐릭터식). 롱 트윈테일 시리즈는 예전 모양 유지
const FRS = x => true;
function hairSDF(S) {
  if (S.old || S.afro || S.mane) return hairSDFOld(S);
  const fr = FR[S.fr];
  const lockU = (q, sh) => { const u = q - Math.floor(q); return Math.pow(Math.sin(Math.PI * u), sh); };   // 0(다발 사이) ~ 1(다발 끝)
  return (x, y, z, h, e) => {
    const w = Math.max(0, Math.min(1, (z - 0.12) / 0.26)), side = Math.max(0, Math.min(1, (Math.abs(x) - 0.45) / 0.25)), back = Math.max(0, Math.min(1, (-z + 0.1) / 0.35));
    const a = Math.atan2(x, z);
    const fLock = lockU((x + 0.7) / 1.4 * S.n + 0.5, S.sh || 1.3), bLock = lockU(a / (Math.PI * 2) * S.nb + 0.25, S.sh2 || 1.2);
    const limF = fr(x) - S.amp * fLock + S.amp * 0.35, limB = S.Lb - S.ab * bLock, limSd = S.L - S.ab * bLock;
    let lim = limF * w + limSd * (1 - w); lim = lim * (1 - back) + limB * back;
    if (w > 0) lim = lim * (1 - side * w) + Math.min(lim, S.L + 0.06) * side * w;   // 옆머리(구레나룻)는 볼까지
    if (S.sl && FRS(x) && w > 0) { const sm = Math.max(0, 1 - Math.abs(Math.abs(x) - 0.63) / 0.15) * w; lim = lim * (1 - sm) + Math.min(lim, S.sl - 0.04 * lockU(Math.abs(x) * 9, 1.2)) * sm; }   // 얼굴 옆으로 내려오는 옆머리 다발
    const tk = Math.max(0, Math.min(1, (y - lim) / 0.22));
    let d = shell(HE(h, e), -0.01, 0.026 + (S.t - 0.026) * (0.45 + 0.55 * tk));
    if (S.puff) d -= S.puff * Math.max(0, Math.min(1, (y - 1.5) / 0.4)) * (1 - w * 0.5);   // 정수리 동그란 볼륨
    if (S.roll) d -= S.roll * Math.exp(-Math.pow((y - lim - 0.07) / 0.06, 2)) * (1 - w);   // 끝 안말림 (보브)
    if (S.flare) d -= S.flare * Math.max(0, Math.min(1, (lim + 0.2 - y) / 0.2)) * (1 - w);   // 끝 바깥 뻗침
    const nearTop = Math.max(0, Math.min(1, (1.9 - y) / 0.2));   // 귀 근처(위쪽)는 울퉁불퉁 무늬를 빼서 조각이 안 생기게
    if (S.bump === 1) d -= 0.016 * Math.sin(x * 26) * Math.sin(y * 24) * Math.sin(z * 26) * nearTop;
    if (S.bump === 2) d -= 0.028 * Math.sin(x * 14) * Math.sin(y * 13) * Math.sin(z * 15) * (0.4 + 0.6 * nearTop);
    if (S.wav) d -= 0.014 * Math.sin(y * 20 + x * 3) * (1 - w) * nearTop;
    d -= 0.012 * (w > 0.4 ? fLock : bLock) * (0.3 + 0.7 * tk);   // 다발 가운데가 살짝 도톰 (매끈한 결)
    d = smax(d, lim - y, 0.02);
    const hb = S.t + (S.puff || 0) * 0.6;   // 머리(두피) 위 머리카락 층은 남기고, 그 바깥으로 귀를 감싼 껍질만 잘라 냄 → 정수리가 비지 않음
    return smax(d, -Math.max(e - (S.t + (S.puff || 0) + 0.07 + (S.bump === 2 ? 0.05 : S.bump ? 0.02 : 0)), hb - h, 1.9 - 0.18 * Math.min(1, Math.abs(x) / 0.42) - y), 0.035);   // 귀 끝은 밖으로 (자르는 폭 > 머리 두께라서 얇은 껍질이 안 남음)
  };
}
function hairSDFOld(S) {
  const fr = FR[S.fr];
  return (x, y, z, h, e) => {
    if (S.afro) { let d = sdEll(x, y - 1.6, z + 0.06, [1.02, 0.6, 0.8]) - 0.02 * Math.sin(x * 28) * Math.sin(y * 26) * Math.sin(z * 30); d = smax(d, -Math.max(ell2(x, y - 1.28, 0.78, 0.36), 0.05 - z), 0.06); d = smax(d, 1.06 - y, 0.04); d = smin(d, smax(h - 0.07, 1.25 - y, 0.04), 0.05); d = smax(d, -Math.max(ell2(x, y - 1.28, 0.78, 0.36), 0.05 - z), 0.06); return smax(d, -Math.max(e - 0.24, 1.8 - y), 0.03); }   // 두피와 같은 면을 만들지 않고(깜빡임 방지) 뒤통수까지 덮게
    if (S.mane) { const q = smax(Math.hypot(Math.hypot(x, (y - 1.3) * 1.05) - 0.88, (z + 0.12) * 0.9) - 0.2 - 0.035 * Math.sin(Math.atan2(y - 1.3, x) * 11), y - 1.66, 0.08); let d = smin(q, smax(shell(h, 0.0, 0.08), 1.62 - y, 0.03), 0.06); d = smax(d, -Math.max(ell2(x, y - 1.3, 0.7, 0.4), 0.1 - z), 0.03); d = smax(d, -Math.max(e - 0.03, 1.84 - y), 0.03); return d; }
    const fl = S.fl * Math.max(0, Math.min(1, (1.42 - y) / 0.4));
    let d = 0;
    const w = Math.max(0, Math.min(1, (z - 0.12) / 0.26)), side = Math.max(0, Math.min(1, (Math.abs(x) - 0.45) / 0.25));
    const back = Math.max(0, Math.min(1, (-z + 0.1) / 0.35));
    const a = Math.atan2(x, z), tri = q => Math.abs(q - Math.floor(q) - 0.5) * 2;   // 0~1 톱니
    const jag = (S.jag ?? 1) * ((w > 0.5 ? 0.075 * (1 - tri(x * 6.2 + 0.5)) : 0.05 * (1 - tri(a * 4.5))) - 0.03);   // 끝이 뾰족한 머리 다발
    const lim = (fr(x) * w + S.L * (1 - w)) * (1 - back) + S.Lb * back - jag;
    const limS = w > 0 ? lim * (1 - side * w) + Math.min(lim, S.L + 0.06) * side * w : lim;   // 옆머리(구레나룻)는 길게
    const tk = Math.max(0, Math.min(1, (y - limS) / 0.2));   // 끝으로 갈수록 얇게 (선반처럼 두껍게 튀어나오지 않게)
    d = shell(HE(h, e), -0.01, 0.022 + (S.t + fl - 0.022) * (0.35 + 0.65 * tk) + fl * 0.4 * (1 - tk));   // 귀 아랫부분까지 머리카락이 덮음
    if (S.bump === 1) d -= 0.018 * Math.sin(x * 34) * Math.sin(y * 31) * Math.sin(z * 33);
    if (S.bump === 2) d -= 0.03 * Math.sin(x * 16) * Math.sin(y * 15) * Math.sin(z * 17);
    if (S.wav) d -= 0.012 * Math.sin(y * 26 + x * 4);
    d = smax(d, limS - y, 0.012);
    d -= 0.026 * Math.pow(Math.abs(Math.sin(a * 8 + y * 1.4)), 0.7) * (0.35 + 0.65 * tk);   // 머리 다발 결 (세로 굴곡)
    return smax(d, -Math.max(e - (S.t + 0.08 + (S.bump === 2 ? 0.05 : 0)), 1.98 - 0.22 * Math.min(1, Math.abs(x) / 0.42) - y), 0.025);   // 귀 끝만 머리카락 밖으로 (정수리는 머리카락이 덮음)
  };
}
function hairParts(look, over) {
  const S = HAIR[look.s] || HAIR.bob, c = look.c, c2 = look.c2 || '#ff7aa8';
  const tip = look.tip || new THREE.Color(c).multiplyScalar(0.78).getStyle();
  const mat = clothMat({ c, c2: tip, pat: S.pat ? PATS[S.pat] : PATS.hair, sheen: 0.1, double: true });
  const g = new THREE.Group();
  g.add(shellMesh('hair:' + look.s, 'head', hairSDF(S), mat));
  const tube = (pts, r0, r1, flat) => mk(taperTube(pts, r0, r1, 40, 12, flat), mat);
  // 다발 꼬리: 굵은 다발 2~3개가 함께 내려와 끝이 갈라짐
  const clumps = (pts, r, n = 3, spread = 0.07, flat = 0.55, dir = 'side') => { const grp = new THREE.Group(); const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    for (let k = 0; k < n; k++) { const off = (k - (n - 1) / 2) * spread, endT = 1 - Math.abs(k - (n - 1) / 2) * 0.12 - (k % 2) * 0.05;
      const P = []; for (let i = 0; i <= 12; i++) { const t = i / 12 * endT, q = cv.getPointAt(t), tg = cv.getTangentAt(t); const side = dir === 'z' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(-tg.z, 0, tg.x).normalize(); const sx = side.lengthSq() > 0.01 ? side : new THREE.Vector3(1, 0, 0); P.push([q.x + sx.x * off * (0.3 + t * (dir === 'z' ? 0.5 : 1)), q.y, q.z + sx.z * off * (0.3 + t * (dir === 'z' ? 0.5 : 1)) - (dir === 'z' ? 0 : Math.abs(off) * 0.4 * t)]); }
      grp.add(mk(taperTube(P, r * (Math.abs(k - (n - 1) / 2) < 0.6 ? 1 : 0.82), r * 0.55, 48, 14, flat, t => (0.85 + 0.4 * Math.sin(Math.PI * Math.min(1, t * 1.1))) * Math.min(1, (1 - t) * 3.2)), mat)); }
    return grp; };
  for (const xk of S.x || []) {
    if (xk === 'mint') {   // 디자이너 한정: 바닥까지 닿는 민트 롱 트윈테일 (채린 디자인 시트)
      for (const s of [-1, 1]) {
        g.add(clumps([[s * 0.62, 1.98, -0.38], [s * 0.8, 1.84, -0.46], [s * 0.88, 1.4, -0.48], [s * 0.9, 0.8, -0.44], [s * 0.88, 0.3, -0.4], [s * 0.86, 0.02, -0.36]], 0.24, 3, 0.11, 1.0, 'z'));
        const tie = new THREE.Group(); tie.position.set(s * 0.64, 1.98, -0.38); tie.rotation.set(0, s * 0.5, s * 0.25); tie.scale.setScalar(1.7);
        tie.add(mk(rbox(0.13, 0.26, 0.09, 0.04), T('#5a5a66'))); tie.add(mk(rbox(0.04, 0.2, 0.095, 0.015), T('#e8609a'), [0, 0, 0.002]));
        const hrt = heart(0.045, '#e8609a'); hrt.position.set(0, 0.17, 0.0); tie.add(hrt); g.add(tie);
        g.add(clumps([[s * 0.6, 1.6, 0.28], [s * 0.74, 1.3, 0.32], [s * 0.76, 0.95, 0.3], [s * 0.72, 0.72, 0.28]], 0.12, 3, 0.06, 0.45));   // 얼굴 옆 머리 (가슴까지)
      }
    }
    if (xk === 'back') { const b = tube([[0, 1.3, -0.56], [0, 1.0, -0.6], [0, 0.72, -0.56], [0, 0.5, -0.5]], 0.36, 0.3, 0.32); b.userData.longBack = true; g.add(b); }
    if (xk === 'hime' || xk === 'locks') for (const s of [-1, 1]) g.add(clumps(xk === 'hime' ? [[s * 0.66, 1.5, 0.3], [s * 0.74, 1.25, 0.26], [s * 0.74, 1.0, 0.22]] : [[s * 0.66, 1.5, 0.2], [s * 0.76, 1.2, 0.22], [s * 0.66, 0.9, 0.3], [s * 0.58, 0.62, 0.34]], 0.11, 2, 0.07, 0.5));
    if (xk === 'pony') { g.add(clumps([[0, 1.8, -0.42], [0, 1.84, -0.72], [0, 1.5, -0.88], [0, 1.12, -0.82]], 0.14, 3, 0.06)); g.add(mk(Gs.tor(0.1, 0.035), T(c2), [0, 1.8, -0.5], [Math.PI / 2 - 0.4, 0, 0])); }
    if (xk === 'halftie') { g.add(mk(Gs.sph(0.13), mat, [0, 1.62, -0.6], [0, 0, 0], [1.3, 0.9, 0.8])); }
    if (xk === 'bigbow') { const b = bow(c2, 1.9); b.position.set(0, 1.66, -0.68); b.rotation.y = Math.PI; g.add(b); }
    if (xk === 'braids') for (const s of [-1, 1]) {
      const pts = [[s * 0.66, 1.25, -0.12], [s * 0.72, 1.0, 0.1], [s * 0.66, 0.78, 0.3], [s * 0.6, 0.6, 0.36]], cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
      for (let i = 0; i < 9; i++) { const t = i / 9, p = cv.getPointAt(t); g.add(mk(Gs.sph(0.1 - t * 0.035), mat, [p.x + s * 0.012 * (i % 2 ? 1 : -1), p.y, p.z], [0, 0, 0], [1, 0.8, 1])); }
      const e = cv.getPointAt(1); g.add(mk(Gs.tor(0.05, 0.018), T(c2), [e.x, e.y + 0.05, e.z], [Math.PI / 2, 0, 0])); g.add(mk(Gs.cone(0.07, 0.12), mat, [e.x, e.y - 0.08, e.z], [Math.PI, 0, 0]));
    }
    if (xk === 'mohawk') for (let i = 0; i < 9; i++) { const a = 0.95 + i * 0.16, p = headArc(0, a, 0.0); if (!p) continue; const sp = mk(Gs.cone(0.075, 0.34 - Math.abs(i - 4) * 0.025, 10), mat, [p.x, p.y, p.z], [a - Math.PI / 2, 0, 0], [0.7, 1, 1.6]); sp.translateY(0.12); g.add(sp); }
    if (xk === 'bun') g.add(mk(Gs.sph(0.2), mat, [0, 1.98, -0.3], [0, 0, 0], [1, 0.9, 1]));
    if (xk === 'twinbun') for (const s of [-1, 1]) g.add(mk(Gs.sph(0.19), mat, [s * 0.78, 1.68, -0.2]));
    if (xk === 'catbun') for (const s of [-1, 1]) g.add(mk(Gs.cone(0.2, 0.44, 16), mat, [s * 0.3, 2.0, -0.5], [-0.75, 0, -s * 0.3]));
    if (xk === 'twintail') for (const s of [-1, 1]) {
      g.add(clumps([[s * 0.66, 1.74, -0.28], [s * 0.98, 1.72, -0.38], [s * 1.16, 1.36, -0.4], [s * 1.2, 0.98, -0.34], [s * 1.16, 0.6, -0.28]], 0.18, 3, 0.09, 0.95, 'z'));
      g.add(mk(Gs.sph(0.075), T(c2), [s * 0.7, 1.75, -0.29]));
    }
    if (xk === 'drills') for (const s of [-1, 1]) {
      const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * Math.PI * 8, r = 0.09 * (1 - t * 0.6); pts.push([s * 0.8 + Math.cos(a) * r, 1.42 - t * 0.66, 0.04 + Math.sin(a) * r]); }
      g.add(mk(taperTube(pts, 0.085, 0.04, 120, 10), mat));
    }
    if (xk === 'stars') for (let i = 0; i < 4; i++) { const st = star(0.06, c2); const a = -0.9 + i * 0.6; st.position.set(Math.sin(a) * 0.5, 2.0 - Math.abs(a) * 0.12, -0.05 + Math.cos(a) * 0.1); st.rotation.y = a; g.add(st); }
  }
  return g;
}

/* ---------- 머리에 쓰는 것 (후드 · 비니 · 모자) ---------- */
// over: 머리카락을 하고 있으면 그만큼 바깥에
function hoodSDF(round, over) {
  return (x, y, z, h, e) => {
    const base = round === 2 ? smin(h, e, 0.5) : round === 1 ? smin(h, e, 0.34) : HE(h, e);
    let d = shell(base, 0.012 + over, 0.075 + over);
    d = smax(d, -Math.max(ell2(x, y - 1.31, 0.68, 0.4), 0.08 - z), 0.035);   // 얼굴 구멍
    return smax(d, 0.96 - y, 0.03);
  };
}
function beanieSDF(over, bot = 1.56) { return (x, y, z, h, e) => { const he = HE(h, e); const top = smax(shell(he, 0.008 + over, 0.075 + over), bot - y, 0.02); const cuff = smax(shell(he, 0.008 + over, 0.115 + over), Math.abs(y - bot - 0.075) - 0.075, 0.015); return smin(top, cuff, 0.01); }; }
function hatParts(look, over) {
  const g = new THREE.Group(), k = look.hat, c = look.c || '#ffffff', c2 = look.c2 || '#ffffff';
  const ov = over || 0, lift = over ? over * 0.93 : 0;
  if (k === 'beanie') { g.add(shellMesh('beanie' + over, 'head', beanieSDF(ov), clothMat({ c, c2, pat: PATS.knit }))); }
  if (k === 'hood') g.add(shellMesh('hood0' + over, 'head', hoodSDF(0, ov), clothMat({ c, pat: PATS.knit, double: true })));
  if (k === 'beret') g.add(shellMesh('beret' + over, 'head', (x, y, z, h, e) => smax(smax(sdEll(x - 0.12, y - 1.8 - lift, z + 0.04, [0.72, 0.16, 0.62]), -(HE(h, e) - 0.005 - ov), 0.03), -(e - 0.025), 0.03), clothMat({ c, pat: PATS.fluffy })));
  if (k === 'beret') g.add(mk(Gs.cyl(0.02, 0.03, 0.08, 8), T(c), [0.12, 1.98 + lift, -0.04]));
  // 정수리 돔 (귀 사이로 살짝 솟은 모자 윗부분) + 귀 구멍
  const crown = (bot, tall = 0.16, wid = 0.8) => (x, y, z, h, e) => { const dome = sdEll(x, y - 1.5 - lift, z + 0.02, [wid, 0.3 + tall, 0.6]); return smax(smax(shell(smin(h, dome, 0.12), 0.01 + ov, 0.075 + ov), bot - y, 0.02), -(e - 0.035), 0.03); };
  if (k === 'straw' || k === 'bucket') {
    const brimY = k === 'straw' ? 1.6 + lift : 1.56 + lift, R = k === 'straw' ? 1.1 : 0.98;
    const m = clothMat({ c, c2: k === 'straw' ? new THREE.Color(c).multiplyScalar(0.8).getStyle() : c2, pat: PATS.check, double: true });
    g.add(shellMesh(k + 'c' + over, 'head', crown(brimY - 0.02, k === 'straw' ? 0.2 : 0.14), m));
    g.add(shellMesh(k + 'b' + over, 'head', (x, y, z, h, e) => {
      const rr = Math.hypot(x, z * 1.15), yy = brimY - (k === 'bucket' ? Math.max(0, rr - 0.62) * 0.35 : Math.max(0, rr - 0.75) * 0.08);
      const brim = Math.max(rr - R, Math.abs(y - yy) - 0.024);
      return smax(smax(brim, -(h - 0.02 - ov), 0.01), -(e - 0.035), 0.03);
    }, m));
    if (k === 'straw') g.add(shellMesh('strawband' + over, 'head', (x, y, z, h, e) => { const dome = sdEll(x, y - 1.5 - lift, z + 0.02, [0.8, 0.5, 0.6]); return smax(smax(shell(smin(h, dome, 0.12), 0.06 + ov, 0.095 + ov), Math.abs(y - brimY - 0.06) - 0.045, 0.01), -(e - 0.05), 0.02); }, clothMat({ c: c2 })));
  }
  if (k === 'cap') {
    g.add(shellMesh('capc' + over, 'head', crown(1.54 + lift, 0.12), clothMat({ c })));
    g.add(mk(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 28, 1, false, -Math.PI / 2, Math.PI), clothMat({ c: new THREE.Color(c).multiplyScalar(0.8).getStyle(), double: true }), [0, 1.56 + lift, 0.36 + ov], [0.18, 0, 0], [1.0, 1, 1.1]));
    g.add(mk(Gs.sph(0.045), T(c), [0, 1.98 + lift, -0.02]));
  }
  if (['straw', 'bucket', 'cap', 'grad'].includes(k)) for (const sx of [-1, 1]) g.add(mk(Gs.tor(0.19, 0.035, Math.PI * 2, 8, 24), clothMat({ c: k === 'grad' ? '#2c2f45' : c }), [sx * 0.345, (k === 'grad' ? 1.98 : 1.84) + lift, -0.06], [Math.PI / 2, 0, -sx * 0.1], [1, 0.62, 1]));
  if (k === 'capsule') { g.add(shellMesh('capsule' + over, 'head', beanieSDF(ov, 1.58), clothMat({ c, des: 20 }))); }
  if (k === 'santa') {   // 산타 모자 · 엘프 모자 (색과 끝 장식만 다름)
    const hc = look.c || '#d83a3a', tc = look.c2 || '#ffffff', elf = look.tip === 'bell';
    g.add(shellMesh('beanie_s' + over, 'head', beanieSDF(ov, 1.6), clothMat({ c: hc })));
    g.add(mk(taperTube(elf ? [[0, 1.96 + lift, -0.12], [0.06, 2.34 + lift, -0.2], [0.3, 2.6 + lift, -0.28], [0.6, 2.5 + lift, -0.3], [0.74, 2.3 + lift, -0.3]] : [[0, 1.96 + lift, -0.12], [0.08, 2.24 + lift, -0.24], [0.36, 2.34 + lift, -0.3], [0.62, 2.12 + lift, -0.3]], 0.24, elf ? 0.05 : 0.05, 30, 14), clothMat({ c: hc })));
    if (elf) { const b = new THREE.Group(); b.position.set(0.76, 2.2 + lift, -0.3); b.add(mk(Gs.sph(0.085), T(0xffd34d))); b.add(mk(Gs.tor(0.06, 0.012, Math.PI * 2, 6, 16), T(0xc9a227), [0, -0.03, 0], [Math.PI / 2, 0, 0])); b.add(mk(Gs.sph(0.02), T('#5a4a20'), [0, -0.05, 0.06])); g.add(b); }
    else g.add(mk(Gs.sph(0.1), clothMat({ c: '#ffffff', pat: PATS.fluffy }), [0.64, 2.06 + lift, -0.3]));
    g.add(shellMesh('santatrim' + tc + over, 'head', (x, y, z, h, e) => smax(shell(HE(h, e), 0.01 + ov, 0.13 + ov), Math.abs(y - 1.66) - 0.07, 0.015), clothMat({ c: tc, pat: elf ? PATS.knit : PATS.fluffy })));
  }
  if (k === 'antler') {   // 루돌프 뿔 머리띠
    const band = T('#c8323a'), br = T('#8a5a3a'); const pts = []; for (let i = 0; i <= 24; i++) { const a = 0.15 + i / 24 * (Math.PI - 0.3); const p = headArcX(Math.cos(a) * 0.82, 0.12, 0.03 + ov); if (p) pts.push([p.x, p.y, p.z]); }
    if (pts.length > 3) g.add(mk(taperTube(pts, 0.032, 0.032, 40, 8), band));
    for (const s of [-1, 1]) { const p = headArcX(s * 0.3, 0.12, 0.05 + ov) || new THREE.Vector3(s * 0.3, 1.8, 0.12); const x = p.x, y = p.y, z = p.z;
      g.add(mk(taperTube([[x, y, z], [x + s * 0.06, y + 0.2, z - 0.02], [x + s * 0.16, y + 0.38, z - 0.06], [x + s * 0.2, y + 0.52, z - 0.1]], 0.045, 0.025, 20, 8), br));
      g.add(mk(taperTube([[x + s * 0.08, y + 0.24, z - 0.03], [x + s * 0.2, y + 0.3, z - 0.02], [x + s * 0.28, y + 0.38, z - 0.02]], 0.028, 0.018, 12, 6), br));
      g.add(mk(taperTube([[x + s * 0.15, y + 0.38, z - 0.06], [x + s * 0.05, y + 0.48, z - 0.08], [x + s * 0.02, y + 0.56, z - 0.1]], 0.024, 0.016, 12, 6), br));
      g.add(mk(Gs.sph(0.05), T('#2f8a4a'), [x - s * 0.02, y + 0.03, z + 0.03], [0, 0, 0], [1.2, 0.5, 0.8])); }
    g.add(mk(Gs.sph(0.035), T('#e8323a'), [0, (headArcX(0, 0.12, 0.05 + ov) || { y: 1.85 }).y + 0.02, 0.14]));
  }
  if (k === 'grad') {
    g.add(shellMesh('gradc2' + over, 'head', crown(1.58 + lift, 0.06, 0.66), clothMat({ c: '#2c2f45' })));
    const by = 1.96 + lift;
    g.add(shellMesh('gradb2' + over, 'head', (x, y, z, h, e) => { const qx = (x + z) * 0.7071, qz = (z - x) * 0.7071; const bx = Math.max(Math.abs(qx) - 0.6, Math.abs(qz + 0.0) - 0.6, Math.abs(y - by) - 0.035); return smax(bx, -(e - 0.04), 0.02); }, clothMat({ c: '#2c2f45', double: true })));
    g.add(mk(Gs.sph(0.035), T(0xffd34d), [0, by + 0.03, -0.02])); g.add(mk(taperTube([[0, by + 0.03, -0.02], [0.4, by + 0.04, 0.4], [0.58, by + 0.0, 0.58], [0.6, by - 0.26, 0.6]], 0.014, 0.014, 16, 6), T(0xffd34d))); g.add(mk(Gs.cone(0.05, 0.12, 10), T(0xffd34d), [0.6, by - 0.32, 0.6]));
  }
  if (k === 'earmuff') { const m = clothMat({ c, pat: PATS.fluffy }); for (const sx of [-1, 1]) { const p = onHead(sx * Math.PI / 2, 1.42, 0.0); g.add(mk(Gs.sph(0.2), m, [p.x + sx * 0.08, 1.42, p.z - 0.04], [0, 0, 0], [0.7, 1.05, 1.0])); } const pts = []; for (let i = 0; i <= 20; i++) { const x = -0.84 + i / 20 * 1.68; const q = headArcX(x, -0.32, 0.04 + ov); if (q) pts.push([q.x, q.y, q.z]); } if (pts.length > 3) g.add(mk(taperTube(pts, 0.035, 0.035, 30, 8), T('#c9b8ff'))); }
  if (k === 'frogband') {
    const m = T('#7cc65a'); const pts = []; for (let i = 0; i <= 24; i++) { const a = 0.15 + i / 24 * (Math.PI - 0.3); const p = headSurface(Math.PI / 2, 0, 0); pts.push(headArcX(Math.cos(a) * 0.82, 0.2, 0.03 + ov)); }
    g.add(mk(taperTube(pts.filter(Boolean).map(p => [p.x, p.y, p.z]), 0.03, 0.03, 40, 8), m));
    for (const s of [-1, 1]) { const p = headArcX(s * 0.26, 0.22, 0.05 + ov) || new THREE.Vector3(s * 0.26, 1.78, 0.22); const e = new THREE.Group(); e.position.copy(p); e.position.y += 0.08; e.add(mk(Gs.sph(0.13), m)); e.add(mk(Gs.sph(0.085), T('#ffffff'), [0, 0.02, 0.07])); e.add(mk(Gs.sph(0.045), T('#222222'), [0, 0.03, 0.14])); g.add(e); }
  }
  return g;
}
// 머리 위를 지나는 선 (z 고정, x 위치) 위의 점
function headArcX(x, z, off) {
  const F = y => HE(HEAD_(x, y, z), EARS_(x, y, z));
  let lo = 1.0, hi = 2.4; if (F(lo) > off) return null; if (F(hi) < off) return null;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (F(m) > off) hi = m; else lo = m; }
  return new THREE.Vector3(x, (lo + hi) / 2, z);
}
import { HEAD as HEAD_, EARS as EARS_, BODY as BODY_ } from './sdfmesh.js';

/* ---------- 옷 ---------- */
const DES = { blazer: 1, sailor: 2, gym: 3, hoodie: 4, vest: 5, overall: 6, shirt: 7, padding: 8, apron: 9, santa: 10, onesie: 11 };
function bodySDF(t0, t1, top = 1.0, bot = 0.1) { return (x, y, z, h, e, b) => { const k = Math.max(0, Math.min(1, (y - 0.8) / 0.18)), t = t1 - (t1 - t0 - 0.03) * k; return smax(smax(shell(CATF(h, e, b), t0, t), y - Math.min(top, 1.0), 0.03), bot - y, 0.02); }; }
function outfitParts(look, over) {
  const out = []; const d = look.d, c = look.c, c2 = look.c2 || '#ffffff', c3 = look.c3 || '#ffffff';
  const g = new THREE.Group(); out.push({ to: 'inner', obj: g });
  let des = DES[d] || 0, sleeveC = c, cuffC = null;
  if (d === 'vest' || d === 'overall') sleeveC = c2;
  if (d === 'santa') cuffC = c2;
  if (d === 'onesie') {
    const A = look.a, S = ONESIE[A] || {};
    des = A === 'panda' ? 12 : A === 'penguin' ? 13 : 11;
    const pat = S.pat ? PATS[S.pat] : 0;
    const bm = clothMat({ c, c2, des, pat });
    g.add(shellMesh('onesie_body', 'body', bodySDF(0.014, 0.08, 1.06, 0.08), bm));
    g.add(shellMesh('hood' + (S.round || 0) + over, 'head', hoodSDF(S.round || 0, over || 0), clothMat({ c: A === 'panda' ? c : c, c2: S.ear || c2, des: S.round === 1 ? 22 : 0, pat, double: true })));
    g.add(onesieExtras(A, c, c2, over || 0));
    sleeveC = A === 'panda' ? c2 : c;
    out.push(...limbs(sleeveC, null, true, A === 'panda' ? c2 : c));
    return out;
  }
  const thick = d === 'padding' ? [0.02, 0.12] : d === 'hoodie' ? [0.014, 0.08] : [0.012, 0.07];
  const bot = d === 'padding' ? 0.04 : 0.1;
  const m = clothMat({ c, c2, c3, des, pat: d === 'gym' ? 0 : 0, sheen: d === 'padding' ? 0.18 : 0.05, double: d === 'apron' });
  g.add(shellMesh('body_' + thick.join('_') + bot, 'body', bodySDF(thick[0], Math.max(thick[1], 0.07), 1.02, bot), m));
  if (d === 'sailor') { const b = bow(c3, 1.2); b.position.set(0, 0.62, 0.48); b.rotation.x = -0.2; g.add(b); }
  if (d === 'hoodie') { g.add(mk(Gs.tor(0.36, 0.1, Math.PI * 2, 10, 28), clothMat({ c }), [0, 1.0, -0.12], [Math.PI / 2 + 0.25, 0, 0], [1.2, 0.9, 1])); for (const s of [-1, 1]) g.add(mk(Gs.cyl(0.014, 0.014, 0.26, 6), T('#ffffff'), [s * 0.1, 0.82, 0.5], [0.15, 0, 0])); }
  if (d === 'shirt' || d === 'blazer' || d === 'vest') for (const s of [-1, 1]) g.add(mk(Gs.box(0.2, 0.03, 0.14), T('#ffffff'), [s * 0.13, 0.99, 0.37], [0.5, s * 0.5, -s * 0.35]));   // 셔츠 깃
  if (d === 'apron') { g.add(mk(Gs.tor(0.34, 0.022, Math.PI * 2, 6, 24), T(c), [0, 1.0, 0.0], [Math.PI / 2 + 0.3, 0, 0], [1.25, 1, 1])); const b = bow(c, 0.8); b.position.set(0, 0.48, -0.47); b.rotation.y = Math.PI; g.add(b); }
  if (d === 'padding') g.add(mk(Gs.tor(0.4, 0.09, Math.PI * 2, 10, 28), clothMat({ c, pat: PATS.fluffy }), [0, 1.0, 0.0], [Math.PI / 2 + 0.2, 0, 0], [1.1, 0.95, 1]));
  if (d === 'santa') g.add(mk(Gs.tor(0.38, 0.06, Math.PI * 2, 8, 28), clothMat({ c: c2, pat: PATS.fluffy }), [0, 1.0, 0.0], [Math.PI / 2 + 0.2, 0, 0], [1.1, 0.95, 1]));
  if (d !== 'apron') out.push(...limbs(sleeveC, cuffC, false));
  return out;
}
const ONESIE = {
  frog: { round: 2 }, bear: { round: 1, ear: '#e8cfae' }, bunny: { round: 2 }, dino: { round: 2 }, penguin: { round: 2 }, chick: { round: 2 },
  shark: { round: 2 }, sheep: { round: 1, pat: 'fluffy' }, rudolph: { round: 1, ear: '#e8cfae' }, panda: { round: 1, ear: '#2a2a2e' }, strawberry: { round: 2, pat: 'seeds' },
};
function onesieExtras(A, c, c2, ov) {
  const g = new THREE.Group(), m = clothMat({ c }), m2 = clothMat({ c: c2 });
  const top = (x, z, o = 0.1) => headArcX(x, z, o + ov) || new THREE.Vector3(x, 1.85, z);
  if (A === 'frog') for (const s of [-1, 1]) { const p = top(s * 0.3, 0.2, 0.12); const e = new THREE.Group(); e.position.copy(p); e.position.y += 0.06; e.add(mk(Gs.sph(0.15), m)); e.add(mk(Gs.sph(0.1), T('#ffffff'), [0, 0.03, 0.08])); e.add(mk(Gs.sph(0.05), T('#1f1f1f'), [0, 0.04, 0.165])); g.add(e); }
  if (A === 'frog') for (const s of [-1, 1]) g.add(mk(Gs.sph(0.07), T('#ff9eb5'), [s * 0.6, 1.08, 0.5], [0, 0, 0], [1, 0.6, 0.4]));
  if (A === 'bunny') for (const s of [-1, 1]) { const p = top(s * 0.3, -0.05, 0.12); g.add(mk(Gs.sph(0.13), m, [p.x + s * 0.04, p.y + 0.3, p.z], [0, 0, -s * 0.15], [0.75, 2.4, 0.6])); g.add(mk(Gs.sph(0.08), clothMat({ c: c2 }), [p.x + s * 0.04, p.y + 0.3, p.z + 0.05], [0, 0, -s * 0.15], [0.7, 2.3, 0.4])); }
  if (A === 'dino') for (let i = 0; i < 6; i++) { const a = 1.25 + i * 0.32; const p = headArc(0, a, 0.1 + ov); if (!p) continue; const sp = mk(Gs.cone(0.09 - i * 0.006, 0.18, 4), clothMat({ c: c2 }), [p.x, p.y, p.z], [a - Math.PI / 2, 0, 0]); sp.translateY(0.06); g.add(sp); }
  if (A === 'dino') for (let i = 0; i < 4; i++) g.add(mk(Gs.cone(0.08, 0.16, 4), clothMat({ c: c2 }), [0, 0.92 - i * 0.18, -0.52 + i * 0.02], [-Math.PI / 2 - 0.3, 0, 0]));
  if (A === 'chick') { const p = top(0, 0.1, 0.12); for (let i = -1; i <= 1; i++) g.add(mk(Gs.sph(0.06), m, [p.x + i * 0.06, p.y + 0.08, p.z], [0, 0, i * 0.5], [0.6, 1.6, 0.6])); g.add(mk(Gs.cone(0.12, 0.2, 3), T('#ff9a3c'), [0, 1.8, 0.66], [Math.PI / 2, 0, 0])); }
  if (A === 'penguin') g.add(mk(Gs.cone(0.12, 0.2, 3), T('#ffb03c'), [0, 1.8, 0.66], [Math.PI / 2, 0, 0]));
  if (A === 'shark') { const p = headArc(0, 1.9, 0.1 + ov) || new THREE.Vector3(0, 1.9, -0.3); g.add(mk(Gs.cone(0.14, 0.34, 4), m, [p.x, p.y + 0.12, p.z - 0.02], [-0.35, 0, 0], [0.4, 1, 1.4])); for (let i = 0; i < 9; i++) { const a = Math.PI * (0.18 + 0.64 * i / 8); g.add(mk(Gs.cone(0.04, 0.08, 3), T('#ffffff'), [Math.cos(a) * 0.68, 1.31 + Math.sin(a) * 0.42, 0.56 - Math.abs(Math.cos(a)) * 0.12], [0, 0, Math.PI + a - Math.PI / 2])); } }
  if (A === 'strawberry') { const p = top(0, -0.05, 0.12); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; g.add(mk(Gs.sph(0.1), T('#4fa84a'), [p.x + Math.sin(a) * 0.13, p.y + 0.02, p.z + Math.cos(a) * 0.13], [0, a, 0.9], [0.5, 0.15, 1.1])); } g.add(mk(Gs.cyl(0.02, 0.03, 0.12, 6), T('#3a7a3a'), [p.x, p.y + 0.08, p.z])); }
  if (A === 'rudolph') { const br = T('#6a4226');   // 루돌프 잠옷: 후드 위 뿔 + 빨간 코 방울
    for (const s of [-1, 1]) { const p = top(s * 0.22, -0.12, 0.1); const x = p.x, y = p.y, z = p.z;
      g.add(mk(taperTube([[x, y - 0.02, z], [x + s * 0.06, y + 0.22, z - 0.02], [x + s * 0.18, y + 0.4, z - 0.06], [x + s * 0.24, y + 0.54, z - 0.1]], 0.05, 0.028, 20, 8), br));
      g.add(mk(taperTube([[x + s * 0.09, y + 0.26, z - 0.03], [x + s * 0.22, y + 0.32, z - 0.02], [x + s * 0.3, y + 0.42, z - 0.02]], 0.03, 0.02, 12, 6), br)); }
    const n = top(0, 0.42, 0.1); g.add(mk(Gs.sph(0.08), new THREE.MeshToonMaterial({ color: '#ff3a3a', emissive: '#7a0000' }), [n.x, n.y + 0.02, n.z + 0.05])); }
  if (A === 'bear' || A === 'panda' || A === 'sheep') { /* 둥근 귀는 후드 모양으로 */ }
  if (A === 'panda') for (const s of [-1, 1]) g.add(mk(Gs.sph(0.1), T('#2a2a2e'), [s * 0.5, 1.62, 0.5], [0, 0, s * 0.5], [1.2, 0.7, 0.3]));
  return g;
}
// 팔(소매) · 발(덧신)
function limbs(c, cuff, feet, footC) {
  const out = [];
  for (const j of [0, 1]) { const s = j ? -1 : 1; const m = mk(Gs.sph(1, 24, 16), clothMat({ c, c2: cuff || c, des: cuff ? 1 : 0, side: s, double: true }), [0.18 * s, -0.03, 0], [0, 0, 0], [0.272, 0.236, 0.222]); out.push({ to: 'arm' + j, obj: m }); }
  if (feet) for (const j of [0, 1]) { const m = mk(Gs.sph(1, 20, 14), clothMat({ c: footC || c }), [0, 0.11 - 0.30, 0.04], [0, 0, 0], [0.128, 0.128, 0.148]); out.push({ to: 'foot' + j, obj: m }); }
  return out;
}

/* ---------- 악세사리 ---------- */
// 머리 표면에 붙이는 위치 계산
const onHead = (ang, y, o = 0.02) => headSurface(ang, y, o) || new THREE.Vector3(Math.sin(ang) * 0.8, y, Math.cos(ang) * 0.56);
function accParts(look, over) {
  const g = new THREE.Group(), k = look.k, c = look.c, ov = over ? over * 0.93 : 0;
  const pinAt = (obj, ang = -0.75, y = 1.68) => { const p = onHead(ang, y, 0.03 + ov); obj.position.copy(p); obj.scale.multiplyScalar(1.6); obj.lookAt(p.clone().multiplyScalar(2).setY(p.y + 0.3)); g.add(obj); };
  if (k === 'heart_pin') pinAt(heart(0.08, c));
  if (k === 'beard') {   // 산타 수염: 콧수염 + 볼에서 턱까지 덮는 하얀 털
    const m = clothMat({ c: '#fbfbf8', pat: PATS.fluffy });
    for (const s of [-1, 1]) { const p = onHead(s * 0.2, 1.2, 0.03); g.add(mk(Gs.sph(0.12), m, [p.x + s * 0.07, p.y - 0.01, p.z + 0.03], [0, 0, s * 0.3], [1.4, 0.62, 0.75])); }
    for (let i = 0; i < 9; i++) { const a = -0.95 + i / 8 * 1.9, yy = 1.1 - Math.cos(a) * 0.12; const p = onHead(a, Math.max(1.04, yy + 0.04), 0.02); g.add(mk(Gs.sph(0.15 - Math.abs(a) * 0.04), m, [p.x, p.y - 0.02, p.z - 0.02], [0, 0, 0], [1, 1.15, 0.8])); }
    for (let i = 0; i < 4; i++) { const a = -0.45 + i * 0.3; const p = onHead(a, 1.02, 0.06); g.add(mk(Gs.sph(0.12), m, [p.x, p.y - 0.18, p.z + 0.02], [0, 0, 0], [1, 1.3, 0.75])); }
    g.add(mk(Gs.sph(0.12), m, [0, 0.74, (onHead(0, 1.0, 0.06)).z - 0.02], [0, 0, 0], [1.2, 1.2, 0.7]));
  }
  if (k === 'mustache') {   // 선물용 하얀 콧수염: 코 아래 양쪽으로 말려 올라간 복슬 수염
    const m = clothMat({ c: '#ffffff', pat: PATS.fluffy }), base = onHead(0, 1.13, 0.02);
    for (const s of [-1, 1]) {
      const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12, x = s * (0.03 + t * 0.4), y = 1.13 - Math.sin(t * Math.PI * 0.85) * 0.06 + Math.pow(t, 3) * 0.13; const p = onHead(Math.asin(Math.max(-1, Math.min(1, x / 0.8))), y, 0.05) || base; pts.push([x, y, p.z + 0.03]); }
      g.add(mk(taperTube(pts, 0.1, 0.035, 28, 12), m));
      g.add(mk(Gs.sph(0.05), m, [pts[12][0] + s * 0.005, pts[12][1] + 0.035, pts[12][2] - 0.01]));
    }
    g.add(mk(Gs.sph(0.08), m, [0, 1.14, base.z + 0.05], [0, 0, 0], [1.35, 0.85, 0.85]));
  }
  if (k === 'rednose') { const p = onHead(0, 1.25, 0.03); g.add(mk(Gs.sph(0.075), new THREE.MeshToonMaterial({ color: '#ff3030', emissive: '#8a0000' }), [p.x, p.y, p.z + 0.03])); g.add(mk(Gs.sph(0.022), T('#ffffff'), [p.x - 0.025, p.y + 0.03, p.z + 0.095])); }
  if (k === 'holly') { const f = new THREE.Group(); for (const s of [-1, 1]) { const lf = mk(Gs.sph(0.07), T('#2f8a4a'), [s * 0.07, 0.01, 0], [0, 0, s * 0.5], [1.6, 0.55, 0.25]); f.add(lf); } for (let i = 0; i < 3; i++) f.add(mk(Gs.sph(0.032), T('#e8323a'), [(i - 1) * 0.035, 0.04 + (i % 2) * 0.025, 0.03])); pinAt(f); }
  if (k === 'canepin') { const f = new THREE.Group(); const pts = [[0, -0.11, 0], [0, 0.06, 0], [0.02, 0.1, 0], [0.06, 0.11, 0], [0.09, 0.08, 0]]; f.add(mk(taperTube(pts, 0.022, 0.022, 24, 8), T('#ffffff'))); for (let i = 0; i < 5; i++) f.add(mk(Gs.tor(0.024, 0.007, Math.PI * 2, 4, 10), T('#e8323a'), [0, -0.09 + i * 0.035, 0], [Math.PI / 2 + 0.4, 0, 0])); pinAt(f, -0.75, 1.7); }
  if (k === 'snowpin') { const f = new THREE.Group(), m = T(c || '#bfe3ff'); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const arm = new THREE.Group(); arm.rotation.z = a; arm.add(mk(Gs.box(0.016, 0.12, 0.012), m, [0, 0.06, 0])); arm.add(mk(Gs.box(0.012, 0.045, 0.01), m, [0.015, 0.09, 0], [0, 0, -0.7])); arm.add(mk(Gs.box(0.012, 0.045, 0.01), m, [-0.015, 0.09, 0], [0, 0, 0.7])); f.add(arm); } f.add(mk(Gs.sph(0.02), T('#ffffff'))); pinAt(f); }
  if (k === 'star_pin') pinAt(star(0.09, c));
  if (k === 'berry_pin') { const b = new THREE.Group(); b.add(mk(Gs.sph(0.075), T('#e8505a'), [0, 0, 0], [0, 0, 0], [1, 1.15, 0.8])); for (let i = 0; i < 5; i++) b.add(mk(Gs.sph(0.025), T('#4fa84a'), [Math.cos(i * 1.26) * 0.04, 0.08, Math.sin(i * 1.26) * 0.04], [0, 0, 0], [1.2, 0.5, 1.2])); pinAt(b); }
  if (k === 'ribbon') pinAt(bow(c, 1.1));
  if (k === 'flower') { const n = look.cluster || 1; for (let q = 0; q < n; q++) { const f = new THREE.Group(); for (let i = 0; i < look.petals; i++) { const a = i / look.petals * Math.PI * 2; f.add(mk(Gs.sph(0.05), T(c), [Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0], [0, 0, a], [1.2, 0.7, 0.4])); } f.add(mk(Gs.sph(0.04), T(look.c2), [0, 0, 0.02])); pinAt(f, -0.75 + q * 0.28, 1.66 + (q % 2) * 0.06); } }
  if (k === 'clover') { const f = new THREE.Group(); for (let i = 0; i < 4; i++) f.add(heart(0.045, '#4fa84a').rotateZ(i * Math.PI / 2 + Math.PI)); f.children.forEach((h, i) => { const a = i * Math.PI / 2; h.position.set(Math.sin(a) * 0.045, Math.cos(a) * 0.045, 0); }); pinAt(f); }
  if (k === 'rainbow_pin') { const f = new THREE.Group(); ['#ff6b6b', '#ffb84d', '#ffe066', '#6bd17a', '#5aa8ff', '#a77bff'].forEach((cc, i) => f.add(mk(Gs.tor(0.1 - i * 0.012, 0.007, Math.PI, 6, 16), T(cc)))); pinAt(f); }
  if (k === 'sprout') { const p = headArcX(0, 0.05, 0.0 + ov) || new THREE.Vector3(0, 1.8, 0.05); const s = new THREE.Group(); s.position.copy(p); const gr = T(0x7ccf6a); s.add(mk(Gs.cyl(0.018, 0.022, 0.16, 6), gr, [0, 0.08, 0])); s.add(mk(Gs.sph(0.08), gr, [-0.08, 0.17, 0], [0, 0, 0.6], [1.4, 0.55, 0.8])); s.add(mk(Gs.sph(0.08), gr, [0.08, 0.19, 0], [0, 0, -0.6], [1.4, 0.55, 0.8])); g.add(s); }
  if (k === 'halo') { const r = mk(Gs.tor(0.36, 0.035, Math.PI * 2, 8, 32), new THREE.MeshBasicMaterial({ color: '#fff3a0' }), [0, 2.36, -0.04], [Math.PI / 2 - 0.12, 0, 0]); r.userData.bob = 2.36; g.add(r); }
  if (k === 'crown' || k === 'tiara') {
    const m = T(k === 'crown' ? 0xffd34d : 0xe6ecf5), cr = new THREE.Group(), y0 = (headArcX(0, -0.02, 0) || { y: 1.8 }).y + ov;
    if (k === 'crown') { cr.add(mk(Gs.cyl(0.2, 0.22, 0.1, 20), m, [0, 0.05, 0])); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; cr.add(mk(Gs.cone(0.05, 0.13, 8), m, [Math.sin(a) * 0.18, 0.15, Math.cos(a) * 0.18])); cr.add(mk(Gs.sph(0.026), T(i % 2 ? 0xff6b8a : 0x6bc7ff), [Math.sin(a) * 0.215, 0.05, Math.cos(a) * 0.215])); } }
    else { cr.add(mk(Gs.tor(0.3, 0.02, Math.PI, 6, 24), m, [0, 0, 0], [0, 0, 0], [1, 0.5, 1])); for (let i = 0; i < 5; i++) { const a = Math.PI * (0.15 + i * 0.175); cr.add(mk(Gs.cone(0.03, 0.08 + (i === 2 ? 0.06 : 0), 6), m, [Math.cos(a) * 0.3, Math.sin(a) * 0.15 + 0.04, 0])); } cr.add(mk(Gs.sph(0.035), T(0x9ad7ff), [0, 0.17, 0.01])); cr.rotation.x = -0.25; }
    cr.position.set(0, y0 - 0.02, k === 'crown' ? -0.02 : 0.16); cr.scale.setScalar(k === 'crown' ? 1.5 : 1.3); g.add(cr);
  }
  if (k === 'flower_crown') { const cols = ['#ffffff', '#ffc4d6', '#ffe066', '#b9a8ff']; for (let i = 0; i < 11; i++) { const a = -2.5 + i * 0.5; const p = onHead(a, 1.68, 0.03 + ov); const f = new THREE.Group(); for (let q = 0; q < 5; q++) { const b = q / 5 * Math.PI * 2; f.add(mk(Gs.sph(0.042), T(cols[i % 4]), [Math.cos(b) * 0.05, Math.sin(b) * 0.05, 0], [0, 0, b], [1.2, 0.7, 0.4])); } f.add(mk(Gs.sph(0.03), T('#ffcf3a'), [0, 0, 0.015])); f.position.copy(p); f.lookAt(p.clone().multiplyScalar(2).setY(p.y + 0.5)); g.add(f); if (i % 2) g.add(mk(Gs.sph(0.04), T('#6fbf5a'), [p.x * 1.02, p.y - 0.04, p.z * 1.02], [0, a, 0], [1.4, 0.4, 0.8])); } }
  if (k === 'glasses' || k === 'shades') {
    const fr = T(c || 0x6b4a2a), gl = new THREE.Group(); gl.position.set(0, 1.36, 0.6); gl.rotation.x = -0.08;
    for (const s of [-1, 1]) { const x = s * 0.235;
      if (k === 'glasses') { const geo = look.shape === 'square' ? rboxRing(0.3, 0.24, look.w || 0.02) : Gs.tor(0.15, look.w || 0.016, Math.PI * 2, 8, 28); gl.add(mk(geo, fr, [x, 0, 0])); }
      else { const sh = look.shape === 'heart' ? heartShape(0.15) : look.shape === 'star' ? starShape(0.18) : null; const lens = mk(sh ? ext(sh, 0.02) : Gs.cyl(0.15, 0.15, 0.03, 24), T(c, { transparent: true, opacity: 0.88 }), [x, 0, 0], sh ? [0, 0, 0] : [Math.PI / 2, 0, 0]); gl.add(lens); }
      gl.add(mk(Gs.box(0.03, 0.02, 0.3), fr, [s * 0.4, 0.05, -0.16], [0, -s * 0.2, 0]));   // 다리 (귀 쪽)
    }
    gl.add(mk(Gs.cyl(0.011, 0.011, 0.16, 5), fr, [0, 0.04, 0.0], [0, 0, Math.PI / 2])); g.add(gl);
  }
  if (k === 'monocle') { const gl = new THREE.Group(); gl.position.set(0.235, 1.36, 0.6); gl.add(mk(Gs.tor(0.15, 0.02, Math.PI * 2, 8, 28), T(0xc9a227))); gl.add(mk(Gs.cyl(0.15, 0.15, 0.005, 24), T(0xdff0ff, { transparent: true, opacity: 0.35 }), [0, 0, 0], [Math.PI / 2, 0, 0])); gl.add(mk(taperTube([[0.14, -0.06, 0], [0.22, -0.3, -0.05], [0.3, -0.5, -0.2]], 0.006, 0.006, 16, 5), T(0xc9a227))); g.add(gl); }
  if (k === 'earring') for (const s of [-1, 1]) { const p = onHead(s * Math.PI / 2 - s * 0.15, 1.24, 0.0); const e = new THREE.Group(); e.position.copy(p); e.position.x += s * 0.06; e.scale.setScalar(1.7); e.add(mk(Gs.tor(0.03, 0.007, Math.PI * 2, 5, 12), T(0xd9b84a), [0, -0.03, 0], [0, Math.PI / 2, 0]));
    if (look.shape === 'star') { const st = star(0.05, c); st.position.y = -0.1; st.rotation.y = s * Math.PI / 2; e.add(st); } else if (look.shape === 'pearl') e.add(mk(Gs.sph(0.045), T(c), [0, -0.09, 0])); else { e.add(mk(Gs.sph(0.05), T(c), [0, -0.09, 0])); e.add(mk(Gs.box(0.06, 0.008, 0.012), T(0x8a6a1a), [0, -0.1, s * 0.0])); } g.add(e); }
  if (k === 'blush') for (const s of [-1, 1]) { const p = onHead(s * 0.62, 1.18, 0.004); const hh = mk(ext(heartShape(0.09), 0.006), T('#ff8fae'), [p.x, p.y, p.z]); hh.lookAt(p.clone().multiplyScalar(2)); g.add(hh); }
  if (k === 'bandage') { const p = onHead(0.62, 1.12, 0.004); const b = mk(rbox(0.2, 0.07, 0.015, 0.02), T('#f5c9a0'), [p.x, p.y, p.z]); b.lookAt(p.clone().multiplyScalar(2)); b.rotateZ(0.5); g.add(b); }
  if (k === 'choker') { const r = mk(Gs.tor(0.43, 0.028, Math.PI * 2, 6, 32), T('#ff7aa8'), [0, 0.98, 0.04], [Math.PI / 2 + 0.12, 0, 0], [1.02, 0.98, 1]); g.add(r); g.add(mk(Gs.sph(0.06), T(0xffd34d), [0, 0.9, 0.5])); }
  if (k === 'headphones') {
    const pts = []; for (let i = 0; i <= 20; i++) { const x = -0.82 + i / 20 * 1.64; const p = headArcX(x, -0.34, 0.05 + ov); if (p) pts.push([p.x, p.y, p.z]); }
    if (pts.length > 3) g.add(mk(taperTube(pts, 0.035, 0.035, 30, 8), T(c)));
    for (const s of [-1, 1]) { const p = onHead(s * Math.PI / 2, 1.44, 0.0); g.add(mk(Gs.cyl(0.17, 0.17, 0.1, 24), T('#ffffff'), [p.x + s * 0.05, 1.44, p.z - 0.06], [0, 0, Math.PI / 2])); g.add(mk(Gs.cyl(0.12, 0.12, 0.02, 20), T(c), [p.x + s * 0.11, 1.44, p.z - 0.06], [0, 0, Math.PI / 2])); }
  }
  return g;
}
function rboxRing(w, hh, t) { const sh = new THREE.Shape(), r = 0.06, x = -w / 2, y = -hh / 2; const rr = (s, x, y, w, hh, r) => { s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + hh - r); s.quadraticCurveTo(x + w, y + hh, x + w - r, y + hh); s.lineTo(x + r, y + hh); s.quadraticCurveTo(x, y + hh, x, y + hh - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); };
  rr(sh, x, y, w, hh, r); const hole = new THREE.Path(); rr(hole, x + t, y + t, w - 2 * t, hh - 2 * t, r * 0.7); sh.holes.push(hole); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false }); g.translate(0, 0, -0.01); return g; }
function neckParts(look, onTop) {
  const g = new THREE.Group(); if (onTop) g.scale.set(1.08, 1, 1.1);
  const m = clothMat({ c: look.c, c2: look.c2, pat: look.knit ? PATS.knit : PATS.check });
  const r = look.knit ? 0.11 : 0.085;
  g.add(mk(Gs.tor(0.45, r, Math.PI * 2, 14, 40), m, [0, 0.96, 0.02], [Math.PI / 2 + 0.1, 0, 0], [1.06, 0.98, 1]));
  g.add(mk(rbox(0.17, 0.4, r * 1.1, 0.04), m, [0.32, 0.72, 0.44], [0.14, 0.3, 0.12]));
  g.add(mk(rbox(0.16, 0.3, r * 1.0, 0.04), m, [0.16, 0.76, 0.5], [0.1, 0.15, -0.08]));
  return g;
}

/* ---------- 가방 ---------- */
export function buildBagModel(look = { b: 'pack', c: '#2a2a30' }) {
  const g = new THREE.Group(), c = look.c, dk = new THREE.Color(c).multiplyScalar(0.82).getStyle();
  const M1 = look.clear ? T(c, { transparent: true, opacity: 0.55 }) : T(c), M2 = T(dk), zip = T(0x9a9aa6);
  let back = { p: [0, 0.6, -0.5], r: [-0.08, 0, 0] }, straps = 'pack';
  const b = look.b;
  if (b === 'pack') {
    g.add(mk(rbox(0.62, 0.68, 0.3, 0.14), M1));
    if (look.clear) { g.add(mk(rbox(0.36, 0.44, 0.12, 0.05), T('#ff9eb5'), [0, -0.04, 0])); g.add(mk(Gs.box(0.3, 0.06, 0.1), T('#7fb3e8'), [0, 0.22, 0])); }
    g.add(mk(rbox(0.46, 0.3, 0.12, 0.09), M2, [0, -0.13, -0.19])); g.add(mk(Gs.box(0.36, 0.014, 0.01), zip, [0, -0.01, -0.255]));
    if (look.face === 'chick') { g.add(mk(Gs.sph(0.04), T('#222'), [-0.12, 0.12, -0.16])); g.add(mk(Gs.sph(0.04), T('#222'), [0.12, 0.12, -0.16])); g.add(mk(Gs.cone(0.05, 0.08, 4), T('#ff9a3c'), [0, 0.06, -0.18], [-Math.PI / 2, 0, 0])); for (let i = -1; i <= 1; i++) g.add(mk(Gs.sph(0.04), M1, [i * 0.05, 0.37, 0], [0, 0, i * 0.5], [0.6, 1.5, 0.6])); }
    if (look.face === 'bear') { for (const s of [-1, 1]) { g.add(mk(Gs.sph(0.1), M1, [s * 0.22, 0.32, 0], [0, 0, 0], [1, 1, 0.6])); g.add(mk(Gs.sph(0.035), T('#222'), [s * 0.1, 0.14, -0.16])); } g.add(mk(Gs.sph(0.07), T('#e8cfae'), [0, 0.06, -0.15], [0, 0, 0], [1.2, 0.9, 0.5])); g.add(mk(Gs.sph(0.025), T('#222'), [0, 0.08, -0.19])); }
    g.add(mk(Gs.tor(0.08, 0.022, Math.PI), M2, [0, 0.36, 0]));
  } else if (b === 'cross') { g.add(mk(rbox(0.36, 0.28, 0.12, 0.08), M1)); g.add(mk(rbox(0.36, 0.14, 0.13, 0.06), M2, [0, 0.07, -0.01])); g.add(mk(Gs.sph(0.025), T(0xd9b84a), [0, 0.02, -0.075])); back = { p: [0.66, 0.4, 0.06], r: [0, Math.PI / 2 + 0.25, 0] }; straps = 'cross'; g.scale.setScalar(1.2); }
  else if (b === 'tote') { g.add(mk(rbox(0.5, 0.52, 0.08, 0.03), T(c))); g.add(mk(Gs.tor(0.12, 0.02, Math.PI), T(c), [0, 0.28, 0])); const lg = heart(0.07, '#ff8fb8'); lg.position.set(0, 0, -0.05); lg.rotation.y = Math.PI; g.add(lg); back = { p: [-0.64, 0.3, -0.16], r: [0, Math.PI / 2 + 0.35, 0.06] }; straps = 'tote'; }
  else if (b === 'randoseru') { g.add(mk(rbox(0.6, 0.66, 0.36, 0.1), M1)); g.add(mk(rbox(0.62, 0.5, 0.06, 0.08), M2, [0, 0.1, -0.2], [0.05, 0, 0])); g.add(mk(Gs.box(0.08, 0.06, 0.02), T(0xd9b84a), [0, -0.12, -0.24])); }
  else if (b === 'space') { g.add(mk(rbox(0.58, 0.7, 0.32, 0.18), M1)); g.add(mk(Gs.cyl(0.13, 0.13, 0.04, 24), T('#5aa8ff'), [0, 0.1, -0.16], [Math.PI / 2, 0, 0])); g.add(mk(Gs.tor(0.13, 0.025), T('#9aa4b8'), [0, 0.1, -0.18])); for (const s of [-1, 1]) g.add(mk(Gs.cone(0.08, 0.2, 12), T('#ff6b6b'), [s * 0.3, -0.3, 0], [0, 0, s * 0.2])); g.add(mk(Gs.cone(0.12, 0.18, 16), T('#ff6b6b'), [0, 0.43, 0])); }
  else if (b === 'berry') { g.add(mk(Gs.sph(0.36, 20, 14), clothMat({ c, pat: PATS.seeds }), [0, -0.03, 0], [0, 0, 0], [0.9, 1.0, 0.5])); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; g.add(mk(Gs.sph(0.09), T('#4fa84a'), [Math.sin(a) * 0.1, 0.34, Math.cos(a) * 0.06], [0, a, 0.8], [0.6, 0.2, 1.2])); } }
  else if (b === 'guitar') { g.add(mk(Gs.sph(0.26), M1, [0, -0.12, 0], [0, 0, 0], [1, 1.05, 0.38])); g.add(mk(Gs.sph(0.2), M1, [0, 0.22, 0], [0, 0, 0], [1, 1, 0.38])); g.add(mk(Gs.box(0.1, 0.5, 0.08), M1, [0, 0.6, 0])); back = { p: [0.05, 0.62, -0.45], r: [-0.05, 0, -0.25] }; }
  else if (b === 'lunch') { g.add(mk(rbox(0.46, 0.34, 0.3, 0.08), clothMat({ c, c2: '#ffffff', pat: PATS.check }))); g.add(mk(Gs.tor(0.1, 0.02, Math.PI), T('#ffffff'), [0, 0.18, 0])); back = { p: [-0.64, 0.3, -0.16], r: [0, Math.PI / 2 + 0.35, 0.06] }; straps = 'tote'; }
  else if (b === 'cloud') { const m = clothMat({ c, pat: PATS.fluffy }); [[0, 0, 0.3], [-0.2, -0.05, 0.22], [0.22, -0.04, 0.23], [-0.1, 0.18, 0.22], [0.12, 0.17, 0.2]].forEach(([x, y, r]) => g.add(mk(Gs.sph(r), m, [x, y, 0], [0, 0, 0], [1, 0.9, 0.55]))); }
  g.userData.back = back; g.userData.straps = straps; g.userData.color = look.clear ? '#9ab' : dk;
  return g;
}
// 가방 끈: 몸 표면을 따라 감기는 납작한 띠 (몸을 뚫거나 가방과 끊어져 보이지 않게)
// 평면(중심 c, 법선 n) 위에서 사방으로 광선을 쏴 몸 표면을 찾고, 조금 띄워서 고리를 만듦
const _bodyN = (x, y, z) => { const e = 0.004; return new THREE.Vector3(BODY_(x + e, y, z) - BODY_(x - e, y, z), BODY_(x, y + e, z) - BODY_(x, y - e, z), BODY_(x, y, z + e) - BODY_(x, y, z - e)).normalize(); };
function bodyLoop(c, n, { off = 0.035, from = 0, to = Math.PI * 2, steps = 64 } = {}) {
  n = n.clone().normalize(); const u = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize(), v = new THREE.Vector3().crossVectors(n, u);
  const pts = [], nrm = [];
  for (let i = 0; i <= steps; i++) {
    const a = from + (to - from) * i / steps, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
    let r = 0; while (r < 1.2 && BODY_(c.x + d.x * r, c.y + d.y * r, c.z + d.z * r) < 0) r += 0.01;
    for (let k = 0; k < 6; k++) { const q = c.clone().addScaledVector(d, r); r -= BODY_(q.x, q.y, q.z); }
    const p = c.clone().addScaledVector(d, r), nn = _bodyN(p.x, p.y, p.z); p.addScaledVector(nn, off); pts.push(p); nrm.push(nn);
  }
  return { pts, nrm };
}
function strapGeo(pts, nrm, w = 0.085, t = 0.026, closed = true) {   // 납작한 사각 단면 띠
  const pos = [], idx = [], N = pts.length;
  for (let i = 0; i < N; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)], tg = b.clone().sub(a).normalize();
    const side = new THREE.Vector3().crossVectors(tg, nrm[i]).normalize().multiplyScalar(w / 2), up = nrm[i].clone().multiplyScalar(t / 2);
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = pts[i].clone().addScaledVector(side, sx).addScaledVector(up, sy); pos.push(p.x, p.y, p.z); }
  }
  const segs = closed ? N : N - 1;
  for (let i = 0; i < segs; i++) { const j = (i + 1) % N; for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4, c = j * 4 + (k + 1) % 4, d = j * 4 + k; idx.push(a, b, c, a, c, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function buildStrapsFor(type, color) {
  const g = new THREE.Group(), m = T(color);
  if (type === 'pack') for (const s of [-1, 1]) {   // 백팩: 등 → 어깨(팔이 붙는 곳 안쪽) → 가슴 옆 → 겨드랑이 아래 → 등으로 감기는 고리
    const ctrl = [[0.2, 0.96, -0.42], [0.29, 1.02, -0.12], [0.3, 0.95, 0.22], [0.31, 0.8, 0.34], [0.36, 0.64, 0.26], [0.45, 0.56, 0.02], [0.4, 0.52, -0.26], [0.22, 0.5, -0.44]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z));
    const pts = new THREE.CatmullRomCurve3(ctrl, true, 'centripetal').getSpacedPoints(90), nrm = [];
    for (const p of pts) { for (let k = 0; k < 8; k++) { const d = BODY_(p.x, p.y, p.z), n = _bodyN(p.x, p.y, p.z); p.addScaledVector(n, -d); } const n = _bodyN(p.x, p.y, p.z); p.addScaledVector(n, 0.03); nrm.push(n); }
    g.add(new THREE.Mesh(strapGeo(pts, nrm, 0.08, 0.026), m));
    const fr = pts.map((p, i) => [p, i]).filter(([p]) => p.z > 0.2 && p.y < 0.86 && p.y > 0.7);   // 가슴 옆 조절 버클
    if (fr.length) { const [bp, bi] = fr[Math.floor(fr.length / 2)]; const bk = mk(Gs.box(0.1, 0.05, 0.03), T('#9a9aa6'), [0, 0, 0]); bk.position.copy(bp).addScaledVector(nrm[bi], 0.015); bk.lookAt(bp.clone().add(nrm[bi])); g.add(bk); }
  }
  if (type === 'cross') {   // 크로스백: 오른쪽 어깨 → 왼쪽 옆구리 가방 (사선 고리)
    const L = bodyLoop(new THREE.Vector3(0.06, 0.62, 0), new THREE.Vector3(0.62, 0.78, 0), { off: 0.03, steps: 72 });
    g.add(new THREE.Mesh(strapGeo(L.pts, L.nrm, 0.06, 0.022), m));
  }
  if (type === 'tote') {   // 숄더백: 가방 손잡이 두 군데에서 어깨 위로 올라가 걸침
    for (const z of [-0.13, 0.13]) { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.62, 0.56, z - 0.16), new THREE.Vector3(-0.58, 0.72, z * 0.8 - 0.12), new THREE.Vector3(-0.5, 0.92, z * 0.4 - 0.06), new THREE.Vector3(-0.36, 1.02, -0.02)]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 24, 0.022, 6, false), m)); }
  }
  return g;
}

/* ---------- 키링 · 피규어 ---------- */
export function buildKeyring(look) {
  const g = new THREE.Group(); const k = look.k; const rings = T(0xc9ced8);
  g.add(mk(Gs.tor(0.05, 0.01, Math.PI * 2, 6, 16), rings, [0, 0, 0]));
  for (let i = 0; i < 3; i++) g.add(mk(Gs.tor(0.016, 0.005, Math.PI * 2, 4, 8), rings, [0, -0.06 - i * 0.026, 0], [0, i % 2 ? Math.PI / 2 : 0, 0]));
  const o = new THREE.Group(); o.position.y = -0.2; g.add(o);
  const rb = look.rainbow;
  const add = (m) => o.add(m);
  if (k === 'onigiri') { add(mk(ext(triShape(0.1), 0.05), T('#ffffff'), [0, 0, -0.025])); add(mk(Gs.box(0.09, 0.07, 0.085), T('#2a3a2a'), [0, -0.06, 0])); }
  if (k === 'milk') { add(mk(Gs.sph(0.07), T('#ffe066'), [0, -0.02, 0], [0, 0, 0], [1, 1.1, 1])); add(mk(Gs.cyl(0.035, 0.04, 0.06, 12), T('#ffe066'), [0, 0.07, 0])); add(mk(Gs.cyl(0.04, 0.04, 0.015, 12), T('#3a8ad8'), [0, 0.105, 0])); }
  if (k === 'ramen') { add(mk(Gs.cyl(0.08, 0.06, 0.12, 16), T('#ffffff'))); add(mk(Gs.cyl(0.082, 0.082, 0.04, 16), T('#e8505a'), [0, 0.02, 0])); add(mk(Gs.cyl(0.08, 0.08, 0.008, 16, 1), T('#e8e0d0'), [0.02, 0.07, 0], [0, 0, 0.5])); }
  if (k === 'icecream') { add(mk(Gs.cone(0.05, 0.13, 12), T('#d8a05a'), [0, -0.05, 0], [Math.PI, 0, 0])); add(mk(Gs.sph(0.06), T('#ffc4d6'), [0, 0.04, 0])); add(mk(Gs.sph(0.015), T('#e8505a'), [0, 0.1, 0])); }
  if (k === 'jelly') { add(mk(rbox(0.12, 0.15, 0.03, 0.02), T('#cfe8ff', { transparent: true, opacity: 0.6 }))); for (let i = 0; i < 3; i++) add(mk(Gs.sph(0.025), T(['#ff6b6b', '#ffe066', '#6bd17a'][i]), [-0.03 + i * 0.03, -0.02 + (i % 2) * 0.03, 0])); }
  if (k === 'bento') { add(mk(rbox(0.16, 0.1, 0.1, 0.02), T('#ffd34d'))); add(mk(Gs.box(0.17, 0.02, 0.11), T('#e8a83a'), [0, 0.04, 0])); }
  if (k === 'eraser') { add(mk(rbox(0.12, 0.06, 0.05, 0.015), T('#ffffff'))); add(mk(Gs.box(0.08, 0.062, 0.052), T('#4a7bd8'), [0.02, 0, 0])); }
  if (k === 'pencil') { add(mk(Gs.cyl(0.015, 0.015, 0.16, 8), T('#ffd25a'))); add(mk(Gs.cone(0.015, 0.03, 8), T('#c9ced8'), [0, -0.095, 0], [Math.PI, 0, 0])); }
  if (k === 'marker') { add(mk(Gs.cyl(0.022, 0.022, 0.13, 8), T('#f4ff5a'))); add(mk(Gs.cyl(0.024, 0.024, 0.05, 8), T('#ffe066'), [0, 0.07, 0])); }
  if (k === 'tape') { add(mk(rbox(0.07, 0.11, 0.025, 0.02), T('#cfe8ff', { transparent: true, opacity: 0.7 }))); add(mk(Gs.cyl(0.03, 0.03, 0.02, 14), T('#ffffff'), [0, 0.01, 0], [Math.PI / 2, 0, 0])); }
  if (k === 'cards') { for (let i = 0; i < 4; i++) add(mk(Gs.box(0.1, 0.06, 0.004), T(['#ffffff', '#ffe066', '#9ad7ff', '#ffc4d6'][i]), [0, 0, i * 0.006 - 0.01])); add(mk(Gs.tor(0.018, 0.004), rings, [-0.04, 0.03, 0])); }
  if (k === 'medal') { add(mk(Gs.cyl(0.06, 0.06, 0.015, 20), T(0xffd34d), [0, 0, 0], [Math.PI / 2, 0, 0])); const st = star(0.03, '#fff3a0'); st.position.z = 0.008; add(st); add(mk(Gs.box(0.04, 0.06, 0.005), T('#e8505a'), [0, 0.08, 0])); }
  if (k === 'handheld') { add(mk(rbox(0.1, 0.14, 0.03, 0.02), T(rb ? '#ff9ad0' : '#d8d8de'))); add(mk(Gs.box(0.07, 0.05, 0.005), T(rb ? '#a8f0ff' : '#9fbf8a'), [0, 0.03, 0.017])); add(mk(Gs.sph(0.012), T('#e8505a'), [0.025, -0.03, 0.017])); add(mk(Gs.box(0.03, 0.01, 0.006), T('#333'), [-0.025, -0.03, 0.017])); }
  if (k === 'stick') { add(mk(rbox(0.12, 0.05, 0.08, 0.02), T('#2a2a30'))); add(mk(Gs.cyl(0.008, 0.008, 0.06, 6), T('#999'), [0, 0.05, 0])); add(mk(Gs.sph(0.025), T('#e8505a'), [0, 0.09, 0])); }
  if (k === 'cassette') { add(mk(rbox(0.14, 0.09, 0.02, 0.01), T('#cfe8ff', { transparent: true, opacity: 0.75 }))); for (const s of [-1, 1]) add(mk(Gs.cyl(0.015, 0.015, 0.022, 10), T('#fff'), [s * 0.03, 0.005, 0], [Math.PI / 2, 0, 0])); }
  if (k === 'arcade') { add(mk(Gs.box(0.08, 0.15, 0.07), T('#5a6ad8'))); add(mk(Gs.box(0.06, 0.04, 0.005), T('#1a1a2a'), [0, 0.03, 0.036])); add(mk(Gs.sph(0.01), T('#ffe066'), [-0.015, -0.015, 0.038])); }
  // 크리스마스 키링
  if (k === 'cane') { add(mk(taperTube([[0, -0.1, 0], [0, 0.05, 0], [0.025, 0.09, 0], [0.06, 0.095, 0], [0.08, 0.065, 0]], 0.018, 0.018, 24, 8), T('#ffffff'))); for (let i = 0; i < 5; i++) add(mk(Gs.tor(0.02, 0.006, Math.PI * 2, 4, 10), T('#e8323a'), [0, -0.085 + i * 0.03, 0], [Math.PI / 2 + 0.4, 0, 0])); }
  if (k === 'ginger') { const m = T('#c98a4a'); add(mk(Gs.sph(0.04), m, [0, 0.06, 0], [0, 0, 0], [1, 1, 0.5])); add(mk(Gs.sph(0.05), m, [0, -0.02, 0], [0, 0, 0], [0.9, 1.1, 0.45])); for (const s of [-1, 1]) { add(mk(Gs.sph(0.022), m, [s * 0.05, 0.0, 0], [0, 0, 0], [1.4, 0.8, 0.5])); add(mk(Gs.sph(0.022), m, [s * 0.028, -0.075, 0], [0, 0, 0], [0.9, 1.4, 0.5])); add(mk(Gs.sph(0.007), T('#2a2a2a'), [s * 0.014, 0.068, 0.02])); } for (let i = 0; i < 2; i++) add(mk(Gs.sph(0.009), T(i ? '#2f8a4a' : '#e8323a'), [0, -0.005 - i * 0.03, 0.024])); }
  if (k === 'snowman') { const w = T('#ffffff'); add(mk(Gs.sph(0.055), w, [0, -0.035, 0])); add(mk(Gs.sph(0.04), w, [0, 0.045, 0])); add(mk(Gs.cone(0.01, 0.035, 6), T('#ff8a2a'), [0, 0.045, 0.045], [Math.PI / 2, 0, 0])); add(mk(Gs.cyl(0.03, 0.03, 0.04, 12), T('#2a2a30'), [0, 0.1, 0])); add(mk(Gs.cyl(0.045, 0.045, 0.008, 14), T('#2a2a30'), [0, 0.082, 0])); add(mk(Gs.tor(0.035, 0.01, Math.PI * 2, 5, 14), T('#e8323a'), [0, 0.012, 0], [Math.PI / 2, 0, 0])); }
  if (k === 'gift') { add(mk(rbox(0.1, 0.09, 0.1, 0.012), T('#e8323a'))); add(mk(Gs.box(0.022, 0.092, 0.102), T('#ffd34d'))); add(mk(Gs.box(0.102, 0.092, 0.022), T('#ffd34d'))); o.add(bow('#ffd34d', 0.4).translateY(0.055)); }
  if (k === 'sock') { const m = T('#e8323a'); add(mk(rbox(0.06, 0.12, 0.03, 0.012), m, [0, 0.01, 0])); add(mk(rbox(0.08, 0.045, 0.03, 0.015), m, [0.02, -0.055, 0])); add(mk(rbox(0.075, 0.03, 0.036, 0.012), T('#ffffff'), [0, 0.07, 0])); }
  if (k === 'rudolph') { const m = T('#a8744a'); add(mk(Gs.sph(0.06), m, [0, 0, 0], [0, 0, 0], [1, 0.95, 0.8])); add(mk(Gs.sph(0.03), T('#e8cfae'), [0, -0.025, 0.04], [0, 0, 0], [1.2, 0.8, 0.6])); add(mk(Gs.sph(0.016), T('#ff3030'), [0, -0.012, 0.065])); for (const s of [-1, 1]) { add(mk(Gs.sph(0.008), T('#2a2a2a'), [s * 0.022, 0.015, 0.05])); add(mk(taperTube([[s * 0.03, 0.04, 0], [s * 0.05, 0.08, 0], [s * 0.07, 0.1, 0]], 0.008, 0.006, 8, 5), T('#6a4226'))); } }
  if (k === 'globe') { add(mk(Gs.sph(0.06), T('#dff0ff', { transparent: true, opacity: 0.45 }), [0, 0.01, 0])); add(mk(Gs.cyl(0.05, 0.055, 0.03, 16), T('#8a5a3a'), [0, -0.055, 0])); add(mk(Gs.cone(0.025, 0.05, 8), T('#2f8a4a'), [0, 0.0, 0])); for (let i = 0; i < 6; i++) add(mk(Gs.sph(0.005), T('#ffffff'), [Math.cos(i) * 0.03, 0.02 + (i % 3) * 0.012, Math.sin(i * 2) * 0.03])); }
  if (k === 'coin') { add(mk(Gs.cyl(0.05, 0.05, 0.012, 20), T(0xffd34d), [0, 0, 0], [Math.PI / 2, 0, 0])); add(mk(Gs.box(0.05, 0.01, 0.014), T(0xc9a227), [0, 0, 0])); }
  return g;
}
function triShape(r) { const sh = new THREE.Shape(); sh.moveTo(0, r); sh.quadraticCurveTo(r * 1.1, -r * 0.6, 0, -r * 0.7); sh.quadraticCurveTo(-r * 1.1, -r * 0.6, 0, r); return sh; }
// 작은 동물·디저트 피규어 (받침 위). 고양이 피규어는 makeCat(kind)로 진짜 고양이 모양을 작게
export function buildFigure(look, makeCat) {
  const g = new THREE.Group();
  g.add(mk(Gs.cyl(0.2, 0.22, 0.04, 28), T(look.gold ? 0xffd34d : 0xffffff), [0, 0.02, 0]));
  if (look.f === 'cat' && makeCat) {
    const c = makeCat(look.kind); c.root.scale.setScalar(0.17); c.root.position.y = 0.04; c.update(0.016); g.add(c.root); if (c.shadow) c.shadow.visible = false;
    if (look.gold) c.root.traverse(o => { if (o.material && o.material.uniforms && o.material.uniforms.uTint) { o.material = o.material.clone(); o.material.uniforms.uBase.value.set(1.0, 0.84, 0.3); o.material.uniforms.uDecalOn.value = 0; } });
    const P = new THREE.Group(); P.position.y = 0.04; P.scale.setScalar(0.17); g.add(P);
    if (look.prop === 'pencil') P.add(mk(Gs.cyl(0.03, 0.03, 0.4, 8), T('#ffd25a'), [0.62, 0.7, 0.3], [0.4, 0, 0.3]));
    if (look.prop === 'paper') P.add(mk(Gs.box(0.5, 0.65, 0.02), T('#ffffff'), [0.5, 1.0, 0.35], [0, -0.3, 0.2]));
    if (look.prop === 'mug') P.add(mk(Gs.cyl(0.16, 0.14, 0.28, 16), T('#ff9eb5'), [0, 0.8, 0.5]));
    if (look.prop === 'books') for (let i = 0; i < 4; i++) P.add(mk(Gs.box(0.6, 0.12, 0.42), T(['#e85a5a', '#5a9ae8', '#5ac48a', '#ffd25a'][i]), [-0.95, 0.06 + i * 0.12, 0.1], [0, i * 0.2, 0]));
    if (look.prop === 'sleep') { P.add(mk(Gs.box(0.7, 0.08, 0.5), T('#7fb3e8'), [0, 0.04, 0.55])); c.root.rotation.x = 0.35; }
    if (look.prop === 'santa') { P.add(mk(Gs.cone(0.42, 0.7, 16), T('#d83a3a'), [0, 2.05, 0], [-0.25, 0, 0])); P.add(mk(Gs.tor(0.42, 0.08, Math.PI * 2, 8, 20), T('#ffffff'), [0, 1.72, 0.02], [Math.PI / 2 - 0.25, 0, 0])); P.add(mk(Gs.sph(0.1), T('#ffffff'), [0, 2.4, -0.18])); P.add(mk(rbox(0.5, 0.45, 0.4, 0.06), T('#e8323a'), [0.8, 0.25, 0.3])); P.add(mk(Gs.box(0.08, 0.46, 0.41), T('#ffd34d'), [0.8, 0.25, 0.3])); }
    if (look.prop === 'grad') { P.add(mk(Gs.box(0.62, 0.04, 0.62), T('#2c2f45'), [0, 2.0, 0], [0, Math.PI / 4, 0])); P.add(mk(Gs.cyl(0.2, 0.2, 0.12, 16), T('#2c2f45'), [0, 1.92, 0])); }
    return g;
  }
  const M = c => T(c), body = new THREE.Group(); body.position.y = 0.04; g.add(body);
  const face = (y, z, r = 0.11, s = 1) => { body.add(mk(Gs.sph(0.014 * s), M('#2a2a2a'), [-0.04 * s, y, z])); body.add(mk(Gs.sph(0.014 * s), M('#2a2a2a'), [0.04 * s, y, z])); body.add(mk(Gs.sph(0.016 * s), M('#ffb3c6'), [-0.07 * s, y - 0.025, z - 0.01], [0, 0, 0], [1, 0.6, 0.5])); body.add(mk(Gs.sph(0.016 * s), M('#ffb3c6'), [0.07 * s, y - 0.025, z - 0.01], [0, 0, 0], [1, 0.6, 0.5])); };
  const kitty = (col, y = 0.12) => { body.add(mk(Gs.sph(0.12), M(col), [0, y, 0], [0, 0, 0], [1.1, 0.9, 1])); for (const s of [-1, 1]) body.add(mk(Gs.cone(0.04, 0.07, 4), M(col), [s * 0.07, y + 0.12, 0], [0, Math.PI / 4, -s * 0.2])); face(y + 0.01, 0.11); };
  if (look.f === 'dessert') {
    const d = look.d;
    if (d === 'taiyaki') { body.add(mk(Gs.sph(0.13), M('#d8a05a'), [0, 0.1, 0], [0, 0, 0], [1.5, 0.9, 0.6])); body.add(mk(Gs.cone(0.08, 0.1, 4), M('#d8a05a'), [0.22, 0.1, 0], [0, 0, -Math.PI / 2])); kitty('#ffe9c8', 0.2); }
    if (d === 'macaron') { body.add(mk(Gs.cyl(0.13, 0.13, 0.05, 20), M('#ffc4d6'), [0, 0.03, 0])); body.add(mk(Gs.cyl(0.12, 0.12, 0.03, 20), M('#fff'), [0, 0.07, 0])); kitty('#ffffff', 0.18); body.add(mk(Gs.cyl(0.1, 0.1, 0.04, 20), M('#b9e8c8'), [0, 0.37, 0])); }
    if (d === 'cake') { body.add(mk(Gs.box(0.28, 0.12, 0.2), M('#fff4e0'), [0, 0.06, 0])); body.add(mk(Gs.box(0.29, 0.02, 0.21), M('#ff9eb5'), [0, 0.07, 0])); kitty('#ffd8a8', 0.24); body.add(mk(Gs.sph(0.04), M('#e8505a'), [0.1, 0.14, 0.06])); }
    if (d === 'pudding') { body.add(mk(Gs.cyl(0.12, 0.1, 0.16, 20), M('#ffffff', { transparent: true, opacity: 0.6 }), [0, 0.08, 0])); body.add(mk(Gs.cyl(0.1, 0.12, 0.08, 20), M('#ffd25a'), [0, 0.14, 0])); kitty('#f4e0c0', 0.25); }
    if (d === 'donut') { body.add(mk(Gs.tor(0.12, 0.06), M('#d8a05a'), [0, 0.07, 0], [Math.PI / 2, 0, 0])); body.add(mk(Gs.tor(0.12, 0.062, Math.PI * 2), M('#ff9eb5'), [0, 0.09, 0], [Math.PI / 2, 0, 0], [1, 1, 0.6])); kitty('#ffffff', 0.18); }
    if (d === 'bingsu') { ['#ff6b6b', '#ffb84d', '#ffe066', '#6bd17a', '#5aa8ff'].forEach((c, i) => body.add(mk(Gs.cone(0.17 - i * 0.03, 0.06, 20), M(c), [0, 0.04 + i * 0.05, 0]))); kitty('#ffffff', 0.38); }
    return g;
  }
  if (look.f === 'xmas') {   // 크리스마스 피규어
    const d = look.d;
    if (d === 'snowman') { body.add(mk(Gs.sph(0.13), M('#ffffff'), [0, 0.12, 0])); body.add(mk(Gs.sph(0.09), M('#ffffff'), [0, 0.3, 0])); body.add(mk(Gs.cone(0.02, 0.07, 8), M('#ff8a2a'), [0, 0.3, 0.1], [Math.PI / 2, 0, 0])); for (const s of [-1, 1]) body.add(mk(Gs.sph(0.012), M('#2a2a2a'), [s * 0.03, 0.33, 0.08])); body.add(mk(Gs.tor(0.075, 0.025, Math.PI * 2, 6, 16), M('#e8323a'), [0, 0.22, 0], [Math.PI / 2, 0, 0])); body.add(mk(Gs.cyl(0.06, 0.06, 0.09, 14), M('#2a2a30'), [0, 0.43, 0])); body.add(mk(Gs.cyl(0.09, 0.09, 0.015, 16), M('#2a2a30'), [0, 0.39, 0])); }
    if (d === 'tree') { for (let i = 0; i < 3; i++) body.add(mk(Gs.cone(0.16 - i * 0.04, 0.16, 12), M('#2f8a4a'), [0, 0.12 + i * 0.1, 0])); body.add(mk(Gs.cyl(0.03, 0.03, 0.06, 8), M('#8a5a3a'), [0, 0.03, 0])); const st = star(0.04, '#ffd34d'); st.position.set(0, 0.42, -0.01); body.add(st); ['#e8323a', '#ffd34d', '#5aa8ff', '#ff8fb8', '#ffffff'].forEach((c, i) => { const a = i * 1.3; body.add(mk(Gs.sph(0.018), M(c), [Math.cos(a) * (0.11 - (i % 3) * 0.03), 0.1 + (i % 3) * 0.1, Math.sin(a) * (0.11 - (i % 3) * 0.03)])); }); }
    if (d === 'sleigh') { body.add(mk(rbox(0.3, 0.12, 0.18, 0.04), M('#d83a3a'), [0, 0.1, 0])); body.add(mk(rbox(0.08, 0.16, 0.18, 0.03), M('#d83a3a'), [-0.13, 0.16, 0])); for (const s of [-1, 1]) body.add(mk(taperTube([[-0.18, 0.02, s * 0.08], [0.16, 0.02, s * 0.08], [0.21, 0.06, s * 0.08], [0.19, 0.1, s * 0.08]], 0.01, 0.01, 16, 6), M('#ffd34d'))); kitty('#ffd8a8', 0.2); body.add(mk(Gs.cone(0.06, 0.1, 10), M('#d83a3a'), [0, 0.36, 0])); body.add(mk(rbox(0.12, 0.1, 0.1, 0.02), M('#5aa8ff'), [-0.12, 0.27, 0])); }
    if (d === 'house') { body.add(mk(Gs.box(0.24, 0.16, 0.2), M('#c98a4a'), [0, 0.08, 0])); for (const s of [-1, 1]) body.add(mk(Gs.box(0.15, 0.025, 0.24), M('#ffffff'), [s * 0.065, 0.2, 0], [0, 0, -s * 0.7])); body.add(mk(Gs.box(0.06, 0.09, 0.01), M('#ff8fb8'), [0, 0.045, 0.101])); for (let i = 0; i < 4; i++) body.add(mk(Gs.sph(0.014), M(['#e8323a', '#2f8a4a', '#ffd34d', '#5aa8ff'][i]), [-0.09 + i * 0.06, 0.15, 0.1])); body.add(mk(Gs.cyl(0.015, 0.015, 0.1, 8), M('#ffffff'), [0.11, 0.05, 0.11])); }
    return g;
  }
  if (look.f === 'bean') {
    const a = look.a, C = { hamster: '#f0c08a', bunny: '#fff4f6', bear: '#a8744a', duck: '#ffe066', frog: '#8fd46a', unicorn: '#ffffff' }[a];
    body.add(mk(Gs.sph(0.13), M(C), [0, 0.12, 0], [0, 0, 0], [1, 1.05, 0.95])); face(0.15, 0.115);
    if (a === 'hamster') { for (const s of [-1, 1]) body.add(mk(Gs.sph(0.04), M(C), [s * 0.09, 0.24, 0])); body.add(mk(Gs.sph(0.04), M('#4a3a2a'), [0, 0.06, 0.12], [0, 0, 0], [0.6, 1, 0.5])); }
    if (a === 'bunny') { for (const s of [-1, 1]) body.add(mk(Gs.sph(0.035), M(C), [s * 0.05, 0.3, 0], [0, 0, -s * 0.15], [0.7, 2.2, 0.6])); body.add(mk(Gs.cone(0.025, 0.09, 8), M('#ff9a3c'), [0.07, 0.06, 0.1], [0, 0, 0.6])); }
    if (a === 'bear') { for (const s of [-1, 1]) body.add(mk(Gs.sph(0.04), M(C), [s * 0.09, 0.24, 0])); body.add(mk(Gs.cyl(0.05, 0.05, 0.07, 12), M('#ffd25a'), [0, 0.05, 0.12])); }
    if (a === 'duck') { body.add(mk(Gs.cone(0.035, 0.06, 8), M('#ff9a3c'), [0, 0.12, 0.14], [Math.PI / 2, 0, 0])); body.add(mk(Gs.tor(0.13, 0.035), M('#ff9eb5'), [0, 0.06, 0], [Math.PI / 2, 0, 0])); }
    if (a === 'frog') { for (const s of [-1, 1]) { body.add(mk(Gs.sph(0.045), M(C), [s * 0.06, 0.24, 0.04])); body.add(mk(Gs.sph(0.022), M('#fff'), [s * 0.06, 0.25, 0.08])); } body.add(mk(Gs.cyl(0.11, 0.11, 0.01, 16), M('#4fa84a'), [0, 0.36, 0], [0.2, 0, 0])); body.add(mk(Gs.cyl(0.006, 0.006, 0.14, 4), M('#3a7a3a'), [0, 0.3, 0])); }
    if (a === 'unicorn') { body.add(mk(Gs.cone(0.025, 0.1, 8), M('#ffd34d'), [0, 0.28, 0.04], [0.3, 0, 0])); ['#ff6b6b', '#ffe066', '#6bd17a', '#5aa8ff'].forEach((c, i) => body.add(mk(Gs.sph(0.035), M(c), [0, 0.22 - i * 0.04, -0.1]))); }
    return g;
  }
  return g;
}

/* ---------- 공부방 소품 (필기구 · 책 표지 · 컵홀더 · 이어폰) ---------- */
export function buildPenModel(look) {
  // 기존 샤프와 같은 길이·축(y). userData.cap 은 딸깍 누르는 부분
  const g = new THREE.Group(), c = look.c, p = look.p;
  let cap = new THREE.Group();
  if (p === 'pencil' || p === 'rainbow' || p === 'star') {
    const geo = new THREE.CylinderGeometry(0.028, 0.028, 0.34, 6); g.add(mk(geo, T(p === 'rainbow' ? '#ffffff' : c), [0, 0.04, 0]));
    if (p === 'rainbow') ['#ff6b6b', '#ffb84d', '#ffe066', '#6bd17a', '#5aa8ff', '#a77bff'].forEach((cc, i) => g.add(mk(Gs.cyl(0.029, 0.029, 0.05, 6), T(cc), [0, -0.1 + i * 0.055, 0])));
    g.add(mk(Gs.cone(0.028, 0.07, 6), T('#f0d0a0'), [0, -0.165, 0], [Math.PI, 0, 0])); g.add(mk(Gs.cone(0.01, 0.025, 6), T(p === 'rainbow' ? '#ff6b6b' : '#333'), [0, -0.19, 0], [Math.PI, 0, 0]));
    cap.add(mk(Gs.cyl(0.029, 0.029, 0.03, 8), T('#c9ced8'))); if (p === 'star') { const s = star(0.05, '#ffe066'); s.position.set(0, 0.05, 0); cap.add(s); } else cap.add(mk(Gs.cyl(0.027, 0.027, 0.03, 8), T('#ffb3c6'), [0, 0.03, 0]));
  } else if (p === 'cane') {   // 지팡이사탕 펜
    g.add(mk(Gs.cyl(0.028, 0.026, 0.3, 12), T('#ffffff'), [0, 0.05, 0])); for (let i = 0; i < 6; i++) g.add(mk(Gs.tor(0.028, 0.008, Math.PI * 2, 4, 12), T('#e8323a'), [0, -0.08 + i * 0.045, 0], [Math.PI / 2 + 0.35, 0, 0]));
    g.add(mk(Gs.cone(0.026, 0.07, 12), T('#c9ced8'), [0, -0.135, 0], [Math.PI, 0, 0])); g.add(mk(Gs.cyl(0.004, 0.004, 0.03, 4), T('#333'), [0, -0.18, 0]));
    cap.add(mk(taperTube([[0, -0.02, 0], [0, 0.04, 0], [0.025, 0.08, 0], [0.06, 0.08, 0], [0.075, 0.05, 0]], 0.026, 0.024, 20, 8), T('#ffffff'))); cap.add(mk(Gs.tor(0.027, 0.008, Math.PI * 2, 4, 12), T('#e8323a'), [0.01, 0.065, 0], [0, 0, 0.9]));
  } else if (p === 'santa') {   // 산타 볼펜
    g.add(mk(Gs.cyl(0.028, 0.026, 0.3, 12), T('#d83a3a'), [0, 0.05, 0])); g.add(mk(Gs.cyl(0.03, 0.03, 0.03, 12), T('#2a2a2a'), [0, 0.0, 0])); g.add(mk(Gs.box(0.016, 0.022, 0.012), T(0xffd34d), [0, 0.0, 0.028]));
    g.add(mk(Gs.cone(0.026, 0.07, 12), T('#c9ced8'), [0, -0.135, 0], [Math.PI, 0, 0])); g.add(mk(Gs.cyl(0.004, 0.004, 0.03, 4), T('#333'), [0, -0.18, 0]));
    cap.add(mk(Gs.cyl(0.034, 0.034, 0.025, 12), T('#ffffff'))); cap.add(mk(Gs.cone(0.03, 0.08, 12), T('#d83a3a'), [0.008, 0.05, 0], [0, 0, -0.3])); cap.add(mk(Gs.sph(0.016), T('#ffffff'), [0.03, 0.085, 0]));
  } else if (p === 'feather') {
    g.add(mk(Gs.cyl(0.012, 0.01, 0.3, 6), T('#e8e0d0'), [0, 0.0, 0])); g.add(mk(Gs.cone(0.012, 0.05, 6), T('#333'), [0, -0.175, 0], [Math.PI, 0, 0]));
    cap.add(mk(Gs.sph(0.07), T('#ffffff'), [0.02, 0.09, 0], [0, 0, -0.2], [0.35, 1.6, 0.08]));
  } else if (p === 'fountain') {
    g.add(mk(Gs.cyl(0.03, 0.026, 0.3, 14), T(c), [0, 0.05, 0])); g.add(mk(Gs.cyl(0.032, 0.032, 0.03, 14), T(0xd9b84a), [0, -0.1, 0])); g.add(mk(Gs.cone(0.024, 0.08, 6), T(0xd9b84a), [0, -0.15, 0], [Math.PI, 0, 0]));
    cap.add(mk(Gs.sph(0.03), T(0xd9b84a))); g.add(mk(Gs.box(0.01, 0.12, 0.016), T(0xd9b84a), [0.032, 0.14, 0]));
  } else {
    const body = p === 'gel' ? T(c, { transparent: true, opacity: 0.7 }) : T(p === 'multi' ? '#ffffff' : c);
    g.add(mk(Gs.cyl(p === 'marker' ? 0.036 : 0.028, p === 'marker' ? 0.036 : 0.026, 0.3, 12), body, [0, 0.05, 0]));
    if (p === 'gel') g.add(mk(Gs.cyl(0.008, 0.008, 0.28, 6), T('#5a6ad8'), [0, 0.05, 0]));
    if (p === 'multi') ['#222', '#e8505a', '#3a7ae8', '#4fa84a'].forEach((cc, i) => g.add(mk(Gs.box(0.012, 0.05, 0.012), T(cc), [Math.cos(i * 1.57) * 0.026, 0.2, Math.sin(i * 1.57) * 0.026])));
    g.add(mk(Gs.cone(p === 'marker' ? 0.036 : 0.026, 0.07, 12), T(p === 'marker' ? c : '#c9ced8'), [0, -0.135, 0], [Math.PI, 0, 0]));
    g.add(mk(Gs.cyl(0.004, 0.004, 0.03, 4), T('#333'), [0, -0.18, 0]));
    if (p === 'paw') { cap.add(mk(Gs.sph(0.045), T('#ffffff'), [0, 0.02, 0])); cap.add(mk(Gs.sph(0.022), T('#ff9eb5'), [0, 0.02, 0.035], [0, 0, 0], [1, 0.8, 0.5])); for (let i = 0; i < 3; i++) cap.add(mk(Gs.sph(0.01), T('#ff9eb5'), [-0.02 + i * 0.02, 0.05, 0.03])); }
    else { cap.add(mk(Gs.cyl(0.026, 0.026, 0.04, 10), T('#c9ced8'))); cap.add(mk(Gs.cyl(0.022, 0.022, 0.035, 10), T(p === 'marker' ? c : '#ffb3c6'), [0, 0.035, 0])); }
    g.add(mk(Gs.box(0.012, 0.11, 0.02), T('#c9ced8'), [0.03, 0.14, 0]));
  }
  cap.position.y = 0.22; g.add(cap); g.userData = { cap }; return g;
}
const bookTex = {};
export function bookCoverTex(look) {
  const key = look.c + look.t; if (bookTex[key]) return bookTex[key];
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 160; const x = cv.getContext('2d');
  x.fillStyle = look.c; x.fillRect(0, 0, 128, 160); x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(14, 34, 100, 50);
  x.fillStyle = look.c; x.font = '900 34px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(look.t, 64, 60);
  x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 0, 10, 160);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return (bookTex[key] = t);
}
export function buildSleeve(look, r = 0.1, hh = 0.1) {
  const g = new THREE.Group(); const m = clothMat({ c: look.c, c2: look.pat === 'check' ? '#ffffff' : look.pat === 'stripe' ? '#d8404a' : '#ffffff', pat: PATS[look.pat] || 0, sheen: look.shine ? 0.5 : 0.04, double: true });
  g.add(mk(new THREE.CylinderGeometry(r * 1.06, r * 0.98, hh, 24, 1, true), m));
  if (look.paw) for (let i = 0; i < 3; i++) g.add(mk(Gs.sph(r * 0.18), T('#ff8fb8'), [Math.sin(i - 1) * r * 1.05, 0.0 + (i === 1 ? 0.02 : 0), Math.cos(i - 1) * r * 1.05]));
  if (look.handle) g.add(mk(Gs.tor(r * 0.45, r * 0.12, Math.PI, 6, 12), T(look.c), [r * 1.1, 0, 0], [0, 0, -Math.PI / 2]));
  return g;
}

/* ---------- 장착 ---------- */
// 아이템 하나 → [{to, obj}] (to: inner · arm0 · arm1 · foot0 · foot1)
function hairVolume(hid) {
  const H = hid && ITEM[hid] ? HAIR[ITEM[hid].look.s] : null; if (!H) return 0.075;
  if (H.afro || H.mane) return 0.2;
  return Math.round(Math.max(0.075, Math.min(0.2, H.t + (H.puff || 0) + (H.bump === 2 ? 0.03 : 0) - 0.06)) * 1000) / 1000;
}
export function buildWearParts(id, ctx = {}) {
  const it = ITEM[id]; if (!it) return [];
  // 머리카락 위에 쓰는 모자·핀은 머리 숱(두께+볼륨)만큼 바깥으로 → 풍성한 머리가 모자를 뚫고 나오지 않게
  const L = it.look, slot = SLOT_OF(it), over = ctx.hair ? hairVolume(ctx.hairId) : 0;
  if (it.type === 'hair') return [{ to: 'inner', obj: hairParts(L, false) }];
  if (slot === 'outfit') return outfitParts(L, over);
  if (slot === 'hat' && L.hat) return [{ to: 'inner', obj: hatParts(L, over) }];
  if (slot === 'neck' && L.neck) return [{ to: 'inner', obj: neckParts(L, !!ctx.outfit) }];
  if (it.type === 'acc') return [{ to: 'inner', obj: accParts(L, over) }];
  return [];
}
export const isWearable = id => { const it = ITEM[id]; return !!it && (it.type === 'hair' || it.type === 'outfit' || it.type === 'hat' || it.type === 'acc'); };
// 후드·비니처럼 머리를 다 덮는 것 (머리카락 안쪽 정리용)
export const hidesHair = id => { const it = ITEM[id]; return !!it && (it.look.d === 'onesie' || it.look.hat === 'hood'); };
export const coversHead = id => { const it = ITEM[id]; if (!it) return false; const L = it.look; return L.d === 'onesie' || ['beanie', 'hood', 'santa', 'capsule'].includes(L.hat); };

// 이어폰·헤드폰 모델 (그림·공부방 공용)
export function buildEarModel(L) {
  const g = new THREE.Group(), m = new THREE.MeshToonMaterial({ color: L.c });
  if (L.head) { g.add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 24, Math.PI), m)); for (const s of [-1, 1]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 20), m); cup.rotation.z = Math.PI / 2; cup.position.set(s * 0.3, -0.02, 0); g.add(cup); if (L.head === 'cat') { const e = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 4), m); e.position.set(s * 0.18, 0.25, 0); g.add(e); } if (L.head === 'retro') { const p = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshToonMaterial({ color: '#ff9a3c' })); p.scale.set(0.5, 1, 1); p.position.set(s * 0.25, -0.02, 0); g.add(p); }
    if (L.head === 'rudolph') { const am = new THREE.MeshToonMaterial({ color: '#6a4226' }); const a = new THREE.Group(); a.position.set(s * 0.16, 0.27, 0); a.rotation.z = -s * 0.35; a.add(mk(Gs.cyl(0.014, 0.018, 0.2, 6), am, [0, 0.1, 0])); a.add(mk(Gs.cyl(0.01, 0.013, 0.1, 6), am, [s * 0.04, 0.13, 0], [0, 0, -s * 0.9])); a.add(mk(Gs.cyl(0.01, 0.013, 0.08, 6), am, [-s * 0.03, 0.18, 0], [0, 0, s * 0.7])); g.add(a); }
    if (L.head === 'santa') { const f = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 18), new THREE.MeshToonMaterial({ color: '#ffffff' })); f.rotation.y = Math.PI / 2; f.position.set(s * 0.34, -0.02, 0); g.add(f); if (s > 0) g.add(mk(Gs.sph(0.045), new THREE.MeshToonMaterial({ color: '#ffffff' }), [0, 0.34, 0])); } } return g; }
  if (L.neck) { g.add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 24, Math.PI * 1.4), m)); return g; }
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), m); b.position.set(s * 0.1, 0.05, 0); g.add(b); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.12, 8), m); st.position.set(s * 0.1, -0.03, 0); g.add(st); }
  if (L.wireless) { const cs = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.08), m); cs.position.set(0, -0.2, 0); g.add(cs); }
  return g;
}
