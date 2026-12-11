// 화면 도우미: 요소 만들기, 토스트, 모달, 작은 3D 무대, 아이템 썸네일
import * as THREE from 'three';
import { ITEM } from './catalog.js';
import { itemIcon } from './itemicons.js';
import { Cat, renderPortrait, renderAccessory, CAT_KINDS } from './cat3d.js';
import { ALL_ITEMS, PFP_BGS, RARITY } from './data.js';
import { ic, sticker } from './icons.js';

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) { if (c == null || c === false) continue; el.append(c.nodeType ? c : document.createTextNode(c)); }
  return el;
}
const EMO = / ?[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{23F0}-\u{23FF}\u{FE0F}\u{200D}]+/gu;
export function toast(msg, kind = '', icon = null) {
  if (typeof msg === 'string') msg = msg.replace(EMO, '').trim();
  if (!icon) icon = kind === 'gold' ? 'goldfish' : kind === 'good' ? null : null;
  const t = h('div', { class: 'toast ' + kind }, icon ? ic(icon, 20) : null, msg);
  document.getElementById('toast').append(t);
  setTimeout(() => t.remove(), 2600);
}
export function modal(title, body, { onClose } = {}) {
  const bg = h('div', { class: 'modal-bg' });
  // 코드에서 닫을 땐 onClose 안 부름 (바깥 눌러 취소할 때만)
  const close = (dismiss = false) => { if (!bg.isConnected) return; bg.remove(); dismiss && onClose && onClose(); };
  if (typeof title === 'string') title = title.replace(EMO, '').trim();
  const box = h('div', { class: 'modal' }, h('button', { class: 'modal-x', 'aria-label': '닫기', onclick: () => close(true) }, '✕'), title ? h('h2', { style: { paddingRight: '40px' } }, title) : null, body);
  bg.append(box);
  bg.addEventListener('click', e => { if (e.target === bg) close(true); });
  document.body.append(bg);
  return { close, box };
}
export function confirmBox(title, text, okLabel = '확인') {
  return new Promise(res => {
    const m = modal(title, h('div', {}, h('p', { class: 'muted', style: { margin: '0 0 12px', fontSize: '15px', lineHeight: 1.5 } }, text),
      h('div', { class: 'row' }, h('button', { class: 'btn ghost grow', onclick: () => { m.close(); res(false); } }, '취소'),
        h('button', { class: 'btn grow', onclick: () => { m.close(); res(true); } }, okLabel))), { onClose: () => res(false) });
  });
}
export const fmtTime = sec => { sec = Math.floor(sec); const hh = Math.floor(sec / 3600), mm = Math.floor(sec % 3600 / 60); return hh ? `${hh}시간 ${mm}분` : `${mm}분`; };
export const fmtClock = sec => { sec = Math.max(0, Math.floor(sec)); const hh = Math.floor(sec / 3600), mm = Math.floor(sec % 3600 / 60), ss = sec % 60; return (hh ? hh + ':' : '') + String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0'); };
export function wallet(me) {
  return h('div', { class: 'wallet' },
    h('div', { class: 'coin', title: '멸치 (공부 10분 = 1마리)' }, ic('fish', 22), h('span', { id: 'w-melchi' }, me.melchi)),
    h('div', { class: 'coin gold', title: '황금멸치' }, ic('goldfish', 22), h('span', { id: 'w-gold' }, me.gold)));
}
export function updateWallet(m, g) { const a = document.getElementById('w-melchi'), b = document.getElementById('w-gold'); if (a && m != null) a.textContent = m; if (b && g != null) b.textContent = g; }
export function topbar(title, { back = '#/home', right = null } = {}) {
  return h('div', { class: 'topbar' }, back ? h('button', { class: 'back', 'aria-label': '뒤로', onclick: () => { location.hash = back; } }, ic('back', 22)) : null, h('h1', {}, title), right);
}
export const rarityBadge = r => h('span', { class: 'badge', style: { background: RARITY[r].color } }, RARITY[r].label);

/* ---------- 프로필 사진 그리기 (캐시) ---------- */
const pfpCache = new Map();
function drawBg(ctx, key, S) {
  const [a, b] = PFP_BGS[key] || ['#ffe9cf', '#ffd2a1'];
  ctx.fillStyle = a; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = b;
  const pat = key;
  if (pat === 'dots') for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { ctx.beginPath(); ctx.arc(x * 36 + (y % 2) * 18, y * 36, 6, 0, 7); ctx.fill(); }
  else if (pat === 'check') { ctx.globalAlpha = .35; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) ctx.fillRect(x * 32, y * 32, 32, 32); ctx.globalAlpha = 1; }
  else if (pat === 'stripes' ) { ctx.globalAlpha = .5; for (let i = -8; i < 16; i++) { ctx.save(); ctx.translate(i * 32, 0); ctx.rotate(-0.5); ctx.fillRect(0, -50, 14, 400); ctx.restore(); } ctx.globalAlpha = 1; }
  else if (pat === 'stars' || pat === 'night') { for (let i = 0; i < 26; i++) { ctx.globalAlpha = .5 + Math.random() * .5; const x = Math.random() * S, y = Math.random() * S, r = 1.5 + Math.random() * 3; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
  else if (pat === 'hearts' || pat === 'sakura') { ctx.font = '26px serif'; ctx.globalAlpha = .55; for (let i = 0; i < 14; i++) ctx.fillText(pat === 'hearts' ? '♥' : '✿', (i * 67) % S, (i * 43 + 20) % S); ctx.globalAlpha = 1; }
  else if (pat === 'sunset' || pat === 'rainbow' || pat === 'gold') { const g = ctx.createLinearGradient(0, 0, 0, S); g.addColorStop(0, a); g.addColorStop(1, b); ctx.fillStyle = g; ctx.fillRect(0, 0, S, S); }
  else { const g = ctx.createRadialGradient(S / 2, S * 0.4, 10, S / 2, S / 2, S * 0.7); g.addColorStop(0, a); g.addColorStop(1, b); ctx.fillStyle = g; ctx.fillRect(0, 0, S, S); }
}
export async function pfpImage(pfpId, fallbackKind = 'yellow') {
  const it = pfpId ? ALL_ITEMS[pfpId] : null;
  const key = it ? it.id : 'default_' + fallbackKind;
  if (pfpCache.has(key)) return pfpCache.get(key);
  const p = (async () => {
    const kind = it ? it.kind : fallbackKind;
    const accKeys = it ? it.acc.map(a => ALL_ITEMS[a].key) : [];
    const port = await renderPortrait(kind, accKeys, { headOnly: true, size: 256 });
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const ctx = c.getContext('2d');
    drawBg(ctx, it ? it.bg : 'peach', S);
    const img = new Image(); img.src = port; await img.decode();
    ctx.drawImage(img, 0, 8, S, S);
    return c.toDataURL('image/png');
  })();
  pfpCache.set(key, p); return p;
}
export function avatarImg(user, cls = 'avatar') {
  const img = h('img', { class: cls, alt: user?.nick || '' });
  if (user?.photo) { img.src = user.photo; img.classList.add('photo'); return img; }   // 직접 올린 사진이 먼저
  pfpImage(user?.equip?.pfp, user?.equip?.char || user?.starter || 'yellow').then(u => img.src = u);
  return img;
}
// 아이템 썸네일 (이모지 / 프로필사진 / 악세사리 / 캐릭터)
const thumbCache = new Map();
export function itemThumb(id, kind = 'yellow') {
  const it = ALL_ITEMS[id]; const box = h('div', { class: 'thumb' });
  if (!it) return box;
  if (ITEM[id]) { const img = h('img', { alt: '', title: it.name }); box.append(img); box.classList.add('loading'); img.onload = () => box.classList.remove('loading'); itemIcon(id, kind, 140).then(u => img.src = u); return box; }
  if (it.type === 'emoji') { box.append(sticker(it.id, 44)); return box; }
  const img = h('img', { alt: it.name }); box.append(img);
  if (it.type === 'pfp') pfpImage(id).then(u => img.src = u);
  else {
    if (!thumbCache.has(id)) thumbCache.set(id, it.type === 'char' ? renderPortrait(it.kind, [], { headOnly: true, size: 160 }) : renderAccessory(it.key, 160));
    thumbCache.get(id).then(u => img.src = u);
  }
  return box;
}

/* ---------- 작은 3D 무대 (홈·프로필·보관함 미리보기) ---------- */
export function miniStage(container, { kind = 'yellow', acc = [], cam = [0, 1.25, 6.4], look = [0, 1.0, 0], fov = 28, onTap = null, extra = [], ground = false, spin = 0 } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' });
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8c8b0, 2.2));
  const dl = new THREE.DirectionalLight(0xffffff, 1.2); dl.position.set(1, 2, 3); scene.add(dl);
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 50); camera.position.set(...cam); camera.lookAt(...look);
  const cats = [];
  const add = (k, a, x = 0, z = 0) => { const c = new Cat(k); c.equip(a.map(id => ALL_ITEMS[id]?.key || id)); c.root.position.set(x, 0, z); scene.add(c.root); cats.push(c); return c; };
  const main = kind ? add(kind, acc) : null; let cur = main;
  if (ground) { // 바닥 러그 + 발밑 그림자 (떠 보이지 않게)
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.25, 48), new THREE.MeshLambertMaterial({ color: '#ffd9b3' })); rug.rotation.x = -Math.PI / 2; rug.scale.set(1.25, 0.8, 1); rug.position.y = -0.005; scene.add(rug);
    const rim = new THREE.Mesh(new THREE.RingGeometry(1.08, 1.13, 48), new THREE.MeshBasicMaterial({ color: '#ffbf8a' })); rim.rotation.x = -Math.PI / 2; rim.scale.set(1.25, 0.8, 1); rim.position.y = -0.003; scene.add(rim);
    if (main) { main.shadow.material.opacity = 0.42; main.shadow.scale.set(0.95, 0.7, 1); main.shadow.position.y = 0.003; }
  }
  extra.forEach(e => add(e.kind, e.acc || [], e.x, e.z));
  let raf, last = performance.now(), alive = true, drag = null, rotY = 0;
  const resize = () => { const w = container.clientWidth || 300, hh = container.clientHeight || 300; renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(container); resize();
  const loop = t => { if (!alive) return; raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (t - last) / 1000); last = t; cats.forEach(c => c.update(dt)); if (cur && !drag) { if (spin) rotY += dt * spin; else rotY *= 0.94; } if (cur) cur.root.rotation.y = rotY; renderer.render(scene, camera); };
  raf = requestAnimationFrame(loop);
  // 드래그로 돌려보기, 탭하면 반응
  const el = renderer.domElement; el.style.touchAction = 'pan-y';
  el.addEventListener('pointerdown', e => { drag = { x: e.clientX, r: rotY, moved: false }; });
  window.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 4) drag.moved = true; rotY = drag.r + dx * 0.012; });
  window.addEventListener('pointerup', e => { if (drag && !drag.moved && onTap) onTap(e); drag = null; });
  return {
    cats, main, scene, camera, renderer,
    setLook(kind2, acc2) { if (!cur) return; if (kind2 && kind2 !== cur.kind) { const i = cats.indexOf(cur); scene.remove(cur.root); const c = new Cat(kind2); c.root.position.copy(cur.root.position); scene.add(c.root); cats[i] = c; cur = c; this.main = c; } cur.equip((acc2 || []).map(id => ALL_ITEMS[id]?.key || id)); },
    dispose() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); renderer.domElement.remove(); },
  };
}

/* ---------- 최대 인원 직접 입력 (1~12명) ---------- */
export const MAX_MEMBERS = 12;
export function maxInput(value, { disabled = false, onChange = () => {} } = {}) {
  const inp = h('input', { class: 'input num', type: 'number', inputmode: 'numeric', min: 1, max: MAX_MEMBERS, step: 1, value: disabled ? 1 : value });
  const fix = () => { let v = parseInt(inp.value, 10); if (!Number.isFinite(v)) v = 1; v = Math.max(1, Math.min(MAX_MEMBERS, v)); inp.value = v; onChange(v); return v; };
  inp.addEventListener('change', fix); inp.addEventListener('blur', fix);
  inp.addEventListener('input', () => { const v = parseInt(inp.value, 10); if (Number.isFinite(v)) onChange(Math.max(1, Math.min(MAX_MEMBERS, v))); });
  if (disabled) inp.disabled = true;
  const wrap = h('div', { class: 'max-input' + (disabled ? ' off' : '') }, inp, h('span', { class: 'unit' }, '명'),
    h('span', { class: 'muted' }, disabled ? '혼공 방은 나 혼자만 들어와' : `최대 ${MAX_MEMBERS}명까지 적을 수 있어`));
  wrap.value = () => disabled ? 1 : fix();
  return wrap;
}
