// 크리스마스 꾸미기 (3D): 큰 트리 · 선물 · 썰매 · 루돌프 · 눈사람 · 리스 · 전구 · 내리는 눈
import * as THREE from 'three';

const LM = (c, o) => new THREE.MeshLambertMaterial({ color: c, ...(o || {}) });
const GLOW = c => new THREE.MeshBasicMaterial({ color: c });
function mk(geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = null) { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); if (s) m.scale.set(...s); return m; }
const BULBS = ['#ff4d5a', '#ffd34d', '#5ab8ff', '#7ee08a', '#ff9de0', '#ffffff'];

function starMesh(r, c = '#ffd34d') {
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? r * 0.45 : r; i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: r * 0.3, bevelEnabled: true, bevelSize: r * 0.06, bevelThickness: r * 0.06, bevelSegments: 2 }); g.translate(0, 0, -r * 0.15);
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.55 }));
}
// 반짝이는 전구 (깜빡임은 tick에서)
function bulbs(group, pts, size) {
  const list = [];
  pts.forEach((p, i) => { const c = BULBS[i % BULBS.length]; const m = new THREE.Mesh(new THREE.SphereGeometry(size, 8, 6), new THREE.MeshBasicMaterial({ color: c })); m.position.copy(p); m.userData.base = new THREE.Color(c); m.userData.ph = Math.random() * 6; group.add(m); list.push(m); });
  return list;
}
function twinkle(list, t) { for (const m of list) { const k = 0.55 + 0.45 * Math.max(0, Math.sin(t * 2.2 + m.userData.ph)); m.material.color.copy(m.userData.base).multiplyScalar(k); } }

// 크리스마스 트리 (h = 전체 높이)
export function xmasTree(h = 2) {
  const g = new THREE.Group(), s = h / 2;
  g.add(mk(new THREE.CylinderGeometry(0.1 * s, 0.13 * s, 0.32 * s, 10), LM('#7a4e2c'), [0, 0.16 * s, 0]));
  g.add(mk(new THREE.CylinderGeometry(0.3 * s, 0.34 * s, 0.22 * s, 16), LM('#c8323a'), [0, 0.11 * s, 0]));   // 화분
  const greens = ['#2f7a46', '#358a4e', '#3c9a56'];
  const tiers = [[0.78, 0.7, 0.62], [0.62, 0.6, 1.0], [0.46, 0.52, 1.34], [0.28, 0.42, 1.62]];
  tiers.forEach(([r, hh, y], i) => { g.add(mk(new THREE.ConeGeometry(r * s, hh * s, 14), LM(greens[i % 3]), [0, y * s, 0])); g.add(mk(new THREE.ConeGeometry(r * s * 1.02, hh * s * 0.18, 14, 1, true), LM('#f6fbff', { side: THREE.DoubleSide }), [0, (y - hh * 0.4) * s, 0])); });   // 가지 끝 눈
  // 장식 볼
  const orn = ['#e8323a', '#ffd34d', '#5aa8ff', '#ff8fb8', '#ffffff', '#b884ff'];
  for (let i = 0; i < 26; i++) { const k = i / 26, y = (0.45 + k * 1.25) * s, r = (0.72 - k * 0.55) * s * 0.92, a = i * 2.4; g.add(mk(new THREE.SphereGeometry(0.055 * s, 10, 8), new THREE.MeshPhongMaterial({ color: orn[i % orn.length], shininess: 80 }), [Math.cos(a) * r, y, Math.sin(a) * r])); }
  // 나선 전구
  const pts = []; for (let i = 0; i < 60; i++) { const k = i / 60, y = (0.4 + k * 1.3) * s, r = (0.76 - k * 0.6) * s * 0.98, a = k * Math.PI * 9; pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
  const L = bulbs(g, pts, 0.035 * s);
  const st = starMesh(0.17 * s); st.position.set(0, 1.92 * s, 0); g.add(st);
  g.userData.tick = t => { twinkle(L, t); st.rotation.y = t * 0.6; };
  return g;
}
// 선물 상자
export function present(w = 0.4, hh = 0.32, d = 0.4, c = '#e8323a', rc = '#ffd34d') {
  const g = new THREE.Group();
  g.add(mk(new THREE.BoxGeometry(w, hh, d), LM(c), [0, hh / 2, 0]));
  g.add(mk(new THREE.BoxGeometry(w * 1.04, hh * 0.16, d * 1.04), LM(c), [0, hh * 0.94, 0]));
  g.add(mk(new THREE.BoxGeometry(w * 0.16, hh * 1.02, d * 1.05), LM(rc), [0, hh / 2, 0]));
  g.add(mk(new THREE.BoxGeometry(w * 1.05, hh * 1.02, d * 0.16), LM(rc), [0, hh / 2, 0]));
  for (const s of [-1, 1]) g.add(mk(new THREE.TorusGeometry(w * 0.13, w * 0.04, 6, 14), LM(rc), [s * w * 0.12, hh + w * 0.1, 0], [0, 0, s * 0.6]));
  return g;
}
export function presentPile(n = 5, r = 0.9, seed = 1) {
  const g = new THREE.Group(), cols = [['#e8323a', '#ffd34d'], ['#2f8a4a', '#ffffff'], ['#5aa8ff', '#ffffff'], ['#ffd34d', '#e8323a'], ['#ffffff', '#e8323a'], ['#b884ff', '#ffd34d'], ['#ff8fb8', '#ffffff']];
  for (let i = 0; i < n; i++) { const a = seed + i * 2.399, rr = r * (0.75 + (i % 3) * 0.12); const [c, rc] = cols[(i + seed) % cols.length]; const w = 0.3 + ((i * 7) % 4) * 0.06; const p = present(w, w * (0.7 + (i % 2) * 0.3), w, c, rc); p.position.set(Math.cos(a) * rr, 0, Math.sin(a) * rr); p.rotation.y = a * 1.7; g.add(p); }
  return g;
}
// 루돌프 (s = 크기, 앞이 +z)
export function reindeer(s = 1, nose = true) {
  const g = new THREE.Group(), fur = LM('#a8744a'), dark = LM('#6a4226'), light = LM('#e8cfae');
  g.add(mk(new THREE.SphereGeometry(0.34, 16, 12), fur, [0, 0.72, 0], [0, 0, 0], [0.8, 0.75, 1.3]));
  for (const [x, z] of [[-0.14, 0.26], [0.14, 0.26], [-0.14, -0.26], [0.14, -0.26]]) { g.add(mk(new THREE.CylinderGeometry(0.05, 0.045, 0.5, 8), fur, [x, 0.3, z])); g.add(mk(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 8), dark, [x, 0.04, z])); }
  g.add(mk(new THREE.CylinderGeometry(0.1, 0.13, 0.34, 10), fur, [0, 1.0, 0.38], [0.5, 0, 0]));
  const head = new THREE.Group(); head.position.set(0, 1.2, 0.5); g.add(head);
  head.add(mk(new THREE.SphereGeometry(0.17, 14, 10), fur, [0, 0, 0], [0, 0, 0], [1, 0.95, 1.15]));
  head.add(mk(new THREE.SphereGeometry(0.1, 12, 8), light, [0, -0.05, 0.15], [0, 0, 0], [1.1, 0.85, 1]));
  head.add(mk(new THREE.SphereGeometry(0.055, 10, 8), nose ? new THREE.MeshLambertMaterial({ color: '#ff3030', emissive: '#ff2020', emissiveIntensity: 0.6 }) : dark, [0, -0.02, 0.26]));
  for (const x of [-1, 1]) {
    head.add(mk(new THREE.SphereGeometry(0.026, 8, 6), LM('#2a2a2a'), [x * 0.075, 0.05, 0.14]));
    head.add(mk(new THREE.SphereGeometry(0.06, 8, 6), fur, [x * 0.17, 0.08, -0.04], [0, 0, x * 0.8], [0.5, 1.4, 0.4]));
    const an = new THREE.Group(); an.position.set(x * 0.08, 0.14, -0.04); an.rotation.z = -x * 0.35; head.add(an);
    an.add(mk(new THREE.CylinderGeometry(0.02, 0.026, 0.32, 6), dark, [0, 0.16, 0]));
    an.add(mk(new THREE.CylinderGeometry(0.015, 0.02, 0.16, 6), dark, [x * 0.06, 0.22, 0], [0, 0, -x * 0.9]));
    an.add(mk(new THREE.CylinderGeometry(0.014, 0.018, 0.14, 6), dark, [-x * 0.04, 0.3, 0], [0, 0, x * 0.7]));
  }
  g.add(mk(new THREE.TorusGeometry(0.15, 0.03, 6, 16), LM('#c8323a'), [0, 0.98, 0.36], [1.1, 0, 0]));
  g.add(mk(new THREE.SphereGeometry(0.05, 8, 6), LM('#ffd34d'), [0, 0.86, 0.47]));
  g.add(mk(new THREE.SphereGeometry(0.06, 8, 6), light, [0, 0.82, -0.44]));
  g.scale.setScalar(s);
  g.userData.tick = t => { head.rotation.x = Math.sin(t * 1.3 + s) * 0.08; head.rotation.y = Math.sin(t * 0.7 + s * 3) * 0.15; };
  return g;
}
// 썰매 (앞이 +z) — 위에 선물 자루
export function sleigh(s = 1) {
  const g = new THREE.Group(), red = LM('#d83a3a'), gold = LM('#ffd34d');
  g.add(mk(new THREE.BoxGeometry(0.9, 0.36, 1.2), red, [0, 0.52, -0.05]));
  g.add(mk(new THREE.BoxGeometry(0.9, 0.5, 0.18), red, [0, 0.82, -0.6]));
  g.add(mk(new THREE.BoxGeometry(0.94, 0.05, 1.24), gold, [0, 0.72, -0.05]));
  g.add(mk(new THREE.BoxGeometry(0.8, 0.06, 0.9), LM('#7a2028'), [0, 0.71, 0]));
  for (const x of [-0.42, 0.42]) {
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0.08, -0.75), new THREE.Vector3(x, 0.05, 0.4), new THREE.Vector3(x, 0.14, 0.75), new THREE.Vector3(x, 0.4, 0.85), new THREE.Vector3(x, 0.55, 0.7)]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 30, 0.035, 6), gold));
    for (const z of [-0.45, 0.25]) g.add(mk(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 6), gold, [x, 0.22, z]));
  }
  const sack = mk(new THREE.SphereGeometry(0.32, 14, 10), LM('#8a6a4a'), [0.12, 1.0, -0.32], [0, 0, 0], [1, 1.1, 0.9]); g.add(sack);
  g.add(mk(new THREE.CylinderGeometry(0.06, 0.1, 0.16, 8), LM('#8a6a4a'), [0.12, 1.36, -0.32]));
  const p = present(0.28, 0.24, 0.28, '#5aa8ff', '#ffffff'); p.position.set(-0.24, 0.74, 0.2); g.add(p);
  const p2 = present(0.22, 0.2, 0.22, '#2f8a4a', '#ffd34d'); p2.position.set(0.25, 0.74, 0.32); p2.rotation.y = 0.5; g.add(p2);
  g.scale.setScalar(s);
  return g;
}
export function snowman(s = 1) {
  const g = new THREE.Group(), w = LM('#fbfdff');
  g.add(mk(new THREE.SphereGeometry(0.42, 16, 12), w, [0, 0.38, 0]));
  g.add(mk(new THREE.SphereGeometry(0.3, 16, 12), w, [0, 0.95, 0]));
  g.add(mk(new THREE.SphereGeometry(0.21, 14, 10), w, [0, 1.38, 0]));
  g.add(mk(new THREE.ConeGeometry(0.045, 0.22, 8), LM('#ff8a2a'), [0, 1.36, 0.28], [Math.PI / 2, 0, 0]));
  for (const x of [-1, 1]) { g.add(mk(new THREE.SphereGeometry(0.026, 8, 6), LM('#2a2a30'), [x * 0.07, 1.45, 0.18])); g.add(mk(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 5), LM('#6a4226'), [x * 0.42, 1.02, 0], [0, 0, x * 1.0])); }
  for (let i = 0; i < 3; i++) g.add(mk(new THREE.SphereGeometry(0.03, 8, 6), LM('#2a2a30'), [0, 0.82 + i * 0.12, 0.28]));
  g.add(mk(new THREE.TorusGeometry(0.2, 0.06, 8, 18), LM('#e8323a'), [0, 1.2, 0], [Math.PI / 2, 0, 0]));
  g.add(mk(new THREE.BoxGeometry(0.1, 0.32, 0.04), LM('#e8323a'), [0.12, 1.06, 0.18], [0.1, 0, 0.15]));
  g.add(mk(new THREE.CylinderGeometry(0.15, 0.15, 0.24, 14), LM('#2a2a30'), [0, 1.66, 0]));
  g.add(mk(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 16), LM('#2a2a30'), [0, 1.55, 0]));
  g.scale.setScalar(s);
  return g;
}
// 리스 (벽에 거는 화환, 앞이 +z)
export function wreath(r = 0.35) {
  const g = new THREE.Group();
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; g.add(mk(new THREE.SphereGeometry(r * 0.26, 8, 6), LM(i % 2 ? '#2f7a46' : '#3c9a56'), [Math.cos(a) * r, Math.sin(a) * r, 0], [0, 0, 0], [1, 1, 0.6])); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; g.add(mk(new THREE.SphereGeometry(r * 0.09, 8, 6), LM('#e8323a'), [Math.cos(a) * r, Math.sin(a) * r, r * 0.16])); }
  for (const s of [-1, 1]) g.add(mk(new THREE.SphereGeometry(r * 0.15, 8, 6), LM('#e8323a'), [s * r * 0.17, -r * 0.95, r * 0.12], [0, 0, s * 0.6], [1.4, 0.8, 0.5]));
  return g;
}
// 줄 전구 (a → b 사이에 처지게)
export function stringLights(a, b, n = 14, sag = 0.3) {
  const g = new THREE.Group(), A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), pts = [];
  for (let i = 0; i <= n; i++) { const k = i / n; const p = A.clone().lerp(B, k); p.y -= Math.sin(k * Math.PI) * sag; pts.push(p); }
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#2a3a2a' })));
  const L = bulbs(g, pts.slice(1, -1).map(p => p.clone().setY(p.y - 0.05)), 0.05);
  g.userData.tick = t => twinkle(L, t);
  return g;
}
// 내리는 눈 (카메라 주변 상자 안에서 계속 내림)
export function snowfall(n = 1400, w = 34, hgt = 14) {
  const pos = new Float32Array(n * 3), spd = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * w; pos[i * 3 + 1] = Math.random() * hgt; pos[i * 3 + 2] = (Math.random() - 0.5) * w; spd[i] = 0.6 + Math.random() * 0.8; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const gr = x.createRadialGradient(16, 16, 1, 16, 16, 15); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
  const mat = new THREE.PointsMaterial({ size: 0.16, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5;
  let T = 0;
  pts.userData.update = (dt, center) => {
    T += dt; const cx = center ? center.x : 0, cz = center ? center.z : 0;
    for (let i = 0; i < n; i++) { let y = pos[i * 3 + 1] - spd[i] * dt; if (y < 0) y += hgt; pos[i * 3 + 1] = y; pos[i * 3] += Math.sin(T * 0.8 + i) * 0.004; }
    pts.position.set(Math.round(cx / 2) * 2, 0, Math.round(cz / 2) * 2); geo.attributes.position.needsUpdate = true;
  };
  return pts;
}
// 방(공부방) 안 빈 자리 찾기: 의자·문·스폰에서 떨어진 벽 쪽 구석
export function findSpots(W, want = 2, r = 0.55, avoid = [], nearSpawn = false) {
  const [x0, x1, z0, z1] = W.bounds, out = [], seats = W.seats || [], sp = W.spawn || [0, 0];
  const free = (x, z) => { if (x < x0 + r || x > x1 - r || z < z0 + r || z > z1 - r) return false; if (W.heightAt && W.heightAt(x, z) > 0.3) return false; for (let a = 0; a < 8; a++) { const qx = x + Math.cos(a * 0.785) * r, qz = z + Math.sin(a * 0.785) * r; if (W.nav && !W.nav.free(qx, qz)) return false; } return !W.nav || W.nav.free(x, z); };
  const cand = [];
  for (let x = x0 + r; x <= x1 - r; x += 0.25) for (let z = z0 + r; z <= z1 - r; z += 0.25) {
    if (!free(x, z)) continue;
    let ds = 9; for (const s of seats) ds = Math.min(ds, Math.hypot(s.x - x, s.z - z)); if (ds < 1.25) continue;
    const dsp = Math.hypot(sp[0] - x, sp[1] - z); if (dsp < (nearSpawn ? 1.5 : 2.2)) continue;
    if (nearSpawn && (z > sp[1] - 0.2 || Math.abs(x - sp[0]) < 1.0)) continue;   // 입구 옆·뒤쪽만 (카메라와 고양이 사이를 가리지 않게)
    if (avoid.some(([ax, az, ar]) => Math.hypot(ax - x, az - z) < ar)) continue;
    const wall = Math.min(x - x0, x1 - x, z - z0, z1 - z); cand.push({ x, z, score: nearSpawn ? dsp + wall * 0.6 : wall + Math.max(0, 2 - ds) * 0.3 + (z - z0) / (z1 - z0) * 2.5 });   // 입구(스폰) 근처 벽 쪽 또는 뒤·옆 벽 쪽   // 카메라 쪽(앞)보다 뒤·옆 벽 쪽
  }
  cand.sort((a, b) => a.score - b.score);
  for (const c of cand) { if (out.every(o => Math.hypot(o.x - c.x, o.z - c.z) > (nearSpawn ? 1.7 : 3))) out.push(c); if (out.length >= want) break; }
  return out;
}
// 초록 가랜드 + 전구 (a → b 사이에 처지게)
export function garland(a, b, n = 18, sag = 0.25, bulbN = 12) {
  const g = new THREE.Group(), A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), pts = [];
  for (let i = 0; i <= n * 2; i++) { const k = i / (n * 2); const p = A.clone().lerp(B, k); p.y -= Math.sin(k * Math.PI) * sag; pts.push(p); }
  const m1 = LM('#2f7a46'), m2 = LM('#3c9a56'), geo = new THREE.IcosahedronGeometry(0.075, 0);
  pts.forEach((p, i) => { const s = mk(geo, i % 2 ? m1 : m2, [p.x, p.y, p.z], [i * 0.7, i * 1.3, 0]); g.add(s); });
  const bp = []; for (let i = 1; i < bulbN; i++) { const k = i / bulbN; const p = A.clone().lerp(B, k); p.y -= Math.sin(k * Math.PI) * sag + 0.06; bp.push(p); }
  const L = bulbs(g, bp, 0.04);
  for (let i = 1; i < 4; i++) { const k = i / 4; const p = A.clone().lerp(B, k); p.y -= Math.sin(k * Math.PI) * sag; const r = mk(new THREE.SphereGeometry(0.05, 8, 6), LM('#e8323a'), [p.x, p.y - 0.06, p.z]); g.add(r); }
  g.userData.tick = t => twinkle(L, t);
  return g;
}
// 지팡이 사탕 기둥
export function candyCane(h = 1.4) {
  const g = new THREE.Group(), pts = [];
  for (let i = 0; i <= 12; i++) pts.push(new THREE.Vector3(0, i / 12 * h, 0));
  for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI; pts.push(new THREE.Vector3(0.18 - Math.cos(a) * 0.18, h + Math.sin(a) * 0.18, 0)); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 64, 256); x.fillStyle = '#e8323a'; for (let i = -4; i < 20; i++) { x.beginPath(); x.moveTo(0, i * 24); x.lineTo(64, i * 24 - 20); x.lineTo(64, i * 24 - 8); x.lineTo(0, i * 24 + 12); x.fill(); }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 3);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.07, 10), new THREE.MeshLambertMaterial({ map: tex })));
  return g;
}
// 크리스마스 방 꾸미기: 벽 위쪽을 따라 가랜드·전구 + 뒷벽 리스 + 트리 옆 따뜻한 조명
export function decorateWalls(scene, box, { lightAt = null, skipBackWreath = false } = {}) {
  const out = [], y = box.y1 - 0.25, x0 = box.x0 + 0.05, x1 = box.x1 - 0.05, z0 = box.z0 + 0.05;
  const seg = (a, b) => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]); const n = Math.max(1, Math.round(L / 2.4)); for (let i = 0; i < n; i++) { const p = a.map((v, k) => v + (b[k] - v) * i / n), q = a.map((v, k) => v + (b[k] - v) * (i + 1) / n); const gl = garland(p, q, 10, 0.28, 7); scene.add(gl); out.push(gl); } };
  seg([x0, y, z0], [x1, y, z0]);   // 뒷벽
  seg([x0, y, z0], [x0, y, box.z1 - 0.3]); seg([x1, y, z0], [x1, y, box.z1 - 0.3]);   // 옆벽
  if (!skipBackWreath) for (const fx of [0.2, 0.5, 0.8]) { const w = wreath(0.3); w.position.set(x0 + (x1 - x0) * fx, y - 0.8, z0 + 0.03); scene.add(w); }
  // 천장을 가로지르는 줄 전구 (앞뒤로 세 줄)
  for (const fz of [0.3, 0.55, 0.8]) { const z = box.z0 + (box.z1 - box.z0) * fz; const s = stringLights([x0, box.y1 + 0.05, z], [x1, box.y1 + 0.05, z], 22, 0.45); scene.add(s); out.push(s); }
  if (lightAt) { const pl = new THREE.PointLight('#ffcf8a', 2.2, 5.5, 1.6); pl.position.set(lightAt[0], lightAt[1], lightAt[2]); scene.add(pl); out.push({ userData: { tick: t => { pl.intensity = 2.0 + Math.sin(t * 3) * 0.25 + Math.sin(t * 7.3) * 0.1; } } }); }
  return out;
}
