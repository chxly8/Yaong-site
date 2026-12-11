// 거리장(SDF) → 매끈한 메시 (서피스 네츠) — 모자·머리·옷을 고양이 몸에 딱 맞게 만들 때 사용
import * as THREE from 'three';

export const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
export function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * h * k / 6; }
export const smax = (a, b, k) => -smin(-a, -b, k);
export function sdEll(x, y, z, r) { const k0 = len3(x / r[0], y / r[1], z / r[2]); const k1 = len3(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2])); return k1 ? k0 * (k0 - 1) / k1 : -Math.min(...r); }
export function sdSuper(x, y, z, r, n, m) {
  const qx = Math.abs(x) / r[0], qy = Math.abs(y) / r[1], qz = Math.abs(z) / r[2];
  const xy = Math.pow(Math.pow(qx, n) + Math.pow(qy, n), m / n); return (Math.pow(xy + Math.pow(qz, m), 1 / m) - 1) * Math.min(...r);
}
function sdRoundCone(px, py, pz, a, b, r1, r2) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2], l2 = bax * bax + bay * bay + baz * baz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  const pax = px - a[0], pay = py - a[1], paz = pz - a[2], y = pax * bax + pay * bay + paz * baz, z = y - l2;
  const xx = pax * l2 - bax * y, xy = pay * l2 - bay * y, xz = paz * l2 - baz * y, x2 = xx * xx + xy * xy + xz * xz, y2 = y * y * l2, z2 = z * z * l2, k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
export function sdCap(px, py, pz, a, b, r) {
  const pax = px - a[0], pay = py - a[1], paz = pz - a[2], bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz))); return len3(pax - bax * h, pay - bay * h, paz - baz * h) - r;
}
function ear(x, y, z, base, tip, r1, r2, f) { return sdRoundCone(x - base[0], y - base[1], (z - base[2]) / f, [0, 0, 0], [tip[0] - base[0], tip[1] - base[1], (tip[2] - base[2]) / f], r1, r2) * f; }
// 고양이 공통 몸 (머리 · 귀 · 몸통) — bake2.mjs 와 같은 치수, 가장 큰 고양이 기준
export const HEAD = (x, y, z) => sdSuper(x, y - 1.36, z, [0.80, 0.44, 0.56], 2.7, 2.3);
export const EARS = (x, y, z) => Math.min(ear(x, y, z, [-0.36, 1.70, -0.04], [-0.35, 2.10, -0.08], 0.36, 0.11, 0.55), ear(x, y, z, [0.36, 1.70, -0.04], [0.305, 2.10, -0.08], 0.36, 0.11, 0.55));
export const BODY = (x, y, z) => sdSuper(x - 0.02, y - 0.53, z, [0.57, 0.48, 0.44], 2.1, 2.2);
export const HE = (h, e) => smin(h, e, 0.14);
export const CATF = (h, e, b) => smin(smin(h, e, 0.14), b, 0.22);
// 두께 있는 껍질: 표면에서 a ~ b 만큼 떨어진 층
export const shell = (d, a, b) => Math.max(d - b, a - d);
export const ell2 = (x, y, a, b) => (Math.hypot(x / a, y / b) - 1) * Math.min(a, b);

// 미리 계산해 둔 기본 거리장 (격자마다 한 번만)
const GRIDS = {
  head: { min: [-1.12, 0.74, -0.88], max: [1.12, 2.46, 0.9], cell: 0.034 },
  body: { min: [-0.86, -0.04, -0.74], max: [0.9, 1.3, 0.74], cell: 0.028 },
};
const baseCache = {};
function baseFields(gk) {
  if (baseCache[gk]) return baseCache[gk];
  const G = GRIDS[gk], c = G.cell;
  const nx = Math.ceil((G.max[0] - G.min[0]) / c) + 1, ny = Math.ceil((G.max[1] - G.min[1]) / c) + 1, nz = Math.ceil((G.max[2] - G.min[2]) / c) + 1, N = nx * ny * nz;
  const H = new Float32Array(N), E = new Float32Array(N), B = new Float32Array(N);
  let i = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let ii = 0; ii < nx; ii++, i++) {
    const x = G.min[0] + ii * c, y = G.min[1] + j * c, z = G.min[2] + k * c;
    H[i] = HEAD(x, y, z); E[i] = EARS(x, y, z); B[i] = gk === 'body' ? BODY(x, y, z) : 9;
  }
  return (baseCache[gk] = { nx, ny, nz, H, E, B, G });
}
// f(x,y,z,h,e,b): 기본 거리를 받아서 옷·머리 모양 거리를 돌려줌
export function meshWear(gk, f, refine = 0) {
  const F = baseFields(gk), { nx, ny, nz, G } = F, c = G.cell, mn = G.min;
  const idx = (i, j, k) => i + nx * (j + ny * k);
  const val = new Float32Array(nx * ny * nz);
  let i = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let ii = 0; ii < nx; ii++, i++) val[i] = f(mn[0] + ii * c, mn[1] + j * c, mn[2] + k * c, F.H[i], F.E[i], F.B[i]);
  const full = (x, y, z) => f(x, y, z, HEAD(x, y, z), EARS(x, y, z), gk === 'body' ? BODY(x, y, z) : 9);
  return surfaceNets(val, nx, ny, nz, mn, c, full, refine);
}
// 자유 격자 (작은 소품용)
export function meshSDF(f, min, max, cell, refine = 3) {
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1, ny = Math.ceil((max[1] - min[1]) / cell) + 1, nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const val = new Float32Array(nx * ny * nz); let i = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let ii = 0; ii < nx; ii++, i++) val[i] = f(min[0] + ii * cell, min[1] + j * cell, min[2] + k * cell);
  return surfaceNets(val, nx, ny, nz, min, cell, f, refine);
}
const CO = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
function surfaceNets(val, nx, ny, nz, mn, c, f, refine) {
  const idx = (i, j, k) => i + nx * (j + ny * k);
  const cv = new Int32Array(nx * ny * nz).fill(-1), V = [], NR = [];
  const e = 0.003, grad = (x, y, z) => { const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1; return [gx / l, gy / l, gz / l]; };
  const cc = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let neg = 0; for (let q = 0; q < 8; q++) { const o = CO[q]; cc[q] = val[idx(i + o[0], j + o[1], k + o[2])]; if (cc[q] < 0) neg++; }
    if (neg === 0 || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of ED) { if ((cc[a] < 0) === (cc[b] < 0)) continue; const t = cc[a] / (cc[a] - cc[b]), A = CO[a], B = CO[b]; sx += A[0] + (B[0] - A[0]) * t; sy += A[1] + (B[1] - A[1]) * t; sz += A[2] + (B[2] - A[2]) * t; n++; }
    let x = mn[0] + (i + sx / n) * c, y = mn[1] + (j + sy / n) * c, z = mn[2] + (k + sz / n) * c;
    if (refine) { const x0 = x, y0 = y, z0 = z;
      for (let it = 0; it < refine; it++) { const d = f(x, y, z), g = grad(x, y, z); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; }
      if (Math.abs(x - x0) > c || Math.abs(y - y0) > c || Math.abs(z - z0) > c) { x = x0; y = y0; z = z0; } }
    cv[idx(i, j, k)] = V.length / 3; V.push(x, y, z);
    // 법선: 격자 기울기 (칸 안에서 선형 보간)
    const fx = sx / n, fy = sy / n, fz = sz / n;
    const gx = (cc[1] - cc[0]) * (1 - fy) * (1 - fz) + (cc[3] - cc[2]) * fy * (1 - fz) + (cc[5] - cc[4]) * (1 - fy) * fz + (cc[7] - cc[6]) * fy * fz;
    const gy = (cc[2] - cc[0]) * (1 - fx) * (1 - fz) + (cc[3] - cc[1]) * fx * (1 - fz) + (cc[6] - cc[4]) * (1 - fx) * fz + (cc[7] - cc[5]) * fx * fz;
    const gz = (cc[4] - cc[0]) * (1 - fx) * (1 - fy) + (cc[5] - cc[1]) * fx * (1 - fy) + (cc[6] - cc[2]) * (1 - fx) * fy + (cc[7] - cc[3]) * fx * fy;
    const gl = Math.hypot(gx, gy, gz) || 1; NR.push(gx / gl, gy / gl, gz / gl);
  }
  const I = [];
  const tri = (a, b, d) => {
    const ax = V[a * 3], ay = V[a * 3 + 1], az = V[a * 3 + 2];
    const ux = V[b * 3] - ax, uy = V[b * 3 + 1] - ay, uz = V[b * 3 + 2] - az, vx = V[d * 3] - ax, vy = V[d * 3 + 1] - ay, vz = V[d * 3 + 2] - az;
    const n0 = uy * vz - uz * vy, n1 = uz * vx - ux * vz, n2 = ux * vy - uy * vx;
    const m0 = NR[a * 3] + NR[b * 3] + NR[d * 3], m1 = NR[a * 3 + 1] + NR[b * 3 + 1] + NR[d * 3 + 1], m2 = NR[a * 3 + 2] + NR[b * 3 + 2] + NR[d * 3 + 2];
    if (n0 * m0 + n1 * m1 + n2 * m2 < 0) I.push(a, d, b); else I.push(a, b, d);
  };
  const quad = (a, b, d, g) => { if (a < 0 || b < 0 || d < 0 || g < 0) return; tri(a, b, d); tri(a, d, g); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v0 = val[idx(i, j, k)] < 0;
    if (v0 !== (val[idx(i + 1, j, k)] < 0)) quad(cv[idx(i, j - 1, k - 1)], cv[idx(i, j, k - 1)], cv[idx(i, j, k)], cv[idx(i, j - 1, k)]);
    if (v0 !== (val[idx(i, j + 1, k)] < 0)) quad(cv[idx(i - 1, j, k - 1)], cv[idx(i - 1, j, k)], cv[idx(i, j, k)], cv[idx(i, j, k - 1)]);
    if (v0 !== (val[idx(i, j, k + 1)] < 0)) quad(cv[idx(i - 1, j - 1, k)], cv[idx(i, j - 1, k)], cv[idx(i, j, k)], cv[idx(i - 1, j, k)]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(NR, 3));
  g.setIndex(I); g.computeBoundingSphere();
  return g;
}
// 머리 표면 위의 점 찾기 (수평 방향 ang, 높이 y): 소품을 머리에 딱 붙일 때
export function headSurface(ang, y, off = 0, withEars = true) {
  const dx = Math.sin(ang), dz = Math.cos(ang), F = (r) => withEars ? HE(HEAD(dx * r, y, dz * r), EARS(dx * r, y, dz * r)) : HEAD(dx * r, y, dz * r);
  let lo = 0, hi = 1.4; if (F(lo) > off) return null;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (F(m) > off) hi = m; else lo = m; }
  const r = (lo + hi) / 2; return new THREE.Vector3(dx * r, y, dz * r);
}
// 위아래 방향 단면: 옆에서 본 각도 a(0=앞, π/2=위)로 x 평면 위 점
export function headArc(x, a, off = 0) {
  const dy = Math.sin(a), dz = Math.cos(a), cy = 1.3, F = r => HE(HEAD(x, cy + dy * r, dz * r), EARS(x, cy + dy * r, dz * r));
  let lo = 0, hi = 1.4; if (F(lo) > off) return null;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (F(m) > off) hi = m; else lo = m; }
  const r = (lo + hi) / 2; return new THREE.Vector3(x, cy + dy * r, dz * r);
}
