// 3D 가챠머신 — 누르면 카메라가 다가가고, 손잡이를 돌리면 캡슐이 나오고, 캡슐을 누르면 열림
import * as THREE from 'three';
import { GACHA_MACHINES, ITEM, FIVE_MULT } from './catalog.js';
import { RARITY } from './data.js';
import { itemIcon } from './itemicons.js';
import { h, toast, modal, updateWallet, itemThumb, rarityBadge } from './ui.js';
import { ic } from './icons.js';

const T = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, ...o });
const mk = (geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = null) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); if (s) m.scale.set(...s); return m; };
function rbox(w, hh, d, r) {
  const sh = new THREE.Shape(), x = -w / 2, y = -hh / 2;
  sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + hh - r); sh.quadraticCurveTo(x + w, y + hh, x + w - r, y + hh);
  sh.lineTo(x + r, y + hh); sh.quadraticCurveTo(x, y + hh, x, y + hh - r); sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(sh, { depth: d - r * 0.6, bevelEnabled: true, bevelSize: r * 0.3, bevelThickness: r * 0.3, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, -(d - r * 0.6) / 2); return g;
}
const CAP_COLS = ['#ff7a8a', '#ffd25a', '#7fd0ff', '#a6e3a0', '#c9a8ff', '#ffb066'];
export function capsule(color = '#ff7a8a', r = 0.085) {
  const g = new THREE.Group(), top = new THREE.Group(), bot = new THREE.Group();
  top.add(mk(new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), T(color)));
  bot.add(mk(new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), T('#ffffff')));
  bot.add(mk(new THREE.CylinderGeometry(r * 1.02, r * 1.02, r * 0.18, 18), T('#f2f2f2'), [0, r * 0.02, 0]));
  g.add(top, bot); g.userData = { top, bot }; return g;
}
// 앞면 그림판: 안에 든 아이템 그림 + 이름
async function posterTex(M, kind) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 384; const x = cv.getContext('2d');
  x.fillStyle = '#fffaf2'; x.fillRect(0, 0, 512, 384); x.fillStyle = M.color; x.fillRect(0, 0, 512, 70);
  x.fillStyle = '#fff'; x.font = '900 40px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(M.name, 256, 37);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const ids = Object.values(ITEM).filter(i => i.src === M.id);
  const cols = ids.length > 8 ? 5 : 4, cw = 512 / cols, rows = Math.ceil(ids.length / cols), chh = Math.min(150, 300 / rows);
  ids.forEach((it, i) => { const cx = (i % cols) * cw + cw / 2, cy = 80 + Math.floor(i / cols) * chh + chh / 2 - 8; x.fillStyle = RARITY[it.rarity].color + '33'; x.beginPath(); x.arc(cx, cy, Math.min(cw, chh) * 0.42, 0, 7); x.fill(); });
  tex.needsUpdate = true;
  (async () => {
    for (let i = 0; i < ids.length; i++) {
      const it = ids[i]; const u = await itemIcon(it.id, kind, 128); const img = new Image(); await new Promise(r => { img.onload = r; img.onerror = r; img.src = u; });
      const cx = (i % cols) * cw + cw / 2, cy = 80 + Math.floor(i / cols) * chh + chh / 2 - 8, s = Math.min(cw, chh) * 0.86;
      x.drawImage(img, cx - s / 2, cy - s / 2, s, s);
      x.fillStyle = '#5b3f24'; x.font = '700 15px sans-serif'; x.fillText(it.name.replace('시크릿: ', '★'), cx, cy + s / 2 - 2);
      tex.needsUpdate = true;
    }
  })();
  return tex;
}
// 가챠(기계·가게 랜덤 뽑기) 안에 든 아이템 크게 보기: 보유 표시 + 확률
export async function lineupModal(api, me, src, name) {
  const owned = new Set((await api.inventory().catch(() => [])).map(x => x.item));
  const ids = Object.values(ITEM).filter(i => i.src === src).sort((a, b) => 'legend rare common'.indexOf(a.rarity) - 'legend rare common'.indexOf(b.rarity));
  const has = r => ids.some(i => i.rarity === r);
  const odds = has('legend') ? '일반 70% · 레어 25% · 전설 5%' : has('rare') ? '일반 · 레어' : '';
  return modal(name + ' 안에 든 것', h('div', { class: 'list' }, h('p', { class: 'muted', style: { margin: 0 } }, `가진 것 ${ids.filter(i => owned.has(i.id)).length}/${ids.length}` + (odds ? ' · ' + odds : '')),
    h('div', { class: 'grid gm-lineup' }, ...ids.map(it => h('div', { class: 'slot-item' + (owned.has(it.id) ? ' on' : '') }, itemThumb(it.id, me.equip.char || me.starter || 'yellow'), it.name, h('div', {}, rarityBadge(it.rarity), owned.has(it.id) ? h('span', { class: 'lock-tag' }, '보유') : null))))));
}
export function buildMachine(mid, kind = 'yellow') {
  const M = GACHA_MACHINES.find(m => m.id === mid);
  const g = new THREE.Group(); g.userData.machine = mid;
  const body = T(M.color), dark = T('#5b4636'), white = T('#fffaf2');
  g.add(mk(rbox(0.86, 0.92, 0.72, 0.1), body, [0, 0.46, 0]));                      // 몸통
  g.add(mk(rbox(0.9, 0.08, 0.76, 0.04), white, [0, 0.95, 0]));                      // 위 테두리
  const poster = mk(new THREE.PlaneGeometry(0.62, 0.4), new THREE.MeshBasicMaterial({ color: '#ffffff' }), [0, 0.68, 0.392]); g.add(poster);   // 안에 든 것 그림
  posterTex(M, kind).then(t => { poster.material.map = t; poster.material.needsUpdate = true; });
  g.add(mk(new THREE.BoxGeometry(0.66, 0.44, 0.03), white, [0, 0.68, 0.37]));
  // 손잡이 (돌림판)
  const crank = new THREE.Group(); crank.position.set(0.18, 0.3, 0.385);
  crank.add(mk(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 24), T('#c9ced8'), [0, 0, 0], [Math.PI / 2, 0, 0]));
  crank.add(mk(new THREE.BoxGeometry(0.2, 0.045, 0.06), T('#ff6b6b'), [0, 0, 0.04]));
  crank.add(mk(new THREE.SphereGeometry(0.035, 12, 8), T('#ff6b6b'), [0.09, 0, 0.07]));
  g.add(crank); g.userData.crank = crank;
  // 캡슐 나오는 곳
  g.add(mk(new THREE.BoxGeometry(0.24, 0.18, 0.04), dark, [-0.17, 0.2, 0.36]));
  g.add(mk(new THREE.BoxGeometry(0.28, 0.04, 0.16), white, [-0.17, 0.08, 0.42]));
  g.add(mk(new THREE.BoxGeometry(0.06, 0.1, 0.03), T('#c9ced8'), [0.18, 0.12, 0.375]));   // 동전 넣는 곳
  // 투명 구 + 캡슐
  const dome = mk(new THREE.SphereGeometry(0.42, 32, 20), new THREE.MeshPhongMaterial({ color: '#eaf6ff', transparent: true, opacity: 0.28, shininess: 90, depthWrite: false, side: THREE.FrontSide }), [0, 1.38, 0]);
  dome.renderOrder = 5; g.add(dome);
  g.add(mk(new THREE.CylinderGeometry(0.3, 0.38, 0.06, 24), T(M.color), [0, 1.0, 0]));
  g.add(mk(new THREE.SphereGeometry(0.06, 12, 8), T(M.color), [0, 1.82, 0]));
  const caps = new THREE.Group(); caps.position.set(0, 1.38, 0); g.add(caps);
  let s = 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 22; i++) { const c = capsule(CAP_COLS[i % 6], 0.085); const a = rnd() * 6.28, rr = rnd() * 0.28, y = -0.3 + Math.floor(i / 7) * 0.13 + rnd() * 0.04; c.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr); c.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); caps.add(c); }
  g.userData.caps = caps;
  // 이름표 (기계 위)
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d'); x.fillStyle = M.color; x.beginPath(); x.roundRect(0, 0, 256, 64, 24); x.fill(); x.fillStyle = '#fff'; x.font = '900 26px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(`${M.price}멸치`, 128, 33);
  const tt = new THREE.CanvasTexture(cv); tt.colorSpace = THREE.SRGBColorSpace;
  g.add(mk(new THREE.PlaneGeometry(0.4, 0.1), new THREE.MeshBasicMaterial({ map: tt, transparent: true }), [0.08, 0.05, 0.392]));
  g.traverse(o => { o.userData.machine = mid; });
  return g;
}

/* ---------- 뽑기 화면: 줌인 → 손잡이 → 캡슐 → 열기 → 줌아웃 ---------- */
export function playMachine({ root, camera, controls, machine, api, me, onDone, renderer }) {
  const mid = machine.userData.machine, M = GACHA_MACHINES.find(m => m.id === mid);
  const wp = new THREE.Vector3(); machine.getWorldPosition(wp); const q = new THREE.Quaternion(); machine.getWorldQuaternion(q); const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(q); const sc = new THREE.Vector3(); machine.getWorldScale(sc); const S = sc.x;
  const save = { pos: camera.position.clone(), tgt: controls.target.clone(), en: controls.enabled };
  // 기계가 화면 가운데 오도록: 높이(약 1.9)에 맞춰 거리 계산, 아래 버튼 칸만큼 살짝 위로
  const half = Math.tan(camera.fov * Math.PI / 360), fitH = 3.0 * S, fitW = 1.5 * S / Math.max(0.3, camera.aspect);
  const dist = Math.max(fitH, fitW) / 2 / half + 0.36 * S, visH = 2 * dist * half;
  const cy = 0.98 * S - visH * 0.1;
  const goPos = wp.clone().addScaledVector(fwd, dist).add(new THREE.Vector3(0, cy + 0.18 * S, 0)), goTgt = wp.clone().add(new THREE.Vector3(0, cy, 0));
  controls.enabled = false;
  let anim = { t: 0, from: camera.position.clone(), fromT: controls.target.clone(), to: goPos, toT: goTgt, dur: 0.7 };
  const ui = h('div', { class: 'gm-ui' }); root.append(ui); root.classList.add('playing');
  const crank = machine.userData.crank, caps = machine.userData.caps;
  let state = 'pick', count = 1, turned = 0, out = [], results = null, alive = true, done = false, complete = null;
  api.completedMachines().then(l => { done = l.includes(mid); if (state === 'pick' && alive) draw(); });
  const have = () => +(document.getElementById('w-melchi')?.textContent ?? me.melchi);
  const draw = () => {
    ui.innerHTML = '';
    const top = h('div', { class: 'gm-top' }, h('b', {}, M.name), state === 'pick' ? h('button', { class: 'gm-look', onclick: () => lineup() }, ic('search', 18), '안에 뭐가 있어?') : null, h('button', { class: 'gm-x', 'aria-label': '나가기', onclick: () => close() }, '✕'));
    ui.append(top);
    if (state === 'pick' && done) ui.append(h('div', { class: 'gm-bot' }, h('div', { class: 'allclear' }, ic('goldfish', 20), ' 올클리어! 이 기계는 다 모았어'), h('button', { class: 'btn ghost', onclick: () => close() }, '돌아가기')));
    else if (state === 'pick') ui.append(h('div', { class: 'gm-bot' }, h('p', {}, '몇 번 돌릴까?'), h('div', { class: 'row' },
      h('button', { class: 'btn', disabled: have() < M.price, onclick: () => { count = 1; state = 'turn'; draw(); } }, h('span', {}, '1회'), h('small', {}, ic('fish', 16), ` ${M.price}`)),
      h('button', { class: 'btn pink', disabled: have() < M.price * FIVE_MULT, onclick: () => { count = 5; state = 'turn'; draw(); } }, h('span', {}, '5연뽑'), h('small', {}, ic('fish', 16), ` ${M.price * FIVE_MULT} (1회 할인)`)))));
    if (state === 'turn') ui.append(h('div', { class: 'gm-bot' }, h('p', {}, count > 1 ? `손잡이를 빙글 돌려줘! (${count}개)` : '손잡이를 빙글 돌려줘!'), h('div', { class: 'gm-meter' }, h('i', { style: { width: Math.min(100, turned / (Math.PI * 2) * 100) + '%' } })), h('p', { class: 'muted' }, '손잡이를 손가락으로 돌리거나, 꾹꾹 눌러도 돌아가')));
    if (state === 'wait') ui.append(h('div', { class: 'gm-bot' }, h('p', {}, '데굴데굴…')));
    if (state === 'open') ui.append(h('div', { class: 'gm-bot' }, h('p', {}, out.length > 1 ? '캡슐을 눌러서 열어봐!' : '캡슐을 눌러서 열어봐!'), out.length > 1 ? h('button', { class: 'btn ghost', onclick: () => out.filter(c => !c.userData.opened).forEach(openCap) }, '모두 열기') : null));
  };
  const lineup = () => lineupModal(api, me, mid, M.name);
  draw();
  // 손잡이 돌리기: 화면에서 손잡이 중심을 기준으로 각도 변화만큼
  const cw = new THREE.Vector3(); let dragA = null;
  const crankScreen = () => { crank.getWorldPosition(cw); cw.project(camera); const r = renderer.domElement.getBoundingClientRect(); return [r.left + (cw.x + 1) / 2 * r.width, r.top + (1 - cw.y) / 2 * r.height]; };
  const addTurn = da => { if (state !== 'turn') return; turned += Math.abs(da); crank.rotation.z -= Math.abs(da); caps.rotation.y += Math.abs(da) * 0.3; caps.children.forEach((c, i) => c.position.y += Math.sin(turned * 3 + i) * 0.002); const bar = ui.querySelector('.gm-meter i'); if (bar) bar.style.width = Math.min(100, turned / (Math.PI * 2) * 100) + '%'; if (turned >= Math.PI * 2) doPull(); };
  const pd = e => { if (state !== 'turn') return; const [cx, cy] = crankScreen(); dragA = Math.atan2(e.clientY - cy, e.clientX - cx); e.preventDefault(); };
  const pm = e => { if (dragA == null || state !== 'turn') return; const [cx, cy] = crankScreen(); const a = Math.atan2(e.clientY - cy, e.clientX - cx); let d = a - dragA; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; dragA = a; addTurn(d); };
  const pu = () => { if (dragA != null && state === 'turn' && turned < 0.2) addTurn(Math.PI / 2); dragA = null; };
  const tapCap = e => {
    if (state !== 'open') return; const r = renderer.domElement.getBoundingClientRect(); const v = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(v, camera); const hit = ray.intersectObjects(out, true)[0]; if (!hit) return; let o = hit.object; while (o && !out.includes(o)) o = o.parent; if (o) openCap(o);
  };
  const el = renderer.domElement; el.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu); el.addEventListener('click', tapCap);
  async function doPull() {
    state = 'wait'; draw();
    const r = await api.shopPull(mid, count);
    if (!r.ok) { toast(r.msg); state = 'pick'; turned = 0; draw(); return; }
    updateWallet(r.melchi, r.gold); results = r.results; complete = r.complete;
    // 캡슐이 하나씩 굴러 나옴
    results.forEach((res, i) => setTimeout(() => { if (!alive) return; const c = capsule(CAP_COLS[(i * 2 + 1) % 6], 0.075); c.userData.res = res; c.position.set(-0.17 + (i - (results.length - 1) / 2) * 0.0, 0.2, 0.34); machine.add(c); c.userData.drop = { t: 0, i, n: results.length }; out.push(c); if (out.length === results.length) setTimeout(() => { state = 'open'; draw(); }, 500); }, 250 + i * 320));
  }
  function openCap(c) {
    if (c.userData.opened) return; c.userData.opened = true; c.userData.openT = 0;
    setTimeout(() => reveal(c.userData.res), 450);
  }
  let shown = 0;
  function reveal(res) {
    const it = ITEM[res.item]; const img = h('img', { class: 'gm-prize', alt: it.name }); itemIcon(res.item, me.equip.char || 'yellow', 200).then(u => img.src = u);
    const box = h('div', { class: 'gm-reveal ' + it.rarity }, img, h('span', { class: 'badge', style: { background: RARITY[it.rarity].color } }, RARITY[it.rarity].label), h('b', {}, it.name), h('small', {}, res.dup ? (res.gold ? `이미 있어서 황금멸치 ${res.gold}마리로 바꿨어` : `이미 있어서 멸치 ${res.melchi}마리로 바꿨어`) : it.desc));
    ui.append(box); setTimeout(() => box.classList.add('in'), 10);
    box.onclick = () => box.remove();
    shown++;
    if (shown >= results.length && complete) setTimeout(() => toast(`올클리어! 황금멸치 ${complete.gold}마리를 받았어`, 'gold', 'goldfish'), 300);
    if (shown >= results.length) setTimeout(() => { if (!alive) return; ui.querySelector('.gm-bot')?.remove(); ui.append(h('div', { class: 'gm-bot' }, h('button', { class: 'btn', onclick: () => close(true) }, '좋아!'), h('button', { class: 'btn ghost', onclick: () => { close(true); location.hash = '#/storage'; } }, '보관함 가기'))); }, 600);
  }
  function close(got) {
    if (!alive) return; alive = false;
    el.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); el.removeEventListener('click', tapCap);
    ui.remove(); root.classList.remove('playing'); out.forEach(c => machine.remove(c));
    anim = { t: 0, from: camera.position.clone(), fromT: controls.target.clone(), to: save.pos, toT: save.tgt, dur: 0.6, end: () => { controls.enabled = save.en; onDone && onDone(got ? results : null); } };
  }
  // 매 프레임 (방/거리 루프에서 호출)
  return {
    get active() { return alive || (anim && anim.t < anim.dur); },
    tick(dt) {
      if (anim && anim.t < anim.dur) { anim.t += dt; const k = Math.min(1, anim.t / anim.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; camera.position.lerpVectors(anim.from, anim.to, e); controls.target.lerpVectors(anim.fromT, anim.toT, e); camera.lookAt(controls.target); if (k >= 1 && anim.end) { const f = anim.end; anim.end = null; f(); } }
      for (const c of out) {
        const d = c.userData.drop; if (d && d.t < 1) { d.t = Math.min(1, d.t + dt * 2.2); const x0 = -0.17, sp = d.n > 1 ? 0.13 : 0; const tx = x0 + (d.i - (d.n - 1) / 2) * sp * 0.9; const k = d.t; c.position.set(tx * k + x0 * (1 - k), 0.2 - 0.07 * k + Math.abs(Math.sin(k * Math.PI * 2.2)) * 0.06 * (1 - k), 0.34 + 0.24 * k); c.rotation.z = k * 6; if (d.n > 3) c.position.z += (d.i % 2) * 0.08 * k; }
        if (c.userData.opened && c.userData.openT < 1) { c.userData.openT = Math.min(1, c.userData.openT + dt * 2.5); const k = c.userData.openT; c.userData.top.position.y = k * 0.12; c.userData.top.rotation.z = k * 1.2; c.userData.bot.position.y = -k * 0.02; if (k >= 1) { c.userData.top.visible = false; } }
      }
    },
    close,
  };
}
