// 보드게임 테이블 3D: 카드·종·게임 상자가 진짜 책상 위에 놓여 보이게 (모두가 보는 공개 정보만)
import * as THREE from 'three';
import { pcardCanvas, backCanvas, hwatuCanvas, bellCanvas, boxCanvas, bigTextCanvas, loadFaceImgs } from './bgcards.js';
import { HW, hwMonth } from './bgrules.js';

const texCache = new Map();
function tex(cv) { let t = texCache.get(cv); if (!t) { t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache.set(cv, t); } return t; }
const matCache = new Map();
const lam = (key, o) => { let m = matCache.get(key); if (!m) { m = new THREE.MeshLambertMaterial(o); matCache.set(key, m); } return m; };
const edgeMat = lam('edge', { color: '#f4efe6' });
const cardGeo = new Map();
const geoOf = (w, h, d) => { const k = w + '_' + h + '_' + d; let g = cardGeo.get(k); if (!g) { g = new THREE.BoxGeometry(w, d, h); cardGeo.set(k, g); } return g; };
// 바닥에 눕힌 카드 한 장 (윗면 = 앞, 아랫면 = 뒤)
function card(frontCv, backCv, w, h, d = 0.004) {
  const mats = [edgeMat, edgeMat, lam('f' + frontCv.__id, { map: tex(frontCv) }), lam('f' + backCv.__id, { map: tex(backCv) }), edgeMat, edgeMat];
  return new THREE.Mesh(geoOf(w, h, d), mats);
}
let cvId = 0; const idOf = cv => cv.__id || (cv.__id = ++cvId);
function C(front, back, w, h, d) { idOf(front); idOf(back); return card(front, back, w, h, d); }
function sprite(cv, w, h) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(cv), transparent: true, depthWrite: false })); s.scale.set(w, h, 1); s.renderOrder = 6; return s; }
function pill(text, bg = '#ff8a2a', fg = '#fff') {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const x = cv.getContext('2d');
  x.fillStyle = '#2a1f1a'; x.beginPath(); x.roundRect(4, 6, 248, 84, 42); x.fill(); x.fillStyle = bg; x.beginPath(); x.roundRect(10, 10, 236, 72, 36); x.fill();
  x.fillStyle = fg; x.font = '900 46px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 48);
  return cv;
}
function bellModel() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.025, 28), new THREE.MeshPhongMaterial({ color: '#1d1a22', shininess: 60 })); base.position.y = 0.0125; g.add(base);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.085, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhongMaterial({ color: '#c9ccd2', shininess: 120, specular: '#ffffff' })); dome.position.y = 0.024; dome.scale.y = 0.85; g.add(dome);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), new THREE.MeshPhongMaterial({ color: '#9aa0a8', shininess: 100 })); knob.position.y = 0.1; g.add(knob);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.02, 8), knob.material); stem.position.y = 0.09; g.add(stem);
  g.userData.dome = dome; return g;
}
function boxModel(game) {
  const cv = boxCanvas(game); idOf(cv);
  const side = lam('boxside' + game, { color: game === 'bell' ? '#6a4ad8' : game === 'onecard' ? '#e8473c' : '#d8302a' });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.26), [side, side, lam('box' + game, { map: tex(cv) }), side, side, side]);
  m.position.y = 0.035; return m;
}

export class TableView {
  constructor(scene, tb, seats) {
    this.tb = tb; this.g = new THREE.Group(); this.g.position.set(tb.x, tb.top + 0.001, tb.z); scene.add(this.g);
    this.seats = seats.filter(s => s.bg === tb.id).sort((a, b) => a.bgIdx - b.bgIdx);
    this.R = tb.cap === 2 ? 0.36 : 0.38;   // 테이블 중심 → 내 앞 카드 놓는 거리
    this.key = ''; this.anim = []; this.t = 0; this.prev = {};
    loadFaceImgs().then(() => { this.key = ''; this.render(); });
  }
  // 의자 번호 → 테이블 위 내 앞자리 (방향 u: 중심에서 그 사람 쪽)
  area(seatIdx, k = 1) { const s = this.seats[seatIdx] || this.seats[0]; const ux = s.x - this.tb.x, uz = s.z - this.tb.z, L = Math.hypot(ux, uz) || 1; return { x: ux / L * this.R * k, z: uz / L * this.R * k, yaw: Math.atan2(ux / L, uz / L), ux: ux / L, uz: uz / L }; }
  seatOf(uid) { const p = this.lobby && this.lobby.players.find(q => q.id === uid); return p && p.seat != null ? p.seat : (this.pub ? this.pub.players.indexOf(uid) : 0); }
  set(lobby, pub, myId) { this.lobby = lobby; this.pub = pub; this.myId = myId; this.render(); }
  clear() { for (const c of [...this.g.children]) this.g.remove(c); this.picks = []; }
  add(o, pick) { this.g.add(o); if (pick) { o.traverse(m => { if (m.isMesh) m.userData.bgPick = { tid: this.tb.id, act: pick }; }); } return o; }
  fly(mesh, from, flip = false) {   // 새로 놓인 카드: 손에서 날아와 내려앉는 연출
    const to = mesh.position.clone(), r0 = mesh.rotation.clone();
    this.anim.push({ m: mesh, from: new THREE.Vector3(from.x, 0.25, from.z), to, r0, flip, t: 0, d: 0.38 });
    mesh.position.set(from.x, 0.25, from.z);
  }
  render() {
    const L = this.lobby, P = this.pub;
    const playing = L && L.status === 'play' && P && P.game;
    const key = !L ? 'none' : playing ? `p${P.startedAt}_${P.seq}_${P.turn}_${P.over}` : `l${L.game}_${L.players.length}_${L.cap}_${L.bet}`;
    if (key === this.key) return; this.key = key;
    const prev = this.prev; this.prev = {};
    this.clear(); this.anim = []; this.turnRing = null; this.bell = null; this.floatS = null;
    if (!L || !playing) { this.renderLobby(L); return; }
    if (P.game === 'onecard') this.renderOneCard(P, prev);
    else if (P.game === 'bell') this.renderBell(P, prev);
    else this.renderHwatu(P, prev);
    // 차례 표시: 그 사람 앞 테이블에 초록 고리 + 머리 위 '차례'
    if (!P.over && P.turn) {
      const a = this.area(this.seatOf(P.turn), 1.05);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.13, 32), new THREE.MeshBasicMaterial({ color: '#3fae6a', transparent: true, opacity: 0.85, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(a.x, 0.003, a.z); this.add(ring); this.turnRing = ring;
      const s = this.seats[this.seatOf(P.turn)]; if (s && P.turn !== this.myId) { const tag = sprite(pill('차례'), 0.22, 0.085); tag.position.set(s.x - this.tb.x, 0.95, s.z - this.tb.z); this.add(tag); this.floatS = tag; }
    }
  }
  renderLobby(L) {
    const game = (L && L.game) || 'onecard', n = L ? L.players.length : 0, cap = this.tb.cap;
    const box = this.add(boxModel(game), 'peek'); box.rotation.y = 0.35;
    if (n > 0) { const s = sprite(bigTextCanvas(`${n}/${cap}`), 0.62, 0.31); s.position.set(0, 0.85, 0); this.add(s); this.floatS = s; }
  }
  renderOneCard(P, prev) {
    const W = 0.15, H = 0.22, back = backCanvas('card');
    // 가운데: 더미 (높이 = 남은 장수) · 맨 위 카드
    const deckH = Math.max(0.006, Math.min(0.06, P.deckN * 0.0016));
    const deck = this.add(C(back, back, W, H, deckH), 'draw'); deck.position.set(-0.11, deckH / 2, 0); deck.rotation.y = 0.08;
    const top = this.add(C(pcardCanvas(P.top), back, W, H)); const jit = ((P.pileN * 37) % 11 - 5) * 0.03;
    top.position.set(0.1, 0.006, 0); top.rotation.y = jit;
    for (let i = 1; i < Math.min(4, P.pileN); i++) { const u = this.add(C(back, back, W, H)); u.position.set(0.1 + (i % 2 ? 0.01 : -0.008), 0.002, (i - 2) * 0.006); u.rotation.y = jit + (i % 2 ? 0.25 : -0.2) * i; }
    if (P.attack) { const a = sprite(pill(`공격 +${P.attack}`, '#e8473c'), 0.36, 0.13); a.position.set(0, 0.42, 0); this.add(a); }
    if (P.suit && ['S', 'H', 'D', 'C'].includes(P.suit)) { const s = sprite(bigTextCanvas({ S: '♠', H: '♥', D: '♦', C: '♣' }[P.suit], { w: 256, h: 256, font: 170, fill: P.suit === 'H' || P.suit === 'D' ? '#e8473c' : '#2a3a6a', sw: 16 }), 0.16, 0.16); s.position.set(0.1, 0.28, 0); this.add(s); }
    // 각자 앞: 뒤집힌 카드 부채꼴 (장수만큼)
    for (const uid of P.players) {
      const n = P.counts[uid] || 0, a = this.area(this.seatOf(uid)); if (!P.alive[uid]) continue;
      const shown = Math.min(n, 12);
      for (let i = 0; i < shown; i++) {
        const k = shown > 1 ? i / (shown - 1) - 0.5 : 0, m = this.add(C(back, back, W * 0.8, H * 0.8));
        const ang = a.yaw + k * 0.9, rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
        m.position.set(a.x + rx * k * 0.22 - a.ux * Math.abs(k) * 0.04, 0.003 + i * 0.0012, a.z + rz * k * 0.22 - a.uz * Math.abs(k) * 0.04); m.rotation.y = ang;
      }
      const cnt = sprite(pill(`${n}장`, '#2a3a6a'), 0.2, 0.075); cnt.position.set(a.x * 1.15, 0.16, a.z * 1.15); this.add(cnt);
      // 방금 카드를 낸 사람 → 그 사람 앞에서 날아옴
      if (prev.counts && prev.counts[uid] != null && prev.counts[uid] > n && prev.top !== P.top) this.fly(top, a, true);
    }
    this.prev = { counts: { ...P.counts }, top: P.top };
  }
  renderBell(P, prev) {
    const W = 0.16, back = backCanvas('bell');
    const bell = this.add(bellModel(), 'bell'); this.bell = bell;
    for (const uid of P.players) {
      const a = this.area(this.seatOf(uid)), rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
      const n = P.down[uid] || 0;
      if (n) { const h = Math.max(0.004, Math.min(0.05, n * 0.0011)); const st = this.add(C(back, back, W, W, h), uid === this.myId ? 'flip' : null); st.position.set(a.x + rx * 0.12, h / 2, a.z + rz * 0.12); st.rotation.y = a.yaw; }
      const up = P.up[uid];
      if (up) {
        const upN = P.upN[uid] || 1;
        for (let i = 1; i < Math.min(3, upN); i++) { const u = this.add(C(back, back, W, W)); u.position.set(a.x * 0.55 - rx * 0.05 + i * 0.006, 0.002, a.z * 0.55 - rz * 0.05 - i * 0.006); u.rotation.y = a.yaw + i * 0.15; }
        const m = this.add(C(bellCanvas(up), back, W, W)); m.position.set(a.x * 0.55 - rx * 0.05, 0.006, a.z * 0.55 - rz * 0.05); m.rotation.y = a.yaw;
        const pk = prev.up && prev.up[uid];
        if (!pk || pk.c !== up.c || pk.n !== up.n || (prev.upN && prev.upN[uid] !== upN)) if (prev.up) this.fly(m, { x: a.x + rx * 0.12, z: a.z + rz * 0.12 }, true);
      }
      const cnt = sprite(pill(`${n + (P.upN[uid] || 0)}장`, P.alive[uid] ? '#2a3a6a' : '#9a9a9a'), 0.2, 0.075); cnt.position.set(a.x * 1.2, 0.16, a.z * 1.2); this.add(cnt);
    }
    if (P.bellAt && P.bellAt !== prev.bellAt && prev.up) this.ring = 0.6;
    this.prev = { up: { ...P.up }, upN: { ...P.upN }, bellAt: P.bellAt };
  }
  renderHwatu(P, prev) {
    const W = 0.1, H = 0.16, back = backCanvas('hw'), small = 0.72;
    // 가운데 더미
    const ph = Math.max(0.005, P.pileN * 0.0012); const pile = this.add(C(back, back, W, H, ph)); pile.position.set(0, ph / 2, 0);
    // 바닥 패: 같은 달끼리 겹쳐서 둥글게
    const groups = {}; for (const c of P.floor) (groups[hwMonth(c)] = groups[hwMonth(c)] || []).push(c);
    const ms = Object.keys(groups).map(Number).sort((a, b) => a - b), rx0 = this.tb.cap === 2 ? 0.17 : 0.24, rz0 = this.tb.cap === 2 ? 0.27 : 0.24;
    ms.forEach((m, i) => {
      const ang = (i / Math.max(ms.length, 6)) * Math.PI * 2 + 0.3, cx = Math.cos(ang) * rx0, cz = Math.sin(ang) * rz0;
      groups[m].forEach((c, j) => { const k = this.add(C(hwatuCanvas(c), back, W, H)); k.position.set(cx + j * 0.025, 0.003 + j * 0.002, cz + j * 0.012); k.rotation.y = -0.1 + j * 0.12;
        if (prev.floor && !prev.floor.includes(c) && P.lastFx) { const by = P.lastFx.by; this.fly(k, by ? this.area(this.seatOf(by)) : { x: 0, z: 0 }, true); } });
    });
    // 각자 앞: 가져온 패 (광·열끗·띠·피 묶음) + 남은 손패(뒤집힌)
    for (const uid of P.players) {
      const a = this.area(this.seatOf(uid), 1.08), rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
      const caps = (P.caps[uid] || []), grp = { G: [], Y: [], R: [], P: [] }; for (const c of caps) grp[HW[c].t === 'PP' ? 'P' : HW[c].t].push(c);
      ['G', 'Y', 'R', 'P'].forEach((t, gi) => {
        const off = (gi - 1.5) * 0.085; const list = grp[t];
        list.slice(-5).forEach((c, j) => { const k = this.add(C(hwatuCanvas(c), back, W * small, H * small)); k.position.set(a.x + rx * off + a.ux * j * 0.012, 0.003 + j * 0.0015, a.z + rz * off + a.uz * j * 0.012); k.rotation.y = a.yaw; });
      });
      const sc = P.scores[uid]; const lab = sprite(pill(`${sc.total}점${P.go[uid] ? ` ${P.go[uid]}고` : ''}`, uid === P.chooser ? '#e8473c' : '#2a3a6a'), 0.22, 0.08); lab.position.set(a.x * 1.15, 0.17, a.z * 1.15); this.add(lab);
      // 손패 (뒤집힌 부채꼴)
      const n = P.counts[uid] || 0, sh = Math.min(n, 10), b = this.area(this.seatOf(uid), 1.42);
      for (let i = 0; i < sh; i++) { const k2 = sh > 1 ? i / (sh - 1) - 0.5 : 0; const m = this.add(C(back, back, W * 0.7, H * 0.7)); m.position.set(b.x + rx * k2 * 0.16, 0.003 + i * 0.001, b.z + rz * k2 * 0.16); m.rotation.y = a.yaw + k2 * 0.6; }
    }
    if (P.lastFx && P.lastFx.fx && P.lastFx.fx.length && P.lastFx.at !== prev.fxAt) { const s = sprite(pill(P.lastFx.fx[0] + '!', '#e8473c'), 0.4, 0.15); s.position.set(0, 0.45, 0); this.add(s); this.fxS = { s, t: 0 }; }
    this.prev = { floor: P.floor.slice(), fxAt: P.lastFx ? P.lastFx.at : 0 };
  }
  tick(dt) {
    this.t += dt;
    for (let i = this.anim.length - 1; i >= 0; i--) {
      const A = this.anim[i]; A.t += dt; const k = Math.min(1, A.t / A.d), e = 1 - (1 - k) ** 3;
      A.m.position.lerpVectors(A.from, A.to, e); A.m.position.y = A.to.y + Math.sin(k * Math.PI) * 0.12 * (1 - k * 0.3);
      if (A.flip) A.m.rotation.z = (1 - e) * Math.PI;
      if (k >= 1) { A.m.position.copy(A.to); A.m.rotation.z = 0; this.anim.splice(i, 1); }
    }
    if (this.turnRing) { const s = 1 + 0.12 * Math.sin(this.t * 5); this.turnRing.scale.set(s, s, s); }
    if (this.floatS) this.floatS.position.y = (this.floatS.userData.y0 ?? (this.floatS.userData.y0 = this.floatS.position.y)) + Math.sin(this.t * 2.2) * 0.025;
    if (this.bell && this.ring > 0) { this.ring -= dt; const d = this.bell.userData.dome; d.scale.y = 0.85 - Math.max(0, Math.sin(this.ring * 30)) * 0.12; d.rotation.z = Math.sin(this.ring * 40) * 0.08 * this.ring; }
    if (this.fxS) { this.fxS.t += dt; this.fxS.s.position.y = 0.45 + this.fxS.t * 0.2; this.fxS.s.material.opacity = Math.max(0, 1 - this.fxS.t / 1.4); if (this.fxS.t > 1.4) { this.g.remove(this.fxS.s); this.fxS = null; } }
  }
  ringBell() { this.ring = 0.6; }
  dispose() { this.g.parent && this.g.parent.remove(this.g); }
}
