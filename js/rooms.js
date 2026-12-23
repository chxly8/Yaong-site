// 공부방 4종: 카페 · 도서관 · 스터디카페 · 집(줌)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeCamRig, boxReach } from './camrig.js';
import { Cat } from './cat3d.js';
import { h, toast, modal, confirmBox, fmtClock, fmtTime, wallet, updateWallet, maxInput } from './ui.js';
import { ic, L, sticker, stickerFor } from './icons.js';
import { buildBoardCafe, boardTableSign } from './scenes.js';
import { openTable, tableName } from './bgui.js';
import { TableView } from './bgtable3d.js';
import { BG_GAMES } from './bgrules.js';
import { buildCafe, buildLibrary, buildStudyCafe, buildDrink, setDrinkLevel, drinkSnapshots, CAT_SCALE, seatApproach, tickSky, setSkyHour, setSkyEnv, skyOvercast, tickLP, roomLights } from './scenes.js';
import { realWeather } from './weather.js';
import { xmasOn } from './theme.js';
import { xmasTree, presentPile, snowman, reindeer, findSpots, decorateWalls } from './xmas3d.js';
import { makeSitPrompt } from './sitprompt.js';
import { ITEM } from './catalog.js';
import { ALL_ITEMS, DRINKS, DRINK_MENU, MENU, ROOM_TYPES, VISIBILITY, TRACKS, STUDY_CAFE_SEATS, FEATURES, ENV_TIMES, ENV_WEATHERS } from './data.js';
import { Music } from './music.js';
import { buildMachine, playMachine } from './gachamachine.js';
import { inviteModal } from './invite.js';
import { buildFigure, buildSleeve } from './items3d.js';

/* ================= 3D 소품 도우미 ================= */
const matCache = {};
const mat = c => matCache[c] || (matCache[c] = new THREE.MeshLambertMaterial({ color: c }));
function box(w, hh, d, c, x, y, z, ry = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat(c)); m.position.set(x, y, z); m.rotation.y = ry; return m; }
function cyl(rt, rb, hh, c, x, y, z, seg = 20) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, hh, seg), mat(c)); m.position.set(x, y, z); return m; }
function sph(r, c, x, y, z, sx = 1, sy = 1, sz = 1) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat(c)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); return m; }
export async function enterRoom(app, id, { api, me, refreshMe }) {
  let room;
  if (id === 'studycafe') room = { id: 'studycafe', type: 'study', title: '스터디카페', host: null, members: [me.id], visibility: 'public', max: STUDY_CAFE_SEATS };
  else if (id === 'boardcafe' && !FEATURES.boardCafe) { location.hash = '#/shop'; return; }
  else if (id === 'boardcafe') room = { id: 'boardcafe', type: 'board', title: '보드게임카페 냥냥', host: null, members: [me.id], visibility: 'public', max: 24 };
  else {
    room = await api.getRoom(id);
    if (!room) { toast('방이 닫혔어'); location.hash = '#/rooms'; return; }
    if (!room.members.includes(me.id)) {
      let code;
      if (room.visibility === 'code' && room.host !== me.id) {
        code = await new Promise(res => { const i = h('input', { class: 'input', inputmode: 'numeric', placeholder: '입장 코드 4자리' }); const m = modal(`${room.title}`, h('div', { class: 'list' }, i, api.mode === 'demo' ? h('p', { class: 'muted', style: { margin: 0 } }, '체험 모드: 도윤이 방 코드는 7777이야') : null, h('button', { class: 'btn block', onclick: () => { m.close(); res(i.value); } }, '들어가기')), { onClose: () => res(null) }); setTimeout(() => i.focus(), 50); });
        if (code == null) { location.hash = '#/rooms'; return; }
      }
      const r = await api.joinRoom(id, code); if (!r.ok) { toast(r.msg); location.hash = '#/rooms'; return; } room = r.room;
    }
    if (room.note && room.host === me.id) toast(`이전 방장의 한마디: "${room.note}"`);
  }
  if (room.type === 'home') { toast('줌 방은 이제 없어졌어. 카페·도서관·스터디카페에서 만나자!'); location.hash = '#/rooms'; return; }
  return room3D(app, room, { api, me, refreshMe });
}

/* ---------- 공부 시간 관리 (모든 방 공통) ---------- */
function makeStudy({ api, room, onChange, onGoal }) {
  const S = { sid: null, state: 'free', sec: 0, lastTick: 0, drink: null, pomo: null, beatTimer: null };
  const kind = room.type;
  S.studying = () => S.state === 'studying';
  S.start = async (opts = {}) => {
    const r = await api.startStudy({ roomType: kind, roomId: room.id === 'studycafe' ? null : room.id, pomodoro: opts.pomo || null });
    if (!r.ok) return false;
    S.sid = r.session.id; S.sec = 0; S.state = 'studying'; S.lastTick = performance.now(); S.pomo = opts.pomo ? { ...opts.pomo, phase: 'study', left: opts.pomo.study * 60 } : null;
    clearInterval(S.beatTimer); S.beatTimer = setInterval(() => S.beat(), 60000);
    onChange(); return true;
  };
  S.beat = async () => {
    if (!S.sid) return;
    const r = await api.heartbeat(S.sid, { studying: S.studying() });
    if (r && r.ok) { S.sec = r.sec; handleGain(r); }
  };
  const handleGain = r => {
    updateWallet(r.melchi, r.gold);
    if (r.got) toast(`공부 10분 달성! 멸치 +${r.got}`, 'good');
    if (r.refund) { toast(`${DRINKS.find(d => d.size === r.refund.drink.size).name} 목표 달성! 멸치 ${r.refund.back}마리 돌려받았어`, 'gold'); if (S.drink) S.drink.done = true; onGoal && onGoal(); }
  };
  S.pause = async p => { if (!S.sid) return; await api.pauseStudy(S.sid, p); S.state = p ? 'paused' : 'studying'; S.lastTick = performance.now(); onChange(); };
  S.end = async () => {
    if (!S.sid) return; clearInterval(S.beatTimer);
    const r = await api.endStudy(S.sid); if (r && r.ok) handleGain(r);
    const lostDrink = S.drink && !S.drink.done;
    const total = S.sec; S.sid = null; S.state = 'free'; S.drink = null; S.pomo = null; onChange();
    return { total, lostDrink };
  };
  S.tick = () => {
    const t = performance.now(), dt = (t - S.lastTick) / 1000; S.lastTick = t;
    if (S.studying()) S.sec += dt;
    // 음료 목표 시간을 채우면 1분 기다리지 않고 바로 서버에 확인 → 자동으로 공부 마침
    if (S.drink && !S.drink.done && !S.goalAsked && S.studying() && S.sec >= DRINKS.find(d => d.size === S.drink.size).minutes * 60 + 2) { S.goalAsked = true; S.beat(); setTimeout(() => { S.goalAsked = false; }, 20000); }
    if (S.pomo && (S.state === 'studying' || S.state === 'break')) {
      S.pomo.left -= dt;
      while (S.pomo.left <= 0) {   // 다른 앱에 갔다 오면 그동안 지난 시간만큼 공부·휴식이 여러 번 바뀌었을 수도 있음
        if (S.pomo.phase === 'study') { S.pomo.phase = 'break'; S.pomo.left += S.pomo.rest * 60; S.state = 'break'; api.pauseStudy(S.sid, true); toast('휴식 시간! 공부 시간은 쌓이지 않아'); }
        else { S.pomo.phase = 'study'; S.pomo.left += S.pomo.study * 60; S.state = 'studying'; api.pauseStudy(S.sid, false); toast('다시 공부 시작!', 'good'); }
        if (S.pomo.left > 0) onChange();
      }
    }
  };
  // 다른 앱으로 가도 공부 시간은 계속 흐름: 나갈 때 한 번, 돌아오면 바로 서버에 알려서 그동안 지난 시간까지 쌓이게
  const onVis = () => { if (!S.sid) return; S.beat(); if (document.visibilityState === 'hidden' && S.studying() && api.roomAway && room.id && room.id !== 'studycafe') api.roomAway(room.id).catch(() => { }); };
  document.addEventListener('visibilitychange', onVis);
  S.dispose = () => { clearInterval(S.beatTimer); document.removeEventListener('visibilitychange', onVis); };
  return S;
}

/* ---------- 공통 HUD 조각 ---------- */
function timerCard(S) {
  const el = h('div', { class: 'timer-card' }); el.style.display = 'none';
  const tm = h('div', { class: 'tm' }), st = h('div', { class: 'st' }), dr = h('div', { class: 'drink' }), prog = h('div', { class: 'prog' }, h('i'));
  el.append(st, tm, dr, prog);
  el.update = () => {
    if (!S.sid) { el.style.display = 'none'; return; }
    el.style.display = '';
    st.textContent = S.state === 'paused' ? '쉬는 중 · 시간 멈춤' : S.state === 'break' ? '뽀모도로 휴식' : '공부 중';
    tm.textContent = S.pomo ? fmtClock(S.pomo.left) : fmtClock(S.sec);
    if (S.pomo) dr.textContent = `${S.pomo.phase === 'study' ? '공부' : '휴식'} ${S.pomo.study}/${S.pomo.rest}분 · 누적 ${fmtTime(S.sec)}`;
    else if (S.drink) { const D = DRINKS.find(d => d.size === S.drink.size); dr.textContent = S.drink.done ? `${D.name} 목표 달성!` : `${D.name} ${Math.floor(S.sec / 60)}/${D.minutes}분 →${Math.round(D.cost * D.refundMult)}`; }
    else dr.textContent = '10분마다 멸치 1마리';
    const goal = S.pomo ? (S.pomo.phase === 'study' ? S.pomo.study * 60 : S.pomo.rest * 60) : S.drink ? DRINKS.find(d => d.size === S.drink.size).minutes * 60 : 600;
    const v = S.pomo ? goal - S.pomo.left : S.drink ? S.sec : S.sec % 600;
    prog.firstChild.style.width = Math.min(100, v / goal * 100) + '%';
  };
  return el;
}
export function messageModal(current, onSave) {
  // 메시지가 있으면: 바로 고쳐서 [수정하기] 또는 [지우기] / 없으면: 새로 쓰기
  const i = h('input', { class: 'input', maxlength: 30, value: current || '', placeholder: '예) 수학 30문제 끝낼 때까지 집중!' });
  const save = () => { const v = i.value.trim(); if (!v) return toast('메시지를 써줘'); onSave(v); m.close(); };
  i.addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
  const m = modal(current ? '내 한 줄 메시지' : '한 줄 메시지 쓰기', h('div', { class: 'list' }, i,
    h('p', { class: 'muted', style: { margin: 0 } }, '내 자리 위에 떠. 30자까지.'),
    current ? h('div', { class: 'row', style: { gap: '8px' } },
      h('button', { class: 'btn pink grow', onclick: () => { onSave(''); m.close(); } }, '지우기'),
      h('button', { class: 'btn grow', onclick: save }, '수정하기'))
      : h('button', { class: 'btn block', onclick: save }, '올리기')));
  setTimeout(() => { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 50);
}
export async function emojiChoices(api) { const inv = await api.inventory(); return inv.map(x => ALL_ITEMS[x.item]).filter(i => i && i.type === 'emoji'); }
function trackModal(title, current, canChange, onPick, note) {
  const list = h('div', { class: 'list' });
  if (note) list.append(h('p', { class: 'muted', style: { margin: 0 } }, note));
  [...TRACKS, { id: null, name: '음악 끄기' }].filter(t => canChange || t.id).forEach(t => { const now = t.id === current; list.append(h('button', { class: 'item-row' + (now ? ' now' : ''), disabled: !canChange, style: { opacity: canChange || now ? 1 : .38, cursor: canChange ? 'pointer' : 'default' }, onclick: () => { onPick(t.id); m.close(); } },
    ic(now ? 'volume' : t.id ? (canChange ? 'music' : 'lock') : 'mute', 28), h('div', { class: 'grow', style: { textAlign: 'left' } }, h('b', {}, t.id ? Music.name(t.id) || t.name : t.name), t.id ? h('div', { class: 'muted' }, now ? '지금 재생 중' : `직접 만든 곡 · ${t.bpm} BPM`) : null))); });
  const m = modal(title, list);
}
// 창밖 시간·날씨 고르는 칸 (방 만들기·방 설정에서 같이 씀)
export function envPicker(env, { disabled = false, onChange } = {}) {
  let e = env && env.mode === 'manual' ? { ...env } : { mode: 'real', time: 'day', weather: 'clear' };
  const box = h('div', { class: 'list', style: { gap: '8px' } });
  const draw = () => {
    box.innerHTML = '';
    box.append(h('div', { class: 'seg' },
      h('button', { class: e.mode === 'real' ? 'on' : '', disabled, onclick: () => { e.mode = 'real'; draw(); onChange && onChange(out()); } }, '현실 반영'),
      h('button', { class: e.mode === 'manual' ? 'on' : '', disabled, onclick: () => { e.mode = 'manual'; draw(); onChange && onChange(out()); } }, '직접 고르기')));
    if (e.mode === 'manual') {
      box.append(h('div', { class: 'seg' }, ...Object.entries(ENV_TIMES).map(([k, [l]]) => h('button', { class: e.time === k ? 'on' : '', disabled, onclick: () => { e.time = k; draw(); onChange && onChange(out()); } }, l))),
        h('div', { class: 'seg' }, ...Object.entries(ENV_WEATHERS).map(([k, l]) => h('button', { class: e.weather === k ? 'on' : '', disabled, onclick: () => { e.weather = k; draw(); onChange && onChange(out()); } }, l))));
    } else box.append(h('div', { class: 'muted', style: { fontSize: '13px' } }, '지금 실제 시간과 서울 날씨가 창밖에 그대로 보여.'));
  };
  const out = () => e.mode === 'manual' ? { mode: 'manual', time: e.time || 'day', weather: e.weather || 'clear' } : { mode: 'real' };
  draw(); box.value = out; return box;
}
function settingsModal(api, room, me, onUpdate) {
  const isHost = room.host === me.id;
  let vis = room.visibility, max = room.max;
  const envBox = envPicker(room.env, { disabled: !isHost });
  const nameIn = h('input', { class: 'input', maxlength: 20, value: room.title, disabled: !isHost, placeholder: '비워두면 자동으로 정해져' });
  const body = h('div', { class: 'list' });
  const draw = () => {
    body.innerHTML = '';
    body.append(h('div', { class: 'muted' }, isHost ? '방장만 바꿀 수 있어.' : `방장: ${room.hostNick || room.host} (방장만 바꿀 수 있어)`),
      h('b', {}, '방 이름'), nameIn,
      h('b', {}, '공개 범위'), h('div', { class: 'seg' }, ...Object.entries(VISIBILITY).map(([k, l]) => h('button', { class: vis === k ? 'on' : '', disabled: !isHost, onclick: () => { vis = k; draw(); } }, l))),
      h('b', {}, '최대 인원'), maxInput(max, { disabled: !isHost || vis === 'solo', onChange: v => { max = v; } }),
      h('b', {}, '창밖 시간·날씨'), envBox,
      room.code && isHost ? h('div', { class: 'card lbl' }, ic('lock', 20), '입장 코드: ', h('b', { style: { fontSize: '20px', letterSpacing: '.2em' } }, room.code)) : null,
      isHost ? h('button', { class: 'btn block', onclick: async () => { const patch = { visibility: vis, max: vis === 'solo' ? 1 : max }; if (nameIn.value.trim() !== room.title) patch.title = nameIn.value.trim(); const r = await api.updateRoom(room.id, patch); const ne = envBox.value(); if (r.ok && JSON.stringify(ne) !== JSON.stringify(room.env || { mode: 'real' }) && api.setRoomEnv) { const r2 = await api.setRoomEnv(room.id, ne); if (r2.ok) r.room = r2.room; } if (r.ok) { Object.assign(room, r.room); toast('방 설정을 바꿨어', 'good'); onUpdate(); m.close(); } else toast(r.msg); } }, '저장') : null);
    [...body.childNodes].forEach(n => { if (n.nodeType === 3 && n.textContent === 'null') n.remove(); });
  };
  draw(); const m = modal('방 설정', body);
}
// 방에 있다는 신호(20초마다) · 방장 바뀜 알림 · 화면을 떠나면 자동으로 나가기
function roomLife(api, room, me, { onHost, onGone } = {}) {
  if (room.id === 'studycafe' || room.id === 'boardcafe' || !api.roomBeat) return { markLeft() {}, stop() {} };
  let alive = true, left = false;
  const beat = async () => {
    if (!alive || document.visibilityState === 'hidden') return;
    const r = await api.roomBeat(room.id).catch(() => null); if (!alive || !r) return;
    if (r.gone) { alive = false; left = true; onGone && onGone(); return; }
    const prev = room.host; Object.assign(room, { host: r.host, hostNick: r.hostNick, title: r.title || room.title, members: r.members || room.members, note: r.note });
    if (r.host && r.host !== prev) onHost && onHost(prev, r);
  };
  beat(); const t = setInterval(beat, 20000);
  const onVis = () => { if (document.visibilityState === 'visible') beat(); }; document.addEventListener('visibilitychange', onVis);
  return { beatNow: beat, markLeft() { left = true; }, stop() { alive = false; clearInterval(t); document.removeEventListener('visibilitychange', onVis); if (!left) { left = true; api.leaveRoom(room.id, {}).catch(() => {}); } } };
}
async function leaveFlow(api, room, me, peers) {
  // 방장이 나갈 때: 남은 사람 중 새 방장을 고르고 한마디
  if (room.id !== 'studycafe' && room.id !== 'boardcafe' && room.host === me.id) {
    // 지금 방에 '진짜 있는' 사람 중에서만 고르기 (이미 나간 사람에게 넘어가지 않게)
    const others = [...new Set(peers.map(p => p.uid))].filter(u => u && u !== me.id && !String(u).startsWith('bot'));
    if (others.length) {
      return new Promise(res => {
        let pick = others[0];
        const note = h('input', { class: 'input', maxlength: 40, placeholder: '새 방장에게 한마디 (예: 방 잘 부탁해!)' });
        const list = h('div', { class: 'seg' });
        const draw = () => { list.innerHTML = ''; others.forEach(u => list.append(h('button', { class: pick === u ? 'on' : '', onclick: () => { pick = u; draw(); } }, peers.find(p => p.uid === u)?.nick || u))); };
        draw();
        const m = modal('새 방장 정하기', h('div', { class: 'list' }, h('p', { class: 'muted', style: { margin: 0 } }, '방장은 나가기 전에 새 방장을 정해야 해.'), list, note,
          h('button', { class: 'btn block', onclick: async () => { await api.leaveRoom(room.id, { newHost: pick, note: note.value.trim() }); m.close(); toast(`${peers.find(p => p.uid === pick)?.nick || pick}에게 방장을 넘겼어`, 'good'); res(true); } }, '방장 넘기고 나가기')), { onClose: () => res(false) });
      });
    }
  }
  if (room.id !== 'studycafe' && room.id !== 'boardcafe') await api.leaveRoom(room.id, {});
  return true;
}

/* ---------- 이름표·말풍선 배치: 서로 안 겹치게, 화면 고정 UI 위엔 흐리게 ---------- */
function layoutLabels(actors, camera, v, rw, rh, fixedEls) {
  const fixed = fixedEls.filter(e => e.offsetParent !== null && getComputedStyle(e).display !== 'none').map(e => e.getBoundingClientRect());
  const L = [];
  for (const A of actors.values()) {
    v.set(0, A.cat.mode === 'sit' || A.cat.mode === 'study' ? 2.42 : 2.45, 0); A.cat.lean.localToWorld(v); v.project(camera);
    const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
    A.el.style.display = vis && !A.hidden ? '' : 'none';
    if (vis) L.push({ A, x: (v.x + 1) / 2 * rw, y: (1 - v.y) / 2 * rh, depth: v.z });
  }
  // 앞(카메라 가까운) 사람부터 자리 잡음. 한 줄 메시지는 나 + 가까운 2명만 보여서 화면이 덜 복잡하게
  L.sort((a, b) => a.depth - b.depth);
  let shown = 0;
  for (const l of L) { const me = l.A.el.querySelector('.nm.me'); const far = !me && (shown++ >= 2); l.A.el.classList.toggle('far', far); }
  const placed = [], top = 96, bot = rh - 70;
  const hit = (x, y, w, hh) => placed.some(p => Math.abs(p.x - x) < (p.w + w) / 2 + 2 && y > p.y - p.h - 2 && y - hh < p.y + 2);
  for (const l of L) {
    const w = l.A.el.offsetWidth || 80, hh = l.A.el.offsetHeight || 30;
    l.x = Math.max(w / 2 + 4, Math.min(rw - w / 2 - 4, l.x));
    const y0 = Math.max(hh + top, Math.min(bot, l.y));
    // 원래 자리에서 가장 가까운, 안 겹치는 높이를 찾음 (위·아래로 번갈아)
    const cands = [y0];
    for (const p of placed) cands.push(p.y - p.h - 3, p.y + hh + 3);
    cands.sort((a, b) => Math.abs(a - y0) - Math.abs(b - y0));
    let y = y0;
    for (const c of cands) { if (c < hh + top || c > bot) continue; if (!hit(l.x, c, w, hh)) { y = c; break; } }
    placed.push({ x: l.x, y, w, h: hh });
    l.A.el.style.left = l.x + 'px'; l.A.el.style.top = y + 'px';
    const r = { l: l.x - w / 2, r: l.x + w / 2, t: y - hh, b: y };
    const under = fixed.some(f => r.l < f.right && r.r > f.left && r.t < f.bottom && r.b > f.top);
    l.A.el.style.opacity = under ? 0 : 1;
  }
}

/* ================= 3D 공부방 (카페·도서관·스터디카페) ================= */
async function room3D(app, room, { api, me, refreshMe }) {
  app.className = 'wide';
  const root = h('div', { class: 'room' }); app.append(root);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  root.append(renderer.domElement);
  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xfffaf0, 0xb89a78, room.type === 'study' ? 1.35 : 1.5); scene.add(hemi); const hemiBase = hemi.intensity;
  const sun = new THREE.DirectionalLight(0xfff3df, 0.9); sun.position.set(5, 10, 6); scene.add(sun);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const mySeatNum = room.type === 'study' ? (me.seat || await api.mySeat()) : null;
  const seatMapData = room.type === 'study' && api.seatMap ? await api.seatMap().catch(() => ({})) : {};
  const W = room.type === 'cafe' ? buildCafe(scene) : room.type === 'library' ? buildLibrary(scene) : room.type === 'board' ? buildBoardCafe(scene) : buildStudyCafe(scene, mySeatNum, seatMapData);
  scene.background = new THREE.Color(W.bg || '#f5ead8'); const lights = roomLights();
  // 크리스마스 버전: 빈 구석에 트리·선물·눈사람·루돌프, 직원냥은 산타·엘프 모자
  const xdeco = [];
  if (xmasOn() && room.type !== 'board') try {
    const sp0 = W.staff ? W.staff.root.position : null, avoid = sp0 ? [[sp0.x, sp0.z, 3.2], [-0.45, -3.55, 2.6]] : [];   // 직원냥 다니는 길·주문하는 곳은 비워 둠
    for (const m of W.machines || []) { const q = m.position || m; if (q && q.x != null) avoid.push([q.x, q.z, 1.4]); }
    const spots = findSpots(W, 3, 0.55, avoid, room.type === 'study' || room.type === 'library'), blockers = [];   // 스터디카페·도서관은 입구 쪽에
    const put = (obj, sp, r, ry = 0) => { obj.position.set(sp.x, W.heightAt ? W.heightAt(sp.x, sp.z) : 0, sp.z); obj.rotation.y = ry; scene.add(obj); xdeco.push(obj); obj.traverse(o => o.userData.xdeco = true); blockers.push({ x: sp.x, z: sp.z, r }); if (W.nav && W.nav.block) W.nav.block(sp.x, sp.z, r); };
    const face = sp => Math.atan2(-sp.x, -sp.z);
    if (spots[0]) { const g = new THREE.Group(); g.add(xmasTree(room.type === 'cafe' ? 2.2 : 1.8)); g.add(presentPile(6, 0.72, 2)); g.userData.tick = t => g.children[0].userData.tick(t); put(g, spots[0], 0.85); }
    if (spots[1]) { const g = new THREE.Group(); g.add(snowman(0.62)); const p = presentPile(3, 0.45, 5); g.add(p); put(g, spots[1], 0.55, face(spots[1])); }
    if (spots[2]) { const g = new THREE.Group(); const rd = reindeer(0.62); g.add(rd); g.userData.tick = t => rd.userData.tick(t); put(g, spots[2], 0.55, face(spots[2])); }
    if (W.walkable && blockers.length) { const ow = W.walkable; W.walkable = (x, z, y) => ow(x, z, y) && !((y == null || y < 1.0) && blockers.some(b => Math.hypot(x - b.x, z - b.z) < b.r)); }
    if (W.box) for (const d of decorateWalls(scene, W.box, { lightAt: spots[0] ? [spots[0].x, 1.4, spots[0].z] : null })) xdeco.push(d);
    if (W.staff) W.staff.equip(W.staffKind === 'librarian' ? ['round_glasses', 'o_santahat'] : ['bow_tie', 'x_elfhat']);
  } catch (e) { console.warn(e); }
  // 음료 자리: 정해 둔 위치 아래에 탁자가 없으면(작은 1·2인 탁자) 탁자 위로 옮김 → 컵이 공중에 뜨지 않게
  { scene.updateMatrixWorld(true); const rc = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), solid = []; scene.traverse(o => { if (o.isMesh && o.geometry && !(o.material && o.material.transparent)) solid.push(o); });
    const surf = (x, z, want) => { rc.set(new THREE.Vector3(x, want + 0.25, z), down); rc.far = 0.5; const hit = rc.intersectObjects(solid, false)[0]; return hit && Math.abs(hit.point.y - want) < 0.07 ? hit.point.y : null; };
    for (const st of W.seats || []) { if (!st.cup || st.rest) continue; const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw), rx = Math.cos(st.yaw), rz = -Math.sin(st.yaw), want = st.cup[1];
      for (const [f, r] of [[0.36, 0.55], [0.42, 0.38], [0.5, 0.26], [0.42, -0.38], [0.55, 0.12], [0.6, 0], [0.45, 0]]) { const x = st.x + fx * f + rx * r, z = st.z + fz * f + rz * r, y = surf(x, z, want); if (y != null) { st.cup = [x, y, z]; break; } } } }
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200); camera.position.set(...W.cam);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...W.camTarget); controls.enablePan = false;
  controls.minDistance = 2.2; controls.maxDistance = 13; controls.maxPolarAngle = Math.PI * 0.47; controls.minPolarAngle = 0.35;
  // 카메라는 방 안에서만
  const clampCam = () => { const b = W.box, p = camera.position; p.x = Math.max(b.x0, Math.min(b.x1, p.x)); p.y = Math.max(b.y0, Math.min(b.y1, p.y)); p.z = Math.max(b.z0, Math.min(b.z1, p.z)); };
  const heightAt = W.heightAt || (() => 0);
  // ---- 점프해서 탁자·의자·책 위로 올라가기 ----
  // 따로 만든 소품(기계·화분·LP 등)도 올라설 수 있게 윗면 추가
  { scene.updateMatrixWorld(true); const bx = new THREE.Box3(); const extra = scene.userData.surfaces || (scene.userData.surfaces = []);
    scene.traverse(o => { if (!o.isMesh || !o.geometry || o.matrixAutoUpdate === false || o.userData.floor || o.userData.staffPart) return; let q = o; while (q) { if (q.userData && (q.userData.staff || q.userData.cat)) return; q = q.parent; }
      const m = o.material; if (!m || Array.isArray(m) || m.transparent) return; const gt = o.geometry.type; if (gt === 'PlaneGeometry' || gt === 'CircleGeometry') return;
      bx.setFromObject(o); const w = bx.max.x - bx.min.x, d = bx.max.z - bx.min.z; if (w > 4 || d > 4 || bx.max.y - bx.min.y > 3) return;
      extra.push({ x0: bx.min.x + w * 0.1, x1: bx.max.x - w * 0.1, z0: bx.min.z + d * 0.1, z1: bx.max.z - d * 0.1, y0: bx.min.y, y1: bx.max.y }); }); }
  const SURF = (scene.userData.surfaces || []).filter(b => b.y1 - b.y0 < 3 && (b.x1 - b.x0) > 0.04 && (b.z1 - b.z0) > 0.04 && b.y1 < 2.4 + (W.stairs ? 2.8 : 0));
  const sgrid = new Map(); for (const b of SURF) for (let gx = Math.floor(b.x0); gx <= Math.floor(b.x1); gx++) for (let gz = Math.floor(b.z0); gz <= Math.floor(b.z1); gz++) { const k = gx + ',' + gz; if (!sgrid.has(k)) sgrid.set(k, []); sgrid.get(k).push(b); }
  const boxesAt = (x, z) => (sgrid.get(Math.floor(x) + ',' + Math.floor(z)) || []).filter(b => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1);
  const supportAt = (x, z, y) => { let sp = heightAt(x, z); for (const b of boxesAt(x, z)) if (b.y1 <= y + 0.03 && b.y1 > sp) sp = b.y1; return sp; };   // 발밑에서 가장 높은 윗면
  const blockedAt = (x, z, y, air) => boxesAt(x, z).some(b => b.y1 > y + (air ? 0.42 : 0.22) && b.y0 < y + 0.5);   // 몸높이에 걸리는 물건
  const PH = { y: null, vy: 0, air: false };
  for (const st of W.seats || []) st.groundY = heightAt(st.x, st.z);   // 의자가 있는 층의 바닥 높이 (2층 가방 위치용)

  // 나
  const myCat = new Cat(me.equip.char || 'yellow'); myCat.setScale(CAT_SCALE); myCat.equip((me.equip.acc || []).map(a => ALL_ITEMS[a]?.key || a)); myCat.setBackpack(true); myCat.root.position.set(W.spawn[0], 0, W.spawn[1]); myCat.root.rotation.y = Math.PI; scene.add(myCat.root);
  // 공부방 가챠머신 (필기구 · 책 · 컵홀더 · 이어폰)
  const machines = (W.machines || []).map(sp => { const m = buildMachine(sp.id, me.equip.char || 'yellow'); m.position.set(sp.x, 0, sp.z); m.rotation.y = sp.ry; m.scale.setScalar(0.78); scene.add(m); return m; });
  let play = null;
  // 스터디카페 지정석 피규어 — 내 것뿐 아니라 다른 사람 자리에 놓인 피규어도 늘 책상 위에 보임
  function figAt(s0, look) { const c = Math.cos(s0.yaw || 0), sn = Math.sin(s0.yaw || 0), ox = -0.55, oz = 0.67; const f = buildFigure(look, k => new Cat(k)); f.position.set(s0.x + ox * c + oz * sn, 0.68, s0.z - ox * sn + oz * c); f.rotation.y = 0.5 + (s0.yaw || 0); f.scale.setScalar(0.72); scene.add(f); return f; }
  function placeFigure() {
    if (room.type !== 'study') return;
    const s0 = W.seats.find(s => s.mine); if (s0 && myCat.figLook) figAt(s0, myCat.figLook);
    for (const [n, o] of Object.entries(seatMapData || {})) {
      if (!o || +n === +mySeatNum || !Array.isArray(o.acc)) continue;
      const fig = o.acc.map(a => ITEM[ALL_ITEMS[a]?.key || a]).find(it => it && it.type === 'fig'); if (!fig) continue;
      const s1 = W.seats.find(s => s.num === +n); if (s1) try { figAt(s1, fig.look); } catch (e) { }
    }
  }
  placeFigure();
  const actors = new Map(); // uid → {cat, nick, msg, state, seat, label}
  const labels = h('div', { style: { position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 4 } }); root.append(labels);
  function addActor(uid, nick, cat, isMe = false) {
    const el = h('div', { class: 'label3d' }); const msgEl = h('div', { class: 'msg' }); msgEl.style.display = 'none';
    const stt = h('div', { class: 'stt' }); stt.style.display = 'none';
    el.append(msgEl, h('div', { class: 'nmrow' }, stt, h('div', { class: 'nm' + (isMe ? ' me' : '') }, nick))); labels.append(el);
    const A = { uid, nick, cat, el, msgEl, stt, seat: null, msg: '', state: 'free' }; actors.set(uid, A);
    cat.fx = n => {
      const txt = { zip: '지이익~', sip: '꼴깍',  blow: '후~', think: '음…?', earIn: '이어폰 착!', earOut: '쏙' }[n]; if (!txt) return; const x = h('div', { class: 'fx-pop' }, txt); el.prepend(x); setTimeout(() => x.remove(), 1100); };
    return A;
  }
  const meA = addActor(me.id, me.nick + ' (나)', myCat, true);
  // 카메라: 관성 없음 · 벽에 닿으면 당겨서 · 끝까지 당기면 고양이 눈(1인칭)
  const eyeV = new THREE.Vector3();
  const rig = makeCamRig(camera, controls, { allowed: (t, d) => boxReach(W.box, t, d), eye: out => { myCat.lean.updateWorldMatrix(true, false); return out.copy(myCat.lean.localToWorld(eyeV.set(0, 1.62, 0.42))); },
    cat: myCat, onFP: f => { try { meA.el.style.visibility = f ? 'hidden' : ''; } catch (e) { } if (f) toast('1인칭 시점 · 줌아웃하면 돌아와'); } });
  const setMsg = (A, text) => { A.msg = text; A.msgEl.textContent = text; A.msgEl.style.display = text ? '' : 'none'; };
  const setStt = (A, s) => { A.stt.textContent = s === 'studying' ? '공부 중' : s === 'paused' || s === 'break' ? '쉬는 중' : ''; A.stt.className = 'stt' + (s === 'studying' ? '' : ' rest'); A.stt.style.display = s === 'studying' || s === 'paused' || s === 'break' ? '' : 'none'; };
  const popEmoji = (A, e) => { const x = h('div', { class: 'emo' }, stickerFor(e, 44)); A.el.prepend(x); setTimeout(() => x.remove(), 2200); };
  const seatTaken = new Map(); // seat.id → uid
  // 가구를 피해 걷기 (1층 길찾기, 2층은 직선)
  function go(cat, x, z, cb) {
    const p = cat.root.position;
    if (W.nav && p.y < 1.2 && heightAt(x, z) < 1.2) return cat.followPath(W.nav.path([p.x, p.z], [x, z]), cb);
    cat.walkTo(x, z, cb);
  }
  // 빈 자리 근처의 서 있을 곳 (다른 고양이와 겹치지 않게)
  /* ----- 탁자 위에 올라가면 직원(카페)·사서(도서관)가 달려와서 말림 → 내려오면 제자리로 -----
     · 한 번 올라가면, 바닥을 밟을 때까지 '올라가 있음' (탁자 위에서 점프해도 내려간 걸로 안 침)
     · 여러 명이 올라가 있으면 가장 먼저 올라간 사람부터 말림 */
  const ST = { phase: 'home', home: null, who: null, lineT: 0, retarget: 0, puffT: 0, orders: [] };
  const isLib = W.staffKind === 'librarian';
  const climb = new Map();   // uid → 올라간 시각
  let meUp = false;
  // 머리 위 진짜 화난 표시(💢 모양) · 눈물 방울
  function angerMark(cat) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
    x.strokeStyle = '#ff2d2d'; x.lineWidth = 15; x.lineCap = 'round';
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { x.beginPath(); x.moveTo(64 + sx * 14, 64 + sy * 52); x.quadraticCurveTo(64 + sx * 14, 64 + sy * 14, 64 + sx * 52, 64 + sy * 14); x.stroke(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); sp.scale.setScalar(0.62); sp.position.set(0.42, 2.05, 0.15); sp.renderOrder = 9; sp.visible = false; cat.inner.add(sp); return sp;
  }
  function tears(cat) {
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: '#6cc6ff', transparent: true, opacity: 0.9 });
    const drops = []; for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mat); d.scale.set(0.8, 1.25, 0.8); d.userData = { side: i % 2 ? 1 : -1, t: i * 0.17 }; g.add(d); drops.push(d); }
    // 눈 아래로 흘러내리는 눈물 줄기
    for (const sd of [-1, 1]) { const st = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.14, 3, 6), mat); st.position.set(sd < 0 ? -0.245 : 0.225, 1.17, 0.625); g.add(st); }
    g.visible = false; cat.inner.add(g);
    g.userData.tick = dt => { for (const d of drops) { d.userData.t = (d.userData.t + dt) % 1.0; const k = d.userData.t; d.position.set((d.userData.side < 0 ? -0.26 : 0.24) + d.userData.side * k * 0.16, 1.12 - k * 0.32 - k * k * 0.12, 0.64 + k * 0.08); d.material.opacity = 0.9 * (1 - k); } };
    return g;
  }
  // 길찾기: 바닥(1층)은 가구를 피하는 격자, 도서관 2층은 계단으로 올라가서 2층 격자
  function gridPath(from, to, free, b) {
    const C = 0.3, nx = Math.ceil((b[1] - b[0]) / C) + 1, nz = Math.ceil((b[3] - b[2]) / C) + 1;
    const toC = (x, z) => [Math.max(0, Math.min(nx - 1, Math.round((x - b[0]) / C))), Math.max(0, Math.min(nz - 1, Math.round((z - b[2]) / C)))];
    const ok = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && free(b[0] + i * C, b[2] + j * C);
    const near = ([i, j]) => { if (ok(i, j)) return [i, j]; for (let r = 1; r < 8; r++) for (let di = -r; di <= r; di++) for (const dj of [-r, r]) { if (ok(i + di, j + dj)) return [i + di, j + dj]; if (ok(i + dj, j + di)) return [i + dj, j + di]; } return [i, j]; };
    const s0 = near(toC(...from)), g0 = near(toC(...to)), K = (i, j) => i + j * nx;
    const open = [[s0[0], s0[1], 0, 0]], came = new Map(), cost = new Map([[K(...s0), 0]]); let found = false, it = 0;
    while (open.length && it++ < 12000) { let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][3] < open[bi][3]) bi = k; const [i, j, c] = open.splice(bi, 1)[0];
      if (i === g0[0] && j === g0[1]) { found = true; break; }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const a = i + di, bb = j + dj; if (!ok(a, bb) || (di && dj && (!ok(i + di, j) || !ok(i, j + dj)))) continue; const nc = c + (di && dj ? 1.414 : 1), k = K(a, bb); if (nc < (cost.get(k) ?? 1e9)) { cost.set(k, nc); came.set(k, [i, j]); open.push([a, bb, nc, nc + Math.hypot(g0[0] - a, g0[1] - bb)]); } } }
    if (!found) return [to];
    const pts = []; let cur = g0; while (cur && !(cur[0] === s0[0] && cur[1] === s0[1])) { pts.unshift([b[0] + cur[0] * C, b[2] + cur[1] * C]); cur = came.get(K(...cur)); }
    // 직선으로 갈 수 있는 점은 건너뛰어 자연스럽게
    const out = []; let p = from; for (let k = 0; k < pts.length; k++) { const nxt = pts[k + 1]; if (nxt) { let clear = true; const L = Math.hypot(nxt[0] - p[0], nxt[1] - p[1]); for (let q = 0.15; q < L; q += 0.15) { const x = p[0] + (nxt[0] - p[0]) * q / L, z = p[1] + (nxt[1] - p[1]) * q / L; if (!free(x, z)) { clear = false; break; } } if (clear) continue; } out.push(pts[k]); p = pts[k]; }
    out.push(to); return out;
  }
  const UPY = W.stairs ? heightAt(W.stairs.top[0], W.stairs.top[1] - 0.6) : 0;
  const freeOn = up => up ? (x, z) => (W.walkable ? W.walkable(x, z, UPY) : true) && heightAt(x, z) > 1.2 : (x, z) => (!W.nav || W.nav.free(x, z)) && heightAt(x, z) < 1.2;
  function planPath(from, fromUp, to, toUp) {
    const b = W.bounds; let pts = [];
    if (!isLib && ST.home && from[1] < -4.6 && from[0] < -0.6) { pts.push([-0.45, from[1]], [-0.45, -3.55]); from = [-0.45, -3.55]; }   // 카페: 카운터 뒤에서 옆 통로로 나오기
    if (W.stairs && fromUp !== toUp) {   // 층이 다르면 계단으로
      const [bot, top] = [W.stairs.bottom, W.stairs.top];
      if (!fromUp) pts = pts.concat(gridPath(from, bot, freeOn(false), b), [top]), from = top;
      else pts = pts.concat(gridPath(from, top, freeOn(true), b), [bot]), from = bot;
    }
    return pts.concat(gridPath(from, to, freeOn(toUp), b));
  }
  function spotNear(x, z, up, fromX, fromZ) {   // 올라간 사람 옆 바닥 중 직원이 서 있을 곳
    const free = freeOn(up), d0 = Math.hypot(fromX - x, fromZ - z) || 1, ux = (fromX - x) / d0, uz = (fromZ - z) / d0;
    for (let k = 0; k < 24; k++) { const a = Math.atan2(uz, ux) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.4, r = 0.9 + (k > 12 ? 0.5 : 0); const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (free(px, pz)) return [px, pz]; }
    return [x + ux, z + uz];
  }
  const staffLine = txt => say(W.staff.root, txt, 2600, true, isLib ? '사서냥' : '직원냥');
  function climberPos(uid) { if (uid === me.id) return myCat.root.position; const A = actors.get(uid); return A ? A.cat.root.position : null; }
  function updateClimbers() {
    // 나: 가구 위에 내려앉으면 '올라감', 바닥을 밟아야 '내려옴' (공중·탁자 위 점프는 그대로 올라가 있는 걸로)
    const q = myCat.root.position, g0 = heightAt(q.x, q.z);
    if (PH.y != null && !PH.air) { if (PH.y - g0 > 0.25) meUp = true; else if (PH.y - g0 < 0.05) meUp = false; }
    if (mySeat) meUp = false;
    if (meUp) { if (!climb.has(me.id)) climb.set(me.id, performance.now()); } else climb.delete(me.id);
    for (const [uid, A] of actors) { if (uid === me.id) continue; const p2 = A.cat.root.position, gg = heightAt(p2.x, p2.z);
      if (A.ty != null && A.ty - gg > 0.25 && !A.seat && !A.tair) { if (!climb.has(uid)) climb.set(uid, performance.now()); } else if (A.ty == null || A.ty - gg < 0.05 || A.seat) climb.delete(uid); }
    for (const uid of [...climb.keys()]) if (uid !== me.id && !actors.has(uid)) climb.delete(uid);
    let first = null; for (const [uid, t] of climb) if (!first || t < first[1]) first = [uid, t]; return first ? first[0] : null;
  }
  function staffTick(dt) {
    const S0 = W.staff; if (!ST.home) {
      ST.home = { x: S0.root.position.x, y: S0.root.position.y, z: S0.root.position.z, yaw: S0.root.rotation.y, seat: S0.mode === 'sit' ? { x: S0.root.position.x, z: S0.root.position.z, y: S0.seatY, yaw: S0.root.rotation.y, desk: null } : null };
      ST.fx = isLib ? angerMark(S0) : tears(S0); }
    if (!isLib && ST.fx.visible) ST.fx.userData.tick(dt);
    if (isLib && ST.fx.visible) { const k = performance.now() / 1000; ST.fx.scale.setScalar(0.55 + 0.12 * Math.abs(Math.sin(k * 7))); }
    const sq0 = S0.root.position;
    // 음료 배달: 주문 들어온 순서대로 직원냥이 컵을 들고 자리까지 가져다줌
    if (!isLib && ST.phase === 'home' && ST.orders.length) { startDeliver(S0); return; }
    if (ST.phase === 'deliver' || ST.phase === 'served') {
      if (ST.phase === 'deliver' && S0.mode === 'walk') sq0.y = (sq0.z < -4.6 && sq0.x < -0.6) ? ST.home.y : heightAt(sq0.x, sq0.z);
      ST.dT += dt; if (ST.dT > 30) finishDeliver(S0, true);   // 길이 막혀서 못 가면 30초 뒤엔 그냥 놓고 돌아감
      if (ST.phase === 'served') { ST.wait -= dt; if (ST.wait <= 0) staffBack(S0); }
      updateClimbers(); return;
    }
    const who = updateClimbers(), tp = who ? climberPos(who) : null;
    const sq = S0.root.position, sUp = sq.y > 1.2;
    if (ST.phase !== 'home') { if (!(ST.phase === 'back' && Math.hypot(sq.x - ST.home.x, sq.z - ST.home.z) < 0.05)) sq.y = (!isLib && sq.z < -4.6 && sq.x < -0.6) ? ST.home.y : heightAt(sq.x, sq.z); }
    const go = () => { const tUp = tp.y > 1.2 + 0.25 ? heightAt(tp.x, tp.z) > 1.2 : false; const [tx, tz] = spotNear(tp.x, tp.z, tUp, sq.x, sq.z); ST.goal = [tx, tz]; S0.followPath(planPath([sq.x, sq.z], sUp, [tx, tz], tUp), () => { ST.phase = 'scold'; ST.lineT = 0; }); };
    if (tp && (ST.phase === 'home' || ST.phase === 'back')) {   // 달려가기 시작
      ST.phase = 'go'; ST.who = who; ST.retarget = 1.2; ST.fx.visible = true; S0.pose = isLib ? 'stomp' : null;
      S0.speed = 1.6 * CAT_SCALE * 2.6 * (isLib ? 1.2 : 1.35);
      staffLine(isLib ? '씩씩…! 거기 누구냥!!' : '으아앙… 손님!! ㅠㅠ');
      if (S0.mode === 'sit') S0.stand(go); else go();
    } else if (ST.phase === 'go' || ST.phase === 'scold') {
      if (!tp) {   // 다 내려왔으면 제자리로
        staffLine(isLib ? '휴… 조용히 공부하라냥' : '감사합니다냥… 훌쩍'); ST.fx.visible = false; S0.pose = null; ST.phase = 'back'; S0.speed = 1.6 * CAT_SCALE * 2.6;
        const hUp = ST.home.y > 1.2; const back = isLib ? planPath([sq.x, sq.z], sUp, [ST.home.x, ST.home.z], hUp) : gridPath([sq.x, sq.z], [-0.45, -3.55], freeOn(false), W.bounds).concat([[-0.45, ST.home.z], [ST.home.x, ST.home.z]]);
        S0.followPath(back, () => {
          S0.root.position.set(ST.home.x, ST.home.y, ST.home.z); S0.root.rotation.y = ST.home.yaw; if (ST.home.seat) S0.sit(ST.home.seat); ST.phase = 'home'; });
        return;
      }
      if (who !== ST.who) { ST.who = who; ST.phase = 'go'; ST.retarget = 0; S0.pose = isLib ? 'stomp' : null; }   // 다음 사람(먼저 올라간 순서대로)
      if (ST.phase === 'go') {
        ST.retarget -= dt; ST.puffT -= dt; if (isLib && ST.puffT <= 0) { ST.puffT = 2.2; staffLine('씩씩…'); }
        if (S0.mode !== 'walk' && Math.hypot(sq.x - tp.x, sq.z - tp.z) < 2.0) { ST.phase = 'scold'; ST.lineT = 0; }
        else if (ST.retarget <= 0) { ST.retarget = 1.5; if (!ST.goal || Math.hypot(ST.goal[0] - tp.x, ST.goal[1] - tp.z) > 1.6 || S0.mode !== 'walk') go(); }
      } else {   // 말리기: 발 쿵쿵 · 앞발 휘적 · 안절부절
        if (S0.mode !== 'walk') { S0.pose = 'fuss'; S0.root.rotation.y = Math.atan2(tp.x - sq.x, tp.z - sq.z); }
        ST.lineT -= dt;
        if (Math.hypot(sq.x - tp.x, sq.z - tp.z) > 2.6) { ST.phase = 'go'; ST.retarget = 0; S0.pose = isLib ? 'stomp' : null; }
        else if (ST.lineT <= 0) { ST.lineT = 3.4; const A = actors.get(who); const nm = who === me.id ? '' : (A && A.nick ? A.nick.replace(' (나)', '') + '님, ' : '');
          staffLine(isLib ? `${nm}도서관에서는 정숙해야 해냥!! 당장 내려오라냥!!` : `${nm}올라가시면 안 돼냥!!! ㅠㅠ`); }
      }
    }
  }
  function startDeliver(S0) {
    const o = ST.orders.shift(); if (!o) return;
    if (!o.valid()) { o.done(false); return; }
    ST.phase = 'deliver'; ST.cur = o; ST.dT = 0; S0.pose = null; S0.speed = 1.6 * CAT_SCALE * 2.6 * 1.15;
    try { S0.holdProp(buildDrink(o.menu, o.size), 0.75 / CAT_SCALE); } catch (e) { }
    const seat = o.seat(), sq = S0.root.position; const [tx, tz] = spotNear(seat.x, seat.z, false, sq.x, sq.z);
    const go = () => S0.followPath(planPath([sq.x, sq.z], false, [tx, tz], false), () => finishDeliver(S0));
    if (S0.mode === 'sit') S0.stand(go); else go();
  }
  function finishDeliver(S0, late) {
    const o = ST.cur; if (!o || ST.phase !== 'deliver') return; ST.cur = null;
    S0.holdProp(null); ST.phase = 'served'; ST.wait = 1.6;
    if (o.valid()) { const seat = o.seat(), sq = S0.root.position; if (!late) S0.root.rotation.y = Math.atan2(seat.x - sq.x, seat.z - sq.z); S0.wave(1.2);
      say(W.staff.root, `${o.name ? o.name + '님, ' : ''}주문하신 ${o.menu} 나왔습니다냥!`, 2800, true, '직원냥'); o.done(true); }
    else o.done(false);
  }
  function staffBack(S0) {
    ST.phase = 'back'; S0.speed = 1.6 * CAT_SCALE * 2.6; const sq = S0.root.position;
    const back = gridPath([sq.x, sq.z], [-0.45, -3.55], freeOn(false), W.bounds).concat([[-0.45, ST.home.z], [ST.home.x, ST.home.z]]);
    S0.followPath(back, () => { S0.root.position.set(ST.home.x, ST.home.y, ST.home.z); S0.root.rotation.y = ST.home.yaw; if (ST.home.seat) S0.sit(ST.home.seat); ST.phase = 'home'; });
  }
  // 주문 넣기 (나 또는 친구) — 직원이 없는 방이면 바로 놓음
  function queueOrder(o) {
    if (!W.staff || isLib || room.type !== 'cafe') { o.done(true); return; }
    if (ST.orders.some(q => q.uid === o.uid) || (ST.cur && ST.cur.uid === o.uid)) ST.orders = ST.orders.filter(q => q.uid !== o.uid);
    ST.orders.push(o);
  }
  function freeSpot(x, z, upper) {
    const up = upper != null ? upper : heightAt(x, z) > 1.2;   // 도서관 2층이면 2층 바닥 기준으로 빈 곳 찾기
    for (let k = 0; k < 14; k++) {
      const a = k * 2.4, r = k ? 0.4 + k * 0.12 : 0, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (up) { if (heightAt(px, pz) < 1.2 || (W.walkable && !W.walkable(px, pz, heightAt(px, pz)))) continue; }
      else if (W.nav && !W.nav.free(px, pz)) continue;
      let ok = true; for (const A of actors.values()) { const q = A.cat.target || A.cat.root.position; const qz = A.cat.target ? q.y : q.z; if (Math.hypot(q.x - px, qz - pz) < 0.7) { ok = false; break; } }
      if (ok) return [px, pz];
    }
    return [x, z];
  }

  let cupLevel = 1;   // 내 음료 남은 양 (친구들도 보임)
  // 다른 친구들 (실시간 채널)
  function peerOrder(m) {   // 친구가 방금 주문함 → 직원냥이 순서대로 배달
    const A = actors.get(m.uid); if (!A || !A.seat) return; const seat0 = A.seat;
    A.waitCup = true; if (A.cupObj) { scene.remove(A.cupObj); A.cupObj = null; A.cat.cup = null; A.cupKey = ''; }
    queueOrder({ uid: m.uid, menu: m.m, size: m.s, name: (A.nick || '').replace(' (나)', ''), seat: () => A.seat, valid: () => actors.get(m.uid) === A && A.seat === seat0,
      done: () => { A.waitCup = false; syncPeerCup(A, A.lastDrink || { m: m.m, s: m.s }); } });
  }
  const ch = api.channel(room.id === 'studycafe' || room.id === 'boardcafe' ? { ...room, members: [me.id, ...studyCafeBots(api)] } : room);
  // 친구 음료: 친구가 앉은 자리 책상 위에 같은 음료를 보여줌 (마시는 동작도 같이)
  function syncPeerCup(A, d) {
    A.lastDrink = d || null;
    const key = d && A.seat && A.seat.cup ? `${d.m}|${d.s}|${A.seat.id}` : '';
    if (key && A.waitCup) return;   // 직원냥이 아직 배달 중
    if (key === (A.cupKey || '')) { if (A.cupObj && d && d.l != null) setDrinkLevel(A.cupObj, d.l); return; }   // 친구 음료가 줄어드는 것도 같이 보임
    if (A.cupObj) { scene.remove(A.cupObj); A.cupObj = null; A.cat.cup = null; if (A.cat.act && A.cat.act.name === 'sip') A.cat.act = null; }
    A.cupKey = key; if (!key) return;
    try { const c = buildDrink(d.m, d.s); c.position.set(...A.seat.cup); c.userData.home = c.position.clone(); scene.add(c); A.cupObj = c; A.cat.cup = c; A.cat.nextSip = 10 + Math.random() * 20; if (d.l != null) setDrinkLevel(c, d.l); } catch (e) { A.cupKey = ''; }
  }
  ch.on('peers', list => {
    for (const p of list) {
      if (actors.has(p.uid)) { // 이미 있는 친구: 상태·메시지만 갱신
        const A = actors.get(p.uid); if (p.msg !== undefined && p.msg !== A.msg) setMsg(A, p.msg || '');
        if (!p.seatId && A.seat && A.cat.mode !== 'walk') { const s = A.seat; seatTaken.delete(s.id); A.seat = null; syncPeerCup(A, null); A.cat.stand(() => { const [ax, az] = seatApproach(s); A.cat.root.position.set(ax, heightAt(ax, az), az); }); }
        if (p.seatId && (!A.seat || A.seat.id !== p.seatId) && seatClaim(p.uid, p.seatId, p.sitT) === 'ok') { const s = W.seats.find(x => x.id === p.seatId); if (s) { if (A.seat) seatTaken.delete(A.seat.id); A.seat = s; seatTaken.set(s.id, p.uid); A.cat.sit({ ...s, study: p.state === 'study' }); } }
        if (p.state) { A.state = p.state === 'study' ? 'studying' : p.state; setStt(A, A.state); if (A.seat && A.cat.mode !== 'walk') A.cat.mode = p.state === 'study' ? 'study' : 'sit'; }
        syncPeerCup(A, p.drink);
        continue;
      }
      const c = new Cat(p.kind); c.setScale(CAT_SCALE); c.equip((p.acc || []).map(a => ALL_ITEMS[a]?.key || a)); c.setBackpack(true); scene.add(c.root);
      const A = addActor(p.uid, p.nick, c);
      let seat = p.seatId ? W.seats.find(s => s.id === p.seatId) : room.type === 'study' ? W.seats.find(s => s.num === p.seat) : null;
      if (!seat && p.bot) seat = W.seats.find(s => !seatTaken.has(s.id) && !s.mine && !s.rest && !s.bg);   // 체험 모드 친구는 게임 의자엔 안 앉음
      if (seat && (p.state === 'study' || p.seatId)) { seatTaken.set(seat.id, p.uid); A.seat = seat; c.sit({ ...seat, study: p.state === 'study' }); A.state = p.state === 'study' ? 'studying' : 'free'; setStt(A, A.state); }
      else if (p.moved && p.x != null) { c.root.position.set(p.x, heightAt(p.x, p.z), p.z); }   // 이미 돌아다니던 친구는 지금 있는 자리에
      else { const [sx, sz] = freeSpot(W.spawn[0] - 2 + Math.random() * 4, W.spawn[1] - 1); c.root.position.set(sx, 0, sz); }
      if (p.msg) setMsg(A, p.msg);
      syncPeerCup(A, p.drink);
    }
    try { drawTitle(); } catch (e) { }
  });
  ch.on('emoji', ({ uid, emoji }) => { const A = actors.get(uid); if (A) popEmoji(A, emoji); });
  ch.on('state', ({ uid, state, dance }) => {
    const A = actors.get(uid); if (!A) return;
    if (state === 'jump') { A.cat.jump(); return; }
    if (state === 'dance') { A.cat.startDance(dance); return; }
    if (state === 'walk' && A.seat) { A.state = 'paused'; setStt(A, 'paused'); const s = A.seat; A.cat.stand(() => { const [ax, az] = seatApproach(s); A.cat.root.position.set(ax, heightAt(ax, az), az); const [x0, x1, z0, z1] = W.bounds; const [fx, fz] = freeSpot(Math.max(x0, Math.min(x1, s.x + (Math.random() * 4 - 2))), Math.max(z0, Math.min(z1, s.z - 1.2 - Math.random()))); go(A.cat, fx, fz); }); }
    if (state === 'study' && A.seat) { const s = A.seat; const [ax, az] = seatApproach(s); go(A.cat, ax, az, () => { A.cat.sit({ ...s, study: true }); A.state = 'studying'; setStt(A, 'studying'); }); }
  });
  ch.on('chat', ({ uid, msg }) => { const A = actors.get(uid); if (A) setMsg(A, msg); });
  ch.on('bg', msg => { if (!msg || !msg.table) return; if (bgPanel && bgPanel.table === msg.table) return bgPanel.apply(msg); const tv = tviews[msg.table]; if (tv && msg.lobby) tv.set(msg.lobby, msg.lobby.status === 'play' ? msg.pub : null, null); });
  if (room.type === 'board') { refreshSigns(); const sgT = setInterval(() => { if (!alive) return clearInterval(sgT); refreshSigns(); }, 30000); }
  // 실시간: 다른 사람이 걸어가거나 앉음
  ch.on('move', ({ uid, x, z, y, air }) => { const A = actors.get(uid); if (!A) return; A.ty = y; A.tair = !!air; if (A.seat) { const s = A.seat; seatTaken.delete(s.id); A.seat = null; syncPeerCup(A, A.lastDrink); A.cat.stand(() => { const [ax, az] = seatApproach(s); A.cat.root.position.set(ax, heightAt(ax, az), az); go(A.cat, x, z); }); return; }
    // 탁자 위로 가거나 탁자 위에서 움직이면 길찾기 대신 곧장 (가구를 피해 돌아가다 엉뚱한 곳에 서지 않게)
    const q = A.cat.root.position, up = (y != null && y - heightAt(x, z) > 0.2) || q.y - heightAt(q.x, q.z) > 0.2;
    if (up) { if (Math.hypot(q.x - x, q.z - z) > 2.5) q.set(x, q.y, z); A.cat.path = []; A.cat.walkTo(x, z); } else go(A.cat, x, z, () => { const r = A.cat.root.position; if (Math.hypot(r.x - x, r.z - z) > 0.05 && Math.hypot(r.x - x, r.z - z) < 1.6) A.cat.walkTo(x, z); }); });
  ch.on('sit', ({ uid, seatId, t }) => { const A = actors.get(uid); const s = W.seats.find(x => x.id === seatId); if (!A || !s) return; if (seatClaim(uid, seatId, t) === 'ignore') return; A.seat = s; seatTaken.set(s.id, uid); A.cat.sit({ ...s, study: false }); });
  ch.on('leave', ({ uid }) => { const A = actors.get(uid); if (!A || uid === me.id) return; if (uid === room.host) setTimeout(() => life && life.beatNow && life.beatNow(), 1500); if (A.cupObj) scene.remove(A.cupObj); scene.remove(A.cat.root); A.el.remove(); if (A.seat) seatTaken.delete(A.seat.id); actors.delete(uid); drawTitle(); });
  // 들어오자마자 내 위치를 알려줌 → 먼저 와 있던 친구 화면에서도 진짜 자리에 보임
  Promise.resolve(ch.start()).then(() => setTimeout(() => { const p = myCat.root.position; ch.send('move', { x: p.x, z: p.z, y: p.y }); }, 400));

  // 음악
  let track = room.type === 'study' ? null : room.track;
  let muted = false;
  if (track) { try { Music.play(track); } catch (e) {} }

  /* ----- HUD ----- */
  const S = makeStudy({ api, room, onChange: () => drawHud(), onGoal: () => setTimeout(() => endBtn(true), 1800) });
  const muteBtn = h('button', { class: 'hud-btn', 'aria-label': '음악 켜고 끄기' });
  const drawMute = () => { muteBtn.innerHTML = ''; muteBtn.append(ic(muted ? 'mute' : 'volume', 26)); muteBtn.classList.toggle('off', muted); };
  muteBtn.onclick = () => { muted = !muted; Music.setVolume(muted ? 0 : 0.5); drawMute(); toast(muted ? '음악 끔 (나만)' : '음악 켬'); };
  drawMute();
  const tcard = timerCard(S);
  const titleEl = h('div', { class: 'room-title' });
  const drawTitle = () => { titleEl.innerHTML = ''; titleEl.append(h('b', { class: 'lbl' }, ic(room.type, 20), room.title), h('span', {}, room.type === 'board' ? `빈 의자에 앉으면 게임 참가 · 테이블을 누르면 구경 · ${actors.size}명` : room.type === 'study' ? `내 지정좌석 ${mySeatNum}번 · 뽀모도로` : `${VISIBILITY[room.visibility]} · ${actors.size}/${room.max}명${room.host === me.id ? ' · 내가 방장' : ''}`)); };
  const topRow = h('div', { class: 'hud-top' },
    h('button', { class: 'hud-btn', 'aria-label': '나가기', onclick: exit }, ic('door', 26)), titleEl,
    muteBtn,
    h('button', { class: 'hud-btn invite', 'aria-label': '친구 초대', onclick: () => inviteModal(api, me, { kind: 'room', roomId: room.id, title: room.title }, { here: () => [...actors.keys()] }) }, ic('invite', 26)),
    room.type !== 'study' && room.type !== 'board' ? h('button', { class: 'hud-btn', 'aria-label': '방 설정', onclick: () => settingsModal(api, room, me, () => { drawTitle(); applyEnv(room.env); ch.send('env', { env: room.env }); }) }, ic('settings', 26)) : null);
  const hint = h('div', { class: 'hint-pill' }); const danceLbl = h('div', { class: 'dance-lbl' });
  const row = h('div', { class: 'hud-row' });
  const bottom = h('div', { class: 'hud-bottom' }, danceLbl, hint, row);
  const joy = h('div', { class: 'joy' }, h('i')), jumpBtn = h('button', { class: 'jump-btn', 'aria-label': '점프' }, h('span', { html: '<svg viewBox="0 0 32 32" width="50" height="50" style="filter:drop-shadow(0 2px 3px rgba(91,63,36,.3))"><path d="M16 4.5 L27 16.5 H20.5 V27 H11.5 V16.5 H5Z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>' }));
  root.append(joy, jumpBtn);
  const J = { x: 0, y: 0, id: null };
  joy.addEventListener('pointerdown', e => { J.id = e.pointerId; joy.setPointerCapture(e.pointerId); joyMove(e); Music.unlock(); });
  joy.addEventListener('pointermove', e => { if (J.id === e.pointerId) joyMove(e); });
  const joyEnd = e => { if (J.id !== e.pointerId) return; J.id = null; J.x = J.y = 0; joy.firstChild.style.transform = ''; };
  joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd);
  function joyMove(e) { const r = joy.getBoundingClientRect(), R = r.width / 2; let dx = e.clientX - r.left - R, dy = e.clientY - r.top - R; const d = Math.hypot(dx, dy), m = R * 0.62; if (d > m) { dx *= m / d; dy *= m / d; } J.x = dx / m; J.y = dy / m; joy.firstChild.style.transform = `translate(${dx}px,${dy}px)`; }
  // 조이스틱을 누른 채로도 눌리게 click 대신 pointerdown (멀티터치)
  // 점프: 한 번 = 1m, 공중에서 한 번 더 = 더블점프(처음 뛴 곳보다 최대 1.5m). 그 이상은 안 올라감
  const G = 13;
  function doJump() {
    if (mySeat || myCat.mode === 'sit' || myCat.mode === 'study') return;
    if (PH.air) { if (PH.dbl || PH.base == null) return; PH.dbl = true; const want = PH.base + 1.5 - PH.y; if (want > 0.05) { PH.vy = Math.sqrt(2 * G * want); ch.send('state', { state: 'jump' }); } return; }
    if (myCat.mode === 'dance') myCat.stopDance(); PH.air = true; PH.dbl = false; PH.y = myCat.root.position.y; PH.base = PH.y; PH.vy = Math.sqrt(2 * G * 1.0); ch.send('state', { state: 'jump' });
  }
  jumpBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (mySeat) return toast('앉아 있을 땐 점프할 수 없어'); doJump(); });
  jumpBtn.style.touchAction = 'none';
  root.append(topRow, tcard, bottom, wallet(me)); const wl = root.lastChild; Object.assign(wl.style, { position: 'absolute', right: '12px', top: 'calc(64px + env(safe-area-inset-top))', zIndex: 5 });
  tcard.style.top = 'calc(112px + env(safe-area-inset-top))';
  let ipod = null;   // 화면 고정 위젯은 없음 (아이팟은 책상 위 3D)
  if (room.type === 'study') myCat.setGear(true);
  let ipIdx = 0;
  function openIpod() {
    if (!mySeat || !myCat.propsOut) return toast('자리에 앉으면 가방에서 아이팟을 꺼내');
    const wrap = h('div', { class: 'ipod-zoom' });
    const scr = h('div', { class: 'ip-scr' });
    const draw = () => { scr.innerHTML = ''; const cur = Music.current();
      scr.append(h('div', { class: 'ip-bar' }, h('b', {}, 'MP3'), h('span', {}, cur ? '▶ 재생 중' : '■ 정지')));
      TRACKS.forEach((tr, i) => scr.append(h('div', { class: 'ip-row' + (i === ipIdx ? ' sel' : '') }, (cur === tr.id ? '♪ ' : '') + (Music.name(tr.id) || tr.name), h('span', {}, '›')))); };
    const play = () => { const id = TRACKS[ipIdx].id; if (Music.current() === id) { Music.stop(); myCat.earphones(false); } else { Music.play(id); myCat.earphones(true); } draw(); };
    const btn = (cls, label, fn) => h('button', { class: 'ip-b ' + cls, onclick: e => { e.stopPropagation(); fn(); } }, label);
    const wheel = h('div', { class: 'ip-wheel' }, btn('t', 'MENU', () => close()), btn('l', '◀◀', () => { ipIdx = (ipIdx - 1 + TRACKS.length) % TRACKS.length; draw(); }), btn('r', '▶▶', () => { ipIdx = (ipIdx + 1) % TRACKS.length; draw(); }), btn('b', '▶ ‖', play), btn('c', '', play));
    const body = h('div', { class: 'ip-body' }, h('button', { class: 'ip-x', 'aria-label': '닫기', onclick: () => close() }, '✕'), scr, wheel);
    wrap.append(body, h('p', { class: 'ip-note' }, '노래를 틀면 이어폰을 귀에 끼고, 멈추면 빼. 나한테만 들려.'));
    const close = () => { wrap.classList.add('out'); setTimeout(() => wrap.remove(), 200); };
    wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
    root.append(wrap); draw();
  }
  function musicBtn() {
    if (room.type === 'study') return openIpod();
    const isHost = room.host === me.id;
    const where = 'LP판으로';
    trackModal('LP판 고르기', track, isHost, id => setTrack(id),
      isHost ? `방 전체가 같은 곡을 들어. 방장인 네가 ${where} 고를 수 있어.` : `방 전체가 같은 곡을 들어. 곡은 방장만 ${where} 바꿀 수 있어.`);
  }
  async function setTrack(id) { const r = await api.updateRoom(room.id, { track: id }); if (!r.ok) { if (W.staff) say(W.staff.root, '앗, 지금은 못 바꾼다냥…', 2200, true); return toast(r.msg); } track = id; room.track = id; if (id) Music.play(id); else Music.stop(); ch.send('track', { track: id }); toast(id ? `${TRACKS.find(t => t.id === id).name}` : '음악을 껐어'); }
  ch.on('order', m => { if (m && m.uid && m.uid !== me.id && m.m) peerOrder(m); });
  ch.on('track', ({ track: t }) => { track = t; if (t) Music.play(t); else Music.stop(); });

  let mySeat = null; let leavingSeat = null; let bgPanel = null; let myMsg = ''; let camFocus = null; let hintSeen = false; setTimeout(() => { hintSeen = true; hint.style.display = 'none'; }, 9000);
  const emojis = await emojiChoices(api);
  let lastPresence = '';
  function drawHud() {
    row.innerHTML = ''; tcard.update(); drawTitle();
    // 공부 중엔 쓸 수 없는 조이스틱·점프 버튼은 숨김
    try { const hide = S.state === 'studying' || !!(mySeat && mySeat.bg && bgPanel); joy.style.display = hide ? 'none' : ''; jumpBtn.style.display = hide ? 'none' : ''; } catch (e) { }
    const pres = JSON.stringify({ state: S.state, seatId: mySeat?.id || null, sitT: mySeat ? mySitT : 0, drink: S.drink ? { m: S.drink.menu, s: S.drink.size, l: Math.round(cupLevel * 100) / 100 } : null }); if (pres !== lastPresence) { lastPresence = pres; ch.send('presence', JSON.parse(pres)); }
    setStt(meA, S.state);
    const st = S.state;
    const B = (label, fn, cls = '') => h('button', { class: 'btn small ' + cls, onclick: fn }, label);
    if (!mySeat) {
      hint.style.display = hintSeen ? 'none' : ''; hint.textContent = room.type === 'board' ? '빈 의자 가까이 가서 [앉기]를 누르면 그 테이블 게임에 참가해 · 테이블을 누르면 구경' : room.type === 'study' ? `조이스틱으로 주황색 ${mySeatNum}번 의자 가까이 가서 [앉기]를 눌러줘 · 내 고양이를 누르면 반응·춤·메시지` : '조이스틱으로 걷고, 빈 의자 가까이 가면 뜨는 [앉기]로 앉아 · 내 고양이를 누르면 반응·춤·메시지';
      if (S.sid && st === 'paused') row.prepend(B(L('chair', '자리로 돌아가기'), () => sitAt(S.seat), 'green'));
      if (S.sid && st === 'break') row.prepend(B(L('chair', '자리로'), () => sitAt(S.seat), 'green'));
    } else if (mySeat.bg) {   // 보드게임 테이블
      hint.style.display = 'none';
      if (!bgPanel) row.append(B(L('dice', '테이블 열기'), () => openBg(mySeat.bg, true, true), 'green'), B(L('paws', '일어나기'), standUp, 'ghost'));
    } else if (mySeat.rest) {
      hint.style.display = ''; hint.textContent = room.type === 'board' ? '푹신한 대기 소파야 · 게임은 테이블 의자에서!' : '푹신한 쉬는 자리야 · 공부는 책상 자리에서 할 수 있어';
      row.append(B(L('paws', '일어나기'), standUp, 'ghost'));
    } else {
      hint.style.display = 'none';
      if (!S.sid) {
        row.append(B(room.type === 'cafe' ? L('cup', '음료 받고 공부 시작') : room.type === 'study' ? L('timer', '뽀모도로 공부 시작') : L('pencil', '공부 시작'), startBtn, 'green'), B('일어나기', standUp, 'ghost'));
      } else if (st === 'studying') {
        row.append(B(L('pause', '쉬기'), () => { S.pause(true); }, ''));
        row.append(B(L('stop', '끝내기'), endBtn, 'dark'));
      } else if (st === 'paused') {
        row.append(B(L('play', '다시 공부'), () => S.pause(false), 'green'), B(L('paws', '일어나기'), standUp, 'ghost'), B(L('stop', '끝내기'), endBtn, 'dark'));
      } else if (st === 'break') {
        row.append(B(L('paws', '일어나기 (휴식)'), standUp, 'ghost'), B(L('stop', '끝내기'), endBtn, 'dark'));
      }
    }
    // 내 고양이 자세
    if (mySeat && !mySeat.rest) { if (st === 'studying') myCat.mode = 'study'; else if (myCat.mode === 'study') myCat.mode = 'sit'; }
  }
  function catMenu() {
    const box = h('div', { class: 'catmenu' });
    const m = modal(null, box); m.box.classList.add('compact'); m.box.parentElement.classList.add('sheet');
    const tab = k => { box.innerHTML = '';
      box.append(h('div', { class: 'catmenu-tabs' }, ...[['react', '반응', 'react'], ['dance', '춤', 'dance'], ['message', myMsg ? '메시지 수정' : '메시지', 'message']].map(([kk, l, icn]) => h('button', { class: kk === k ? 'on' : '', onclick: () => kk === 'message' ? (m.close(), msgBtn()) : tab(kk) }, ic(icn, 28), l))));
      if (k === 'react') box.append(h('div', { class: 'emoji-bar wrap' }, ...emojis.map(e => h('button', { onclick: () => { popEmoji(meA, e.id); ch.send('emoji', { emoji: e.id }); m.close(); } }, sticker(e.id, 40)))), h('p', { class: 'muted', style: { margin: 0 } }, '이모지 가챠에서 뽑은 이모지도 여기 나와.'));
      if (k === 'dance') { if (mySeat) box.append(h('p', { class: 'muted' }, '앉아 있을 땐 춤을 출 수 없어. 일어나서 춰줘!')); else box.append(...danceButtons(() => m.close())); }
    };
    tab('react');
  }
  function moreMenu() {
    const m = modal('반응 · 메시지', h('div', { class: 'list' }, h('div', { class: 'emoji-bar' }, ...emojis.map(e => h('button', { onclick: () => { popEmoji(meA, e.id); ch.send('emoji', { emoji: e.id }); m.close(); } }, sticker(e.id, 38)))),
      h('button', { class: 'btn ghost block', onclick: () => { m.close(); msgBtn(); } }, myMsg ? '내 메시지 고치기·지우기' : '한 줄 메시지 쓰기')));
  }
  function msgBtn() { messageModal(myMsg, t => { myMsg = t; setMsg(meA, t); ch.send('chat', { msg: t }); drawHud(); }); }
  function emojiMenu() {
    const bar = h('div', { class: 'emoji-bar' }, ...emojis.map(e => h('button', { onclick: () => { popEmoji(meA, e.id); ch.send('emoji', { emoji: e.id }); m.close(); } }, sticker(e.id, 38))));
    const m = modal('반응 보내기', h('div', { class: 'list' }, bar, h('p', { class: 'muted', style: { margin: 0 } }, '이모지 가챠에서 뽑은 이모지도 여기서 쓸 수 있어.')));
  }
  function danceButtons(close) {
    return [['take_l', 'L을 가져가', '하나 둘 셋 넷 → L을 가져가 → 크림 치즈 허니 → 크리스 크로스 → 야채 → 셀카!'], ['neon', 'NEON', 'A2O LITE 「NEON」 도입부'], ['wiggle', '흔들흔들', '짧고 귀여운 흔들기']].map(([k, l, d]) => h('button', { class: 'item-row', style: { textAlign: 'left' }, onclick: () => { if (myCat.mode === 'dance') myCat.stopDance(); const sec = myCat.startDance(k, () => { danceLbl.textContent = ''; }); if (!sec) return toast('앉아 있을 땐 춤을 출 수 없어'); ch.send('state', { state: 'dance', dance: k }); close(); danceLbl.textContent = l; } }, ic('dance', 30), h('div', { class: 'grow' }, h('b', {}, l), h('div', { class: 'muted' }, d))));
  }
  function danceMenu() {
    const m = modal('춤추기', h('div', { class: 'list' }, ...danceButtons(() => m.close()),
      h('p', { class: 'muted', style: { margin: 0 } }, '춤은 자리에 앉기 전이나 쉬는 중에만 출 수 있어.')));
  }
  async function startBtn() {
    if (!mySeat) return toast('먼저 의자에 앉아줘');
    if (room.type === 'cafe') return drinkModal();
    if (room.type === 'study') return pomoModal();
    await S.start(); myCat.mode = 'study'; drawHud();
  }
  // 말풍선 (잠깐 떠 있는 대사)
  const says = [];
  function say(obj, text, ms = 2200, staff = false, who = '직원냥') {
    for (const q of says.filter(q => q.obj === obj)) q.until = 0;
    const el = h('div', { class: 'say' + (staff ? ' staff' : '') }, staff ? h('small', {}, who) : null, text); labels.append(el);
    says.push({ obj, el, until: performance.now() + ms, dy: staff ? 1.55 : 1.9 });
  }
  function tickSays() {
    const now = performance.now();
    for (let i = says.length - 1; i >= 0; i--) { const q = says[i]; if (now > q.until) { q.el.remove(); says.splice(i, 1); continue; }
      v.copy(q.obj.position); v.y += q.dy; v.project(rig.cam); const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight;
      const bw = q.el.offsetWidth / 2 + 10; let cx = Math.max(bw, Math.min(innerWidth - bw, x)), cy = Math.max(150, Math.min(innerHeight - 90, y));
      if (v.z > 1 || x < 0 || x > innerWidth || y < 100) { cx = innerWidth - bw - 6; cy = 175; }   // 화면 밖이면 오른쪽 위 (멸치 지갑 아래)
      q.el.style.left = cx + 'px'; q.el.style.top = cy + 'px'; }
  }
  // 카페 직원: 음료 주문 · 노래 바꿔달라기
  function staffMenu() {
    const canOrder = mySeat && !S.sid;
    const m = modal('직원 고양이', h('div', { class: 'list' },
      h('button', { class: 'btn block' + (canOrder ? '' : ' ghost'), onclick: () => { m.close(); if (canOrder) return drinkModal(); toast(S.sid ? '이미 음료를 받았어. 공부 끝나면 다시 주문할 수 있어' : '자리에 먼저 앉아줘. 앉아서 주문하면 자리로 가져다줘'); } }, L('cup', '음료 주문하기')),
      h('button', { class: 'btn block pink', onclick: () => { m.close(); songRequest(); } }, L('music', '노래 바꿔달라고 하기'))));
  }
  function songRequest() {
    const list = h('div', { class: 'list' }, h('p', { class: 'muted', style: { margin: 0 } }, '카페 전체에 같은 노래가 나와. 듣고 싶은 곡을 골라서 부탁해봐.'));
    [...TRACKS, { id: null, name: '음악 꺼주세요' }].forEach(t => { const now = t.id === track;
      list.append(h('button', { class: 'item-row' + (now ? ' now' : ''), onclick: () => { m.close(); ask(t); } }, ic(now ? 'volume' : t.id ? 'music' : 'mute', 28),
        h('div', { class: 'grow', style: { textAlign: 'left' } }, h('b', {}, t.id ? Music.name(t.id) || t.name : t.name), t.id ? h('div', { class: 'muted' }, now ? '지금 나오는 중' : `직접 만든 곡 · ${t.bpm} BPM`) : null))); });
    const m = modal('어떤 노래로 바꿀까?', list);
    const ask = t => {
      const tn = t.id ? Music.name(t.id) || t.name : t.name; const lc = t.id ? tn.charCodeAt(tn.length - 1) - 0xac00 : -1, jong = lc >= 0 && lc < 11172 ? lc % 28 : 0;
      const ro = jong === 0 || jong === 8 ? '로' : '으로';   // 받침 없거나 ㄹ받침 → 로
      say(myCat.root, t.id ? `'${tn}'${ro} 바꿔주세요!` : '음악 잠깐 꺼주세요!', 2200);
      const p = myCat.root.position, sp = W.staff.root.position; if (!mySeat) myCat.root.rotation.y = Math.atan2(sp.x - p.x, sp.z - p.z);
      setTimeout(async () => {
        if (t.id === track) { for (const q of says) if (q.obj === myCat.root) q.until = 0; say(W.staff.root, '지금 그 노래 나오고 있다냥~', 2400, true); return; }
        for (const q of says) if (q.obj === myCat.root) q.until = 0;
        W.staff.wave(1.2);
        say(W.staff.root, t.id ? '넹! 바로 바꿔드릴게냥 ♪' : '넹~ 조용히 해드릴게냥', 2400, true);
        setTimeout(() => setTrack(t.id), 900);
      }, 1100);
    };
  }
  function drinkModal() {
    let size = 'grande', menu = DRINK_MENU[0];
    const body = h('div', { class: 'list' });
    const draw = () => {
      body.innerHTML = '';
      body.append(h('p', { class: 'muted', style: { margin: 0 } }, '음료 사이즈가 목표 공부시간이야. 목표를 다 채우면 낸 멸치를 배로 돌려받아! 못 채우고 끝내면 낸 멸치는 사라져.'),
        h('div', { class: 'choice' }, ...DRINKS.map(d => h('button', { class: size === d.size ? 'on' : '', onclick: () => { size = d.size; draw(); } }, h('span', { class: 'e' }, d.size === 'tall' ? '' : d.size === 'grande' ? '' : ''), d.name, h('small', { class: 'muted' }, `${d.minutes}분 ·${d.cost}`), h('small', { style: { color: '#3d9e52', fontWeight: 900 } }, `달성 시${Math.round(d.cost * d.refundMult)}`)))),
        h('div', { class: 'menu-grid' }, ...MENU.map(it => h('button', { class: 'menu-it' + (menu === it.name ? ' on' : ''), onclick: () => { menu = it.name; draw(); } }, h('img', { class: 'cupimg', src: drinkSnapshots()[it.name]?.toDataURL() || '', alt: '' }), h('span', {}, it.name), h('small', { class: 'muted' }, it.cat)))),
        h('button', { class: 'btn block', onclick: async () => {
          const D = DRINKS.find(d => d.size === size);
          if (me.melchi < D.cost) { await refreshMe(); }
          const ok = await S.start(); if (!ok) return;
          const r = await api.orderDrink(S.sid, size, menu);
          if (!r.ok) { await S.end(); toast(r.msg); return; }
          S.drink = { size, menu }; cupLevel = 1; updateWallet(r.melchi); m.close(); myCat.mode = 'study'; drawHud();
          const seatNow = mySeat; ch.send('order', { m: menu, s: size, seatId: mySeat && mySeat.id });
          toast(`${menu} ${D.name} 주문 완료! ${D.minutes}분 공부 시작. 직원냥이 곧 가져다줄 거야`, 'good');
          W.staff && W.staff.wave(1.5); if (W.staff && room.type === 'cafe') say(W.staff.root, '주문 받았습니다냥! 금방 가져다드릴게냥', 2200, true, '직원냥');
          myWait = true; queueOrder({ uid: me.id, menu, size, name: '', seat: () => mySeat, valid: () => !!(mySeat && mySeat === seatNow && S.drink), done: ok => { myWait = false; if (ok) placeCup(); } });
        } }, '주문하고 공부 시작'));
    };
    draw(); const m = modal('직원 고양이: 무엇을 드릴까요?', body);
  }
  let cup = null;
  let myWait = false;
  function placeCup() { if (cup) scene.remove(cup); cup = null; if (!mySeat || !mySeat.cup || !S.drink || myWait) return; cup = buildDrink(S.drink.menu, S.drink.size); if (myCat.sleeveLook) { const sl = buildSleeve(myCat.sleeveLook, 0.088, 0.1); sl.position.y = 0.13; cup.add(sl); } cup.position.set(...mySeat.cup); cup.userData.home = cup.position.clone(); scene.add(cup); cupLevel = 1; myCat.cup = cup; myCat.nextSip = 10 + Math.random() * 8; }
  myCat.onSip = () => { if (!cup) return; cupLevel = Math.max(0.1, cupLevel - 0.09); setDrinkLevel(cup, cupLevel); };
  function pomoModal() {
    let study = 25, rest = 5;
    const body = h('div', { class: 'list' });
    const draw = () => { body.innerHTML = ''; body.append(h('p', { class: 'muted', style: { margin: 0 } }, '공부·휴식 시간을 정하면 자동으로 번갈아 가. 휴식 중엔 공부 시간이 쌓이지 않고, 스터디카페엔 [잠시 쉬기]가 없어.'),
      h('div', { class: 'seg' }, ...[[25, 5], [50, 10], [90, 15]].map(([a, b]) => h('button', { class: study === a && rest === b ? 'on' : '', onclick: () => { study = a; rest = b; draw(); } }, `${a}분 공부 / ${b}분 휴식`))),
      h('div', { class: 'row' }, h('label', { class: 'field grow' }, '공부 (분)', h('input', { class: 'input', type: 'number', min: 5, max: 180, value: study, oninput: e => study = Math.max(1, +e.target.value || 25) })), h('label', { class: 'field grow' }, '휴식 (분)', h('input', { class: 'input', type: 'number', min: 1, max: 60, value: rest, oninput: e => rest = Math.max(1, +e.target.value || 5) }))),
      h('button', { class: 'btn block', onclick: async () => { await S.start({ pomo: { study, rest } }); m.close(); myCat.mode = 'study'; drawHud(); toast(`${study}분 공부 시작!`, 'good'); } }, '시작')); };
    draw(); const m = modal('뽀모도로 설정', body);
  }
  async function endBtn(autoArg) {
    const auto = autoArg === true;   // 버튼으로 누르면 클릭 정보가 들어오므로 true일 때만 '자동 종료'
    if (auto && !S.sid) return;
    const lost = S.drink && !S.drink.done;
    if (!auto && lost && !(await confirmBox('공부 끝내기', '음료 목표를 아직 못 채웠어. 지금 끝내면 낸 멸치는 돌려받지 못해. 그래도 끝낼까?', '끝내기'))) return;
    if (myCat.act && myCat.act.name === 'sip') myCat.act = null; const r = await S.end(); if (cup) { scene.remove(cup); cup = null; } myCat.cup = null;
    toast(auto ? `음료 목표 달성! 공부를 자동으로 마쳤어 (${fmtTime(r.total)})` : `수고했어! 이번에 ${fmtTime(r.total)} 공부했어`, 'good'); myCat.mode = 'sit'; refreshMe(); drawHud();
  }
  /* ----- 보드게임카페: 테이블 화면 · 테이블 위 표지판 ----- */
  var bgSigns = {};   // (예전 표지판 자리) — 이제 테이블마다 3D 화면(TableView)
  var tviews = {}; if (room.type === 'board') for (const tb of W.tables || []) tviews[tb.id] = new TableView(scene, tb, W.seats);
  const bgSummary = L => L;
  function setSign(tid, t) {   // 목록(요약)만 있을 때: 게임 상자 + 인원
    const tv = tviews[tid]; if (!tv) return;
    if (t.players && Array.isArray(t.players) && typeof t.players[0] === 'object') return tv.set(t, t.status === 'play' ? tv.pub : null, tv.myId);
    if (bgPanel && bgPanel.table === tid) return;
    tv.set({ game: t.game, bet: t.bet, status: t.status, cap: t.cap, players: Array.from({ length: t.n || 0 }, (_, i) => ({ id: 'x' + i, seat: i })) }, null, null);
  }
  async function refreshSigns() { if (room.type !== 'board' || !api.bg) return; const r = await api.bg({ op: 'list' }).catch(() => null); if (r && r.ok) for (const t of r.tables) setSign(t.id, t); }
  const chBg = { send: (ev, d) => ch.send(ev, d) };
  function openBg(tid, seated, join) {
    if (!api.bg) return toast('보드게임은 아직 준비 중이야');
    if (bgPanel && bgPanel.table !== tid) { bgPanel.close(); bgPanel = null; }
    if (!bgPanel) bgPanel = openTable({ api, table: tid, root, ch: chBg,
      seat: seated && mySeat && mySeat.bg === tid ? mySeat.bgIdx : null,
      onState: (L, P, me2) => { if (tviews[tid]) tviews[tid].set(L, P, me2); },
      onStand: () => { if (mySeat && mySeat.bg) standUp(); },
      onClose: () => { bgPanel = null; drawHud(); } });
    bgPanel.onRing = () => { if (tviews[tid]) tviews[tid].ringBell(); };
    if (join) bgPanel.join().then(r => { if (!r || !r.ok) { if (mySeat && mySeat.bg) standUp(); } });
    drawHud();
  }
  function standUp(byJoy) {
    if (mySeat && mySeat.bg && bgPanel && bgPanel.seated && !bgPanel.playing) { const P = bgPanel; bgPanel = null; P.leave().finally(() => P.close()); }
    if (S.sid && S.state === 'studying') S.pause(true);
    if (room.type === 'study' && Music.current()) Music.stop();
    const s = mySeat; mySeat = null; leavingSeat = s; seatTaken.delete(s.id); drawHud();
    myCat.stand(() => { leavingSeat = null; const [ax, az] = seatApproach(s); const gy = heightAt(ax, az); myCat.root.position.set(ax, gy, az); PH.y = gy; PH.air = false; PH.vy = 0; myCat.root.rotation.y = s.front ? s.yaw : s.yaw + Math.PI; standing = false; ch.send('move', { x: ax, z: az, y: gy }); if (!byJoy && gy < 1.2) { const sg = s.front ? 1 : -1, [fx, fz] = freeSpot(ax + sg * Math.sin(s.yaw) * 0.4, az + sg * Math.cos(s.yaw) * 0.4); walkTo(fx, fz); } });
  }
  // 같은 의자에 거의 동시에 앉으면: 먼저 앉은 사람(시각이 같으면 아이디 순)이 자리 차지, 늦은 사람은 일어남
  let mySitT = 0;
  function seatClaim(uid, seatId, t) {
    if (!mySeat || mySeat.id !== seatId || uid === me.id || room.type === 'study') return 'ok';
    if ((t || 0) < mySitT || ((t || 0) === mySitT && uid < me.id)) { toast('앗, 친구가 먼저 앉았어! 다른 자리를 골라줘'); standUp(false); return 'ok'; }
    return 'ignore';
  }
  function sitAt(seat) {
    if (!seat) return;
    if (mySeat && mySeat === seat) return;   // 이미 앉은 자리를 또 누르면 아무 일도 없음 (공부 중 일어났다 다시 앉던 버그)
    if (mySeat && S.sid && S.state === 'studying') return toast('공부 중이야. 자리를 옮기려면 [쉬기]를 먼저 눌러줘');
    if (room.type === 'study' && !seat.mine && !seat.rest) return toast(`여긴 다른 사람 자리야. 네 자리는 ${mySeatNum}번!`);
    if (seatTaken.has(seat.id) && seatTaken.get(seat.id) !== me.id) return toast('누가 앉아 있어');
    if (S.sid && S.seat && S.seat !== seat && !seat.rest) return toast('공부 중인 자리로 돌아가야 해');
    if (seat.rest && S.sid && S.state === 'studying') return toast('공부 중엔 쉬는 자리에 못 가. [쉬기]를 먼저 눌러줘');
    const front = seatApproach(seat);
    walkTo(front[0], front[1], () => {
      if (seatTaken.has(seat.id) && seatTaken.get(seat.id) !== me.id) return toast('앗, 친구가 먼저 앉았어! 다른 자리를 골라줘');
      seatTaken.set(seat.id, me.id); mySeat = seat; mySitT = Date.now(); if (!seat.rest) S.seat = seat;
      myCat.sit({ ...seat, study: false }); ch.send('sit', { seatId: seat.id, t: mySitT });
      if (seat.bg) { const tb = W.tables.find(t => t.id === seat.bg), bx = seat.x - tb.x, bz = seat.z - tb.z, bl = Math.hypot(bx, bz) || 1; camFocus = { t: 0, pos: new THREE.Vector3(seat.x + bx / bl * 0.35, tb.top + 1.55, seat.z + bz / bl * 0.35) }; }   // 게임 의자: 내 뒤 위에서 테이블을 내려다봄
      else camFocus = { t: 0, pos: new THREE.Vector3(seat.x + Math.sin(seat.yaw) * 2.2 - Math.cos(seat.yaw) * 1.25, seat.y + 1.85, seat.z + Math.cos(seat.yaw) * 2.2 + Math.sin(seat.yaw) * 1.25) };  // 정면에서 30° 오른쪽, 35° 내려다봄
      if (S.sid && (S.state === 'paused') && !seat.rest) S.pause(false);
      if (S.sid && S.state === 'studying') myCat.mode = 'study';
      drawHud();
      if (seat.bg) openBg(seat.bg, true, true);   // 보드게임 의자: 테이블 참가
    });
  }
  // 2층 계단 경로
  function walkTo(x, z, cb) {
    const [x0, x1, z0, z1] = W.bounds; x = Math.max(x0, Math.min(x1, x)); z = Math.max(z0, Math.min(z1, z));
    const p = myCat.root.position;
    if (W.stairs) {
      const upNow = p.y > 1.2, upThen = z < W.upperZ;
      if (upNow !== upThen) { const [a, b] = upNow ? [W.stairs.top, W.stairs.bottom] : [W.stairs.bottom, W.stairs.top]; ch.send('move', { x, z }); go(myCat, a[0], a[1], () => myCat.walkTo(b[0], b[1], () => go(myCat, x, z, cb))); return; }
    }
    go(myCat, x, z, cb); ch.send('move', { x, z });
  }
  async function exit() {
    if (S.sid) { if (!(await confirmBox('나가기', '공부 중이야. 지금 나가면 여기까지만 기록돼.', '나가기'))) return; await S.end(); }
    const peers = [...actors.values()].filter(a => a.uid !== me.id);
    if (room.type === 'board') {   // 보드게임카페 → 상점가 그 문 앞으로
      if (bgPanel && bgPanel.playing) { const ok2 = await bgPanel.leave(); if (!ok2) return; } else if (bgPanel && bgPanel.seated) await bgPanel.leave();
      if (bgPanel) bgPanel.close(); try { sessionStorage.setItem('streetFrom', 's_board'); } catch (e) { }
      life.markLeft(); location.hash = '#/shop'; return;
    }
    const ok = await leaveFlow(api, room, me, peers); if (!ok) return;
    life.markLeft(); location.hash = '#/rooms';
  }

  /* ----- 클릭: 의자·직원·LP·바닥 ----- */
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let down = null;
  renderer.domElement.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; Music.unlock(); });
  renderer.domElement.addEventListener('pointerup', e => {
    if (play || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return; down = null;
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ptr, rig.cam);
    const hits = ray.intersectObjects(scene.children, true);
    for (const hit of hits) {
      if (hit.object.userData.bgPick) {   // 3D 테이블 위: 종 · 내 카드 더미 · 카드 더미 · 게임 상자
        const { tid, act } = hit.object.userData.bgPick;
        if (bgPanel && bgPanel.table === tid && bgPanel.playing) { if (act === 'bell') return bgPanel.ring(); if (act === 'flip') return bgPanel.act({ t: 'flip' }); if (act === 'draw') return bgPanel.act({ t: 'draw' }); }
        if (!mySeat) return openBg(tid, false);
        continue;
      }
      if (hit.object.userData.machine && !play) { let mo = hit.object; while (mo && !mo.userData.crank) mo = mo.parent; if (mo) return useMachine(mo); }
      { if (hit.object.userData.ipod) return openIpod(); let q = hit.object; while (q && !(q.userData && q.userData.cat)) q = q.parent; if (q && q.userData.cat === myCat) return catMenu(); }
      let o = hit.object; while (o && !o.userData.staff && !o.userData.lp && !o.userData.floor && o.parent) o = o.parent;
      if (!o) continue;
      if (o.userData.staff && W.staffKind === 'librarian') { const lines = ['쉿~ 도서관에선 조용히 해달라냥', '찾는 책 있으면 말해달라냥', '반납일 꼭 지켜달라냥!', '오늘도 공부 화이팅이다냥', '2층 창가 자리가 제일 좋다냥']; W.staff.wave(1.0); say(W.staff.root, lines[Math.floor(Math.random() * lines.length)], 2600, true, '사서냥'); return; }
      if (o.userData.staff) return staffMenu();
      if (o.userData.ipod) return openIpod();
      if (o.userData.lp) { if (mySeat) return musicBtn(); const [sx, sz] = W.lpSpot; toast('LP판으로 가는 중…'); return walkTo(sx, sz, () => { const p = myCat.root.position; myCat.root.rotation.y = Math.atan2(W.lp.position.x - p.x, W.lp.position.z - p.z); musicBtn(); }); }
      // 보드게임 테이블을 누르면 구경
      if (W.tables && !mySeat) { const tb = W.tables.find(t => Math.abs(hit.point.y - t.top) < 0.25 && Math.hypot(hit.point.x - t.x, hit.point.z - t.z) < 0.7); if (tb) return openBg(tb.id, false); }
      // 의자는 누르지 않고, 가까이 가면 뜨는 [앉기] 버튼으로 앉음
      if (o.userData.floor) return;
    }
  });
  function useMachine(m) {
    if (mySeat) return toast('자리에서 일어나서 가챠머신으로 가줘');
    const wp = m.getWorldPosition(new THREE.Vector3()), f = new THREE.Vector3(Math.sin(m.rotation.y), 0, Math.cos(m.rotation.y));
    walkTo(wp.x + f.x * 0.85, wp.z + f.z * 0.85, () => { myCat.root.rotation.y = Math.atan2(-f.x, -f.z); myCat.root.visible = false; play = playMachine({ root, camera, controls, machine: m, api, me, renderer, onDone: async got => { play = null; myCat.root.visible = true; if (got) { const nm = await refreshMe(); myCat.equip(nm.equip.acc || []); toast('보관함에서 장착하면 공부할 때 써!', 'good'); } } }); });
  }
  // 의자 가까이 가면 [앉기] 버튼
  const sitP = makeSitPrompt(root);
  function updateSitPrompt() {
    let best = null; const p = myCat.root.position;
    if (!mySeat && !play && !PH.air && myCat.mode !== 'sit' && myCat.mode !== 'study' && !bgPanel)
      for (const st of W.seats) { if (st.bg && !FEATURES.boardCafe) continue; const fy = st.y - 0.45; if (Math.abs(p.y - fy) > 0.8) continue; const d = Math.hypot(p.x - st.x, p.z - st.z); if (d > 1.3) continue;
        if (seatTaken.has(st.id) && seatTaken.get(st.id) !== me.id) continue; if (room.type === 'study' && !st.mine && !st.rest) continue; if (!best || d < best.d) best = { st, d }; }
    sitP.set(best ? { x: best.st.x, y: best.st.y + 0.75, z: best.st.z, go: () => sitAt(best.st) } : null, rig.cam, renderer.domElement);
  }
  // 키보드 (PC)
  const keys = {};
  const kd = e => { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return; keys[e.key.toLowerCase()] = true; if (e.key === ' ') { doJump(); e.preventDefault(); } if (e.key.toLowerCase() === 'e' && !e.repeat && sitP.cand) sitP.cand.go(); };
  const ku = e => { keys[e.key.toLowerCase()] = false; };
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);

  /* ----- 루프 ----- */
  let raf, last = performance.now(), alive = true, envHour = null;
  // 세로 화면(폰)에선 시야를 넓혀서 방이 잘 보이게
  const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? Math.min(78, 52 + (1 - camera.aspect) * 50) : 52; camera.updateProjectionMatrix(); };
  window.addEventListener('resize', resize); resize();
  const v = new THREE.Vector3(), fwd = new THREE.Vector3(), rgt = new THREE.Vector3(); let moving = false, standing = false, warned = false, lastSend = 0, followT = 2.5;
  { const sp = myCat.root.position; controls.target.set(sp.x, sp.y + 0.45, sp.z); camera.position.set(sp.x + 1.4, sp.y + 3.1, sp.z + 4.2); }
  const loop = t => {
    if (!alive) return; raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    // 키보드 이동
    const kx = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0), kz = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0);
    let mx = J.x + kx, my = J.y + kz; const mag = Math.min(1, Math.hypot(mx, my));
    if (mag > 0.15 && !play) {
      if (mySeat) { if (!standing) { if (mySeat.bg && bgPanel && bgPanel.playing) { if (!warned) { warned = true; toast('게임 중이야! 나가려면 [게임 나가기]를 눌러줘'); } } else if (S.state === 'studying' && room.type === 'study') { if (!warned) { warned = true; toast('스터디카페에선 [끝내기]를 해야 일어날 수 있어'); } } else { standing = true; standUp(true); } } }
      else if (myCat.mode !== 'sit' && myCat.mode !== 'study' && !myCat.act) {
        camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); rgt.set(-fwd.z, 0, fwd.x);
        const dx = rgt.x * mx - fwd.x * my, dz = rgt.z * mx - fwd.z * my, dl = Math.hypot(dx, dz) || 1;
        const p = myCat.root.position, st = myCat.speed * mag * dt * 1.6;
        const high = PH.air || (PH.y != null && PH.y - heightAt(p.x, p.z) > 0.2);   // 탁자 위나 공중: 물건 높이로 막힘 판정
        const [bx0, bx1, bz0, bz1] = W.box ? [W.box.x0 + 0.15, W.box.x1 - 0.15, W.box.z0 + 0.1, W.box.z1 - 0.1] : W.bounds;
        const cx0 = (W.bounds[0] + W.bounds[1]) / 2, cz0 = (W.bounds[2] + W.bounds[3]) / 2;   // 공중·가구 위에선 벽까지 (카운터도 갈 수 있게)
        const inBox = (ax, az) => ax > bx0 && ax < bx1 && az > bz0 && az < bz1;   // 벽 안쪽
        const groundOK = (ax, az) => W.walkable ? W.walkable(ax, az, p.y) : (!W.nav || W.nav.free(ax, az));
        const hereOK = groundOK(p.x, p.z);   // 점프로 벽 가까이(길찾기 격자 밖)에 내려앉았으면, 안쪽으로 돌아오는 것만 허용
        const tryAt = (ax, az) => !inBox(ax, az) ? false : high ? !blockedAt(ax, az, PH.y, PH.air) : groundOK(ax, az) || (!hereOK && Math.hypot(ax - cx0, az - cz0) < Math.hypot(p.x - cx0, p.z - cz0));
        let nx = p.x + dx / dl * st * 3, nz = p.z + dz / dl * st * 3;
        if (!tryAt(nx, nz)) { if (tryAt(nx, p.z)) nz = p.z; else if (tryAt(p.x, nz)) nx = p.x; else { nx = p.x; nz = p.z; } }
        if (nx !== p.x || nz !== p.z) { if (myCat.mode === 'dance') myCat.stopDance(); myCat.path = []; myCat.target = new THREE.Vector2(nx, nz); myCat.mode = 'walk'; myCat.onArrive = null; myCat.speed = 1.6 * CAT_SCALE * 2.6 * Math.max(0.5, mag); }
        moving = true; if (t - lastSend > 300) { lastSend = t; ch.send('move', { x: nx, z: nz, y: PH.y, air: PH.air ? 1 : 0 }); }
      }
    } else { if (moving) { moving = false; standing = false; warned = false; const p = myCat.root.position; if (myCat.mode === 'walk' && !myCat.onArrive) { myCat.target = null; myCat.mode = 'idle'; } ch.send('move', { x: p.x, z: p.z, y: PH.y, air: PH.air ? 1 : 0 }); } }
    for (const A of actors.values()) { A.cat.update(dt); if (A.cat.mode !== 'sit' && A.cat.mode !== 'study') { const q = A.cat.root.position, g0 = heightAt(q.x, q.z); q.y = A.ty != null && A.ty > g0 + 0.05 ? q.y + (A.ty - q.y) * Math.min(1, dt * 10) : g0; } }
    // 내 고양이 높이: 점프(중력) · 탁자 위 걷기 · 가장자리에서 떨어지기
    { const q = myCat.root.position;
      if (mySeat || myCat.mode === 'sit' || myCat.mode === 'study') { PH.y = null; PH.air = false; }
      else {
        if (PH.y == null) PH.y = q.y;
        if (PH.air) { const prev = PH.y; PH.y += PH.vy * dt - 0.5 * G * dt * dt; PH.vy -= G * dt; let sp = supportAt(q.x, q.z, prev);
          { const up2 = supportAt(q.x, q.z, PH.y + 0.4); if (up2 > PH.y && up2 > sp) { PH.y = up2; PH.vy = 0; sp = up2; } }   // 모서리에 발이 걸리면 살짝 올라서기
          if (PH.vy <= 0 && PH.y <= sp) { PH.y = sp; PH.air = false; PH.vy = 0; ch.send('move', { x: q.x, z: q.z, y: PH.y }); } }
        else { const sp = supportAt(q.x, q.z, PH.y + 0.05); if (sp < PH.y - 0.06) { PH.air = true; PH.vy = 0; PH.dbl = false; PH.base = PH.y; } else PH.y = sp; }
        q.y = PH.y;
      } }
    { const L = [...actors.values()].filter(A => !A.seat && A.cat.mode !== 'sit' && A.cat.mode !== 'study');
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i].cat.root.position, b = L[j].cat.root.position; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d < 0.6 && d > 1e-4 && Math.abs(a.y - b.y) < 0.5) { const k = (0.6 - d) * 0.5 * Math.min(1, dt * 8) / d; if (L[i].cat.mode !== 'walk') { a.x -= dx * k; a.z -= dz * k; } if (L[j].cat.mode !== 'walk') { b.x += dx * k; b.z += dz * k; } } } }
    for (const tv of Object.values(tviews)) tv.tick(dt);
    if (W.staff) { W.staff.update(dt); try { staffTick(dt); } catch (e) { console.warn(e); } }
    { const night = Math.min(1, tickSky(dt)), ovc = skyOvercast(); hemi.intensity = hemiBase * (1 - 0.68 * night) * (1 - 0.25 * ovc); sun.intensity = 0.9 * (1 - 0.92 * night) * (1 - 0.6 * ovc); scene.background.set(night > 0.5 ? '#1a1820' : (W.bg || '#f5ead8')); const hr = envHour != null ? envHour : new Date().getHours() + new Date().getMinutes() / 60; sun.color.set(hr > 17 && hr < 19.3 && !ovc ? '#ffb070' : '#fff3df'); for (const l of lights) { l.intensity = 6 * (1 - 0.15 * night); l.distance = 9 - 2.5 * night; l.color.set(night > 0.5 ? '#ffc27a' : (room.type === 'study' ? '#f4f7ff' : '#ffe3bf')); } }
    tickLP(W, dt, !!track);
    if (xdeco.length) { const tt = performance.now() / 1000; for (const d of xdeco) d.userData.tick && d.userData.tick(tt); }
    updateSitPrompt();
    S.tick(); tcard.update();
    // 카메라가 나를 따라감
    if (camFocus && camFocus.t < 1.2) { camFocus.t += dt; camera.position.lerp(camFocus.pos, Math.min(1, dt * 3)); }
    if (play) { play.tick(dt); } else {
    const p = myCat.root.position, cs = mySeat || leavingSeat; if (cs && cs.bg) { const tb = W.tables.find(t => t.id === cs.bg); controls.target.lerp(v.set(tb.x, tb.top + 0.05, tb.z), 0.08); } else if (cs) controls.target.lerp(v.set(cs.x + Math.sin(cs.yaw) * 0.35, cs.y + 0.62, cs.z + Math.cos(cs.yaw) * 0.35), 0.06); else {   // 서 있을 땐 카메라가 내 고양이에 딱 붙어서 같이 움직임 (각도·거리는 그대로)
      const nt = v.set(p.x, p.y + 0.45, p.z), d = nt.clone().sub(controls.target);
      if (d.length() > 3) d.multiplyScalar(Math.min(1, dt * 6));   // 자리에서 일어날 때만 부드럽게
      controls.target.add(d); camera.position.add(d); }
    rig.hold(!!(camFocus && camFocus.t < 1.2)); rig.pre(); controls.update(); rig.post(); }
    { const hideMe = !!(mySeat && mySeat.bg && bgPanel && !rig.fp); if (hideMe) myCat.root.visible = false; meA.el.style.visibility = hideMe ? 'hidden' : ''; }   // 게임 테이블에선 내 고양이 머리가 카드를 가리지 않게 (친구 화면엔 그대로 보임)
    // 카메라와 내 고양이 사이에 있는 다른 고양이는 잠깐 숨김
    { const c = camera.position, m = myCat.root.position, seg = v.copy(m).sub(c); const L2 = seg.lengthSq();
      for (const A of actors.values()) { if (A.cat === myCat) continue; const q = A.cat.root.position; const tt = ((q.x - c.x) * seg.x + (q.y - c.y) * seg.y + (q.z - c.z) * seg.z) / L2; let hide = false;
        if (tt > 0.05 && tt < 0.92) { const px = c.x + seg.x * tt - q.x, pz = c.z + seg.z * tt - q.z; hide = Math.hypot(px, pz) < 0.55; }
        if (mySeat && Math.hypot(q.x - c.x, q.z - c.z) < 1.6) hide = true;   // 카메라 바로 옆 이웃은 잠깐 숨김
        A.cat.root.visible = !hide; A.hidden = hide; } }
    renderer.render(scene, rig.cam); tickSays();
    // 이름표
    const rw = innerWidth, rh = innerHeight;
    layoutLabels(actors, rig.cam, v, rw, rh, [topRow, tcard, ipod, bottom].filter(Boolean));
  };
  raf = requestAnimationFrame(loop);
  drawHud();
  window.__room = { scene, rig, openBg, standUp: () => mySeat && standUp(), get bgPanel() { return bgPanel; }, danceMenu: () => danceMenu(), sendMe: () => { const p = myCat.root.position; ch.send('move', { x: p.x, z: p.z, y: PH.y != null ? PH.y : p.y }); }, actors, mySeatRef: () => mySeat, PH, ST, climb, supportAt, doJump, msgBtn: () => msgBtn(), placeCup: () => placeCup(), getCup: () => cup, useMachine, staffMenu, songRequest, say, setSkyHour, camera, controls, W, seats: W.seats, sitAt, startBtn, myCat, S, drawHud, endBtn };
  if (room.type === 'study') toast(`스터디카페에 왔어! 네 지정좌석은 ${mySeatNum}번이야`);
  const onHide = () => { if (document.visibilityState === 'hidden' && S.sid) S.beat(); };
  document.addEventListener('visibilitychange', onHide);
  const onUnload = () => { if (S.sid) api.endStudy(S.sid); };
  window.addEventListener('pagehide', onUnload);
  const typeName = { cafe: '카페', library: '도서관', study: '스터디카페' }[room.type] || '공부방';
  window.__where = ['room', room.type === 'board' ? '보드게임카페' : room.type === 'study' ? '스터디카페' : `${typeName} · ${room.title}`];
  // 창밖 시간·날씨: 스터디카페는 늘 현실, 카페·도서관은 방장이 정한 대로 (현실이면 실제 서울 날씨)
  let envSeq = 0;
  async function applyEnv(env) {
    const e = room.type === 'study' || room.id === 'studycafe' || !env ? { mode: 'real' } : env, my = ++envSeq;
    if (e.mode === 'manual') { envHour = (ENV_TIMES[e.time] || ENV_TIMES.day)[1]; setSkyEnv(envHour, e.weather); return; }
    envHour = null; if (xmasOn()) { setSkyEnv(null, 'snow'); return; }   // 크리스마스 버전: 직접 고르지 않으면 눈
    setSkyEnv(null, 'clear'); const w = await realWeather(); if (alive && my === envSeq) setSkyEnv(null, w);
  }
  applyEnv(room.env);
  const envTimer = setInterval(() => { if (!room.env || room.env.mode !== 'manual') applyEnv(room.env); }, 20 * 60 * 1000);
  ch.on('env', m => { if (!m || !m.env) return; room.env = m.env; applyEnv(m.env); });
  const life = roomLife(api, room, me, {
    onGone: () => { toast('방이 닫혔어'); location.hash = '#/rooms'; },
    onHost: (prev, r) => { if (r.host === me.id) toast(`이제 네가 방장이야!${r.note ? ` 이전 방장의 한마디: "${r.note}"` : ''}`, 'good'); else toast(`${r.hostNick || r.host}가 새 방장이 됐어`); try { drawTitle(); } catch (e) {} },
  });
  return async () => {
    window.__where = null; life.stop();
    if (bgPanel) { const P = bgPanel; bgPanel = null; if (P.seated && !P.playing) P.leave().catch(() => { }); P.close(); }
    alive = false; cancelAnimationFrame(raf); ch.stop(); S.dispose(); Music.stop(); clearInterval(envTimer); setSkyEnv(null, 'clear');
    if (S.sid) await S.end();
    window.removeEventListener('resize', resize); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku);
    document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', onUnload);
    renderer.dispose();
  };
}
// 스터디카페 체험: 친구 몇 명이 자기 자리에 있음
function studyCafeBots(api) { if (api.mode !== 'demo') return []; return ['minji', 'harin', 'seojun'].filter(() => Math.random() < 0.85); }

/* ================= 집 (줌 스터디윗미) ================= */
const DEFAULT_HOME = ['#fbe3c8', '#d9ecff', '#e7dcff', '#d4f3e3'];
function defaultHomeBg(i) {
  const c = document.createElement('canvas'); c.width = 480; c.height = 360; const x = c.getContext('2d');
  x.fillStyle = DEFAULT_HOME[i % 4]; x.fillRect(0, 0, 480, 360);
  x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(300, 40, 130, 100); x.fillStyle = '#9fd4ff'; x.fillRect(308, 48, 114, 84);
  x.fillStyle = '#c99a6a'; x.fillRect(30, 60, 120, 14); x.fillRect(30, 110, 120, 14);
  const cs = ['#e86a6a', '#6aa7e8', '#e8c76a', '#7cc88a'];
  for (let k = 0; k < 2; k++) for (let j = 0; j < 7; j++) { x.fillStyle = cs[(j + k) % 4]; x.fillRect(36 + j * 15, 22 + k * 50, 12, 38); }
  x.fillStyle = '#6fbf73'; x.beginPath(); x.arc(420, 250, 34, 0, 7); x.fill(); x.fillStyle = '#d98b5f'; x.fillRect(400, 270, 40, 50);
  return c.toDataURL();
}
export async function compressPhoto(file) {
  // 캔버스로 다시 그리면 사진 속 위치정보(EXIF)가 사라지고 크기도 작아짐
  const img = new Image(); img.src = URL.createObjectURL(file); await img.decode();
  const s = Math.min(1, 960 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
  return c.toDataURL('image/jpeg', 0.78);
}
async function homeRoom(app, room, { api, me, refreshMe }) {
  app.className = 'wide';
  const root = h('div', { class: 'room', style: { background: '#2a2b33' } }); app.append(root);
  const zoom = h('div', { class: 'zoom' }); root.append(zoom);
  const canvas = h('canvas', { style: { position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 1 } });
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setClearColor(0, 0);
  const tiles = []; // {uid,nick,cat,scene,cam,el,bg,msg,state}
  const mkScene = () => { const s = new THREE.Scene(); s.add(new THREE.HemisphereLight(0xffffff, 0xcdb79a, 2.1)); const d = new THREE.DirectionalLight(0xffffff, 1.1); d.position.set(1, 2, 3); s.add(d); const desk = new THREE.Group(); desk.add(box(3.4, 0.14, 1.2, '#d8b48a', 0, 0.9, 0.75), box(3.4, 0.9, 0.1, '#c9a17a', 0, 0.43, 1.32), cyl(0.1, 0.08, 0.26, '#ffb3c8', 1.05, 1.1, 0.7)); s.add(desk); return s; };
  const addTile = (uid, nick, kind, acc, bgUrl, i) => {
    const scene = mkScene(); const cat = new Cat(kind); cat.equip((acc || []).map(a => ALL_ITEMS[a]?.key || a)); cat.sit({ x: 0, z: 0, y: 0.55, yaw: 0, desk: 0.97, study: false }); cat.shadow.visible = false; scene.add(cat.root);
    const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50); cam.position.set(0, 1.9, 5.6); cam.lookAt(0, 1.35, 0);
    const bg = h('img', { class: 'bgimg', src: bgUrl || defaultHomeBg(i), alt: '' });
    const msg = h('div', { class: 'tmsg' }); const stt = h('span', { class: 'mute' }, '');
    const nm = h('div', { class: 'nm' }, nick);
    const el = h('div', { class: 'tile' }, bg, msg, nm, stt); zoom.append(el);
    const T = { uid, nick, cat, scene, cam, el, bg, msg, nm, state: 'free' }; tiles.push(T); layout(); return T;
  };
  const layout = () => { const n = tiles.length; const cols = n <= 1 ? 1 : n <= 4 ? 2 : 3; zoom.style.gridTemplateColumns = `repeat(${cols},1fr)`; zoom.style.gridAutoRows = '1fr'; };
  const meT = addTile(me.id, me.nick + ' (나)', me.equip.char || 'yellow', me.equip.acc, me.homePhoto, 0);
  const ch = api.channel(room);
  ch.on('peers', list => list.forEach((p, i) => { if (!tiles.some(t => t.uid === p.uid)) { const T = addTile(p.uid, p.nick, p.kind, p.acc, null, i + 1); if (p.state === 'study') { T.cat.mode = 'study'; T.state = 'studying'; T.nm.textContent = p.nick + ' · 공부 중'; } if (p.msg) T.msg.textContent = p.msg; } }));
  ch.on('emoji', ({ uid, emoji }) => { const T = tiles.find(t => t.uid === uid); if (T) popTile(T, emoji); });
  ch.on('state', ({ uid, state }) => { const T = tiles.find(t => t.uid === uid); if (!T) return; if (state === 'jump') { T.cat.stand(); T.cat.jump(); setTimeout(() => T.cat.sit({ x: 0, z: 0, y: 0.55, desk: 0.97, yaw: 0, study: true }), 700); } });
  ch.start();
  const popTile = (T, e) => { const x = h('div', { class: 'label3d', style: { left: '50%', top: '26%', zIndex: 3 } }, h('div', { class: 'emo' }, stickerFor(e, 52))); T.el.append(x); setTimeout(() => x.remove(), 2200); };

  const S = makeStudy({ api, room, onChange: () => draw() });
  const tcard = timerCard(S);
  const title = h('div', { class: 'room-title' }, h('b', { class: 'lbl' }, ic('home', 20), room.title), h('span', {}, `${VISIBILITY[room.visibility]} · 줌 스터디윗미${room.host === me.id ? ' · 방장' : ''}`));
  const top = h('div', { class: 'hud-top' }, h('button', { class: 'hud-btn', 'aria-label': '나가기', onclick: () => exit() }, ic('door', 26)), title, h('button', { class: 'hud-btn', 'aria-label': '방 설정', onclick: () => settingsModal(api, room, me, () => {}) }, ic('settings', 26)));
  const bar = h('div', { class: 'zoom-bar' });
  root.append(canvas, top, tcard, bar);
  // 줌: 공부 타이머는 오른쪽 아래 작은 카드로 (가로 화면의 top 규칙 때문에 카드가 세로로 늘어나던 문제 수정)
  for (const [k, v] of [['top', 'auto'], ['bottom', 'calc(84px + var(--safe-b))'], ['left', 'auto'], ['right', '12px'], ['transform', 'none'], ['height', 'auto'], ['z-index', '4']]) tcard.style.setProperty(k, v, 'important');
  let mic = false, myMsg = '';
  const file = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onchange: async e => {
    const f = e.target.files[0]; if (!f) return;
    const url = await compressPhoto(f); await api.setHomePhoto(url); meT.bg.src = url; toast('집 사진을 바꿨어 (위치정보는 지웠어)', 'good');
  } });
  root.append(file);
  const emojis = await emojiChoices(api);
  function draw() {
    bar.innerHTML = ''; tcard.update();
    const Bt = (e, l, fn, cls = '') => h('button', { class: cls, onclick: fn }, ic(e, 26, 'e'), l);
    meT.cat.mode = S.state === 'studying' ? 'study' : 'sit';
    meT.nm.textContent = me.nick + ' (나)' + (S.state === 'studying' ? ' · 공부 중' : S.state === 'paused' ? ' · 쉬는 중' : '');
    bar.append(Bt(mic ? 'mic' : 'mute', '마이크', () => { mic = !mic; toast(mic ? '마이크는 장식이야. 다른 사람에게 들리지 않아' : '음소거'); draw(); }),
      Bt('photo', '집 사진', () => homePhotoMenu()),
      Bt('music', '음악', () => trackModal('줌 설정 > 배경 음악', Music.current(), true, id => id ? Music.play(id) : Music.stop(), '줌 방에선 각자 고른 곡을 혼자 들어.')),
      Bt('react', '반응·말', () => { const m = modal('반응 · 메시지', h('div', { class: 'list' }, h('div', { class: 'emoji-bar' }, ...emojis.map(e => h('button', { onclick: () => { popTile(meT, e.id); ch.send('emoji', { emoji: e.id }); m.close(); } }, sticker(e.id, 38)))),
        h('button', { class: 'btn ghost block', onclick: () => { m.close(); messageModal(myMsg, t => { myMsg = t; meT.msg.textContent = t; ch.send('chat', { msg: t }); draw(); }); } }, myMsg ? '내 메시지 고치기·지우기' : '한 줄 메시지 쓰기'))); }));
    if (!S.sid) bar.append(Bt('play', '공부 시작', async () => { await S.start(); draw(); }));
    else if (S.state === 'studying') { bar.append(Bt('pause', '쉬기', () => S.pause(true))); }
    else bar.append(Bt('play', '다시 공부', () => S.pause(false)));
    if (S.sid) bar.append(Bt('stop', '끝내기', async () => { const r = await S.end(); toast(`수고했어! ${fmtTime(r.total)} 공부했어`, 'good'); refreshMe(); }));
  }
  function homePhotoMenu() {
    const m = modal('내 집 사진', h('div', { class: 'list' },
      h('p', { class: 'muted', style: { margin: 0 } }, '같은 방 사람에게만 보여. 올릴 때 사진 속 위치정보는 지우고 작게 줄여. 창밖 풍경·우편물·가족사진이 찍히지 않았는지 확인해줘!'),
      h('button', { class: 'btn block', onclick: () => { file.click(); m.close(); } }, '사진 올리기'),
      me.homePhoto || meT.bg.src.startsWith('data:image/jpeg') ? h('button', { class: 'btn ghost block', onclick: async () => { await api.setHomePhoto(null); meT.bg.src = defaultHomeBg(0); m.close(); toast('사진을 지웠어'); } }, '사진 지우기 (기본 배경)') : null));
  }
  async function exit() {
    if (S.sid) { if (!(await confirmBox('나가기', '공부 중이야. 지금 나가면 여기까지만 기록돼.', '나가기'))) return; await S.end(); }
    const ok = await leaveFlow(api, room, me, tiles.map(t => ({ uid: t.uid, nick: t.nick }))); if (!ok) return;
    life.markLeft(); location.hash = '#/rooms';
  }
  let raf, last = performance.now(), alive = true;
  const resize = () => renderer.setSize(innerWidth, innerHeight, false);
  window.addEventListener('resize', resize); resize();
  const loop = t => {
    if (!alive) return; raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - last) / 1000); last = t; S.tick(); tcard.update();
    renderer.setScissorTest(false); renderer.clear(); renderer.setScissorTest(true);
    const cr = canvas.getBoundingClientRect();
    for (const T of tiles) {
      T.cat.update(dt);
      const r = T.el.getBoundingClientRect(); const x = r.left - cr.left, y = cr.bottom - r.bottom, w = r.width, hh = r.height;
      renderer.setViewport(x, y, w, hh); renderer.setScissor(x, y, w, hh);
      T.cam.aspect = w / hh; const far = 4.9 / Math.min(1, T.cam.aspect * 1.2); T.cam.position.set(0, 1.95, far); T.cam.lookAt(0, 1.42, 0); T.cam.updateProjectionMatrix(); renderer.render(T.scene, T.cam);
    }
  };
  raf = requestAnimationFrame(loop);
  draw();
  const onUnload = () => { if (S.sid) api.endStudy(S.sid); };
  window.addEventListener('pagehide', onUnload);
  window.__where = ['room', `줌 · ${room.title}`];
  const life = roomLife(api, room, me, {
    onGone: () => { toast('방이 닫혔어'); location.hash = '#/rooms'; },
    onHost: (prev, r) => { if (r.host === me.id) toast(`이제 네가 방장이야!${r.note ? ` 이전 방장의 한마디: "${r.note}"` : ''}`, 'good'); else toast(`${r.hostNick || r.host}가 새 방장이 됐어`); const sp = title.querySelector('span'); if (sp) sp.textContent = `${VISIBILITY[room.visibility]} · 줌 스터디윗미${room.host === me.id ? ' · 방장' : ''}`; },
  });
  return async () => { window.__where = null; life.stop(); alive = false; cancelAnimationFrame(raf); ch.stop(); S.dispose(); Music.stop(); if (S.sid) await S.end(); window.removeEventListener('resize', resize); window.removeEventListener('pagehide', onUnload); renderer.dispose(); };
}
