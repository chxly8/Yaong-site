// 고3 야옹이 — 3D 고양이 캐릭터
// 몸통(머리·귀·몸·꼬리)은 그림 비율로 거리장을 구워 만든 매끈한 메시,
// 팔·발은 따로 움직이도록 분리. 눈·입·무늬는 원본 그림을 정면에서 투영.
import * as THREE from 'three';
import { ITEM, SLOT_OF } from './catalog.js';
import { hidesHair, buildEarModel, buildWearParts, buildBagModel, buildStrapsFor, buildKeyring, buildPenModel, bookCoverTex } from './items3d.js';

export const CAT_KINDS = {
  yellow: { name: '치즈냥이', color: [255, 229, 176], decal: 'img/decal_yellow.png', crop: [664, 663, 626, 823], star: [255, 184, 115],
            tint: [1.0, 0.93, 0.88], rim: 0.0, spec: 0.0 },
  black:  { name: '깜냥이', color: [64, 64, 70], decal: 'img/decal_black.png', crop: [740, 690, 440, 410], star: [214, 160, 160],
            tint: [0.96, 0.96, 1.0], rim: 0.34, spec: 0.08 },
  gray:   { name: '블루냥이', color: [170, 170, 170], decal: 'img/decal_gray.png', crop: [740, 690, 440, 680], star: [255, 255, 255],
            tint: [0.96, 0.96, 1.0], rim: 0.04, spec: 0.03, armMarks: true },
  // 삼색냥이: 흰 바탕에 주황·고동 얼룩, 꼬리 끝은 고동색, 팔에 // 무늬 (왼쪽 주황, 오른쪽 고동)
  calico: { name: '삼색냥이', color: [255, 240, 231], decal: 'img/decal_calico.png', crop: [620, 670, 720, 845], star: [255, 196, 126],
            tint: [1.0, 0.95, 0.92], rim: 0.0, spec: 0.0, armMarks: true, markCol: [[75, 53, 48], [255, 196, 126]],
            tail: { pts: [[0.50, 0.30, -0.10], [0.66, 0.34, -0.15], [0.75, 0.40, -0.17]], r: 0.1, a: [255, 196, 126], b: [75, 53, 48], t1: 0.3, t2: 0.72 } },
  // 샴: 크림색 몸, 고동색 얼굴 가면·발끝·꼬리
  siamese: { name: '샴냥이', color: [255, 250, 234], decal: 'img/decal_siamese.png', crop: [620, 670, 640, 845], star: [117, 94, 88],
            tint: [1.0, 0.96, 0.9], rim: 0.0, spec: 0.0, paw: [117, 94, 88],
            tail: { pts: [[0.50, 0.32, -0.10], [0.76, 0.305, -0.16], [0.94, 0.36, -0.19], [1.02, 0.525, -0.20], [0.975, 0.69, -0.19]], r: 0.075, a: [117, 94, 88], b: [117, 94, 88], t1: 0.0, t2: 0.07 } },
};
export const CAT_ORDER = ['yellow', 'gray', 'black', 'calico', 'siamese'];

/* ---------- 리소스 로드 (한 번만) ---------- */
const geoCache = {}, texCache = {};
async function loadBodyGeometry(kind) {
  if (geoCache[kind]) return geoCache[kind];
  geoCache[kind] = (async () => {
    const buf = await (await fetch(`models/${kind}.bin`)).arrayBuffer();
    const head = new Uint32Array(buf, 0, 3);
    const nv = head[0], ni = head[1], big = head[2];
    let off = 12;
    const pos = new Float32Array(buf, off, nv * 3); off += nv * 12;
    const nrm8 = new Int8Array(buf, off, nv * 3); off += nv * 3; off += (4 - (nv * 3) % 4) % 4;
    const idx = big ? new Uint32Array(buf, off, ni) : new Uint16Array(buf, off, ni);
    const nrm = new Float32Array(nv * 3); for (let i = 0; i < nv * 3; i++) nrm[i] = nrm8[i] / 127;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    return g;
  })();
  return geoCache[kind];
}
const texReady = {};
function loadDecal(kind) {
  if (texCache[kind]) return texCache[kind];
  let done; texReady[kind] = new Promise(r => done = r);
  const t = new THREE.TextureLoader().load(CAT_KINDS[kind].decal, done, undefined, done);
  t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  texCache[kind] = t; return t;
}
export async function catReady(kind) { loadDecal(kind); await loadBodyGeometry(kind); await texReady[kind]; }
export function preloadCats() {
  return Promise.all(Object.keys(CAT_KINDS).flatMap(k => { loadDecal(k); return [loadBodyGeometry(k), texReady[k]]; }));
}

/* ---------- 재질: 그림 같은 평평한 색 + 은은한 입체감 ---------- */
const VERT = `
  varying vec3 vLocal; varying vec3 vLocalN; varying vec3 vWorldN; varying vec3 vView;
  void main(){
    vLocal = position; vLocalN = normal;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldN = normalize(mat3(modelMatrix) * normal);
    vView = cameraPosition - wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const FRAG = `
  precision highp float;
  varying vec3 vLocal; varying vec3 vLocalN; varying vec3 vWorldN; varying vec3 vView;
  uniform vec3 uBase; uniform vec3 uTint; uniform float uRim, uSpec;
  uniform sampler2D uDecal; uniform vec4 uCrop; uniform float uDecalOn, uMarks, uMarkSide, uHighlight; uniform vec3 uStar, uMarkCol, uPaw; uniform float uPawOn;
  uniform vec3 uTP[5]; uniform float uTN, uTR, uT1, uT2; uniform vec3 uTA, uTB;
  vec4 band(vec2 xy, float lift, float pyMin, float pyMax){
    float px = xy.x*400.0 + 975.5, py = 1500.0 - (xy.y - lift)*400.0;
    vec2 uv = vec2((px-uCrop.x)/uCrop.z, 1.0-(py-uCrop.y)/uCrop.w);
    vec4 c = texture2D(uDecal, clamp(uv,0.0,1.0));
    float m = step(pyMin,py)*(1.0-step(pyMax,py))*step(0.0,uv.x)*step(uv.x,1.0)*step(0.0,uv.y)*step(uv.y,1.0);
    return vec4(c.rgb, c.a*m);
  }
  void main(){
    vec3 n = normalize(vWorldN);
    vec3 v = normalize(vView);
    vec3 base = uBase;
    if (uDecalOn > 0.5){
      vec4 a = band(vLocal.xy,0.08,0.0,806.0), b = band(vLocal.xy,0.04,806.0,1110.0), c = band(vLocal.xy,0.0,1110.0,4000.0);
      vec4 r = a; if(b.a>r.a) r=b; if(c.a>r.a) r=c;
      base = mix(base, r.rgb, r.a*smoothstep(0.06,0.28,normalize(vLocalN).z));
    }
    if (uDecalOn > 0.5){
      // 엉덩이 * (귀털 색)
      vec2 q = vec2(vLocal.x, vLocal.y - 0.27);
      float st = 0.0;
      if (vLocal.z < -0.1 && length(q) < 0.07){
        for(int j=0;j<3;j++){
          float an = 3.14159*float(j)/3.0 + 1.5708;
          vec2 d = vec2(cos(an), sin(an));
          float dist = abs(q.x*d.y - q.y*d.x);
          st = max(st, 1.0 - smoothstep(0.008, 0.0125, dist));
        }
        st *= 1.0 - smoothstep(0.055, 0.065, length(q));
      }
      base = mix(base, uStar, st * smoothstep(0.1, 0.35, -normalize(vLocalN).z));
    }
    if (uMarks > 0.5){
      // 블루냥이 팔 바깥쪽 아래의 흰 줄 두 개 (단위 구 좌표)
      vec3 p = normalize(vLocal);
      float a = p.x*uMarkSide, b = p.y;
      float m = 0.0;
      for(int j=0;j<2;j++){
        float a0 = 0.66 + 0.14*float(j);
        float d = abs((b + 0.30) - 1.6*(a - a0)) / 1.88;
        float inSeg = step(-0.62, b) * step(b, -0.05);
        m = max(m, (1.0 - smoothstep(0.022, 0.04, d)) * inSeg);
      }
      base = mix(base, uMarkCol, m*smoothstep(0.0,0.25,p.z));
    }
    if (uPawOn > 0.5){   // 발끝(팔 바깥쪽) 색
      vec3 p = normalize(vLocal);
      base = mix(base, uPaw, smoothstep(0.38, 0.52, p.x*uMarkSide));
    }
    if (uTN > 1.5){      // 꼬리 색: 꼬리 중심선에서 가까우면 위치(t)에 따라 칠함
      float best = 1e9, tb = 0.0, acc = 0.0, total = 0.0;
      for (int i = 0; i < 4; i++){ if (float(i) < uTN - 1.0) total += length(uTP[i+1]-uTP[i]); }
      for (int i = 0; i < 4; i++){
        if (float(i) >= uTN - 1.0) break;
        vec3 a = uTP[i], b = uTP[i+1], ab = b - a; float L = length(ab);
        float h = clamp(dot(vLocal - a, ab) / (L*L), 0.0, 1.0);
        float dd = length(vLocal - a - ab*h);
        if (dd < best){ best = dd; tb = (acc + h*L) / total; }
        acc += L;
      }
      float on = 1.0 - smoothstep(uTR, uTR + 0.03, best);
      vec3 tc = tb < uT1 ? uTA : (tb > uT2 ? uTB : base);
      float edge = tb < uT1 ? smoothstep(uT1, uT1 - 0.06, tb) : (tb > uT2 ? smoothstep(uT2, uT2 + 0.06, tb) : 0.0);
      base = mix(base, tc, on * edge);
    }
    vec3 L = normalize(vec3(0.3,0.75,0.85));
    float dif = dot(n, L);
    float sh = mix(0.84, 1.0, smoothstep(-0.35, 0.6, dif));
    sh *= mix(0.92, 1.0, smoothstep(-0.6, 0.2, n.y));
    vec3 col = base * mix(uTint, vec3(1.0), sh) * sh;
    col += vec3(0.04,0.02,0.0) * clamp(-n.y,0.0,1.0);
    float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.5);
    col += vec3(0.85,0.85,0.9) * rim * uRim * smoothstep(-0.3,0.5,n.y+0.3);
    col += vec3(1.0) * pow(clamp(dot(n, normalize(L+v)),0.0,1.0), 24.0) * uSpec;
    col = mix(col, vec3(0.55,0.95,0.6), uHighlight*0.35*rim);
    gl_FragColor = vec4(min(col, vec3(1.0)), 1.0);
  }`;
function makeMaterial(kind, opts = {}) {
  const K = CAT_KINDS[kind];
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: {
      uBase: { value: new THREE.Vector3(...K.color.map(c => c / 255)) },
      uTint: { value: new THREE.Vector3(...K.tint) },
      uRim: { value: K.rim }, uSpec: { value: K.spec },
      uDecal: { value: loadDecal(kind) }, uCrop: { value: new THREE.Vector4(...K.crop) },
      uDecalOn: { value: opts.decal ? 1 : 0 }, uMarks: { value: opts.marks ? 1 : 0 }, uMarkSide: { value: opts.side || 1 },
      uMarkCol: { value: new THREE.Vector3(...(K.markCol ? K.markCol[(opts.side || 1) > 0 ? 0 : 1] : [255, 255, 255]).map(c => c / 255)) },
      uPaw: { value: new THREE.Vector3(...(K.paw || [0, 0, 0]).map(c => c / 255)) }, uPawOn: { value: opts.paw && K.paw ? 1 : 0 },
      uTP: { value: Array.from({ length: 5 }, (_, i) => new THREE.Vector3(...((K.tail && K.tail.pts[i]) || [0, 0, 0]))) },
      uTN: { value: opts.decal && K.tail ? K.tail.pts.length : 0 }, uTR: { value: K.tail ? K.tail.r : 0 }, uT1: { value: K.tail ? K.tail.t1 : 0 }, uT2: { value: K.tail ? K.tail.t2 : 1 },
      uTA: { value: new THREE.Vector3(...((K.tail && K.tail.a) || [0, 0, 0]).map(c => c / 255)) }, uTB: { value: new THREE.Vector3(...((K.tail && K.tail.b) || [0, 0, 0]).map(c => c / 255)) },
      uHighlight: { value: 0 }, uStar: { value: new THREE.Vector3(...(K.star||[255,200,150]).map(c => c / 255)) },
    },
  });
}

/* ---------- 악세사리 (머리·얼굴·목에 붙는 3D 소품) ---------- */
const M = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, ...o });
function mesh(geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); m.scale.set(...s); return m;
}
const G = {
  sph: (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h),
  cyl: (a, b, h, s = 24) => new THREE.CylinderGeometry(a, b, h, s),
  cone: (r, h, s = 24) => new THREE.ConeGeometry(r, h, s),
  tor: (r, t, a = Math.PI * 2) => new THREE.TorusGeometry(r, t, 12, 32, a),
  box: (x, y, z) => new THREE.BoxGeometry(x, y, z),
};
function bowShape(color, s = 1) {
  const g = new THREE.Group(), m = M(color);
  g.add(mesh(G.sph(0.09 * s), m, [-0.09 * s, 0, 0], [0, 0, 0], [1.2, 0.8, 0.5]));
  g.add(mesh(G.sph(0.09 * s), m, [0.09 * s, 0, 0], [0, 0, 0], [1.2, 0.8, 0.5]));
  g.add(mesh(G.sph(0.045 * s), M(new THREE.Color(color).multiplyScalar(0.85)), [0, 0, 0.01]));
  return g;
}
function star(r, color) {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? r * 0.45 : r; i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  return new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: r * 0.35, bevelEnabled: true, bevelSize: r * 0.08, bevelThickness: r * 0.08, bevelSegments: 2 }), M(color));
}
function heart(r, color) {
  const sh = new THREE.Shape(); sh.moveTo(0, -r);
  sh.bezierCurveTo(r * 1.4, -r * 0.1, r * 0.7, r * 1.0, 0, r * 0.45);
  sh.bezierCurveTo(-r * 0.7, r * 1.0, -r * 1.4, -r * 0.1, 0, -r);
  return new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: r * 0.4, bevelEnabled: true, bevelSize: r * 0.1, bevelThickness: r * 0.1, bevelSegments: 2 }), M(color));
}
// slot: head(머리 위 가운데 y≈1.80) · ear(왼쪽 귀) · face(얼굴 앞) · neck(목)
export const ACCESSORIES = {
  party_hat:  { slot: 'head', build() { const g = new THREE.Group(); g.add(mesh(G.cone(0.17, 0.42), M(0xff8fb3), [0, 0.19, 0])); g.add(mesh(G.sph(0.055), M(0xfff3a0), [0, 0.42, 0])); for (let i = 0; i < 3; i++) g.add(mesh(G.tor(0.15 - i * 0.045, 0.014), M(0xfff3a0), [0, 0.06 + i * 0.11, 0], [Math.PI / 2, 0, 0])); return g; } },
  crown:      { slot: 'head', build() { const g = new THREE.Group(); g.position.y = 0.09; g.scale.setScalar(1.35); const m = M(0xffd34d); g.add(mesh(G.cyl(0.2, 0.2, 0.09, 24), m, [0, 0.03, 0])); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; g.add(mesh(G.cone(0.05, 0.13, 8), m, [Math.sin(a) * 0.17, 0.13, Math.cos(a) * 0.17])); g.add(mesh(G.sph(0.025), M(i % 2 ? 0xff6b8a : 0x6bc7ff), [Math.sin(a) * 0.2, 0.04, Math.cos(a) * 0.2])); } return g; } },
  grad_cap:   { slot: 'head', build() { const g = new THREE.Group(); const m = M(0x2c2f45); g.add(mesh(G.cyl(0.19, 0.21, 0.12, 24), m, [0, 0.04, 0])); g.add(mesh(G.box(0.5, 0.035, 0.5), m, [0, 0.11, 0], [0, Math.PI / 4, 0])); g.add(mesh(G.sph(0.03), M(0xffd34d), [0, 0.135, 0])); g.add(mesh(G.cyl(0.012, 0.012, 0.22, 6), M(0xffd34d), [0.17, 0.02, 0.17])); g.add(mesh(G.sph(0.035), M(0xffd34d), [0.17, -0.1, 0.17])); return g; } },
  beanie:     { slot: 'head', build() { const g = new THREE.Group(); g.add(mesh(G.sph(0.3, 24, 12, 0), M(0x8e7bd8), [0, -0.02, 0], [0, 0, 0], [1.25, 0.75, 1.0])); g.add(mesh(G.tor(0.36, 0.06), M(0x7262c0), [0, -0.04, 0], [Math.PI / 2, 0, 0], [1, 0.8, 1])); g.add(mesh(G.sph(0.09), M(0xf3efff), [0, 0.24, 0])); return g; } },
  santa_hat:  { slot: 'head', build() { const g = new THREE.Group(); const c = mesh(G.cone(0.24, 0.45), M(0xe84a4a), [0.04, 0.2, -0.02], [0, 0, -0.35]); g.add(c); g.add(mesh(G.tor(0.23, 0.07), M(0xffffff), [0, 0.0, 0], [Math.PI / 2, 0, 0])); g.add(mesh(G.sph(0.08), M(0xffffff), [0.2, 0.36, -0.02])); return g; } },
  bunny_band: { slot: 'head', build() { const g = new THREE.Group(); const w = M(0xffffff), p = M(0xffb6cf); for (const s of [-1, 1]) { g.add(mesh(G.sph(0.08), w, [s * 0.12, 0.28, 0], [0, 0, s * 0.15], [0.8, 2.6, 0.55])); g.add(mesh(G.sph(0.045), p, [s * 0.12, 0.28, 0.035], [0, 0, s * 0.15], [0.8, 2.6, 0.4])); } g.add(mesh(G.tor(0.3, 0.025, Math.PI), M(0xffb6cf), [0, -0.12, 0], [0, 0, 0])); return g; } },
  headphones: { slot: 'head', build() { const g = new THREE.Group(); const m = M(0x9ad7ff); g.add(mesh(G.tor(0.62, 0.035, Math.PI), m, [0, -0.38, 0])); for (const s of [-1, 1]) g.add(mesh(G.cyl(0.15, 0.15, 0.1, 24), M(0xffffff), [s * 0.66, -0.42, 0], [0, 0, Math.PI / 2])); return g; } },
  sprout:     { slot: 'head', build() { const g = new THREE.Group(); const gr = M(0x7ccf6a); g.add(mesh(G.cyl(0.018, 0.022, 0.16, 6), gr, [0, 0.08, 0])); g.add(mesh(G.sph(0.08), gr, [-0.08, 0.17, 0], [0, 0, 0.6], [1.4, 0.55, 0.8])); g.add(mesh(G.sph(0.08), gr, [0.08, 0.19, 0], [0, 0, -0.6], [1.4, 0.55, 0.8])); return g; } },
  pumpkin:    { slot: 'head', build() { const g = new THREE.Group(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(mesh(G.sph(0.14), M(0xff9a3c), [Math.sin(a) * 0.08, 0.08, Math.cos(a) * 0.08], [0, 0, 0], [0.8, 0.9, 0.8])); } g.add(mesh(G.cyl(0.025, 0.035, 0.1, 6), M(0x5a8a3a), [0, 0.22, 0])); return g; } },
  ribbon:     { slot: 'ear', build() { return bowShape(0xff7aa8, 1.0); } },
  flower_pin: { slot: 'ear', build() { const g = new THREE.Group(); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; g.add(mesh(G.sph(0.055), M(0xfff1f5), [Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0], [0, 0, 0], [1, 1, 0.5])); } g.add(mesh(G.sph(0.04), M(0xffd34d), [0, 0, 0.02])); return g; } },
  star_pin:   { slot: 'ear', build() { const s = star(0.09, 0xffd34d); s.position.z = -0.02; return s; } },
  cherry_pin: { slot: 'ear', build() { const g = new THREE.Group(); g.add(mesh(G.sph(0.05), M(0xe84a5f), [-0.04, -0.05, 0])); g.add(mesh(G.sph(0.05), M(0xe84a5f), [0.05, -0.06, 0])); g.add(mesh(G.cyl(0.008, 0.008, 0.12, 5), M(0x4f8a3a), [-0.02, 0.01, 0], [0, 0, 0.5])); g.add(mesh(G.cyl(0.008, 0.008, 0.12, 5), M(0x4f8a3a), [0.03, 0.0, 0], [0, 0, -0.4])); return g; } },
  heart_pin:  { slot: 'ear', build() { const h = heart(0.08, 0xff6b8a); h.position.z = -0.02; return h; } },
  round_glasses: { slot: 'face', build() { const g = new THREE.Group(); g.position.set(0, 0.03, -0.02); g.rotation.x = -0.1; const m = M(0x6b4a2a); for (const x of [-0.26, 0.21]) g.add(mesh(G.tor(0.155, 0.016), m, [x, 0, 0])); g.add(mesh(G.cyl(0.011, 0.011, 0.16, 5), m, [-0.025, 0.04, 0.0], [0, 0, Math.PI / 2])); return g; } },
  sunglasses: { slot: 'face', build() { const g = new THREE.Group(); g.position.set(0, 0.035, -0.03); g.rotation.x = -0.12; const m = M(0x1d1d26, { transparent: true, opacity: 0.93 }); for (const x of [-0.26, 0.21]) g.add(mesh(G.cyl(0.16, 0.16, 0.02, 28), m, [x, 0, 0.01], [Math.PI / 2, 0, 0], [1.08, 1, 0.88])); g.add(mesh(G.box(0.16, 0.025, 0.02), M(0x1d1d26), [-0.025, 0.06, 0.01])); return g; } },
  bandage:    { slot: 'face', build() { const g = new THREE.Group(); const b = mesh(G.box(0.17, 0.06, 0.02), M(0xf5c9a0), [0.4, -0.12, -0.04], [0, 0.35, 0.5]); g.add(b); return g; } },
  scarf:      { slot: 'neck', build() { const g = new THREE.Group(); g.add(mesh(G.tor(0.43, 0.085), M(0xe8505b), [0, 0, 0], [Math.PI / 2, 0, 0], [1.05, 0.95, 1])); g.add(mesh(G.box(0.14, 0.32, 0.06), M(0xe8505b), [0.22, -0.17, 0.4], [0.1, 0, 0.15])); for (let i = 0; i < 3; i++) g.add(mesh(G.tor(0.43, 0.088, 0.25), M(0xffffff), [0, 0, 0], [Math.PI / 2, 0, i * 2.1])); return g; } },
  bow_tie:    { slot: 'neck', build() { const b = bowShape(0x4a7bd8, 1.1); b.position.set(0, -0.02, 0.44); return b; } },
  bell:       { slot: 'neck', build() { const g = new THREE.Group(); g.add(mesh(G.tor(0.42, 0.03), M(0xff6b8a), [0, 0, 0], [Math.PI / 2, 0, 0])); g.add(mesh(G.sph(0.075), M(0xffd34d, {}), [0, -0.07, 0.44])); g.add(mesh(G.box(0.08, 0.012, 0.02), M(0x8a6a1a), [0, -0.085, 0.51])); return g; } },
  pearl:      { slot: 'neck', build() { const g = new THREE.Group(); for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; g.add(mesh(G.sph(0.035, 10, 8), M(0xfdf8ef), [Math.sin(a) * 0.43, -Math.max(0, Math.cos(a)) * 0.06, Math.cos(a) * 0.43])); } return g; } },
};
const SLOT_ANCHOR = {
  head: { p: [0, 1.86, -0.02], r: [-0.08, 0, 0] },
  ear:  { p: [-0.27, 1.93, 0.12], r: [0, 0.25, 0.35] },
  face: { p: [0, 1.33, 0.585], r: [0, 0, 0] },
  neck: { p: [0, 0.94, 0.02], r: [0, 0, 0] },
};

/* ---------- 공부 소품: 백팩 · 책 · 샤프 · 샤프심 ---------- */
const PM = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, ...o });
function roundBox(w, hh, d, r) {
  const sh = new THREE.Shape(), x = -w / 2, y = -hh / 2;
  sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + hh - r); sh.quadraticCurveTo(x + w, y + hh, x + w - r, y + hh);
  sh.lineTo(x + r, y + hh); sh.quadraticCurveTo(x, y + hh, x, y + hh - r); sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(sh, { depth: d - r * 0.6, bevelEnabled: true, bevelSize: r * 0.3, bevelThickness: r * 0.3, bevelSegments: 3, curveSegments: 6 });
  g.translate(0, 0, -(d - r * 0.6) / 2); return g;
}
function buildBackpack() {
  const g = new THREE.Group(), blk = PM(0x2a2a30), blk2 = PM(0x3a3a42), zip = PM(0x9a9aa6);
  g.add(mesh(roundBox(0.62, 0.68, 0.3, 0.14), blk, [0, 0, 0]));                                  // 몸통
  g.add(mesh(roundBox(0.46, 0.3, 0.12, 0.09), blk2, [0, -0.13, -0.19]));                         // 앞주머니
  g.add(mesh(G.box(0.36, 0.014, 0.01), zip, [0, -0.01, -0.255]));                                // 지퍼
  g.add(mesh(G.sph(0.022, 8, 6), zip, [0.17, -0.01, -0.26]));
  g.add(mesh(G.tor(0.08, 0.022, Math.PI), blk2, [0, 0.36, 0], [0, 0, 0]));                        // 손잡이 고리
  for (const s of [-1, 1]) g.add(mesh(G.box(0.07, 0.62, 0.04), blk2, [s * 0.18, 0.0, 0.17]));    // 등판 쪽 끈
  const tag = mesh(G.box(0.1, 0.12, 0.012), PM(0xffd25a), [-0.2, -0.3, -0.2], [0, 0, 0.2]); g.add(tag); // 노란 이름표
  return g;
}
function buildStraps() { // 어깨 끈 (앞에서 보이는 부분)
  const g = new THREE.Group(), m = PM(0x2a2a30);
  for (const s of [-1, 1]) { g.add(mesh(G.box(0.07, 0.46, 0.05), m, [s * 0.5, 0.66, 0.06], [0.12, 0, s * 0.32])); g.add(mesh(G.box(0.08, 0.05, 0.36), m, [s * 0.42, 0.9, -0.12], [0, 0, s * 0.5])); }
  return g;
}
function buildBook(cover = 0x7fb3e8) {
  const g = new THREE.Group(), cm = PM(cover), pm = PM(0xfffbf1), lm = PM(0xb9d4ef);
  const half = () => { const h = new THREE.Group(); h.add(mesh(G.box(0.3, 0.025, 0.42), cm, [0.15, 0, 0])); h.add(mesh(G.box(0.28, 0.03, 0.39), pm, [0.15, 0.02, 0]));
    for (let i = 0; i < 4; i++) h.add(mesh(G.box(0.2, 0.002, 0.012), lm, [0.15, 0.036, -0.12 + i * 0.07])); return h; };
  const R = half(), Lh = new THREE.Group(); Lh.add(half()); Lh.children[0].scale.x = -1;  // 왼쪽 반
  const page = new THREE.Group(); page.add(mesh(G.box(0.27, 0.006, 0.38), pm, [0.135, 0.004, 0])); page.position.y = 0.04; page.visible = false;
  g.add(R, Lh, page); g.userData = { L: Lh, page, open: 0 };
  return g;
}
function setBookOpen(b, k) { b.userData.open = k; b.userData.L.rotation.z = -(1 - k) * Math.PI * 0.985; b.userData.L.position.y = (1 - k) * 0.05; }
function buildPencil() {   // 샤프: 하늘색 몸통, 은색 촉, 지우개 뚜껑
  const g = new THREE.Group();
  g.add(mesh(G.cyl(0.026, 0.026, 0.3, 10), PM(0x2f5fa8), [0, 0.05, 0]));
  g.add(mesh(G.cyl(0.03, 0.03, 0.09, 10), PM(0x5b6f88), [0, -0.06, 0]));       // 고무 그립
  g.add(mesh(G.cone(0.026, 0.07, 10), PM(0xc9ced8), [0, -0.135, 0], [Math.PI, 0, 0]));
  g.add(mesh(G.cyl(0.004, 0.004, 0.03, 4), PM(0x333333), [0, -0.18, 0]));       // 심
  const cap = new THREE.Group(); cap.add(mesh(G.cyl(0.024, 0.024, 0.04, 10), PM(0xc9ced8), [0, 0, 0])); cap.add(mesh(G.cyl(0.02, 0.02, 0.035, 10), PM(0xffb3c6), [0, 0.035, 0]));
  cap.position.y = 0.22; g.add(cap);
  g.add(mesh(G.box(0.012, 0.11, 0.02), PM(0xc9ced8), [0.03, 0.14, 0]));          // 클립
  g.userData = { cap }; return g;
}
function buildIpod() {
  const g = new THREE.Group();
  g.add(mesh(roundBox(0.17, 0.27, 0.035, 0.035), PM(0xf4f4f6), [0, 0, 0]));
  g.add(mesh(G.box(0.13, 0.09, 0.006), new THREE.MeshBasicMaterial({ color: 0x9fd3ff }), [0, 0.06, 0.02]));
  g.add(mesh(G.cyl(0.05, 0.05, 0.006, 24), PM(0xdedee4), [0, -0.055, 0.02], [Math.PI / 2, 0, 0]));
  g.add(mesh(G.cyl(0.017, 0.017, 0.008, 16), PM(0xffffff), [0, -0.055, 0.022], [Math.PI / 2, 0, 0]));
  g.traverse(o => o.userData.ipod = true); return g;
}
function buildBud() { const g = new THREE.Group(); g.add(mesh(G.sph(0.05, 14, 10), PM(0xfafafa), [0, 0, 0])); g.add(mesh(G.sph(0.055, 14, 10), new THREE.MeshBasicMaterial({ color: 0xb4bac4, side: THREE.BackSide }), [0, 0, 0])); g.add(mesh(G.cyl(0.016, 0.014, 0.1, 8), PM(0xfafafa), [0, -0.07, 0])); g.add(mesh(G.sph(0.016, 8, 6), PM(0xe6e8ec), [0, -0.12, 0])); return g; }
function buildEraser() { const g = new THREE.Group(); g.add(mesh(roundBox(0.26, 0.11, 0.15, 0.04), PM(0xff8fae), [0, 0, 0])); g.add(mesh(G.box(0.2, 0.115, 0.155), PM(0x4a7bd8), [0.05, 0, 0])); return g; }
function buildCrumbs() { const g = new THREE.Group(); for (let i = 0; i < 10; i++) { const m = mesh(G.sph(0.018, 6, 4), PM(i % 2 ? 0xffb3c6 : 0xb0b0b8), [0, 0, 0]); m.userData.v = new THREE.Vector3(); g.add(m); } g.visible = false; return g; }
function buildLead() { const g = new THREE.Group(); g.add(mesh(G.cyl(0.012, 0.012, 0.22, 5), PM(0x2f2f35), [0, 0, 0])); g.add(mesh(G.cyl(0.02, 0.02, 0.2, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false }), [0, 0, 0])); return g; }
function buildLeadCase() { const g = new THREE.Group(); g.add(mesh(G.box(0.05, 0.16, 0.02), PM(0xff8fae, { transparent: true, opacity: 0.85 }))); g.add(mesh(G.box(0.05, 0.03, 0.022), PM(0x5b5b66), [0, 0.07, 0])); return g; }

/* ---------- 자세 도구: 손·발 '목표 지점' 방향으로만 팔다리를 돌림 (길이는 그대로) ---------- */
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const SHOULDER = [V3(0.36, 0.80, 0.06), V3(-0.36, 0.80, 0.06)];      // [0]=고양이 왼팔(화면 오른쪽) [1]=오른팔
const ARM_BASE = [V3(1, -0.17, 0).normalize(), V3(-1, -0.17, 0).normalize()];
const ARM_LEN = 0.38;
const HIP = [V3(-0.064, 0.30, 0.12), V3(0.174, 0.30, 0.12)];
const FOOT_BASE = V3(0, -0.19, 0.04).normalize();
const REST_H = [V3(0.62, 0.70, 0.08), V3(-0.62, 0.70, 0.08)];
const REST_F = [V3(-0.064, 0.11, 0.16), V3(0.174, 0.11, 0.16)];
// NEON 방식 팔 방향: az 0=옆, 90=앞, 음수=뒤 / el 위아래 각도
const armAt = (j, az, el) => { const s = j ? -1 : 1, a = az * Math.PI / 180, e = el * Math.PI / 180; return SHOULDER[j].clone().add(V3(s * Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)).multiplyScalar(0.3)); };
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _e = new THREE.Euler();
const ease = x => x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3);
const mix = (a, b, k) => a + (b - a) * k;

/* ---------- 춤 (한 세트 추고 원래 자세로 멈춤) ---------- */
// 포즈: { h:[왼팔 목표, 오른팔 목표], f:[발0, 발1], roll, pitch, yaw, y, squash }
const P = (o = {}) => ({ h: REST_H.map(v => v.clone()), f: REST_F.map(v => v.clone()), roll: 0, pitch: 0, yaw: 0, y: 0, squash: 0, ...o });
const DP = {
  rest: () => P(),
  hop: () => P({ y: 0.06 }),
  // L을 가져가: 한 손은 배꼽 앞, 다른 손은 L자처럼 머리 옆으로 들고, 다리를 번갈아 옆으로 쭉
  L: (kick, hop) => { const p = P({ h: [armAt(0, 105, -30), armAt(1, 0, 40)], y: hop, roll: 0 }); if (kick === 0) { p.f[0] = V3(-0.66, 0.34, 0.14); p.roll = -0.16; } if (kick === 1) { p.f[1] = V3(0.74, 0.34, 0.14); p.roll = 0.16; } return p; },
  // 크림 치즈 허니: 두 팔 번쩍 + 좌우로 흔들흔들
  cream: (s, hop) => { const p = P({ h: [armAt(0, 10, s > 0 ? 48 : 28), armAt(1, 10, s > 0 ? 28 : 48)], roll: -0.2 * s, y: hop }); if (s > 0) p.f[1] = V3(0.32, 0.18, 0.16); else p.f[0] = V3(-0.24, 0.18, 0.16); return p; },
  // 크리스 크로스: 팔·다리 X자로 엇갈렸다 벌렸다
  criss: (crossed, hop) => crossed ? P({ h: [armAt(0, 125, -15), armAt(1, 125, -5)], f: [V3(0.16, 0.13, 0.22), V3(-0.06, 0.13, 0.10)], y: hop })
    : P({ h: [armAt(0, -5, 10), armAt(1, -5, 10)], f: [V3(-0.40, 0.18, 0.14), V3(0.50, 0.18, 0.14)], y: hop }),
  // 야~ 채~: 메트로놈처럼 크게 좌우
  veg: s => P({ h: [armAt(0, 30, 20 + 15 * s), armAt(1, 30, 20 - 15 * s)], roll: -0.24 * s, y: 0.03 }),
  // 셀카: 한 팔은 휴대폰 든 것처럼 앞위로, 다른 손은 얼굴 옆, 고개 갸웃
  selfie: () => { const p = P({ h: [armAt(0, 65, 32), armAt(1, 110, 8)], roll: -0.15, pitch: -0.06 }); p.f[0] = V3(-0.10, 0.11, 0.22); return p; },
  // NEON 도입부
  n_ready: () => P({ h: [armAt(0, 20, -40), armAt(1, 20, -40)] }),
  n_tilt: () => P({ h: [armAt(0, 20, -50), armAt(1, 20, -50)], roll: 0.20, y: -0.02 }),
  n_bow: () => P({ h: [armAt(0, 70, -55), armAt(1, 70, -55)], pitch: 0.38 }),
  n_knife: () => P({ h: [armAt(0, 150, 15), armAt(1, 0, 0)], pitch: 0.12 }),
  n_push: () => P({ h: [armAt(0, 150, 15), armAt(1, -55, 0)], pitch: 0.08, yaw: -0.28 }),
  n_bring: () => P({ h: [armAt(0, 150, 15), armAt(1, 40, 0)], pitch: 0.08, yaw: 0.16 }),
  n_up: () => P({ h: [armAt(0, 5, 38), armAt(1, 5, 38)], y: 0.04 }),
  n_nod: () => P({ h: [armAt(0, 5, 38), armAt(1, 5, 38)], pitch: 0.22 }),
  n_chest: () => P({ h: [armAt(0, -15, 30), armAt(1, -15, 30)], pitch: -0.20 }),
  n_fwd: () => P({ h: [armAt(0, 60, -30), armAt(1, 60, -30)], pitch: 0.14, y: -0.03, squash: 0.04 }),
  n_back: () => P({ h: [armAt(0, -10, -30), armAt(1, -10, -30)], pitch: -0.12, y: -0.03, squash: 0.04 }),
  n_down: () => P({ h: [armAt(0, 30, -45), armAt(1, 30, -45)], y: -0.10, squash: 0.10, pitch: 0.15 }),
  n_rise: () => P({ h: [armAt(0, 20, -20), armAt(1, 20, -20)], y: 0.04 }),
  n_slide: k => P({ h: [armAt(0, k % 2 ? 50 : -20, -20), armAt(1, k % 2 ? -20 : 50, -20)], roll: (k % 2 ? 1 : -1) * 0.08, y: k % 2 ? -0.04 : 0.03, squash: k % 2 ? 0.04 : 0 }),
  n_tuck: () => { const p = P({ h: [armAt(0, 80, -40), armAt(1, 80, -40)] }); p.f[1] = V3(0.24, 0.30, 0.10); return p; },
  n_wait: () => P({ h: [armAt(0, -30, -50), armAt(1, -30, -50)] }),
  n_tutA: () => P({ h: [armAt(0, 0, 12), armAt(1, 90, -25)], roll: 0.06 }),
  n_tutB: () => P({ h: [armAt(0, 90, -25), armAt(1, 0, 12)], roll: -0.06 }),
  n_huhu: () => P({ h: [armAt(0, 30, -30), armAt(1, 30, -30)], y: -0.05, squash: 0.06 }),
  n_jump: () => P({ h: [armAt(0, 5, 38), armAt(1, 5, 38)], y: 0.34 }),
  n_land: () => P({ h: [armAt(0, 30, -40), armAt(1, 30, -40)], y: -0.05, squash: 0.08 }),
  n_sig: () => { const p = P({ h: [armAt(0, 35, 45), armAt(1, 20, -35)], pitch: -0.22, roll: -0.10 }); p.f[1] = V3(0.30, 0.34, 0.10); return p; },
  // 흔들흔들: 팔 들고 좌우로
  w_side: s => P({ h: [armAt(0, 15, 30 + 15 * s), armAt(1, 15, 30 - 15 * s)], roll: 0.18 * s, y: 0.02 }),
  w_clap: () => P({ h: [armAt(0, 125, 0), armAt(1, 125, 0)], y: 0.05 }),
};
export const DANCES = {
  take_l: { name: 'L을 가져가', build() {
    const B = 0.42, H = B / 2, S = [];
    [0, 1, 2, 3].forEach(() => { S.push([H, DP.hop()]); S.push([H, DP.rest()]); });           // 하나 둘 셋 넷
    const takeL = () => { for (let k = 0; k < 4; k++) { S.push([H, DP.L(k % 2, 0.07)]); S.push([H, DP.L(-1, 0)]); } };
    takeL();
    for (let k = 0; k < 4; k++) { const s = k % 2 ? 1 : -1; S.push([H, DP.cream(s, 0.06)]); S.push([H, DP.cream(s, 0)]); }   // 크림 치즈 허니
    takeL();
    for (let k = 0; k < 4; k++) { S.push([H, DP.criss(true, 0.10)]); S.push([H, DP.criss(false, 0.02)]); }                   // 크리스 크로스
    takeL();
    for (let k = 0; k < 4; k++) S.push([B, DP.veg(k % 2 ? 1 : -1)]);                                                        // 야~ 채~
    takeL();
    S.push([B * 2, DP.selfie(), 'selfie']); S.push([1.2, DP.selfie()]); S.push([0.6, DP.rest()]);                            // 셀카!
    return S;
  } },
  neon: { name: 'NEON', build() {
    const B = 0.5, S = [], add = (n, p) => S.push([n * B, p]);
    add(1, DP.n_ready()); add(1, DP.n_tilt()); add(1, DP.n_bow()); add(1, DP.n_knife()); add(1, DP.n_push()); add(1, DP.n_bring());
    add(1, DP.n_up()); add(0.5, DP.n_nod()); add(0.5, DP.n_chest()); add(1, DP.n_nod()); add(0.5, DP.n_fwd()); add(0.5, DP.n_back());
    add(1, DP.n_down()); add(1, DP.n_rise()); for (let k = 1; k <= 4; k++) add(0.5, DP.n_slide(k));
    add(2, { ...DP.n_tuck(), spin: true }); add(1, DP.n_wait()); add(1, DP.n_tutA()); add(1, DP.n_tutB());
    for (let k = 0; k < 4; k++) add(0.5, k % 2 ? DP.n_tutA() : DP.n_tutB());
    add(0.5, DP.n_huhu()); add(0.5, DP.n_ready()); add(1, DP.n_jump()); add(0.5, DP.n_land()); add(0.5, DP.n_wait());
    add(2, DP.n_sig()); add(1.2, DP.rest());
    return S;
  } },
  wiggle: { name: '흔들흔들', build() {
    const B = 0.45, S = [];
    for (let r = 0; r < 2; r++) { for (let k = 0; k < 4; k++) S.push([B, DP.w_side(k % 2 ? 1 : -1)]); S.push([B / 2, DP.w_clap()]); S.push([B / 2, DP.hop()]); S.push([B / 2, DP.w_clap()]); S.push([B / 2, DP.rest()]); }
    S.push([B, { ...DP.hop(), spin: true }]); S.push([B, DP.rest()]);
    return S;
  } },
};

/* ---------- 캐릭터 ---------- */
export class Cat {
  constructor(kind = 'yellow') {
    this.kind = kind;
    this.root = new THREE.Group();          // 바닥 위치·방향
    this.root.userData.cat = this;
    this.lean = new THREE.Group(); this.lean.position.y = 0.3; this.root.add(this.lean);   // 숙이기·기울기 (엉덩이 기준)
    this.inner = new THREE.Group(); this.inner.position.y = -0.3; this.lean.add(this.inner);
    this.bodyMat = makeMaterial(kind, { decal: true });
    this.body = new THREE.Mesh(new THREE.BufferGeometry(), this.bodyMat);
    this.inner.add(this.body);
    loadBodyGeometry(kind).then(g => { this.body.geometry = g; });
    // 팔: 어깨에서 회전
    this.arms = [1, -1].map(s => {
      const pivot = new THREE.Group(); pivot.position.set(0.36 * s, 0.80, 0.06);
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), makeMaterial(kind, { marks: CAT_KINDS[kind].armMarks, side: s, paw: true }));
      m.scale.set(0.25, 0.215, 0.2); m.position.set(0.18 * s, -0.03, 0);
      pivot.add(m); this.inner.add(pivot); return pivot;
    });
    // 발: 엉덩이에서 회전 (몸이 숙여도 바닥에 붙어 있게 root에 붙임)
    this.feet = [[-0.064, 0.11, 0.16], [0.174, 0.11, 0.16]].map(([x, y, z]) => {
      const pivot = new THREE.Group(); pivot.position.set(x, 0.30, z - 0.04);
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 16), makeMaterial(kind));
      m.scale.set(0.11, 0.11, 0.13); m.position.set(0, y - 0.30, 0.04);
      pivot.add(m); this.root.add(pivot); return pivot;
    });
    // 바닥 그림자
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.62, 32), shadowMat());
    sh.rotation.x = -Math.PI / 2; sh.position.set(0.04, 0.005, 0.02); sh.scale.set(1, 0.85, 1); sh.renderOrder = -1;
    this.shadow = sh; this.root.add(sh);
    // 악세사리 자리
    this.anchors = {};
    for (const [slot, a] of Object.entries(SLOT_ANCHOR)) { const g = new THREE.Group(); g.position.set(...a.p); g.rotation.set(...a.r); this.inner.add(g); this.anchors[slot] = g; }
    this.equipped = {};
    // 공부 소품
    this.bag = buildBackpack(); this.bag.visible = false; this.straps = new THREE.Group(); this.straps.add(buildStrapsFor('pack', '#2a2a30')); this.straps.visible = false;
    this.hasBag = false; this.inner.add(this.bag, this.straps); this.bagOnBack(); this.straps.visible = false;
    this.book = buildBook([0x7fb3e8, 0xffa38a, 0x9ed6a4, 0xc8a8ff][Math.floor(Math.random() * 4)]); this.book.visible = false; this.root.add(this.book); setBookOpen(this.book, 0);
    this.pencil = buildPencil(); this.pencil.visible = false; this.inner.add(this.pencil);
    this.lead = buildLead(); this.lead.visible = false; this.inner.add(this.lead);
    this.leadCase = buildLeadCase(); this.leadCase.visible = false; this.inner.add(this.leadCase);
    this.eraser = buildEraser(); this.eraser.visible = false; this.inner.add(this.eraser);
    this.crumbs = buildCrumbs(); this.root.add(this.crumbs);
    this.propsOut = false; this.fx = null; this.extraProps = [];
    this.ipod = null; this.buds = null; this.cables = null; this.earOn = false;
    // 동작 상태
    this.mode = 'idle'; this.t = Math.random() * 10; this.seatY = 0; this.walkPhase = 0;
    this.jumpT = -1; this.waveT = 0; this.seq = null; this.act = null; this.nextAct = 12 + Math.random() * 10; this.nextSip = 8 + Math.random() * 8; this.cup = null;
    this.target = null; this.speed = 1.6; this.onArrive = null;
    this.highlight = 0; this.deskY = 0.72; this.spinY = 0;
    this.sm = { lean: new THREE.Euler(), y: 0.3, sq: 0 };   // 부드럽게 따라가는 값
  }
  equip(list = []) {
    for (const g of Object.values(this.anchors)) g.clear();
    for (const o of this._wear || []) o.parent && o.parent.remove(o);
    this._wear = []; this.equipped = {}; this.longBack = [];
    const ids = list.filter(Boolean);
    // 새 상점 아이템: 자리마다 하나
    const slotTaken = {}, newIds = [];
    for (const id of ids) { if (ACCESSORIES[id]) continue; const it = ITEM[id]; if (!it) continue; const sl = SLOT_OF(it); if (slotTaken[sl]) continue; slotTaken[sl] = id; newIds.push(id); }
    if (newIds.some(hidesHair)) { const hi = newIds.findIndex(id => ITEM[id].type === 'hair'); if (hi >= 0) newIds.splice(hi, 1); }
    const hair = newIds.find(id => ITEM[id].type === 'hair');
    const topWear = newIds.some(id => SLOT_OF(ITEM[id]) === 'outfit' && !hidesHair(id));   // 옷을 입었으면 목도리·방울 등을 옷 두께만큼 바깥으로
    const ctx = { hair: !!hair, hairId: hair, outfit: topWear };
    if (this.anchors.neck) this.anchors.neck.scale.set(topWear ? 1.09 : 1, 1, topWear ? 1.1 : 1);
    for (const id of newIds) {
      const it = ITEM[id];
      if (it.type === 'bag') { this.setBagLook(it.look); continue; }
      if (it.type === 'key') { this.setKeyring(it.look); continue; }
      if (it.type === 'pen') { this.setPen(it.look); this._penSet = true; this.equipped.pen = id; continue; }
      if (it.type === 'book') { this.setBook(it.look); this._bookSet = true; this.equipped.book = id; continue; }
      if (it.type === 'ear') { this.setEarLook(it.look); this.equipped.ear = id; continue; }
      if (it.type === 'sleeve') { this.sleeveLook = it.look; continue; }
      if (it.type === 'fig') { this.figLook = it.look; continue; }
      if (it.type === 'bg') continue;
      for (const part of buildWearParts(id, ctx)) {
        const par = part.to === 'inner' ? this.inner : part.to.startsWith('arm') ? this.arms[+part.to[3]] : part.to.startsWith('foot') ? this.feet[+part.to[4]] : this.inner;
        par.add(part.obj); this._wear.push(part.obj);
        part.obj.traverse(o => { if (o.userData.longBack) this.longBack.push(o); });
      }
      this.equipped[SLOT_OF(it)] = id;
    }
    if (!newIds.some(id => ITEM[id].type === 'bag')) this.setBagLook(null);
    if (!newIds.some(id => ITEM[id].type === 'pen') && this._penSet) { this.setPen(null); this._penSet = false; }
    if (!newIds.some(id => ITEM[id].type === 'book') && this._bookSet) { this.setBook(null); this._bookSet = false; }
    if (!newIds.some(id => ITEM[id].type === 'ear')) this.setEarLook(null);
    if (!newIds.some(id => ITEM[id].type === 'sleeve')) this.sleeveLook = null;
    if (!newIds.some(id => ITEM[id].type === 'fig')) this.figLook = null;
    if (!newIds.some(id => ITEM[id].type === 'key')) this.setKeyring(null);
    for (const id of ids) {
      const A = ACCESSORIES[id]; if (!A) continue;
      if (this.equipped[A.slot] || (A.slot === 'head' && (slotTaken.hat || slotTaken.hair)) || (A.slot === 'face' && slotTaken.face) || (A.slot === 'neck' && slotTaken.neck) || (A.slot === 'ear' && slotTaken.pin)) continue;
      const obj = A.build(); this.anchors[A.slot].add(obj); this.equipped[A.slot] = id;
    }
    if (this.highlight) this.setHighlight(this.highlight);
    this._fitHair();
  }
  // 가방 모양 바꾸기 (null = 기본 검정 백팩)
  setBagLook(look) {
    const key = look ? JSON.stringify(look) : 'basic'; if (this._bagKey === key) return; this._bagKey = key;
    const onBack = this.bag.parent === this.inner;
    this.bag.clear(); const mdl = look ? buildBagModel(look) : buildBackpack(); this.bag.add(mdl); this.bagBack = mdl.userData.back || { p: [0, 0.6, -0.5], r: [-0.08, 0, 0] };
    this.straps.clear(); const st = buildStrapsFor(look ? mdl.userData.straps : 'pack', look ? mdl.userData.color : '#2a2a30'); this.straps.add(st);
    if (this._key) { this.bag.add(this._key); this._placeKey(); }
    if (onBack) this.bagOnBack();
  }
  setKeyring(look) {
    if (this._key) { this._key.parent && this._key.parent.remove(this._key); this._key = null; }
    if (!look) return; const k = buildKeyring(look); k.scale.setScalar(1.4); this._key = k; this.bag.add(k); this._placeKey();
  }
  // 키링: 가방 바깥쪽 면 위쪽에 걸고, 장식 앞면이 바깥(보는 사람)을 보게
  _placeKey() {
    const k = this._key, mdl = this.bag.children.find(c => c !== k); if (!k || !mdl) return;
    const par = mdl.parent; par.remove(mdl); mdl.updateMatrixWorld(true); const bx = new THREE.Box3().setFromObject(mdl); par.add(mdl);   // 가방 기준 좌표로 크기 재기
    const side = mdl.userData.straps === 'cross';   // 크로스백은 바깥쪽이 +z
    k.position.set((bx.max.x + bx.min.x) / 2 - (bx.max.x - bx.min.x) * 0.2, bx.max.y - 0.05, side ? bx.max.z + 0.03 : bx.min.z - 0.03);
    k.rotation.set(0, side ? 0 : Math.PI, 0);
  }
  // 긴 머리: 가방을 메면 가방 위로 내려오게
  _fitHair() { for (const o of this.longBack || []) { const on = this.hasBag && this.bag.parent === this.inner && this.bag.visible; o.scale.set(1, 1, 1); o.position.set(0, 0, 0); if (on) { const k = 0.36; o.scale.set(1, k, 1); o.position.set(0, 1.3 * (1 - k), -0.04); } } }
  // 이어폰 모양 (색 · 무선 · 넥밴드 · 헤드폰)
  setEarLook(look) {
    this.earLook = look;
    if (this.buds) this.buds.forEach(b => b.children[0].material.color.set(look ? look.c : 0xfafafa));
    if (this.cables) this.cables.forEach(l => l.material.color.set(look ? look.c : 0xf2f3f5));
    if (this.headset) { this.headset.parent && this.headset.parent.remove(this.headset); this.headset = null; }
    if (look && (look.head || look.neck)) { this.headset = buildEarModel(look); this.headset.visible = false; this.root.add(this.headset); }
  }
  // 공부방 소품 바꾸기
  setPen(look) { const old = this.pencil; const n = look ? buildPenModel(look) : buildPencil(); n.visible = old.visible; n.position.copy(old.position); n.quaternion.copy(old.quaternion); n.scale.copy(old.scale); old.parent.add(n); old.parent.remove(old); this.pencil = n; }
  setBook(look) { const cover = this.book.userData.coverMat || (this.book.userData.coverMat = this.book.children[0].children[0].material); if (look) { cover.map = bookCoverTex(look); cover.color.set('#ffffff'); } else { cover.map = null; } cover.needsUpdate = true; }
  setHighlight(v) { this.highlight = v; this.root.traverse(o => { if (o.material && o.material.uniforms && o.material.uniforms.uHighlight) o.material.uniforms.uHighlight.value = v; }); }
  // 백팩 메기 (공부방에 들어오면 켬)
  setBackpack(on) { this.hasBag = on; this.bag.visible = on; this.straps.visible = on && this.bag.parent === this.inner; this._fitHair && this._fitHair(); }
  bagOnBack() { this.inner.add(this.bag); const B = this.bagBack || { p: [0, 0.6, -0.5], r: [-0.08, 0, 0] }; this.bag.position.set(...B.p); this.bag.rotation.set(...B.r); this.bag.scale.setScalar(1); this.straps.visible = this.hasBag; this._fitHair && this._fitHair(); }
  bagOnFloor() { this.root.add(this.bag); this.bag.position.set(-0.98, 0.34 + (this.floorY || 0) / (this.scale || 1), 0.22); this.bag.rotation.set(0, 0.6, -0.04); this.bag.scale.setScalar(0.92); this.straps.visible = false; this._fitHair(); }
  // 스터디카페: 가방에서 아이팟 · 이어폰도 꺼냄
  setGear(on) {
    if (on && !this.ipod) {
      this.ipod = buildIpod(); this.ipod.visible = false; this.root.add(this.ipod);
      this.buds = [buildBud(), buildBud()]; this.buds.forEach(b => { b.visible = false; this.root.add(b); });
      const lm = new THREE.MeshLambertMaterial({ color: 0xf2f3f5 }); this.cables = [0, 1].map(() => { const l = new THREE.Mesh(new THREE.BufferGeometry(), lm); l.visible = false; l.frustumCulled = false; this.root.add(l); return l; });
      this.extraProps = [this.ipod, ...this.buds, ...this.cables];
      if (this.earLook) this.setEarLook(this.earLook);
    }
  }
  // 이어폰 끼기/빼기 (노래 들을 때만 귀에)
  earphones(on) { if (!this.ipod) return; if (!this.propsOut || this.act) { this._earWant = on; return; } if (on === this.earOn) return; this._run(on ? 'earIn' : 'earOut', 1.0); }
  walkTo(x, z, onArrive) { if (this.propsOut) return this._packThen(() => this.walkTo(x, z, onArrive)); this.path = []; this.target = new THREE.Vector2(x, z); this.mode = 'walk'; this.seq = null; this.onArrive = onArrive || null; }
  followPath(pts, onArrive) {
    if (this.propsOut) return this._packThen(() => this.followPath(pts, onArrive));
    if (!pts.length) { onArrive && onArrive(); return; }
    this.path = pts.slice(1).map(p => new THREE.Vector2(p[0], p[1])); this.target = new THREE.Vector2(pts[0][0], pts[0][1]); this.mode = 'walk'; this.seq = null; this.onArrive = onArrive || null;
  }
  setScale(s) { this.scale = s; this.root.scale.setScalar(s); this.speed = 1.6 * s * 2.6; }
  // 앉기: seat {x,z,y(앉는 높이),yaw, desk(책상 윗면 높이, 월드), props(책·필기구 꺼낼지), study}
  sit(seat) {
    this.target = null; this.seq = null; this.mode = seat.study ? 'study' : 'sit'; this.seatY = seat.y || 0; this.floorY = seat.groundY || 0;
    this.root.position.set(seat.x, 0, seat.z); this.root.rotation.y = seat.yaw || 0;
    const s = this.scale || 1;
    this.deskLocal = seat.desk != null ? seat.desk / s : null;     // root 기준 책상 높이
    if (this.deskLocal != null && seat.props !== false) {
      this.book.position.set(-0.1, this.deskLocal + 0.02, 0.84); this.book.rotation.set(0, 0.22, 0); this.book.scale.setScalar(1.7); this.root.add(this.book);
      if (this.hasBag) { this.bagOnFloor(); this._run('unpack', 3.6); }
      else { this.book.visible = true; setBookOpen(this.book, 1); this.pencil.visible = true; this.propsOut = true; }
    }
  }
  // 일어나기: 꺼낸 물건을 가방에 넣고 메기 → cb
  stand(cb) {
    // 가방 정리가 끝날 때까지는 의자 높이 그대로 (2층에서 1층으로 순간이동하던 버그)
    const bagDown = this.hasBag && this.bag.parent !== this.inner, unpacking = this.act && this.act.name === 'unpack';
    if (this.propsOut || unpacking || bagDown) { this.mode = 'sit'; this.earOn = false; if (unpacking) this.act = null; return this._packThen(() => { this.seatY = 0; this.floorY = 0; this.mode = 'idle'; cb && cb(); }); }
    this.seatY = 0; this.floorY = 0; this.mode = 'idle'; cb && cb();
  }
  _packThen(cb) { if (this.act && this.act.name === 'pack') { this.act.cb = cb; return; } if (this.hasBag) this._run('pack', 1.9, cb); else { this.book.visible = false; this.pencil.visible = false; this.propsOut = false; cb && cb(); } }
  _run(name, dur, cb) { if (this.book && this.book.userData.page) this.book.userData.page.visible = false; if (this.act && this.act.name === 'erase') { this.crumbs.visible = false; this.crumbs.children.forEach(m => { m.position.set(0, 0, 0); m.userData.v.set(0, 0, 0); }); } this.act = { name, t: 0, dur, cb }; }
  jump() { if (this.jumpT < 0 && this.mode !== 'sit' && this.mode !== 'study') this.jumpT = 0; }
  // 춤: 한 세트 추고 원래 자세로 (onDone 호출)
  startDance(name, onDone) {
    const D = DANCES[name]; if (!D || this.mode === 'sit' || this.mode === 'study') return false;
    this.target = null; this.mode = 'dance';
    const steps = D.build(); let at = 0; for (const s of steps) { s.at = at; at += s[0]; }
    this.seq = { steps, t: 0, total: at, onDone, idx: -1 }; this.spinY = 0; return at;
  }
  stopDance() { if (this.seq) { this.seq = null; this.mode = 'idle'; this.spinY = 0; } }
  wave(sec = 1.5) { this.waveT = sec; }
  // 보관함 미리보기: 소품을 왼쪽 앞발로 들어 올려 보여 주기 (null 이면 내려놓음)
  holdProp(obj, scale = 1) {
    if (this._held) { this._held.parent && this._held.parent.remove(this._held); this._held = null; }
    if (!obj) return; const holder = new THREE.Group(); holder.add(obj); obj.scale.multiplyScalar(scale);
    holder.position.set(0, 0.62, 0.66); this.inner.add(holder); this._held = holder;   // 배 앞에서 두 앞발로 받쳐 들기
  }

  // 팔/다리 목표
  _armTo(j, P) { _v.copy(P).sub(SHOULDER[j]).normalize(); return _q.clone().setFromUnitVectors(ARM_BASE[j], _v); }
  _footTo(j, P) { _v.copy(P).sub(HIP[j]); _v.y -= 0; _v.normalize(); return _q.clone().setFromUnitVectors(FOOT_BASE, _v); }
  _armEuler(j, up, fwd, tw = 0) { _e.set(-fwd, tw, j ? -up : up); return new THREE.Quaternion().setFromEuler(_e); }
  pawTip(j, out = new THREE.Vector3()) { return out.set(j ? -1 : 1, -0.17, 0).normalize().applyQuaternion(this.arms[j].quaternion).multiplyScalar(ARM_LEN).add(SHOULDER[j]); }

  update(dt) {
    this.t += dt;
    const t = this.t, A = this.arms, F = this.feet;
    // 목표 자세 (기본값: 서 있기)
    let qa = [this._armEuler(0, 0.05 + 0.03 * Math.sin(t * 1.3), 0), this._armEuler(1, 0.05 + 0.03 * Math.sin(t * 1.3 + 1), 0)];
    let qf = [new THREE.Quaternion(), new THREE.Quaternion()], fy = [0, 0];
    let bob = 0.008 * Math.sin(t * 2.2), leanX = 0, leanZ = 0, yaw = 0, rootY = 0, sq = 0, rate = 12;
    let deskBL = 0.72; // 몸 기준 책상 높이
    const sitting = this.mode === 'sit' || this.mode === 'study';
    if (sitting) { rootY = this.seatY / (this.scale || 1) - 0.22; if (this.deskLocal != null) deskBL = this.deskLocal - rootY; }
    this.writing = false; let sipState = null;
    let pencilPose = null, leadPose = null, casePose = null, bookOpen = null, fo = [0, 0], so = [0, 0];

    if (this.mode === 'walk' && this.target) {
      const p = this.root.position, dx = this.target.x - p.x, dz = this.target.y - p.z, d = Math.hypot(dx, dz);
      if (d < 0.05) { if (this.path && this.path.length) { this.target = this.path.shift(); } else { this.target = null; this.mode = 'idle'; const cb = this.onArrive; this.onArrive = null; cb && cb(); } }
      else {
        const step = Math.min(d, this.speed * dt);
        p.x += dx / d * step; p.z += dz / d * step;
        const want = Math.atan2(dx, dz); let diff = want - this.root.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        this.root.rotation.y += diff * Math.min(1, dt * 10);
        this.walkPhase += dt * 11;
        const s = Math.sin(this.walkPhase);
        qf = [new THREE.Quaternion().setFromEuler(_e.set(-s * 0.55, 0, 0)), new THREE.Quaternion().setFromEuler(_e.set(s * 0.55, 0, 0))];
        fy = [Math.max(0, s) * 0.05, Math.max(0, -s) * 0.05];
        bob = Math.abs(s) * 0.04; leanZ = 0.05 * s; leanX = 0.06;
        // 팔 휘젓기: 오른발이 나가면 왼팔이, 왼발이 나가면 오른팔이 앞으로 (어깨를 축으로 앞뒤로만 돌아서 몸에서 안 떨어짐)
        qa = [this._armEuler(0, 0.14 + 0.04 * Math.abs(s), 0, -s * 0.75), this._armEuler(1, 0.14 + 0.04 * Math.abs(s), 0, -s * 0.75)]; rate = 20;
      }
    }
    if (sitting) {
      const fq = new THREE.Quaternion().setFromEuler(_e.set(-1.0, 0, 0)); qf = [fq, fq.clone()];   // 발: 몸통 아래 앞쪽으로
      leanX = -0.04; bob = 0.006 * Math.sin(t * 2);
      qa = [this._armEuler(0, 0.0, 0.55), this._armEuler(1, 0.0, 0.55)];
      if (this.propsOut) { // 책상에 손 올리고 쉬기
        qa = [this._armTo(0, V3(0.22, deskBL + 0.04, 0.5)), this._armTo(1, V3(-0.3, deskBL + 0.05, 0.52))];
        pencilPose = { at: 'paw', up: V3(0.5, 0.75, -0.3) }; leanX = 0.05;
      }
      if (this.mode === 'study' && this.propsOut && !this.act) {
        // 필기: 오른손이 책 오른쪽 페이지 위에서 사각사각 (줄 따라 오른쪽으로 갔다가 다음 줄로)
        // 펜촉이 왼쪽 페이지 줄을 따라 글씨를 씀 (단어 사이엔 살짝 들었다 놓음)
        // 슥슥: 한 줄에 약 4.5초, 글자 획은 천천히 위아래로, 단어 사이엔 살짝 들어 옮김
        const sp = 0.22, line = (t * sp) % 1, row = Math.floor(t * sp) % 4, word = (line * 4) % 1;
        const lift = word > 0.84 ? 0.014 * Math.sin((word - 0.84) / 0.16 * Math.PI) : 0;
        const nibB = V3(-0.04 - line * 0.2 + 0.008 * Math.sin(t * 13), 0.052 + lift, -0.1 + row * 0.06 + 0.007 * Math.sin(t * 9.5));
        this.book.updateWorldMatrix(true, false); this.inner.updateWorldMatrix(true, false);
        const nib = this.inner.worldToLocal(this.book.localToWorld(nibB));
        qa = [this._armTo(0, V3(0.2, deskBL + 0.03, 0.52)), this._armTo(1, nib.clone().add(V3(0.0, 0.2, -0.04)))];   // 손이 펜촉 바로 위에서 움직임 → 펜이 서 있음
        pencilPose = { at: 'paw', nib };
        leanX = 0.24 + 0.015 * Math.sin(t * 0.6); leanZ = 0.06 + 0.02 * Math.sin(t * 0.4);
        this.nextAct -= dt;
        this.writing = true;
        if (this.cup) { this.nextSip -= dt; if (this.nextSip <= 0) { this.nextSip = 35 + Math.random() * 30; this.writing = false; this._run('sip', 4.2); } }
        if (!this.act && this.nextAct <= 0) {   // 가끔만: 고민 > 책장 넘기기 > 지우개
          const r = Math.random(), n = r < 0.55 ? 'think' : r < 0.8 ? 'flip' : 'erase';
          this._run(n, { erase: 3.2, think: 2.2, flip: 1.4 }[n]); this.nextAct = 18 + Math.random() * 22; }
      } else if (this.mode === 'study' && !this.propsOut && !this.act) {
        const w = Math.sin(t * 7) * 0.08; qa = [this._armEuler(0, 0.15, 1.05 + w), this._armEuler(1, 0.15, 1.0)]; leanX = 0.16;
      }
    }
    // 진행 중인 동작 (꺼내기·넣기·샤프심·지우개 …)
    let eraserPose = null;
    if (this.act) {
      const a = this.act; a.t += dt; const k = a.t, D = deskBL;
      const bagP = V3(-0.62, 0.22, 0.25), deskP = V3(-0.12, D + 0.1, 0.55), showP = V3(-0.5, 1.18, 0.6);
      if (a.name === 'unpack') {          // 몸 기울여 가방 → 책 꺼내 들어 보이기 → 책상에 펼치기 → 샤프 꺼내기
        leanZ = k < 0.7 || (k > 2.3 && k < 2.9) ? 0.2 : 0.04; leanX = 0.08;
        if (k < 0.55) qa[1] = this._armTo(1, bagP);
        else if (k < 0.75) { qa[1] = this._armTo(1, bagP); if (!a.zip) { a.zip = 1; this.fx && this.fx('zip'); } }
        else if (k < 1.35) { qa[1] = this._armTo(1, bagP.clone().lerp(showP, ease((k - 0.75) / 0.6))); a.carry = 1; }
        else if (k < 1.85) { qa[1] = this._armTo(1, showP); qa[0] = this._armTo(0, V3(0.1, 1.15, 0.6)); a.carry = 1; }
        else if (k < 2.25) { qa[1] = this._armTo(1, showP.clone().lerp(deskP, ease((k - 1.85) / 0.4))); a.carry = 1; }
        else if (k < 2.5) { a.carry = 0; qa[1] = this._armTo(1, deskP); qa[0] = this._armTo(0, V3(0.15, D + 0.08, 0.55)); bookOpen = ease((k - 2.25) / 0.25); }
        else if (k < 2.9) { qa[1] = this._armTo(1, bagP); bookOpen = 1; }
        else { const u = ease((k - 2.9) / 0.6); qa[1] = this._armTo(1, bagP.clone().lerp(V3(-0.32, D + 0.08, 0.55), u)); pencilPose = { at: 'paw', up: V3(0.35, 0.8, -0.45) }; bookOpen = 1; }
        this.book.visible = k > 0.75;
        if (a.carry) { this.book.visible = true; bookOpen = 0; const tip = this.pawTip(1, new THREE.Vector3()); this.inner.localToWorld(tip); this.root.worldToLocal(tip); this.book.position.set(tip.x + 0.05, tip.y - 0.02, tip.z + 0.08); this.book.rotation.set(-0.5, 0.4, 0.3); }
        else if (k >= 2.25 && !a.placed) { a.placed = 1; this.book.position.set(-0.1, this.deskLocal + 0.02, 0.84); this.book.rotation.set(0, 0.22, 0); }
        if (k >= a.dur) { this.propsOut = true; this.act = null; this.extraProps.forEach(p => p.visible = true); a.cb && a.cb(); if (this._earWant) { const w = this._earWant; this._earWant = null; this.earphones(w); } }
      } else if (a.name === 'pack') {
        bookOpen = 1 - ease(k / 0.4);
        if (k < 0.5) { qa[1] = this._armTo(1, V3(-0.32, D + 0.08, 0.55)); pencilPose = { at: 'paw', up: V3(0.35, 0.8, -0.45) }; }
        else if (k < 1.2) { qa[1] = this._armTo(1, deskP.clone().lerp(bagP, ease((k - 0.5) / 0.7))); leanZ = 0.2; this.book.visible = k < 1.05; this.pencil.visible = false; this.extraProps.forEach(p => p.visible = false); }
        else { this.book.visible = false; qa[1] = this._armTo(1, bagP); leanZ = 0.2 * (1 - ease((k - 1.2) / 0.6)); }
        if (k >= a.dur) { this.propsOut = false; this.book.visible = false; this.pencil.visible = false; this.extraProps.forEach(p => p.visible = false); if (this.hasBag) this.bagOnBack(); this.setBackpack(this.hasBag); this.act = null; const cb = a.cb; cb && cb(); }
      } else if (a.name === 'lead') {      // 샤프심: 샤프를 비스듬히 들고 왼손으로 심을 꽂은 뒤 딸깍딸깍
        const hold = V3(-0.56, D + 0.36, 0.5);
        qa[1] = this._armTo(1, hold); pencilPose = { at: 'paw', up: V3(-0.15, 1, 0.12), big: 1 };
        leanX = 0.1; leanZ = 0.08;
        a.top = a.top || new THREE.Vector3();
        if (k < 0.5) qa[0] = this._armTo(0, V3(0.45, D + 0.2, 0.35));
        else if (k < 1.1) { qa[0] = this._armTo(0, V3(0.5, D + 0.45, 0.5)); casePose = { pos: this.pawTip(0).add(V3(0.04, 0.08, 0.1)) }; }
        else if (k < 2.3) { const u = ease((k - 1.1) / 1.2), ax = V3(0, 1, 0).applyQuaternion(this.pencil.quaternion); const lp = a.top.clone().addScaledVector(ax, 0.2 - u * 0.19); qa[0] = this._armTo(0, lp.clone().add(V3(0.1, 0.12, 0.04))); leadPose = { pos: lp, vis: u < 0.97, q: this.pencil.quaternion }; }
        else if (k < 3.5) { const c = Math.max(0, Math.sin((k - 2.3) * Math.PI * 3)); qa[0] = this._armTo(0, a.top.clone().add(V3(0.05, 0.02 - c * 0.04, 0))); this.pencil.userData.cap.position.y = 0.22 - c * 0.03; if (c > 0.9 && !a['c' + Math.floor((k - 2.3) * 3)]) { a['c' + Math.floor((k - 2.3) * 3)] = 1; a.pulse = 0.12; this.fx && this.fx('click'); } }
        else qa[0] = this._armTo(0, V3(0.2, D + 0.03, 0.52));
        if (k >= a.dur) { this.act = null; this.pencil.userData.cap.position.y = 0.22; }
      } else if (a.name === 'erase') {     // 지우개: 꺼내서 쓱쓱 → 가루 → 후~ 불기
        qa[0] = this._armTo(0, V3(0.22, D + 0.04, 0.52)); leanX = 0.12; leanZ = 0.12;
        if (k < 0.4) { qa[1] = this._armTo(1, V3(-0.45, D + 0.2, 0.45)); eraserPose = 1; pencilPose = null; }
        else if (k < 2.2) { const rub = Math.sin((k - 0.4) * 25) * 0.08; qa[1] = this._armTo(1, V3(-0.44 + rub, D + 0.09, 0.72)); eraserPose = 1; this.crumbs.visible = true; if (!a.rub) this.fx && this.fx('erase'); a.rub = 1; }
        else if (k < 2.8) { qa[1] = this._armTo(1, V3(-0.4, D + 0.16, 0.46)); eraserPose = 1; leanX = 0.2; if (!a.blow) { a.blow = 1; this.fx && this.fx('blow'); a.fly = 1; } }
        else { qa[1] = this._armTo(1, V3(-0.32, D + 0.08, 0.55)); pencilPose = { at: 'paw', up: V3(0.35, 0.8, -0.45) }; }
        // 지우개 가루
        const cr = this.crumbs; cr.position.set(-0.5, this.deskLocal + 0.05, 0.95);
        cr.children.forEach((m, i) => { if (a.rub && !a.fly && m.position.lengthSq() < 1e-6) m.position.set((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.2);
          if (a.fly) { m.userData.v.lengthSq() < 1e-6 && m.userData.v.set((Math.random() - 0.3) * 1.2, 0.6 + Math.random(), 0.6 + Math.random() * 0.8); m.userData.v.y -= dt * 4; m.position.addScaledVector(m.userData.v, dt); } });
        if (k >= a.dur) { this.act = null; this.crumbs.visible = false; this.crumbs.children.forEach(m => { m.position.set(0, 0, 0); m.userData.v.set(0, 0, 0); }); }
      } else if (a.name === 'sip') {       // 음료 한 모금: 컵 잡기 → 입으로 → 꼴깍 → 내려놓기
        const cupO = this.cup;
        if (!cupO) this.act = null;
        else {
          if (!a.rest) { a.rest = cupO.userData.home ? cupO.userData.home.clone() : cupO.position.clone(); this.inner.updateWorldMatrix(true, false); const l = a.rest.clone(); this.inner.worldToLocal(l); a.restB = l; a.j = l.x > 0 ? 0 : 1; }
          const j = a.j, o = 1 - j, holdB = V3(j ? -0.05 : 0.05, this.cup.userData.straw ? 0.74 : 0.8, 0.74);
          let u = 0, tilt = 0;   // u: 0=책상 위, 1=입 앞
          if (k < 0.7) u = 0;
          else if (k < 1.5) u = ease((k - 0.7) / 0.8);
          else if (k < 2.9) { u = 1; tilt = Math.min(1, (k - 1.5) / 0.4) * (k > 2.6 ? Math.max(0, (2.9 - k) / 0.3) : 1); leanX = -0.06; if (!a.g) { a.g = 1; this.fx && this.fx('sip'); } }
          else if (k < 3.7) u = 1 - ease((k - 2.9) / 0.8);
          const cb = a.restB.clone().lerp(holdB, u);
          const reach = k < 3.7 ? (k < 0.7 ? ease(k / 0.7) : 1) : 1 - ease((k - 3.7) / 0.5);
          qa[j] = this._armTo(j, SHOULDER[j].clone().lerp(cb.clone().add(V3(0, 0.18, 0)), Math.max(0.05, reach)).add(V3(0, 0, 0.01)));
          qa[o] = this._armTo(o, V3(o ? -0.3 : 0.22, D + 0.05, 0.52));
          pencilPose = { at: j === 1 ? 'paw0' : 'paw', up: V3(0.3, 0.8, -0.35) };
          const hold = k > 0.6 && k < 3.75 ? 1 : 0; a.cb = cb;
          sipState = { a, hold, tilt, j };
          if (k >= a.dur) { cupO.position.copy(a.rest); cupO.quaternion.identity(); this.act = null; this.onSip && this.onSip(); }
        }
      } else if (a.name === 'think') {     // 고민: 고개 갸웃, 샤프로 볼 톡톡
        const tap = Math.max(0, Math.sin(k * 9)) * 0.03;
        qa[1] = this._armTo(1, V3(-0.5, 0.9 + tap, 0.48)); qa[0] = this._armTo(0, V3(0.2, D + 0.03, 0.52));
        pencilPose = { at: 'paw', up: V3(-0.7, 0.6, 0.25) }; leanX = 0.02; leanZ = -0.26;
        if (!a.q) { a.q = 1; this.fx && this.fx('think'); }
        if (k >= a.dur) this.act = null;
      } else if (a.name === 'earIn' || a.name === 'earOut') {   // 이어폰 끼기 · 빼기
        const up = k < 0.5 ? ease(k / 0.5) : 1 - ease((k - 0.5) / 0.5);
        qa = [this._armTo(0, SHOULDER[0].clone().lerp(V3(0.42, 1.9, 0.25), up)), this._armTo(1, SHOULDER[1].clone().lerp(V3(-0.42, 1.9, 0.25), up))];
        leanX = 0.04; pencilPose = null;
        if (k >= 0.5 && !a.sw) { a.sw = 1; this.earOn = a.name === 'earIn'; this.fx && this.fx(this.earOn ? 'earIn' : 'earOut'); }
        if (k >= a.dur) this.act = null;
      } else if (a.name === 'flip') {      // 책장 넘기기
        if (!a.s) { a.s = 1; this.fx && this.fx('flip'); }
        const u = ease(k / a.dur); qa[0] = this._armTo(0, V3(0.25 - u * 0.5, D + 0.08 + Math.sin(u * Math.PI) * 0.14, 0.58));
        qa[1] = this._armTo(1, V3(-0.32, D + 0.06, 0.52)); pencilPose = { at: 'paw', up: V3(0.35, 0.8, -0.45) };
        this.book.userData.page.visible = true; this.book.userData.page.rotation.z = u * Math.PI;
        if (k >= a.dur) { this.act = null; this.book.userData.page.visible = false; }
      }
    }
    if (!this.act && this._earWant != null && this.propsOut) { const w = this._earWant; this._earWant = null; this.earphones(w); }
    // 춤
    if (this.mode === 'dance' && this.seq) {
      const q = this.seq; q.t += dt;
      if (q.t >= q.total) { this.seq = null; this.mode = 'idle'; this.spinY = 0; q.onDone && q.onDone(); }
      else {
        let i = q.steps.length - 1; while (i > 0 && q.steps[i].at > q.t) i--;
        const [dur, pose] = q.steps[i];
        qa = [this._armTo(0, pose.h[0]), this._armTo(1, pose.h[1])];
        qf = [this._footTo(0, pose.f[0]), this._footTo(1, pose.f[1])];
        fy = [Math.max(0, pose.f[0].y - 0.11) * 0.4, Math.max(0, pose.f[1].y - 0.11) * 0.4];
        leanZ = pose.roll * 2.2; leanX = pose.pitch * 1.5; yaw = pose.yaw * 1.5; bob = pose.y * 2.6; sq = pose.squash * 1.3; rate = 22;
        fo = [(pose.f[0].x - REST_F[0].x) * 0.7, (pose.f[1].x - REST_F[1].x) * 0.7];
        so = [Math.max(0, pose.h[0].y - 0.95) * 0.25, Math.max(0, pose.h[1].y - 0.95) * 0.25];
        if (pose.spin) this.spinY = ((q.t - q.steps[i].at) / dur) * Math.PI * 2; else this.spinY = 0;
        yaw += this.spinY;
      }
    }
    if (this._held && !sitting && this.mode !== 'walk') { qa[0] = this._armTo(0, V3(0.2, 0.72, 0.6)); qa[1] = this._armTo(1, V3(-0.2, 0.72, 0.6)); }   // 두 앞발로 들고 보여 주기
    // 후원 창 포즈: thanks(두 앞발 모으고 꾸벅) · shy(뒤통수 긁적이며 고개 갸웃)
    if (this.pose === 'thanks' && !sitting) { const bow = Math.max(0, Math.sin(t * 2.4)); qa = [this._armTo(0, V3(0.07, 0.98 - bow * 0.05, 0.56)), this._armTo(1, V3(-0.07, 0.98 - bow * 0.05, 0.56))]; leanX = 0.06 + bow * 0.16; }
    if (this.pose === 'shy' && !sitting) { const sc = Math.sin(t * 9) * 0.04; qa[1] = this._armTo(1, V3(-0.42 + sc, 1.62, -0.05)); qa[0] = this._armEuler(0, 0.0, 0.1); leanZ = -0.1 + Math.sin(t * 1.5) * 0.03; leanX = 0.04; }
    if (this.waveT > 0) { this.waveT -= dt; qa[0] = this._armEuler(0, 0.55 + 0.25 * Math.sin(t * 14), 0.85); }
    // 말리기: fuss = 제자리에서 발 쿵쿵 + 앞발 휘적휘적 + 안절부절 / stomp = 씩씩대며 걷기
    if (this.pose === 'fuss' && !sitting) { const a1 = Math.sin(t * 11), a2 = Math.sin(t * 11 + 2.2);
      qa = [this._armEuler(0, 0.35 + 0.35 * Math.abs(a1), 1.0 + 0.45 * a1), this._armEuler(1, 0.35 + 0.35 * Math.abs(a2), 1.0 + 0.45 * a2)];
      rootY += Math.abs(Math.sin(t * 8.5)) * 0.13; leanZ = Math.sin(t * 5) * 0.1; leanX = 0.08; yaw += Math.sin(t * 3.3) * 0.22; }
    if (this.pose === 'stomp' && this.mode === 'walk') { rootY += Math.abs(Math.sin(t * 9)) * 0.1; leanX = 0.12; qa = [this._armEuler(0, 0.25, 0.35 + 0.35 * Math.sin(t * 9)), this._armEuler(1, 0.25, 0.35 - 0.35 * Math.sin(t * 9))]; }
    // 점프
    if (this.jumpT >= 0) {
      this.jumpT += dt; const j = this.jumpT / 0.55;
      if (j >= 1) this.jumpT = -1; else { rootY += Math.sin(j * Math.PI) * 0.45; qa = [this._armEuler(0, 0.6, 0.2), this._armEuler(1, 0.6, 0.2)]; }
      sq = j < 0.12 ? 0.06 : 0;
    }
    // 적용 (부드럽게 따라가기)
    const kk = 1 - Math.exp(-dt * rate);
    A[0].quaternion.slerp(qa[0], kk); A[1].quaternion.slerp(qa[1], kk);
    if (this._held) this._held.rotation.y = Math.sin(t * 1.2) * 0.25;   // 살짝 돌려 가며 보여 주기
    if (sitting) { F[0].quaternion.copy(qf[0]); F[1].quaternion.copy(qf[1]); } else { F[0].quaternion.slerp(qf[0], kk); F[1].quaternion.slerp(qf[1], kk); }
    const sm = this.sm, ks = 1 - Math.exp(-dt * (sitting && !this.act ? 8 : rate));
    sm.lean.x = mix(sm.lean.x, leanX, ks); sm.lean.z = mix(sm.lean.z, leanZ, ks);
    sm.y = this.mode === 'dance' || this.jumpT >= 0 || sitting ? 0.3 + bob + rootY : mix(sm.y, 0.3 + bob + rootY, ks);
    sm.sq = mix(sm.sq, sq, ks);
    this.lean.position.y = sm.y;
    this.lean.rotation.set(sm.lean.x, yaw, sm.lean.z);
    this.inner.scale.set(1 + sm.sq * 0.5, 1 - sm.sq, 1 + sm.sq * 0.5);
    const kf = 1 - Math.exp(-dt * 18);
    F[0].position.x = mix(F[0].position.x, HIP[0].x + fo[0], kf); F[1].position.x = mix(F[1].position.x, HIP[1].x + fo[1], kf);
    A[0].position.y = mix(A[0].position.y, 0.80 + so[0], kf); A[1].position.y = mix(A[1].position.y, 0.80 + so[1], kf);
    // 발은 항상 몸통에 붙어 있게: 몸이 뜨면 같이 뜨고(점프·춤·걸음), 앉으면 몸 아래 앞쪽에
    const fBase = sitting ? sm.y - 0.05 : Math.max(0.30, sm.y);
    F[0].position.y = fBase + fy[0]; F[1].position.y = fBase + fy[1];
    F[0].position.z = F[1].position.z = mix(F[0].position.z, sitting ? 0.26 : 0.12, kf);
    this.shadow.material.opacity = 0.22 * (1 - Math.min(0.7, Math.max(0, this.jumpT >= 0 ? rootY : this.mode === 'dance' ? bob : 0) * 1.5));
    // 소품 위치
    if (bookOpen != null) setBookOpen(this.book, bookOpen);
    if (pencilPose && (this.propsOut || this.act) && !eraserPose) {
      this.pencil.visible = true;
      const j = pencilPose.at === 'paw0' ? 0 : 1, tip = this.pawTip(j, _v);
      if (pencilPose.nib) {   // 펜촉(-0.195)이 종이에 닿고, 몸통이 손 쪽으로 가게
        const dir = tip.clone().add(V3(0, 0, 0.03)).sub(pencilPose.nib); if (dir.y < 0.05) dir.y = 0.05; dir.normalize();
        this.pencil.quaternion.setFromUnitVectors(V3(0, 1, 0), dir);
        this.pencil.position.copy(pencilPose.nib).addScaledVector(dir, 0.195 * 1.6);
      } else {
      this.pencil.position.copy(tip).add(V3(0, 0.0, 0.03));
      this.pencil.quaternion.setFromUnitVectors(V3(0, 1, 0), pencilPose.up.clone().normalize());
      }
      const pul = this.act && this.act.pulse > 0 ? (this.act.pulse -= dt, 0.25) : 0;
      this.pencil.scale.setScalar((pencilPose.big ? 1.5 : 1.6) * (1 + pul));
      if (this.act && this.act.top) this.act.top.copy(V3(0, 0.25, 0).applyQuaternion(this.pencil.quaternion).multiplyScalar(this.pencil.scale.x).add(this.pencil.position));
    } else if (!this.propsOut || eraserPose) this.pencil.visible = false;
    this.lead.scale.setScalar(1.6); this.leadCase.scale.setScalar(1.8); this.lead.visible = !!(leadPose && leadPose.vis); if (leadPose) { this.lead.position.copy(leadPose.pos); this.lead.quaternion.copy(leadPose.q); }
    if (this.ipod) {
      const show = this.propsOut || (this.act && this.act.name === 'unpack' && this.act.t > 3.2);
      const dk = this.deskLocal != null ? this.deskLocal : 0.72;
      this.ipod.visible = !!show; this.ipod.position.set(0.5, dk + 0.03, 0.72); this.ipod.rotation.set(-Math.PI / 2 + 0.15, 0, -0.3); this.ipod.scale.setScalar(1.8);
      // 귀(머리 위 세모 귀) 앞쪽 안에 꽂음
      const toRoot = p => { const e = p.clone(); this.inner.localToWorld(e); return this.root.worldToLocal(e); };
      const ears = [V3(0.34, 1.97, 0.07), V3(-0.34, 1.97, 0.07)];
      const EL = this.earLook, headT = EL && EL.head, wl = EL && (EL.wireless || EL.neck);
      if (this.headset) { const hs = this.headset; hs.visible = !!show; if (this.earOn && headT) { hs.position.copy(toRoot(V3(0, 1.62, -0.02))); hs.scale.setScalar(2.75); hs.rotation.set(0, 0, 0); } else if (this.earOn && EL.neck) { hs.position.copy(toRoot(V3(0, 0.98, 0.05))); hs.scale.setScalar(2.1); hs.rotation.set(-Math.PI / 2 + 0.25, 0, Math.PI * 0.8); } else { hs.position.set(0.74, dk + 0.04, 0.5); hs.rotation.set(-Math.PI / 2, 0, 0.3); hs.scale.setScalar(1.3); } }
      this.buds.forEach((b, i) => { b.visible = !!show && !headT; b.scale.setScalar(1.8);
        if (this.earOn) { b.position.copy(toRoot(ears[i])); b.rotation.set(-0.6, 0, i ? -0.35 : 0.35); }
        else { b.position.set(0.72 + i * 0.1, dk + 0.06, 0.55 + i * 0.04); b.rotation.set(Math.PI / 2, 0, 0.3 * i); } });
      this.cables.forEach((l, i) => { l.visible = !!show && !headT && !wl; if (!l.visible) return; const a = this.ipod.position.clone().add(V3(0, 0.02, -0.18)), b = this.buds[i].position.clone();
        let pts;
        if (this.earOn) { const sx = i ? -1 : 1;   // 귀 → 얼굴 옆을 따라 내려와 → 가슴 앞 → 책상 위 아이팟
          pts = [b.clone().add(V3(0, -0.14, 0.1)), toRoot(V3(sx * 0.5, 1.8, 0.27)), toRoot(V3(sx * 0.82, 1.72, 0.18)), toRoot(V3(sx * 1.0, 1.5, 0.04)), toRoot(V3(sx * 1.04, 1.24, 0.02)), toRoot(V3(sx * 0.86, 0.96, 0.22)), toRoot(V3(sx * 0.56, 0.86, 0.6)), a.clone().add(V3(-0.05, 0.08, -0.1)), a]; }
        else { const m = a.clone().lerp(b, 0.5); m.y = Math.min(a.y, b.y) + 0.01; pts = [a, m, b.clone().add(V3(0, -0.03, 0))]; }
        l.geometry.dispose(); l.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), this.earOn ? 40 : 12, 0.013, 6, false); });
    }
    this.eraser.visible = !!eraserPose; if (eraserPose) { this.eraser.position.copy(this.pawTip(1)).add(V3(0, -0.04, 0.06)); this.eraser.scale.setScalar(1.3); this.eraser.rotation.set(0, 0.3, 0); }
    this.leadCase.visible = !!casePose; if (casePose) this.leadCase.position.copy(casePose.pos);
    // 컵은 마시는 동작 중이 아니면 항상 책상 위 제자리 (동작이 중간에 끊겨도 공중/바닥에 남지 않게)
    if (this.cup && this.cup.userData.home && !(this.act && this.act.name === 'sip')) { this.cup.position.copy(this.cup.userData.home); this.cup.quaternion.identity(); }
    if (sipState && this.cup && this.act) {
      const { a, tilt } = sipState;
      this.inner.updateWorldMatrix(true, false);
      this.cup.position.copy(this.inner.localToWorld(a.cb.clone()));
      const ry = this.root.rotation.y, ax = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
      this.cup.quaternion.setFromAxisAngle(ax, -(this.cup.userData.straw ? 0.3 : 0.85) * tilt);
    }
  }
}
let _shadowTex = null;
function shadowMat() {
  if (!_shadowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(90,60,30,1)'); g.addColorStop(1, 'rgba(90,60,30,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); _shadowTex = new THREE.CanvasTexture(c);
  }
  return new THREE.MeshBasicMaterial({ map: _shadowTex, transparent: true, opacity: 0.22, depthWrite: false });
}

/* ---------- 악세사리 단독 썸네일 ---------- */
export function renderAccessory(key, size = 160) {
  const job = _prQueue.then(() => {
    const A = ACCESSORIES[key]; if (!A) return '';
    if (!_pr) initPr();
    const { r, scene } = _pr; r.setSize(size, size); r.setPixelRatio(1); r.setClearColor(0x000000, 0);
    const obj = A.build(); const holder = new THREE.Group(); holder.add(obj); holder.rotation.set(0.35, -0.45, 0); scene.add(holder);
    holder.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(holder), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
    const R = Math.max(s.x, s.y, s.z) * 0.62 + 0.02;
    const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 50); cam.position.set(c.x, c.y, c.z + R / Math.tan(15 * Math.PI / 180)); cam.lookAt(c);
    r.render(scene, cam); const url = r.domElement.toDataURL('image/png'); scene.remove(holder); return url;
  });
  _prQueue = job.catch(() => {}); return job;
}
function initPr() {
  _pr = { r: new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), scene: new THREE.Scene() };
  _pr.scene.add(new THREE.HemisphereLight(0xffffff, 0xd8c8b0, 2.2));
  const dl = new THREE.DirectionalLight(0xffffff, 1.2); dl.position.set(1, 2, 3); _pr.scene.add(dl);
}

/* ---------- 초상화 (프로필 사진·미리보기용 이미지) ---------- */
let _pr = null, _prQueue = Promise.resolve();
// 한 번에 하나씩 그리기 (같은 무대를 같이 쓰므로)
export function renderPortrait(kind, accessories = [], opts = {}) {
  const job = _prQueue.then(() => _renderPortrait(kind, accessories, opts));
  _prQueue = job.catch(() => {});
  return job;
}
async function _renderPortrait(kind, accessories = [], opts = {}) {
  await loadBodyGeometry(kind); loadDecal(kind); await texReady[kind];
  const size = opts.size || 256;
  if (!_pr) initPr();
  const { r, scene } = _pr; r.setSize(size, size); r.setPixelRatio(1); r.setClearColor(0x000000, 0);
  const cat = new Cat(kind); cat.equip(accessories); cat.update(0.016);
  if (opts.pose === 'wave') { cat.wave(9); cat.update(0.2); }
  cat.shadow.visible = !opts.headOnly;
  scene.add(cat.root);
  const cam = new THREE.PerspectiveCamera(opts.headOnly ? 22 : 26, 1, 0.1, 50);
  if (opts.headOnly) { cam.position.set(0, 1.55, 6.3); cam.lookAt(0, 1.46, 0); }
  else { cam.position.set(0, 1.25, 6.4); cam.lookAt(0, 1.02, 0); }
  await new Promise(res => setTimeout(res, 0));
  r.render(scene, cam);
  const url = r.domElement.toDataURL('image/png');
  scene.remove(cat.root);
  return url;
}
