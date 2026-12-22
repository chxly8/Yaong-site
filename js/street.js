// 상점가 (3D 마을) — 십자 길 · 분수 광장 · 가게 11곳. 가게 문으로 들어가면 가게 안(공부방의 1/2 크기)으로 이동.
// 친구를 초대하면 최대 8명이 같은 상점가를 함께 구경 (위치·가게 안팎이 실시간으로 보임)
import { makeSitPrompt } from './sitprompt.js';
import { xmasOn } from './theme.js';
import { snowfall } from './xmas3d.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeCamRig, boxReach, rayReach } from './camrig.js';
import { Cat } from './cat3d.js';
import { h, toast, wallet, updateWallet, modal } from './ui.js';
import { ic, L, stickerDataUrl, stickerFor } from './icons.js';
import { SHOPS, GACHA_MACHINES, ITEM } from './catalog.js';
import { CAT_SCALE } from './scenes.js';
import { playMachine } from './gachamachine.js';
import { shopMenu, catalogModal, itemDetail, itemsOf } from './shopui.js';
import { buildBagModel } from './items3d.js';
import { homeBgUrl } from './homebg.js';
import { buildTown, buildInterior, TOWN, SHOP_W, SHOP_D, IW, ID, IH, mk, LM, canvasTex, rr, BOARD_SHOP } from './townkit.js';
import { inviteModal } from './invite.js';
import { messageModal, emojiChoices } from './rooms.js';
import { sticker } from './icons.js';

export const STREET_MAX = Infinity;   // 상점가는 스터디카페처럼 모두가 함께 쓰는 공용 공간 (인원 제한 없음)
const KINDS = ['yellow', 'gray', 'black', 'calico', 'siamese'];

export async function enterStreet(app, ctx, hostId) {
  const { api } = ctx; let me = ctx.me;
  const host = 'town', mine = true;   // 누구의 상점가가 아니라 모두의 상점가 하나 (예전 초대 링크로 와도 같은 곳)
  app.className = 'wide';
  const root = h('div', { class: 'room street' }); app.append(root);
  const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.outputColorSpace = THREE.SRGBColorSpace; root.append(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 160);
  const controls = new OrbitControls(camera, renderer.domElement); controls.enablePan = false; controls.minDistance = 2.6; controls.maxDistance = 10; controls.maxPolarAngle = Math.PI * 0.45; controls.minPolarAngle = 0.7;
  const kind = me.equip.char || 'yellow';

  /* ----- 맵: 마을 + 가게 안 ----- */
  const maps = {};
  function lights(scene, interior) { scene.add(new THREE.HemisphereLight(0xffffff, interior ? 0xd8c4a8 : 0xc8b48a, interior ? 1.7 : 1.55)); const sun = new THREE.DirectionalLight(0xfff3df, interior ? 0.55 : 1.0); sun.position.set(6, 12, 8); scene.add(sun); }
  // 마을
  {
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#c4e6ff'); scene.fog = new THREE.Fog('#c4e6ff', 55, 110); lights(scene, false);
    const XMAS = xmasOn(); const T = buildTown(scene, { xmas: XMAS });
    const { RW, SIDE, PLAZA, ARM } = TOWN;
    const TB = [-ARM.W - 3, ARM.E + 3, -ARM.N - 3, ARM.S + 2.5];   // 걸을 수 있는 바깥 경계
    const toLocal = (fr, x, z) => { const dx = x - fr.cx, dz = z - fr.cz, c = Math.cos(fr.yaw), s = Math.sin(fr.yaw); return [dx * c - dz * s, dx * s + dz * c]; };
    const walkable = (x, z) => {
      const W2 = RW + SIDE - 0.15;
      for (const D of T.doors) if (Math.hypot(x - D.x, z - D.z) < 0.62) return true;   // 문 앞 계단
      // 마을 전체(길·광장·잔디·공원)를 걸어 다닐 수 있음. 바깥 경계만 막힘
      if (x < TB[0] || x > TB[1] || z < TB[2] || z > TB[3]) return false;
      for (const o of T.obstacles) {
        if (o.r != null) { if (Math.hypot(x - o.x, z - o.z) < o.r + 0.22) return false; }
        else if (o.rect) { const dx = x - o.cx, dz = z - o.cz, c = Math.cos(o.yaw), s = Math.sin(o.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < o.hw + 0.2 && Math.abs(lz) < o.hd + 0.2) return false; }
        else if (o.fr) { const [lx, lz] = toLocal(o.fr, x, z); if (Math.abs(lx) < o.hw && Math.abs(lz) < o.hd - 0.6) return false; }
        else if (x > o.x0 - 0.2 && x < o.x1 + 0.2 && z > o.z0 - 0.2 && z < o.z1 + 0.2) return false;
      }
      return true;
    };
    // 벤치: 한 벤치에 두 마리가 나란히 앉을 수 있게 (왼쪽·오른쪽 자리)
    const benchSeats = []; scene.updateMatrixWorld(true);
    scene.traverse(b => { if (!b.userData || !b.userData.bench) return; const ry = b.rotation.y, fx = Math.sin(ry), fz = Math.cos(ry);
      for (const sx of [-0.38, 0.38]) { const x = b.position.x + Math.cos(ry) * sx, z = b.position.z - Math.sin(ry) * sx, i = benchSeats.length;
        benchSeats.push({ x, z, y: 0.47, yaw: ry, ax: x + fx * 0.75, az: z + fz * 0.75, bench: true, i }); }
      const i0 = benchSeats.length - 2; b.traverse(o => { if (o.isMesh) o.userData.benchSeat = i0 + 1; }); });
    maps.town = { scene, walkable, doors: T.doors, benchSeats, anims: T.anims, shops: T.shops, fadeables: T.fadeables, bounds: TB, cats: new Set(), cell: 0.4, far: [TB[0] + 1.3, TB[1] - 1.3, TB[2] + 1.3, TB[3] - 1.0] };
    if (XMAS) {   // 크리스마스: 상점가엔 늘 눈 · 썰매에 앉은 산타냥 · 트리 앞 엘프냥 둘
      const sn = snowfall(1600, 36, 14); scene.add(sn); maps.town.snow = sn;
      const santa = new Cat('gray'); santa.setScale(CAT_SCALE * 1.05); santa.equip(['o_santa', 'o_santahat', 'x_beard']); scene.add(santa.root); santa.sit({ x: 7.2, z: 12.55, y: 0.92, yaw: Math.PI, props: false }); maps.town.cats.add(santa);
      const elves = [['calico', 1.9, 3.3], ['siamese', -0.9, 3.5]].map(([k, x, z]) => { const e = new Cat(k); e.setScale(CAT_SCALE); e.equip(['x_elf', 'x_elfhat']); e.root.position.set(x, 0, z); e.root.rotation.y = Math.atan2(x, z); scene.add(e.root); maps.town.cats.add(e); return e; });
      T.obstacles.push({ x: 1.9, z: 3.3, r: 0.35 }, { x: -0.9, z: 3.5, r: 0.35 });
      maps.town.xnpc = { santa, elves, t: 3 };
    }
  }
  // 가게 안 (처음 들어갈 때 만듦)
  function interior(sid) {
    if (maps[sid]) return maps[sid];
    const S = SHOPS.find(s => s.id === sid), scene = new THREE.Scene(); scene.background = new THREE.Color('#f8eee0'); lights(scene, true);
    const I = buildInterior(S, kind); scene.add(I.g);
    // 직원 고양이 (컨셉 옷)
    const npc = new Cat(S.npc.kind); npc.setScale(CAT_SCALE); npc.equip(S.npc.wear); npc.root.position.set(I.staff[0], 0, I.staff[1]); npc.root.rotation.y = I.staffYaw; scene.add(npc.root); npc.root.traverse(o => o.userData.npcShop = sid);
    const displays = [];
    const shown = itemsOf(sid).filter(i => i.show).slice(0, I.spots.length);
    shown.forEach((it, i) => {
      const [x, z] = I.spots[i]; const d = new THREE.Group(); d.position.set(x, 0, z); d.rotation.y = Math.atan2(-x * 0.25, 3); scene.add(d);
      d.add(mk(new THREE.CylinderGeometry(0.42, 0.46, 0.24, 28), LM('#ffffff'), [0, 0.12, 0])); d.add(mk(new THREE.CylinderGeometry(0.43, 0.43, 0.03, 28), LM(S.color), [0, 0.25, 0]));
      const tag = canvasTex('tag' + it.id, 256, 64, (x2, w, hh) => { x2.fillStyle = '#fff'; rr(x2, 0, 0, w, hh, 18); x2.fill(); x2.fillStyle = '#5b3f24'; x2.font = `800 ${it.name.length > 9 ? 22 : 28}px sans-serif`; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.fillText(it.name.length > 13 ? it.name.slice(0, 12) + '…' : it.name, w / 2, hh / 2 + 1); });
      d.add(mk(new THREE.PlaneGeometry(0.86, 0.215), new THREE.MeshBasicMaterial({ map: tag, transparent: true }), [0, 0.13, 0.475]));
      if (['hair', 'outfit', 'hat', 'acc'].includes(it.type)) { const c = new Cat(KINDS[(i + sid.length) % 5]); c.setScale(CAT_SCALE * 0.92); c.equip([it.id]); c.root.position.y = 0.27; c.shadow.visible = false; d.add(c.root); displays.push(c); }
      else if (it.type === 'bag') { const b = buildBagModel(it.look); b.position.set(0, 0.7, -0.08); b.rotation.y = Math.PI; b.scale.setScalar(0.72); d.add(b); d.userData.spin = b; }
      else if (it.type === 'bg') { const t = new THREE.TextureLoader().load(homeBgUrl(it.look.bg, 320, 240)); t.colorSpace = THREE.SRGBColorSpace; d.add(mk(new THREE.BoxGeometry(0.06, 0.5, 0.06), LM('#8a5a3a'), [0, 0.5, -0.1])); d.add(mk(new THREE.BoxGeometry(0.86, 0.66, 0.04), LM('#c9a27a'), [0, 0.86, 0], [-0.12, 0, 0])); d.add(mk(new THREE.PlaneGeometry(0.78, 0.58), new THREE.MeshBasicMaterial({ map: t }), [0, 0.86, 0.025], [-0.12, 0, 0])); }
      else if (it.type === 'emoji') { const img = new Image(); const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; img.onload = () => t.needsUpdate = true; img.src = stickerDataUrl(it.id, 256); d.add(mk(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), LM('#c9ced8'), [0, 0.4, 0])); const p = mk(new THREE.PlaneGeometry(0.66, 0.66), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide }), [0, 0.86, 0.02]); d.add(p); d.add(mk(new THREE.CircleGeometry(0.36, 28), LM('#ffffff'), [0, 0.86, -0.01])); }
      d.traverse(o => o.userData.display = it.id);
    });
    const hw = IW / 2, hd = ID / 2;
    const walkable = (x, z) => { if (Math.abs(x) > hw - 0.35 || z < -hd + 0.35 || z > hd - 0.3) return false; for (const b of I.blocks) if (x > b.x0 - 0.24 && x < b.x1 + 0.24 && z > b.z0 - 0.24 && z < b.z1 + 0.24) return false; return true; };
    const nearFree = (x, z) => { for (let r = 0; r < 2.5; r += 0.25) for (let a = 0; a < 6.28; a += 0.5) { const qx = x + Math.cos(a) * r, qz = z + Math.sin(a) * r; if (walkable(qx, qz)) return [qx, qz]; } return null; };
    const npcGoals = [I.talk, ...I.spots.map(([x, z]) => [x, z + 0.75]), ...(I.machines || []).map(m => [m.position.x + Math.sin(m.rotation.y) * 0.9, m.position.z + Math.cos(m.rotation.y) * 0.9])].map(([x, z]) => nearFree(x, z)).filter(Boolean);
    { const st = nearFree(I.talk[0], I.talk[1]) || nearFree(0, 0); if (st) npc.root.position.set(st[0], 0, st[1]); npc.root.rotation.y = 0; }
    return (maps[sid] = { scene, walkable, S, I, npc, displays, npcGoals, machines: I.machines, bounds: [-hw, hw, -hd, hd], cats: new Set([npc, ...displays]), cell: 0.25, interior: true });
  }

  function camOK(c) {
    if (c.y > 8) return true;
    for (const sh of maps.town.shops) { const fr = sh.fr, dx = c.x - fr.cx, dz = c.z - fr.cz, co = Math.cos(fr.yaw), si = Math.sin(fr.yaw); const lx = dx * co - dz * si, lz = dx * si + dz * co;
      if (Math.abs(lx) < SHOP_W / 2 + 0.5 && lz < SHOP_D / 2 + 1.5 && lz > -SHOP_D / 2 - 0.6) return false; }
    return true;
  }
  /* ----- 길찾기 (맵마다 격자) ----- */
  function findPath(M, from, to) {
    const [x0, x1, z0, z1] = M.bounds, C = M.cell, nx = Math.ceil((x1 - x0) / C) + 1, nz = Math.ceil((z1 - z0) / C) + 1;
    if (!M.grid) { M.grid = new Uint8Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) M.grid[i + j * nx] = M.walkable(x0 + i * C, z0 + j * C) ? 1 : 0; }
    const G = M.grid, toC = (x, z) => [Math.max(0, Math.min(nx - 1, Math.round((x - x0) / C))), Math.max(0, Math.min(nz - 1, Math.round((z - z0) / C)))];
    const ok = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && G[i + j * nx];
    const near = ([i, j]) => { if (ok(i, j)) return [i, j]; for (let r = 1; r < 12; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if (ok(i + di, j + dj)) return [i + di, j + dj]; return [i, j]; };
    const s = near(toC(...from)), gl = near(toC(...to)), key = (i, j) => i + j * nx;
    const open = [[s[0], s[1], 0, 0]], came = new Map(), cost = new Map([[key(...s), 0]]); let found = false, it = 0;
    while (open.length && it++ < 20000) { let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][3] < open[bi][3]) bi = k; const [i, j, c] = open.splice(bi, 1)[0]; if (i === gl[0] && j === gl[1]) { found = true; break; }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const a = i + di, b = j + dj; if (!ok(a, b) || (di && dj && (!ok(i + di, j) || !ok(i, j + dj)))) continue; const nc = c + (di && dj ? 1.414 : 1), kk = key(a, b); if (nc < (cost.get(kk) ?? 1e9)) { cost.set(kk, nc); came.set(kk, [i, j]); open.push([a, b, nc, nc + Math.hypot(gl[0] - a, gl[1] - b)]); } } }
    if (!found) return [to];
    const pts = []; let cur = gl; while (cur && !(cur[0] === s[0] && cur[1] === s[1])) { pts.unshift([x0 + cur[0] * C, z0 + cur[1] * C]); cur = came.get(key(...cur)); }
    const out = pts.filter((_, k) => k % 3 === 2 || k === pts.length - 1); if (M.walkable(...to)) out[out.length - 1] = to; return out.length ? out : [to];
  }

  /* ----- 나 ----- */
  let mySeat = null;   // 가게 안 의자(미용실)에 앉아 있으면 그 자리
  const myCat = new Cat(kind); myCat.setScale(CAT_SCALE); myCat.equip(me.equip.acc || []); myCat.setBackpack(true);
  let cur = 'town', M = maps.town;
  myCat.root.position.set(0, 0, TOWN.ARM.S - 2.2); myCat.root.rotation.y = Math.PI; M.scene.add(myCat.root); M.cats.add(myCat);
  camera.position.set(1.0, 3.8, TOWN.ARM.S + 3.2); controls.target.set(0, 0.6, TOWN.ARM.S - 2.2);
  { let from = null; try { from = sessionStorage.getItem('streetFrom'); sessionStorage.removeItem('streetFrom'); } catch (e) { }   // 보드게임카페에서 나오면 그 문 앞에서
    const D = from && maps.town.doors.find(d => d.id === from);
    if (D) { const ox = Math.sin(D.yaw), oz = Math.cos(D.yaw); myCat.root.position.set(D.x + ox * 1.5, 0, D.z + oz * 1.5); myCat.root.rotation.y = D.yaw; camera.position.set(D.x + ox * 5.2 + oz * 1.2, 3.6, D.z + oz * 5.2 - ox * 1.2); controls.target.set(D.x + ox * 1.5, 0.6, D.z + oz * 1.5); } }
  const labels = h('div', { style: { position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 4 } }); root.append(labels);
  const says = []; const sv = new THREE.Vector3();
  function say(obj, text, ms = 2200, staff = false) { for (const q of says.filter(q => q.obj === obj)) q.until = 0; const el = h('div', { class: 'say' + (staff ? ' staff' : '') }, staff ? h('small', {}, '직원냥') : null, text); labels.append(el); says.push({ obj, el, until: performance.now() + ms, dy: staff ? 1.55 : 1.45 }); }
  function tickSays() { const now = performance.now(); for (let i = says.length - 1; i >= 0; i--) { const q = says[i]; if (now > q.until || !q.obj.parent || q.map !== undefined && q.map !== cur) { q.el.remove(); says.splice(i, 1); continue; } q.obj.getWorldPosition(sv); sv.y += q.dy; sv.project(rig.cam); const x = (sv.x + 1) / 2 * innerWidth, y = (1 - sv.y) / 2 * innerHeight; const bw = q.el.offsetWidth / 2 + 10; q.el.style.left = Math.max(bw, Math.min(innerWidth - bw, x)) + 'px'; q.el.style.top = Math.max(120, Math.min(innerHeight - 90, y)) + 'px'; } }
  const ctx2 = { api, get me() { return me; }, refreshMe: async () => { me = await ctx.refreshMe(); return me; }, onEquip: () => { myCat.equip(me.equip.acc || []); ch.send('presence', { acc: me.equip.acc }); } };

  /* ----- 함께 구경하는 친구들 (최대 8명) ----- */
  const peers = new Map();   // uid → { cat, nick, map, el }
  const ch = api.channel({ id: 'street_' + host, type: 'street', host, members: mine ? [me.id] : [host, me.id], visibility: 'friends', max: STREET_MAX });
  let full = false;
  function peerMap(uid, map) { const P = peers.get(uid); if (!P) return; const target = map === 'town' ? maps.town : maps[map] || interior(map); if (P.map) { const old = P.map === 'town' ? maps.town : maps[P.map]; old && old.scene.remove(P.cat.root); old && old.cats.delete(P.cat); } P.map = map; target.scene.add(P.cat.root); target.cats.add(P.cat);
    if (target.interior) { for (let k = 0; k < 20; k++) { const x = 1.5 + Math.random() * 2.6, z = -0.6 + Math.random() * 2.8; if (target.walkable(x, z) && Math.hypot(x - myCat.root.position.x, z - myCat.root.position.z) > 0.9) { P.cat.root.position.set(x, 0, z); break; } } } }
  ch.on('peers', list => {
    if (false) { full = true; toast(`상점가가 꽉 찼어 (최대 ${STREET_MAX}명). 내 상점가로 갈게`); setTimeout(() => location.hash = '#/shop', 600); return; }
    for (const p of list) {
      let P = peers.get(p.uid);
      if (!P) { const c = new Cat(p.kind || 'yellow'); c.isPeer = true; c.setScale(CAT_SCALE); c.equip(p.acc || []); c.setBackpack(true); const msgEl = h('div', { class: 'msg', style: { display: 'none' } }); const el = h('div', { class: 'label3d' }, msgEl, h('div', { class: 'nmrow' }, h('div', { class: 'nm' }, p.nick))); labels.append(el); P = { cat: c, nick: p.nick, map: null, el, msgEl }; peers.set(p.uid, P); peerMap(p.uid, p.map || 'town'); c.root.position.set(p.x ?? 0, 0, p.z ?? 12); if (p.msg) say(c.root, p.msg, 2600); drawTitle(); }
      else if (p.map && p.map !== P.map) peerMap(p.uid, p.map);
      if (p.seat && P.cat.mode !== 'sit' && P.map === cur) { const st = p.seat.bench ? maps.town.benchSeats[p.seat.i] : M.I && M.I.seats && M.I.seats[p.seat.i]; if (st) P.cat.sit({ ...st, props: false }); }   // 늦게 들어온 사람도 앉아 있는 친구를 앉은 모습으로
      else if (p.seat === null && P.cat.mode === 'sit') P.cat.stand();
    }
  });
  ch.on('move', ({ uid, x, z, map }) => { const P = peers.get(uid); if (!P) return; if (map && map !== P.map) { peerMap(uid, map); if (map === 'town') P.cat.root.position.set(x, 0, z); return; } P.cat.walkTo(x, z); });
  ch.on('emoji', ({ uid, emoji }) => { const P = peers.get(uid); if (P) { const x = h('div', { class: 'emo' }, stickerFor(emoji, 44)); P.el.prepend(x); setTimeout(() => x.remove(), 2200); } });
  ch.on('state', ({ uid, state, dance, bench, t, h: jh }) => { const P = peers.get(uid); if (!P) return;
    // 같은 자리에 거의 동시에 앉으면 먼저 앉은 사람이 차지
    if (state === 'sit' && mySeat && P.map === cur) { const st2 = bench ? maps.town.benchSeats[dance] : M.I && M.I.seats && M.I.seats[dance]; if (st2 === mySeat) { if ((t || 0) < mySitT || ((t || 0) === mySitT && uid < me.id)) { toast('앗, 친구가 먼저 앉았어!'); standUp(); } else return; } } if (state === 'jump') { if (jh) { const J0 = P.jp || (P.jp = { y: 0, vy: 0, air: false }); const want = (jh === 2 ? 1.5 : 1.0) - (jh === 2 ? J0.y : 0); if (want > 0.05) { if (jh !== 2) J0.y = 0; J0.vy = Math.sqrt(2 * JG * want); J0.air = true; } } else P.cat.jump(); } if (state === 'dance' && P.cat.startDance) P.cat.startDance(dance); if (state === 'sit' && P.cat.mode !== 'sit') { const st = bench ? maps.town.benchSeats[dance] : M.I && M.I.seats && M.I.seats[dance]; if (st && P.map === cur) P.cat.sit({ ...st, props: false }); } if (state === 'stand' && P.cat.mode === 'sit') P.cat.stand(); });
  ch.on('chat', ({ uid, msg }) => { const P = peers.get(uid); if (P && P.msgEl) { P.msgEl.textContent = msg || ''; P.msgEl.style.display = msg ? '' : 'none'; } });
  ch.on('leave', ({ uid }) => { const P = peers.get(uid); if (!P) return; P.cat.root.parent && P.cat.root.parent.remove(P.cat.root); P.el.remove(); peers.delete(uid); drawTitle(); });
  // 체험 친구는 가끔 돌아다님
  const botTimer = setInterval(() => { if (api.mode !== 'demo' || api.mpMode) return; for (const [uid, P] of peers) { if (Math.random() < 0.5) continue; const Mp = P.map === 'town' ? maps.town : maps[P.map]; if (!Mp) continue; for (let k = 0; k < 8; k++) { const p = P.cat.root.position, x = p.x + (Math.random() - 0.5) * 6, z = p.z + (Math.random() - 0.5) * 6; if (Mp.walkable(x, z)) { P.cat.followPath(findPath(Mp, [p.x, p.z], [x, z])); break; } } } }, 3500);

  /* ----- HUD ----- */
  const title = h('div', { class: 'room-title' });
  const drawTitle = () => { title.innerHTML = ''; title.append(h('b', { class: 'lbl' }, ic('shop', 20), mine ? '똥꼬양이 상점가' : `${hostNick}의 상점가`), h('span', {}, cur === 'town' ? `가게 문으로 들어가 봐 · 함께 ${peers.size + 1}명` : `${SHOPS.find(s => s.id === cur).name} · 직원 고양이를 눌러봐`)); };
  let hostNick = mine ? me.nick : ((await api.user(host))?.nick || '친구');
  const inviteBtn = h('button', { class: 'hud-btn invite', 'aria-label': '친구 초대', onclick: () => inviteModal(api, me, { kind: 'street', host, title: '상점가' }, { max: STREET_MAX, count: () => peers.size + 1 , here: () => [...peers.keys()] }) }, ic('invite', 26));
  const topRow = h('div', { class: 'hud-top' }, h('button', { class: 'hud-btn', 'aria-label': '나가기', onclick: () => cur === 'town' ? (location.hash = '#/home') : goMap('town') }, ic('door', 26)), title, inviteBtn,
    h('button', { class: 'hud-btn', 'aria-label': '지도', onclick: () => mapModal() }, ic('map', 26)));
  drawTitle();
  ch.start();   // 제목판(drawTitle)을 만든 뒤에 시작 — 친구 상점가에 들어갈 때 이미 있는 친구 목록이 바로 와도 오류 안 나게
  Promise.resolve().then(() => setTimeout(() => { const p = myCat.root.position; ch.send('move', { x: p.x, z: p.z, map: cur }); }, 700));   // 처음 위치 알리기
  function popEmoji(A, e) { const x = h('div', { class: 'emo' }, stickerFor(e, 44)); A.el.prepend(x); setTimeout(() => x.remove(), 2200); }
  const joy = h('div', { class: 'joy' }, h('i')); const fade = h('div', { class: 'map-fade' });
  // 공부방과 같은 상호작용: 반응(이모지) · 춤 · 한 줄 메시지 · 점프
  const emojis = await emojiChoices(api).catch(() => []); let myMsg = '';
  const myMsgEl = h('div', { class: 'msg', style: { display: 'none' } }), myLabel = h('div', { class: 'label3d' }, myMsgEl, h('div', { class: 'nmrow' }, h('div', { class: 'nm me' }, me.nick))); labels.append(myLabel);
  const meA = { el: myLabel };
  // 카메라: 관성 없음 · 건물·벽에 닿으면 당겨서 · 끝까지 당기면 1인칭
  const eyeV = new THREE.Vector3();
  const rig = makeCamRig(camera, controls, { polar: [0.7, Math.PI * 0.45],
    allowed: (t, d, want) => M.interior ? boxReach({ x0: -IW / 2 + 0.3, x1: IW / 2 - 0.3, y0: 0.2, y1: IH - 0.2, z0: -ID / 2 + 0.3, z1: ID / 2 + 6 }, t, d) : rayReach(t, d, want, c => c.y > 0.3 && camOK(c)),
    eye: out => { myCat.lean.updateWorldMatrix(true, false); return out.copy(myCat.lean.localToWorld(eyeV.set(0, 1.62, 0.42))); },
    cat: myCat, onFP: f => { myLabel.style.visibility = f ? 'hidden' : ''; if (f) toast('1인칭 시점 · 줌아웃하면 돌아와'); } });
  const danceLbl = h('div', { class: 'dance-lbl' });
  const standUp = () => { if (mySeat) { mySeat = null; myCat.stand(); ch.send('state', { state: 'stand' }); ch.send('presence', { seat: null }); } };
  const sendEmoji = e => { popEmoji(meA, e); ch.send('emoji', { emoji: e }); };
  const DANCES = [['take_l', 'L을 가져가', '하나 둘 셋 넷 → L을 가져가 → 셀카!'], ['neon', 'NEON', '반짝반짝 네온 춤'], ['wiggle', '흔들흔들', '짧고 귀여운 흔들기']];
  const doDance = (k, l) => { standUp(); if (myCat.mode === 'dance') myCat.stopDance(); const sec = myCat.startDance(k, () => { danceLbl.textContent = ''; }); if (!sec) return toast('지금은 춤출 수 없어'); ch.send('state', { state: 'dance', dance: k }); danceLbl.textContent = l; };
  const msgBtn = () => messageModal(myMsg, t => { myMsg = t; myMsgEl.textContent = t; myMsgEl.style.display = t ? '' : 'none'; ch.send('chat', { msg: t }); });
  const hint = h('div', { class: 'hint-pill' }, '내 고양이를 누르면 반응·춤·메시지');
  const bottom = h('div', { class: 'hud-bottom street-bottom' }, danceLbl, hint);
  setTimeout(() => hint.remove(), 9000);
  // 공부방과 같은 방식: 내 고양이를 누르면 할 수 있는 것들이 뜸
  function catMenu() {
    const box = h('div', { class: 'catmenu' }); const m = modal(null, box); m.box.classList.add('compact'); m.box.parentElement.classList.add('sheet');
    const tab = k => { box.innerHTML = '';
      box.append(h('div', { class: 'catmenu-tabs' }, ...[['react', '반응', 'react'], ['dance', '춤', 'dance'], ['message', myMsg ? '메시지 수정' : '메시지', 'message']].map(([kk, l, icn]) => h('button', { class: kk === k ? 'on' : '', onclick: () => kk === 'message' ? (m.close(), msgBtn()) : tab(kk) }, ic(icn, 28), l))));
      if (k === 'react') box.append(h('div', { class: 'emoji-bar wrap' }, ...emojis.map(e => h('button', { onclick: () => { sendEmoji(e.id); m.close(); } }, sticker(e.id, 40)))), h('p', { class: 'muted', style: { margin: 0 } }, '이모지 가챠에서 뽑은 이모지도 여기 나와.'));
      if (k === 'dance') box.append(...DANCES.map(([dk, l, d]) => h('button', { class: 'item-row', style: { textAlign: 'left' }, onclick: () => { doDance(dk, l); m.close(); } }, ic('dance', 30), h('div', { class: 'grow' }, h('b', {}, l), h('div', { class: 'muted' }, d)))));
    };
    tab('react');
  }
  const jumpBtn = h('button', { class: 'jump-btn', 'aria-label': '점프' }, h('span', { html: '<svg viewBox="0 0 32 32" width="50" height="50" style="filter:drop-shadow(0 2px 3px rgba(91,63,36,.3))"><path d="M16 4.5 L27 16.5 H20.5 V27 H11.5 V16.5 H5Z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>' }));
  jumpBtn.style.touchAction = 'none';
  // 점프: 공부방과 똑같이 1m, 공중에서 한 번 더 누르면 1.5m까지 (더블 점프)
  // 벤치·미용실 의자 가까이 가면 [앉기] 버튼
  const sitP = makeSitPrompt(root);
  function updateSitPrompt() {
    let best = null; const p = myCat.root.position;
    if (!mySeat && !play && !busy && !JP.air && myCat.mode !== 'sit') {
      const list = cur === 'town' ? maps.town.benchSeats.map((st, i) => [st, i]) : (M.I && M.I.seats ? M.I.seats.map((st, i) => [st, i]) : []);
      for (const [st, i] of list) { const d = Math.hypot(p.x - st.x, p.z - st.z); if (d > 1.3 || seatBusy(st)) continue; if (!best || d < best.d) best = { st, i, d }; } }
    sitP.set(best ? { x: best.st.x, y: (best.st.y || 0.47) + 0.7, z: best.st.z, go: () => sitAt(best.st, best.i) } : null, rig.cam || camera, renderer.domElement);
  }
  const JG = 13, JP = { y: 0, vy: 0, air: false, dbl: false };
  function doJump() {
    if (play || busy) return; standUp(); if (myCat.mode === 'dance') myCat.stopDance();
    if (!JP.air) { JP.air = true; JP.dbl = false; JP.y = 0; JP.vy = Math.sqrt(2 * JG * 1.0); ch.send('state', { state: 'jump', h: 1 }); }
    else if (!JP.dbl) { JP.dbl = true; const want = 1.5 - JP.y; if (want > 0.05) { JP.vy = Math.sqrt(2 * JG * want); ch.send('state', { state: 'jump', h: 2 }); } }
  }
  jumpBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); doJump(); });
  root.append(topRow, joy, jumpBtn, bottom, wallet(me), fade); const wl = root.querySelector('.wallet'); Object.assign(wl.style, { position: 'absolute', right: '12px', top: 'calc(64px + env(safe-area-inset-top))', zIndex: 5 });
  const J = { x: 0, y: 0, id: null };
  joy.addEventListener('pointerdown', e => { J.id = e.pointerId; joy.setPointerCapture(e.pointerId); joyMove(e); });
  joy.addEventListener('pointermove', e => { if (J.id === e.pointerId) joyMove(e); });
  const joyEnd = e => { if (J.id !== e.pointerId) return; J.id = null; J.x = J.y = 0; joy.firstChild.style.transform = ''; };
  joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd);
  function joyMove(e) { const r = joy.getBoundingClientRect(), R = r.width / 2; let dx = e.clientX - r.left - R, dy = e.clientY - r.top - R; const d = Math.hypot(dx, dy), m = R * 0.62; if (d > m) { dx *= m / d; dy *= m / d; } J.x = dx / m; J.y = dy / m; joy.firstChild.style.transform = `translate(${dx}px,${dy}px)`; }
  function mapModal() {
    const box2 = h('div', { class: 'list' }, h('p', { class: 'muted', style: { margin: 0 } }, '가고 싶은 가게를 누르면 문 앞까지 걸어가.'));
    for (const D of maps.town.doors) { const S = SHOPS.find(s => s.id === D.id) || BOARD_SHOP; box2.append(h('button', { class: 'item-row', onclick: () => { m.close(); if (cur !== 'town') goMap('town', () => walkToDoor(D)); else walkToDoor(D); } }, h('span', { style: { background: S.color, width: '18px', height: '18px', borderRadius: '50%', display: 'inline-block', flex: 'none' } }), h('div', { class: 'grow', style: { textAlign: 'left' } }, h('b', {}, S.name), h('div', { class: 'muted' }, `${S.kind}${S.id === 's_gacha' ? ' · 가챠머신 6대' : ` · 랜덤 ${S.price}멸치`}`)))); }
    const m = modal('상점가 지도', box2);
  }

  /* ----- 맵 이동 (문으로 들어가고 나가기) ----- */
  let busy = false, lastDoor = null, doorLock = false, returning = false;
  // 관리자용 '지금 위치' (상점가 광장 / 가게 이름)
  function setWhere() { const nm = cur === 'town' ? '광장' : (SHOPS.find(x => x.id === cur)?.name || '가게'); window.__where = ['street', `상점가 · ${nm}${hostId && hostId !== me.id ? ' (친구 상점가)' : ''}`]; window.__sendPresence && window.__sendPresence(); }
  setWhere();
  function goMap(target, after) {
    if (target === 's_board') {   // 보드게임카페는 따로 큰 맵으로 (나올 땐 이 문 앞으로)
      if (busy) return; busy = true; doorLock = true; fade.classList.add('on');
      try { sessionStorage.setItem('streetFrom', 's_board'); } catch (e) { }
      setTimeout(() => { location.hash = '#/room/boardcafe'; }, 350); return;
    }
    if (mySeat) { mySeat = null; myCat.mode = 'idle'; myCat.seatY = 0; }
    if (busy || target === cur) return; busy = true; doorLock = true; fade.classList.add('on');
    setTimeout(() => {
      const from = cur; const old = M; old.scene.remove(myCat.root); old.cats.delete(myCat);
      cur = target; M = target === 'town' ? maps.town : interior(target);
      M.scene.add(myCat.root); M.cats.add(myCat); myCat.path = []; myCat.target = null; myCat.mode = 'idle';
      if (target === 'town') { const D = maps.town.doors.find(d => d.id === from) || maps.town.doors[0]; const ox = Math.sin(D.yaw), oz = Math.cos(D.yaw); myCat.root.position.set(D.x + ox * 1.5, 0, D.z + oz * 1.5); myCat.root.rotation.y = D.yaw; camera.position.set(D.x + ox * 5.2 + oz * 1.2, 3.6, D.z + oz * 5.2 - ox * 1.2); controls.target.set(D.x + ox * 1.5, 0.6, D.z + oz * 1.5); lastDoor = from; }
      else { const I = M.I; let sx = I.exit[0] - 1.6, sz = I.exit[1]; for (const [ax, az] of [[-1.6, 0], [-1.6, -0.6], [-1.2, -1.0], [-2.2, 0], [-1.0, 0]]) if (M.walkable(I.exit[0] + ax, I.exit[1] + az)) { sx = I.exit[0] + ax; sz = I.exit[1] + az; break; } myCat.root.position.set(sx, 0, sz); myCat.root.rotation.y = -Math.PI / 2; camera.position.set(0.6, 4.0, ID / 2 + 4.4); controls.target.set(1.2, 0.9, -0.1); }
      controls.update(); ch.send('move', { x: myCat.root.position.x, z: myCat.root.position.z, map: cur }); ch.send('presence', { map: cur, x: myCat.root.position.x, z: myCat.root.position.z });
      drawTitle(); setWhere(); setTimeout(() => { fade.classList.remove('on'); busy = false; after && after(); }, 120);
      if (target !== 'town' && !after) setTimeout(() => { const n = M.npc; n.wave(1.2); say(n.root, M.S.id === 's_gacha' ? '어서오라냥! 손잡이를 돌려봐냥' : '어서오라냥! 날 누르면 도와줄게냥', 2600, true); }, 500);
    }, 260);
  }
  function walkToDoor(D, enter = true) { const p = myCat.root.position; myCat.followPath(findPath(maps.town, [p.x, p.z], [D.x, D.z]), () => enter && goMap(D.id)); }
  function walkTo(x, z, cb) { const p = myCat.root.position; myCat.followPath(findPath(M, [p.x, p.z], [x, z]), cb); ch.send('move', { x, z, map: cur }); }
  function talk() { const n = M.npc; n.wave(1.2);
    if (M.S.id === 's_gacha') { say(n.root, '마음에 드는 기계의 손잡이를 돌려봐냥!', 2600, true); setTimeout(() => catalogModal(GACHA_MACHINES.filter(m => m.where === 'gacha').map(m => m.id), ctx2, '뽑기방 카탈로그 (확정 구매)'), 900); return; }
    shopMenu(M.S, ctx2, { say: t => say(myCat.root, t, 2000), staffSay: t => { n.wave(1.0); say(n.root, t, 2200, true); } }); }
  // 누가 앉아 있는 자리 (친구 위치로 판단)
  let mySitT = 0;
  function seatBusy(st) { for (const P of peers.values()) { if (P.map !== cur || P.cat.mode !== 'sit') continue; const q = P.cat.root.position; if (Math.hypot(q.x - st.x, q.z - st.z) < 0.25) return true; } return false; }
  function sitAt(st, idx) {   // 미용실 의자: 앞까지 걸어가서 앉기 → 바로 머리 메뉴
    if (!st) return; if (mySeat === st) return; standUp();
    walkTo(st.ax, st.az, () => { if (cur === 'town' && !st.bench) return; if (seatBusy(st)) return toast('앗, 친구가 먼저 앉았어!'); mySeat = st; mySitT = Date.now(); myCat.sit({ ...st, props: false }); ch.send('state', { state: 'sit', dance: idx, bench: !!st.bench, t: mySitT }); ch.send('presence', { seat: { i: idx, bench: !!st.bench, t: mySitT } }); if (st.salon) setTimeout(() => { if (mySeat === st) { toast('의자에 앉았어! 마음에 드는 머리를 골라봐'); talk(); } }, 700); });
  }
  function letterModal() {   // 빨간 우체통: 관리자에게 개선사항·피드백 편지
    const ta = h('textarea', { class: 'input letter-ta', maxlength: 500, rows: 6, placeholder: '불편했던 점, 있었으면 하는 기능, 재밌었던 점… 뭐든 좋아!' });
    const cnt = h('span', { class: 'muted' }, '0/500'); ta.addEventListener('input', () => { cnt.textContent = ta.value.length + '/500'; });
    const m = modal(null, h('div', { class: 'list letter' }, h('div', { class: 'letter-head' }, ic('mailbox', 40), h('div', {}, h('b', {}, '똥꼬양이 우체통'), h('div', { class: 'muted' }, '제작자(관리자)에게 편지가 바로 가. 하루 10통까지!'))),
      ta, h('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'center' } }, cnt,
        h('button', { class: 'btn', onclick: async e => { e.target.disabled = true; const r = await api.sendFeedback(ta.value); e.target.disabled = false; if (!r.ok) return toast(r.msg || '못 보냈어'); m.close(); myCat.wave(1.4); say(myCat.root, '편지 쏙! 고마워옹 💌', 2200); toast('관리자에게 편지를 보냈어! 소중한 의견 고마워', 'good', 'mailbox'); } }, '편지 보내기'))));
    setTimeout(() => ta.focus(), 60);
  }
  async function mailboxAdmin() {   // 관리자: 우체통 안의 편지 읽기 (지우기 전까지 계속 남아 있음)
    const box = h('div', { class: 'list letter-list' }, h('div', { class: 'muted' }, '편지를 꺼내는 중…'));
    const m = modal(null, h('div', { class: 'list letter' }, h('div', { class: 'letter-head' }, ic('mailbox', 40), h('div', {}, h('b', {}, '우체통 속 편지'), h('div', { class: 'muted' }, '친구들이 보낸 편지야. 지우기 전까지 계속 남아 있어'))),
      box, h('button', { class: 'btn ghost block', onclick: () => { m.close(); letterModal(); } }, '나도 편지 쓰기')));
    const draw = async () => {
      const r = await api.adminLetters(); box.innerHTML = '';
      if (!r.ok) return box.append(h('div', { class: 'muted' }, r.msg || '못 불러왔어'));
      if (!r.letters.length) return box.append(h('div', { class: 'muted', style: { textAlign: 'center', padding: '18px 0' } }, '아직 편지가 없어 📭'));
      for (const L0 of r.letters) {
        const d = new Date(L0.at), when = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        box.append(h('div', { class: 'letter-card' },
          h('div', { class: 'letter-meta' }, h('b', {}, L0.nick || '(탈퇴한 친구)'), h('span', { class: 'muted' }, when),
            h('button', { class: 'btn small ghost', onclick: async e => { if (!confirm('이 편지를 지울까? 지우면 되돌릴 수 없어')) return; e.target.disabled = true; const x = await api.adminDeleteLetter(L0.id); if (!x.ok) { e.target.disabled = false; return toast(x.msg || '못 지웠어'); } toast('편지를 지웠어'); draw(); } }, '지우기')),
          h('div', { class: 'letter-body' }, L0.body)));
      }
    };
    draw();
  }
  function goTalk(then) {   // 돌아다니는 직원에게 다가가서 말 걸기 (직원은 잠깐 멈춰서 나를 봄)
    const n = M.npc, np = n.root.position, p = myCat.root.position; M.npcT = 9; n.target = null; n.path = []; if (n.mode === 'walk') n.mode = 'idle';
    const a0 = Math.atan2(p.x - np.x, p.z - np.z); let tx = np.x, tz = np.z;
    for (let k = 0; k < 10; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.55, x = np.x + Math.sin(a) * 0.9, z = np.z + Math.cos(a) * 0.9; if (M.walkable(x, z)) { tx = x; tz = z; break; } }
    walkTo(tx, tz, () => { myCat.root.rotation.y = Math.atan2(np.x - tx, np.z - tz); n.root.rotation.y = Math.atan2(tx - np.x, tz - np.z); M.npcT = 9; (then || talk)(); });
  }
  let play = null;
  function useMachine(m) {
    const wp = m.getWorldPosition(new THREE.Vector3()), q = m.getWorldQuaternion(new THREE.Quaternion()), f = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    walkTo(wp.x + f.x * 0.95, wp.z + f.z * 0.95, () => { myCat.root.rotation.y = Math.atan2(-f.x, -f.z); myCat.root.visible = false; play = playMachine({ root, camera, controls, machine: m, api, me, renderer, onDone: async got => { play = null; myCat.root.visible = true; if (got) { me = await ctx.refreshMe(); myCat.equip(me.equip.acc || []); } } }); });
  }

  /* ----- 누르기 ----- */
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let down = null;
  renderer.domElement.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (play || busy || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return; down = null;
    const r = renderer.domElement.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ptr, rig.cam);
    for (const hit of ray.intersectObjects(M.scene.children, true)) {
      const u = hit.object.userData;
      if (u.machine) { let o = hit.object; while (o && !o.userData.crank) o = o.parent; if (o) return useMachine(o); }
      if (u.door) { const D = maps.town.doors.find(d => d.id === u.door); return walkToDoor(D); }
      if (u.facade && !u.door) { const D = maps.town.doors.find(d => d.id === u.facade); return walkToDoor(D, false); }
      if (u.exit) return walkTo(M.I.exit[0], M.I.exit[1], () => goMap('town'));
      if (u.catalog) return goTalk(() => catalogModal([u.catalog], ctx2, `${SHOPS.find(s => s.id === u.catalog).name} 카탈로그`));
      if (u.npcShop) return goTalk();
      if (u.display) return api.inventory().then(list => itemDetail(u.display, ctx2, { owned: list.some(x => x.item === u.display) }));
      if (u.mailbox && cur === 'town') { let o = hit.object; while (o && !(o.userData.mailbox && o.userData.obR)) o = o.parent; const mp = o ? o.position : hit.point, ry = o ? o.rotation.y : 0; const tx = mp.x + Math.sin(ry) * 0.95, tz = mp.z + Math.cos(ry) * 0.95; return walkTo(tx, tz, () => { myCat.root.rotation.y = ry + Math.PI; if (me.role === 'admin' && api.adminLetters) mailboxAdmin(); else letterModal(); }); }
      if ((u.seat && M.I && M.I.seats) || (u.benchSeat && cur === 'town')) return toast('의자 가까이 가면 [앉기] 버튼이 떠!');
      { let q = hit.object; while (q && !(q.userData && q.userData.cat)) q = q.parent; if (q && q.userData.cat === myCat) return catMenu(); if (q && q.userData.cat) continue; }
      if (u.floor) { const p = hit.point; if (M.walkable(p.x, p.z)) walkTo(p.x, p.z); return; }
    }
  });

  /* ----- 루프 ----- */
  const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? Math.min(74, 50 + (1 - camera.aspect) * 46) : 48; camera.updateProjectionMatrix(); };
  window.addEventListener('resize', resize); resize();
  const fwd = new THREE.Vector3(), rgt = new THREE.Vector3(), v = new THREE.Vector3(); let last = performance.now(), alive = true, raf, moving = false, T = 0, fadeT = 0, lastSend = 0; const faded = [], fray = new THREE.Raycaster();
  const keys = {}; const kd = e => { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return; keys[e.key.toLowerCase()] = true; if (e.key === ' ') { e.preventDefault(); doJump(); } if (e.key.toLowerCase() === 'e' && sitP.cand && !e.repeat) sitP.cand.go(); }, ku = e => { keys[e.key.toLowerCase()] = false; }; window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  const lv = new THREE.Vector3();
  const loop = t => {
    if (!alive) return; raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (t - last) / 1000); last = t; T += dt;
    const kx = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0), kz = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0);
    const mx = J.x + kx, my = J.y + kz, mag = Math.min(1, Math.hypot(mx, my));
    const p = myCat.root.position;
    if (!play && !busy && mag > 0.15 && !myCat.act) {
      if (mySeat) { standUp(); }
      if (myCat.mode === 'dance') { myCat.stopDance(); danceLbl.textContent = ''; }
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); rgt.set(-fwd.z, 0, fwd.x);
      const dx = rgt.x * mx - fwd.x * my, dz = rgt.z * mx - fwd.z * my, dl = Math.hypot(dx, dz) || 1; const st = 1.6 * CAT_SCALE * 2.6 * mag * dt * 1.6;
      let nx2 = p.x + dx / dl * st * 3, nz2 = p.z + dz / dl * st * 3;
      // 문 앞에서 가게 쪽으로 밀면 들어감 / 가게 안 문 앞에서 문 쪽으로 밀면 나감
      // 문: 들어오거나 나온 직후엔 조이스틱을 한 번 놓기 전까지 다시 안 열림 (들락날락 반복 방지)
      if (!doorLock) { if (cur === 'town') { for (const D of M.doors) { if (Math.hypot(p.x - D.x, p.z - D.z) < 0.6 && (dx / dl) * -Math.sin(D.yaw) + (dz / dl) * -Math.cos(D.yaw) > 0.75) { goMap(D.id); break; } } }
      else if (Math.hypot(p.x - M.I.exit[0], p.z - M.I.exit[1]) < 0.6 && dx / dl > 0.75) goMap('town'); }
      if (!M.walkable(nx2, nz2)) { if (M.walkable(nx2, p.z)) nz2 = p.z; else if (M.walkable(p.x, nz2)) nx2 = p.x; else { nx2 = p.x; nz2 = p.z; } }
      if (nx2 !== p.x || nz2 !== p.z) { myCat.path = []; myCat.target = new THREE.Vector2(nx2, nz2); myCat.mode = 'walk'; myCat.onArrive = null; myCat.speed = 1.6 * CAT_SCALE * 2.6 * Math.max(0.5, mag); }
      moving = true; if (t - lastSend > 400) { lastSend = t; ch.send('move', { x: nx2, z: nz2, map: cur }); }
    } else if (mag < 0.15 && doorLock && !busy) { doorLock = false; }
    if (mag < 0.15 && moving) { moving = false; if (myCat.mode === 'walk' && !myCat.onArrive) { myCat.target = null; myCat.mode = 'idle'; } ch.send('move', { x: p.x, z: p.z, map: cur }); ch.send('presence', { map: cur, x: p.x, z: p.z }); }
    // 상점가 가운데서 너무 멀리 가면: 한마디 하고 처음 자리로
    if (cur === 'town' && !returning && !busy && M.far && (p.x < M.far[0] || p.x > M.far[1] || p.z < M.far[2] || p.z > M.far[3])) {
      returning = true; busy = true; myCat.target = null; myCat.path = []; myCat.mode = 'idle'; myCat.wave(1.2);
      say(myCat.root, '아이쿠, 더 가봐도 아무것도 없어용 ㅎㅎ', 2200);
      setTimeout(() => { fade.classList.add('on'); setTimeout(() => { myCat.root.position.set(0, 0, TOWN.ARM.S - 2.2); myCat.root.rotation.y = Math.PI; camera.position.set(0, 3.8, TOWN.ARM.S + 3.6); controls.target.set(0, 0.6, TOWN.ARM.S - 2.2); controls.update(); ch.send('move', { x: 0, z: TOWN.ARM.S - 2.2, map: 'town' }); fade.classList.remove('on'); busy = false; returning = false; doorLock = true; }, 300); }, 1700);
    }
    // 가게 직원: 가게 안을 뽈뽈 돌아다님 (계산대 · 진열대 · 창가…, 문 밖으로는 안 나감)
    if (M.interior && M.npc && !play) { const n = M.npc; M.npcT = (M.npcT ?? 2) - dt;
      if (M.npcT <= 0 && n.mode !== 'walk') { M.npcT = 2.5 + Math.random() * 4; const I = M.I, np = n.root.position;
        const goals = [...(M.npcGoals || []), null, null];
        for (let k = 0; k < 14; k++) { const gq = goals[Math.floor(Math.random() * goals.length)]; const x = gq ? gq[0] : (Math.random() - 0.5) * (IW - 1.4), z = gq ? gq[1] : (Math.random() - 0.5) * (ID - 1.4);
          if (M.walkable(x, z) && Math.hypot(x - I.exit[0], z - I.exit[1]) > 1.8 && Math.hypot(x - p.x, z - p.z) > 0.9 && Math.hypot(x - np.x, z - np.z) > 1.2) { n.speed = 0.75; n.followPath(findPath(M, [np.x, np.z], [x, z])); break; } } } }
    // 고양이들 (보이는 맵만, 가까운 것만 움직임)
    for (const c of M.cats) { const d = c.root.parent === M.scene ? c.root.position.distanceTo(p) : 0; if (c === myCat || c.isPeer || d < 16) c.update(dt); }
    // 다른 맵(가게 안 등)에 있는 친구도 걸음은 계속 진행 → 돌아왔을 때 위치가 맞게
    for (const P of peers.values()) if (P.map !== cur) P.cat.update(dt);
    // 점프 높이 (나 · 친구)
    if (JP.air) { JP.y += JP.vy * dt - 0.5 * JG * dt * dt; JP.vy -= JG * dt; if (JP.y <= 0 && JP.vy <= 0) { JP.y = 0; JP.air = false; } if (myCat.mode !== 'sit') myCat.root.position.y = JP.y; }
    for (const P of peers.values()) { const J0 = P.jp; if (!J0 || !J0.air) continue; J0.y += J0.vy * dt - 0.5 * JG * dt * dt; J0.vy -= JG * dt; if (J0.y <= 0 && J0.vy <= 0) { J0.y = 0; J0.air = false; } if (P.cat.mode !== 'sit') P.cat.root.position.y = J0.y; }
    updateSitPrompt();
    M.scene.traverse(o => { if (o.userData.spin && o.userData.display) o.userData.spin.rotation.y += dt * 0.8; });
    if (cur === 'town' && M.snow) M.snow.userData.update(dt, camera.position);
    if (cur === 'town' && M.xnpc) { const X = M.xnpc; X.t -= dt; if (X.t <= 0) { X.t = 4 + Math.random() * 4; const e = X.elves[Math.floor(Math.random() * 2)]; e.wave(1.4); if (Math.random() < 0.45) say(e.root, ['메리 크리스마스다냥!', '선물 받으러 왔냥?', '크리스마스 상점도 들러보라냥~', '눈이 펑펑 온다냥!'][Math.floor(Math.random() * 4)], 2200, true); if (Math.random() < 0.3) { X.santa.wave(1.2); say(X.santa.root, '호호호~ 공부 열심히 하면 선물 줄게냥!', 2400, true); } } }
    if (M.interior && M.I && M.I.ticks) for (const a of M.I.ticks) a.userData.tick(T);
    if (cur === 'town') for (const a of M.anims) { a.userData.tick && a.userData.tick(T); if (a.userData.anim) a.userData.anim.userData.spin.rotation.y += dt * 2; if (a.userData.anim2) a.userData.anim2.rotation.y += dt * 0.8; }
    if (play) play.tick(dt);
    else if (window.__freeCam) { camera.lookAt(controls.target); }   // 검수용 자유 카메라
    else {
      const nt = M.interior ? v.set(p.x, 0.75, p.z - 0.2) : v.set(p.x, p.y + 0.6, p.z), d = nt.clone().sub(controls.target);   // 가게 안에서도 카메라가 나를 가운데 두고 따라감
      if (d.length() > 3) d.multiplyScalar(Math.min(1, dt * 6)); controls.target.add(d); camera.position.add(d); controls.maxDistance = M.interior ? 7.6 : 10;
      rig.pre(); controls.update(); rig.post();   // 벽·건물에 닿으면 막지 않고 고양이 쪽으로 당김
    }
    // 마을: 카메라와 나 사이를 가리는 건물은 잠깐 반투명
    if (cur === 'town' && (fadeT += dt) > 0.15) { fadeT = 0; for (const o of faded) { o.material.opacity = o.userData.op0 ?? 1; o.material.transparent = !!o.userData.tr0; o.material.depthWrite = true; } faded.length = 0;
      lv.copy(p); lv.y += 0.7; const dir = lv.clone().sub(camera.position), Ld = dir.length(); fray.set(camera.position, dir.normalize()); fray.far = Ld - 0.4;
      const near = [...M.shops.filter(sh => Math.hypot(camera.position.x - sh.fr.cx, camera.position.z - sh.fr.cz) < 10).map(sh => sh.facade), ...M.fadeables.filter(f => f.position.distanceTo(camera.position) < 9)];
      const fadeObj = o => { if (faded.includes(o) || !o.material) return; if (!o.userData.ownMat) { o.material = o.material.clone(); o.userData.ownMat = true; o.userData.tr0 = o.material.transparent; o.userData.op0 = o.material.opacity; } o.material.transparent = true; o.material.opacity = 0.25; o.material.depthWrite = false; faded.push(o); };
      for (const f of M.fadeables) if (Math.hypot(f.position.x - camera.position.x, f.position.z - camera.position.z) < 2.6) f.traverse(o => { if (o.isMesh) fadeObj(o); });   // 카메라 코앞 가로등·벤치도 반투명
      for (const obj of near) { for (const hit of fray.intersectObject(obj, true)) { const o = hit.object; if (!faded.includes(o)) { if (!o.userData.ownMat) { o.material = o.material.clone(); o.userData.ownMat = true; o.userData.tr0 = o.material.transparent; o.userData.op0 = o.material.opacity; } o.material.transparent = true; o.material.opacity = 0.25; o.material.depthWrite = false; faded.push(o); } } } }
    renderer.render(M.scene, rig.cam); tickSays();
    // 내 이름표 · 메시지
    { myCat.root.getWorldPosition(sv); sv.y += 1.45; sv.project(rig.cam); myLabel.style.display = play || sv.z > 1 ? 'none' : ''; myLabel.style.left = (sv.x + 1) / 2 * innerWidth + 'px'; myLabel.style.top = (1 - sv.y) / 2 * innerHeight + 'px'; }
    // 친구 이름표
    for (const [uid, P] of peers) { const vis = P.map === cur; P.el.style.display = vis ? '' : 'none'; if (!vis) continue; P.cat.root.getWorldPosition(sv); sv.y += 1.45; sv.project(rig.cam); P.el.style.left = (sv.x + 1) / 2 * innerWidth + 'px'; P.el.style.top = (1 - sv.y) / 2 * innerHeight + 'px'; if (sv.z > 1) P.el.style.display = 'none'; }
  };
  raf = requestAnimationFrame(loop);
  toast(mine ? '상점가에 왔어! 가게 문으로 걸어 들어가 봐' : `${hostNick}의 상점가에 놀러 왔어!`);
  window.__street = { rig, mailboxAdmin, doDance: (k, l) => doDance(k, l), standUp: () => standUp(), maps, goMap, interior, walkToDoor, talk, goTalk, useMachine, sitAt, letterModal, myCat, camera, controls, peers, get cur() { return cur; }, get M() { return M; }, get play() { return play; } };
  return () => { window.__where = null; alive = false; cancelAnimationFrame(raf); clearInterval(botTimer); ch.stop(); window.removeEventListener('resize', resize); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); renderer.dispose(); };
}
