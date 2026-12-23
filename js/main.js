// 똥꼬양이 공부시키기 — 화면 흐름
import { getApi } from './backend.js';
import { h, toast, modal, confirmBox, fmtTime, wallet, updateWallet, topbar, rarityBadge, avatarImg, pfpImage, itemThumb, miniStage , maxInput } from './ui.js';
import { preloadCats, CAT_KINDS, CAT_ORDER, Cat } from './cat3d.js';
import { ALL_ITEMS, MACHINES, TEN_PULL_MULT, RARITY, ROOM_TYPES, VISIBILITY, TYPE_LABEL, CHARACTERS, LINES, wa } from './data.js';
import { enterRoom, compressPhoto, envPicker } from './rooms.js';
import { enterStreet } from './street.js';
import { ITEM, SLOT_OF, CAT_CHANGE_GOLD } from './catalog.js';
import { homeBgUrl } from './homebg.js';
import { withItem } from './shopui.js';
import { showInviteCard } from './invite.js';
import { ic, L, sticker } from './icons.js';
import { notifsScreen } from './notifs.js';
import { infoModal, donateModal, betaModal, pushModal, xmasNoticeModal } from './homeextra.js';
import { refreshPush, pushState, isStandalone } from './push.js';
import { setAppIcon } from './appicon.js';
import { keepAwake } from './wakelock.js';
import { initTheme, setXmas, xmasOn, xmasSeason, xmasShopOpen } from './theme.js';
import { Music } from './music.js';

const app = document.getElementById('app');
let api, me, cleanup = null, prevSeen = null;
export const ctx = { get api() { return api; }, get me() { return me; }, refreshMe };
async function refreshMe() { me = await api.me(); updateWallet(me.melchi, me.gold); return me; }

/* ================= 라우터 ================= */
const routes = {
  entry: entryScreen, starter: starterScreen, home: homeScreen, profile: profileScreen, friends: friendsScreen, friend: friendProfileScreen,
  stats: statsScreen, gacha: () => { location.hash = '#/shop'; }, shop: shopScreen, storage: storageScreen, rooms: roomsScreen, newroom: newRoomScreen, room: roomScreen, admin: adminScreen, notifs: () => notifsScreen({ api, me, refreshMe, app }),
};
let routeSeq = 0;   // 화면 전환이 겹치면(새로고침 직후 등) 늦게 끝난 옛 화면은 바로 정리 → 상점가 조이스틱이 가려지던 문제 방지
async function route() {
  const my = ++routeSeq;
  const [name, arg] = (location.hash.replace(/^#\/?/, '') || 'home').split('/');
  document.querySelectorAll('.modal-bg').forEach(m => m.remove());
  if (cleanup) { try { await cleanup(); } catch (e) { console.warn(e); } cleanup = null; }
  if (my !== routeSeq) return;
  app.className = '';
  me = await api.session();
  if (my !== routeSeq) return;
  if (!me && name !== 'entry') { location.hash = '#/entry'; return; }
  // 고양이를 아직 안 고른 사람(관리자 포함)은 먼저 고양이 고르기로
  if (me && !me.starter && name !== 'starter' && name !== 'entry') { location.hash = '#/starter'; return; }
  if (me && !window.__pushR) { window.__pushR = 1; refreshPush(api); }   // 알림을 이미 허용한 기기는 구독을 조용히 다시 저장
  if (me && !window.__invL && api.listenInvites) { window.__invL = api.listenInvites(inv => showInviteCard(inv)); }
  if (me && !window.__notL && api.listenNotifs) { window.__notL = api.listenNotifs(n => {   // 새 알림이 오면 바로 띄움
    if (n.kind === 'donate') toast(`${n.nick}님이 후원을 시도했습니다!`, 'gold', 'won');
    else if (n.kind === 'gift') toast('관리자 선물이 왔어! 알림에서 [받기]를 눌러줘', 'gold', 'gift');
    else if (n.kind === 'seat') toast(n.data.seat ? `스터디카페 내 자리가 ${n.data.seat}번으로 바뀌었어` : '스터디카페 지정석이 바뀌었어', 'good', 'chair');
    else if (n.kind === 'friend') toast(`${n.nick}의 친구 신청이 왔어`, 'good', 'friends');
    else if (n.kind === 'notice') toast('관리자 공지: ' + (n.data.text || ''), '', 'megaphone');
    else if (n.kind === 'signup') toast(`${n.data.nick}의 가입 신청이 왔어`, '', 'letter');
    document.querySelectorAll('.nav-ic.bell').forEach(b => { if (!b.querySelector('.dot-new')) b.append(h('span', { class: 'dot-new' })); });
  }); }
  const fn = routes[name] || homeScreen;
  app.innerHTML = '';
  try { const c = await fn(arg) || null; if (my !== routeSeq) { try { c && c(); } catch (e) {} return; } cleanup = c; sendPresence(); } catch (e) { console.error(e); app.append(h('div', { class: 'screen' }, h('p', {}, '문제가 생겼어 ' + e.message), h('button', { class: 'btn', onclick: () => location.hash = '#/home' }, '홈으로'))); }
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
keepAwake();   // 가만히 켜 둬도 화면이 꺼지지 않게
// 접속 중 표시: 화면이 바뀔 때 + 45초마다 '지금 어디 있는지' 서버에 알림 (관리자만 위치를 볼 수 있음)
const SCREEN_NAME = { home: '홈', rooms: '공부방 목록', newroom: '방 만들기', shop: '상점가', storage: '보관함', profile: '내 프로필', friends: '친구', friend: '친구 프로필', stats: '통계', notifs: '알림', admin: '관리자 화면', starter: '고양이 고르기' };
function sendPresence() {
  if (!me || !api || !api.presence || document.visibilityState === 'hidden') return;
  const name = (location.hash.replace(/^#\/?/, '') || 'home').split('/')[0];
  const w = window.__where || [name === 'room' ? 'room' : name === 'shop' ? 'street' : 'menu', SCREEN_NAME[name] || '사이트'];
  api.presence(w[0], w[1]);
}
setInterval(sendPresence, 45000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sendPresence(); });
window.__sendPresence = sendPresence;
export function onlineText(lastSeen) {
  if (!lastSeen) return { on: false, text: '접속 기록 없음' };
  const t = typeof lastSeen === 'number' ? lastSeen : new Date(lastSeen).getTime(), d = (Date.now() - t) / 1000;
  if (d < 90) return { on: true, text: '접속 중' };
  if (d < 3600) return { on: false, text: `${Math.max(1, Math.floor(d / 60))}분 전 접속` };
  if (d < 86400) return { on: false, text: `${Math.floor(d / 3600)}시간 전 접속` };
  return { on: false, text: `${Math.floor(d / 86400)}일 전 접속` };
}
function onlineBadge(lastSeen) { const o = onlineText(lastSeen); return h('span', { class: 'online-badge' + (o.on ? ' on' : '') }, h('i'), o.text); }
function sinceText(iso) { if (!iso) return ''; const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000); return m < 1 ? '방금 들어감' : m < 60 ? `${m}분째` : `${Math.floor(m / 60)}시간 ${m % 60}분째`; }

(async function boot() {
  api = await getApi();
  window.__api = api;
  await preloadCats();
  await route();
  window.__done = true;
})();

/* ================= 입장 ================= */
// 고양이 얼굴 모양 제목판 — 시작 화면에 나온 고양이의 털색·무늬에 맞춰 바뀜
const HEAD = 'M30 120 C22 70 30 30 48 8 C70 20 92 44 104 62 C122 58 148 58 166 62 C178 44 200 20 222 8 C240 30 248 70 240 120 C236 190 190 222 135 222 C80 222 34 190 30 120Z';
const HEAD_TORN = 'M30 120 C22 70 30 30 48 8 C56 13 63 19 69 24 L60 34 L76 32 C88 42 98 54 104 62 C122 58 148 58 166 62 C178 44 200 20 222 8 C240 30 248 70 240 120 C236 190 190 222 135 222 C80 222 34 190 30 120Z';
const earL = (c, w = 7) => `<path d="M56 40 C66 48 74 58 80 68" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
const earR = (c, w = 7) => `<path d="M214 40 C204 48 196 58 190 68" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
const LOGOS = {
  yellow: { fill: '#ffe5b0', sub: '#c9792a', title: '#4a3424', x: '#4a3424', art: () => earL('#ffbf79') + earR('#ffbf79') +
    '<rect x="122" y="70" width="10" height="26" rx="5" fill="#ffbf79"/><rect x="138" y="70" width="10" height="26" rx="5" fill="#ffbf79"/><rect x="34" y="138" width="34" height="10" rx="5" fill="#ffbf79"/><rect x="202" y="138" width="34" height="10" rx="5" fill="#ffbf79"/>' },
  gray: { fill: '#c8c8cc', sub: '#5f86b8', title: '#3f3a3a', x: '#3f3a3a', art: () => earL('#fff') + earR('#fff') +
    '<rect x="70" y="86" width="36" height="11" rx="5.5" fill="#fff" transform="rotate(-18 88 91)"/><rect x="164" y="86" width="36" height="11" rx="5.5" fill="#fff" transform="rotate(18 182 91)"/>' },
  black: { fill: '#4a4a52', sub: '#f2b8c0', title: '#ffffff', x: '#ffffff', torn: true, art: () => earL('#d6a0a8') + earR('#d6a0a8') +
    '<rect x="34" y="138" width="30" height="9" rx="4.5" fill="#6b6b74"/><rect x="206" y="138" width="30" height="9" rx="4.5" fill="#6b6b74"/>' },
  calico: { fill: '#fff0e7', sub: '#c9792a', title: '#4b3530', x: '#4b3530', art: () =>
    '<path d="M150 70 C196 62 236 84 238 122 C240 158 214 182 176 180 C150 178 140 150 142 120 C143 96 140 76 150 70Z" fill="#ffc47e"/>' +
    '<ellipse cx="54" cy="160" rx="26" ry="30" fill="#ffc47e"/>' + earL('#ffc47e') + earR('#ffc47e') +
    '<rect x="122" y="66" width="10" height="26" rx="5" fill="#4b3530"/><rect x="138" y="66" width="10" height="26" rx="5" fill="#4b3530"/>' +
    '<rect x="48" y="166" width="28" height="8" rx="4" fill="#4b3530"/><rect x="52" y="180" width="24" height="8" rx="4" fill="#4b3530"/>' +
    '<rect x="194" y="166" width="28" height="8" rx="4" fill="#4b3530"/><rect x="194" y="180" width="24" height="8" rx="4" fill="#4b3530"/>' },
  siamese: { fill: '#fffaea', sub: '#f3e3dc', title: '#ffffff', x: '#ffffff', art: () =>
    '<path d="M48 120 C46 92 70 80 135 80 C200 80 224 92 222 122 C222 176 196 198 135 198 C74 198 48 176 48 120Z" fill="#755e58"/>' +
    '<ellipse cx="96" cy="96" rx="15" ry="8" fill="#c4aea7"/><ellipse cx="174" cy="96" rx="15" ry="8" fill="#c4aea7"/>' +
    earL('#755e58', 5) + earR('#755e58', 5) +
    '<rect x="22" y="140" width="36" height="7" rx="3.5" fill="#c4aea7"/><rect x="212" y="140" width="36" height="7" rx="3.5" fill="#c4aea7"/>' },
};
function logoSvg(kind = 'yellow') {
  const L0 = LOGOS[kind] || LOGOS.yellow;
  return h('div', { class: 'logo logo-' + kind, html: `
    <svg viewBox="0 0 270 230"><defs><clipPath id="lgclip"><path d="${HEAD}"/></clipPath></defs>
    <path d="${L0.torn ? HEAD_TORN : HEAD}" fill="${L0.fill}" stroke="#fff" stroke-width="6"/>
    <g clip-path="url(#lgclip)">${L0.art()}</g></svg>`},
    h('div', { class: 't', style: { color: L0.title } }, h('small', { style: { color: L0.sub } }, '똥꼬양이'), h('b', {}, '공부시키기'), h('span', { style: { fontSize: '22px', marginTop: '4px', color: L0.x } }, '× ×')));
}
async function entryScreen() {
  const s = h('div', { class: 'screen entry' });
  const idI = h('input', { class: 'input', placeholder: '아이디', autocomplete: 'username', autocapitalize: 'off' });
  const pwI = h('input', { class: 'input', type: 'password', placeholder: '비밀번호', autocomplete: 'current-password' });
  const keep = h('input', { type: 'checkbox', checked: true });
  [idI, pwI].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); login(e); } }));
  const login = async e => {
    e && e.preventDefault && e.preventDefault();
    const r = await api.signIn({ id: idI.value, pw: pwI.value, keep: keep.checked });
    if (!r.ok) return toast(r.msg);
    prevSeen = r.prevSeen; location.hash = '#/home';
  };
  const cats = h('div', { class: 'entry-cats' });
  const kind = CAT_ORDER[Math.floor(Math.random() * CAT_ORDER.length)];   // 오늘의 고양이: 제목판도 같은 무늬로
  s.append(h('div', { class: 'col brand' }, logoSvg(kind), cats), h('div', { class: 'col' },
    h('form', { onsubmit: login }, idI, pwI,
      h('label', { class: 'muted row', style: { justifyContent: 'center' } }, keep, ' 로그인 유지'),
      h('button', { class: 'btn block', type: 'button', onclick: login }, '로그인'),
      h('div', { class: 'row' },
        h('button', { class: 'btn ghost grow', type: 'button', onclick: signUpModal }, '회원가입'),
        h('button', { class: 'btn ghost grow', type: 'button', onclick: async () => { await api.signOut(); toast('나갔어. 또 와옹'); idI.value = ''; pwI.value = ''; } }, '나가기'))),
    api.mode === 'demo' ? h('div', { class: 'demo-hint', html: `<b>체험 모드</b> — 이 브라우저 안에서만 저장돼.<br>회원가입하면 바로 시작할 수 있어!` }) : null));
  app.append(s);
  // 시작 화면: 다섯 마리 중 한 마리가 랜덤으로 나와 제자리에서 빙글빙글
  const st = miniStage(cats, { kind, cam: [0, 1.25, 4.3], look: [0, 1.0, 0], fov: 30, spin: 0.9, ground: false });
  return () => st.dispose();
}
function signUpModal() {
  const id = h('input', { class: 'input', placeholder: '아이디 (영어 소문자·숫자)', autocapitalize: 'off' });
  const pw = h('input', { class: 'input', type: 'password', placeholder: '비밀번호', autocomplete: 'new-password' });
  const pw2 = h('input', { class: 'input', type: 'password', placeholder: '비밀번호 한 번 더', autocomplete: 'new-password' });
  const pwHint = h('small', { class: 'pw-hint' });
  const checkPw = () => { if (!pw2.value) { pwHint.textContent = ''; pwHint.className = 'pw-hint'; return; } const ok = pw.value === pw2.value; pwHint.textContent = ok ? '비밀번호가 같아' : '비밀번호가 서로 달라'; pwHint.className = 'pw-hint ' + (ok ? 'ok' : 'bad'); };
  pw.addEventListener('input', checkPw); pw2.addEventListener('input', checkPw);
  const nick = h('input', { class: 'input', placeholder: '닉네임 (10자 이내)', maxlength: 10 });
  const email = h('input', { class: 'input', type: 'email', placeholder: '이메일 (연락·비밀번호 찾기용)', autocapitalize: 'off', autocomplete: 'email' });
  const msg = h('textarea', { class: 'input', rows: 2, maxlength: 30, placeholder: '예) 3학년 2반 김지우예요!' });
  const cnt = h('small', { class: 'muted', style: { alignSelf: 'flex-end' } }, '0/30'); msg.addEventListener('input', () => cnt.textContent = `${msg.value.length}/30`);
  const m = modal('회원가입', h('div', { class: 'list signup' }, id, nick, pw, h('div', { class: 'pw2' }, pw2, pwHint), email,
    h('label', { class: 'field' }, '관리자에게 한마디', msg, cnt),
    h('div', { class: 'note-card' }, ic('letter', 22), h('span', {}, '관리자가 신청서와 한마디를 보고 가입을 승인해줘. 승인되면 로그인할 수 있고, 처음 들어올 때 함께할 고양이를 골라. ', h('b', {}, '한 번 고른 고양이는 바꿀 수 없어!'))),
    h('button', { class: 'btn block', onclick: async () => { if (pw.value !== pw2.value) { checkPw(); pw2.focus(); return toast('비밀번호 두 개가 서로 달라. 똑같이 적어줘'); } const r = await api.signUp({ id: id.value, pw: pw.value, pw2: pw2.value, nick: nick.value, email: email.value, message: msg.value }); toast(r.msg, r.ok ? 'good' : ''); if (r.ok) m.close(); } }, '가입 신청')));
}

/* ================= 첫 캐릭터 고르기 ================= */
async function starterScreen() {
  me = await api.me(); if (me.starter) { location.hash = '#/home'; return; }   // 이미 고른 사람은 다시 못 고름
  let pick = CAT_ORDER[0];
  const s = h('div', { class: 'screen' }, h('div', { class: 'topbar' }, h('h1', {}, '함께할 고양이를 골라줘!')),
    h('p', { class: 'muted', style: { margin: 0 } }, '다섯 친구 중 한 마리를 골라. 한 번 고른 고양이는 쭉 함께해서 나중에 바꿀 수 없어!'));
  const stage = h('div', { class: 'card starter-stage', style: { height: '330px', position: 'relative', padding: 0 } });
  const names = h('div', { class: 'choice five' });
  const desc = h('p', { class: 'muted', style: { textAlign: 'center', margin: 0 } });
  const go = h('button', { class: 'btn block go-study', onclick: async () => {
    if (!(await confirmBox('이 친구로 확정할까?', `${wa(CAT_KINDS[pick].name)} 쭉 함께하게 돼. 나중에 다른 고양이로 바꿀 수 없어.`, '확정!'))) return;
    go.disabled = true;
    const r = await api.chooseStarter(pick);
    if (r && r.ok === false) { go.disabled = false; return toast(r.msg || '저장하지 못했어. 다시 눌러줘'); }
    me = await api.me();
    if (me.equip.char !== pick) { go.disabled = false; return toast('저장이 확인되지 않았어. 다시 눌러줘'); }   // 서버에 저장된 것까지 확인
    toast('함께 시작! 멸치 10마리를 줬어', 'good'); try { sessionStorage.setItem('yaong_beta_pop', '1'); } catch (e) {} location.hash = '#/home';
  } }, '이 친구로 할래!');
  s.append(h('div', { class: 'cols' }, h('div', { class: 'col' }, stage), h('div', { class: 'col' }, names, desc, go)));
  app.append(s);
  const st = miniStage(stage, { kind: pick, cam: [0, 1.35, 6.4], look: [0, 1.0, 0], fov: 28, spin: 0.7, ground: true });
  const sel = k => {
    pick = k; names.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
    desc.textContent = CHARACTERS.find(c => c.kind === k).desc;
    st.setLook(k, []); setTimeout(() => st.main && st.main.wave(1.2), 50);
  };
  CAT_ORDER.forEach(k => names.append(h('button', { 'data-k': k, onclick: () => sel(k) }, ic('paw_' + k, 34, 'e'), CAT_KINDS[k].name)));
  sel(pick);
  return () => st.dispose();
}

/* ================= 홈 ================= */
async function homeScreen() {
  me = await api.me(); initTheme(me);
  const s = h('div', { class: 'screen home' });
  const head = h('div', { class: 'home-head' },
    h('button', { class: 'who', onclick: () => location.hash = '#/profile' }, avatarImg(me), h('div', { style: { minWidth: 0, textAlign: 'left' } }, h('div', { class: 'nick' }, me.nick), h('div', { class: 'muted' }, '@' + me.id))),
    wallet(me));
  const stageBox = h('div', { class: 'home-stage' });
  stageBox.append(h('div', { class: 'home-deco', html: `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMin meet"><g stroke="#e9cfae" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
    <rect x="34" y="16" width="120" height="88" rx="12" fill="#eaf5ff"/><path d="M94 16 v88 M34 60 h120" fill="none"/><circle cx="128" cy="36" r="10" fill="#fff3c4" stroke="none"/>
    <path d="M26 12 h136"/><path d="M28 14 C44 50 38 84 22 106 Z" fill="#ffe1c2"/><path d="M160 14 C144 50 150 84 166 106 Z" fill="#ffe1c2"/>
    <path d="M262 64 h96" /><rect x="270" y="40" width="14" height="24" fill="#a6e3c4"/><rect x="288" y="34" width="12" height="30" fill="#ffb3c6"/><rect x="304" y="44" width="16" height="20" fill="#9fd3ff"/><circle cx="338" cy="54" r="10" fill="#8fcf9f"/></g></svg>` }));
  const bgId = (me.equip.acc || []).find(a => ITEM[a]?.type === 'bg');
  if (bgId && ITEM[bgId].look.bg !== 'basic') { stageBox.querySelector('.home-deco').remove(); stageBox.classList.add('has-bg'); stageBox.style.backgroundImage = `url(${homeBgUrl(ITEM[bgId].look.bg)})`; }
  const stage3 = h('div', { class: 'stage3d' });
  const bubble = h('div', { class: 'bubble' }, '…');
  const navBtn = (e, label, href, dot) => h('button', { class: 'nav-ic', onclick: () => location.hash = href }, ic(e, 54, 'e'), h('span', { class: 'lb' }, label), dot ? h('span', { class: 'dot-new' }) : null);
  const fr = await api.friends().catch(() => ({ received: [] }));
  const unread = api.unreadNotifs ? await api.unreadNotifs().catch(() => 0) : 0;
  stageBox.append(stage3, bubble,
    h('div', { class: 'side l' }, navBtn('profile', '프로필', '#/profile'), navBtn('friends', '친구', '#/friends', fr.received.length), navBtn('stats', '통계', '#/stats')),
    h('div', { class: 'side r' }, (() => { const b = navBtn('bell', '알림', '#/notifs', unread); b.classList.add('bell'); return b; })(), navBtn('shop', '상점가', '#/shop'), navBtn('storage', '보관함', '#/storage'), me.role === 'admin' ? navBtn('admin', '관리자', '#/admin') : null));
  // D-day (기본: 다음 수능, 직접 바꿀 수 있음)
  const ddayEl = h('button', { class: 'dday', 'aria-label': '디데이 바꾸기', onclick: () => ddayModal(() => drawDday()) });
  const drawDday = () => { const d = myDday(); const n = ddayCount(d.date); ddayEl.innerHTML = ''; ddayEl.append(h('span', { class: 'dd-name' }, d.name), h('b', {}, n === 0 ? 'D-DAY' : n > 0 ? `D-${n}` : `D+${-n}`), ic('pencil', 16)); };
  drawDday();
  stageBox.append(ddayEl);
  // 오른쪽 위 작은 버튼: (i) 게임 정보 · (₩) 이름 없는 후원 버튼
  // 크리스마스 버전 켜기/끄기 (12월 한 달)
  const xrow = xmasSeason() ? h('div', { class: 'xmas-row' }) : null;
  if (xrow) xrow.append(h('button', { class: 'xmas-toggle' + (xmasOn() ? ' on' : ''), 'aria-label': '크리스마스 버전 켜기 끄기', onclick: async () => {
    const on = !xmasOn(); await setXmas(on, api); try { Music.refresh(); } catch (e) { }
    toast(on ? '메리 크리스마스! 맵이 크리스마스로 바뀌었어' : '크리스마스 버전을 껐어', 'good'); route(); } },
    h('span', { class: 'xt-ic', html: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 2l1.2 2.4 2.6.4-1.9 1.8.5 2.6L12 8l-2.4 1.2.5-2.6-1.9-1.8 2.6-.4z" fill="#ffd34d"/><path d="M12 7l-5 7h3l-4 6h12l-4-6h3z" fill="#2f8a4a"/><rect x="11" y="20" width="2" height="2.5" fill="#8a5a3a"/><circle cx="10" cy="14" r="1" fill="#e8323a"/><circle cx="14" cy="17" r="1" fill="#ffd34d"/></svg>' }),
    h('span', {}, '크리스마스'), h('b', {}, xmasOn() ? 'ON' : 'OFF')));
  stageBox.append(h('div', { class: 'home-mini' },
    h('button', { class: 'mini-ic', 'aria-label': '게임 정보', onclick: () => infoModal() }, ic('info', 34)),
    h('button', { class: 'mini-ic', 'aria-label': '후원', onclick: () => donateModal(api, me) }, ic('won', 34))));
  s.append(head, ...(xrow ? [xrow] : []), stageBox, h('button', { class: 'btn block go-study', onclick: () => location.hash = '#/rooms' }, L('pencil', '공부하러 가자옹', 28)));
  app.append(s);
  setTimeout(() => setAppIcon(me.equip.char || me.starter || 'yellow'), 1200);   // 홈 화면에 추가할 때 아이콘 = 내 고양이
  // 처음 시작한 사람(고양이를 막 고른 사람)에게 베타테스터 환영 팝업 한 번
  { let flag = false; try { flag = sessionStorage.getItem('yaong_beta_pop') === '1'; sessionStorage.removeItem('yaong_beta_pop'); } catch (e) {}
    // 이미 본 사람도 '폰 알림 안내'가 생긴 뒤 한 번 더 (pushAsked)
    let pwaAsk = false; try { pwaAsk = isStandalone() && !localStorage.getItem('yaong_push_pwa'); } catch (e) {}
    if (flag || !(me.settings || {}).betaSeen || !(me.settings || {}).pushAsked || pwaAsk) setTimeout(async () => { if (!s.isConnected || document.querySelector('.beta-box')) { if (flag) try { sessionStorage.setItem('yaong_beta_pop', '1'); } catch (e) {} return; } const needBeta = flag || !(me.settings || {}).betaSeen; const ps = await pushState(); const needPush = (!(me.settings || {}).pushAsked || pwaAsk) && ps !== 'on' && ps !== 'unsupported'; if (pwaAsk) try { localStorage.setItem('yaong_push_pwa', '1'); } catch (e) {} if (needBeta) betaModal(api, needPush ? () => pushModal(api) : null); else if (needPush) pushModal(api); me.settings = { ...(me.settings || {}), betaSeen: true, pushAsked: true }; api.setSettings && api.setSettings(me.settings).catch(() => {}); }, 600); }
  // 크리스마스 업데이트 안내: 12/25까지 접속하는 사람에게 계정당 한 번 (베타 안내 등 다른 창이 있으면 닫힌 뒤에)
  if (xmasShopOpen() && !(me.settings || {}).xmasNotice2026b) {
    let tries = 0; const tryShow = () => { if (!s.isConnected || tries++ > 240) return; if (document.querySelector('.modal-bg')) return setTimeout(tryShow, 500);
      me.settings = { ...(me.settings || {}), xmasNotice2026b: true }; api.setSettings && api.setSettings({ xmasNotice2026b: true }).catch(() => {}); xmasNoticeModal(api, null, { me, refreshMe }); };
    setTimeout(tryShow, 1400);
  }
  const wide = innerWidth > innerHeight;
  const st = miniStage(stage3, { kind: me.equip.char || 'yellow', acc: me.equip.acc, ground: true, cam: wide ? [0, 1.9, 6.6] : [0, 2.0, 9.0], look: [0, wide ? 0.95 : 1.0, 0], fov: 30,
    onTap: () => { bubble.textContent = LINES.poke[Math.floor(Math.random() * LINES.poke.length)]; st.main && st.main.jump(); } });
  api.homeEvent(prevSeen).then(ev => {
    prevSeen = null;
    bubble.innerHTML = ''; bubble.append(ev.line);
    if (ev.reward) {   // 말풍선 오른쪽 위에 떠 있는 비눗방울 — 눌러야 받아짐
      const gold = !!ev.reward.gold, n = gold ? ev.reward.gold : ev.reward.melchi;
      const soap = h('button', { class: 'soap', 'aria-label': '선물 받기' }, ic(gold ? 'goldfish' : 'fish', 30), n > 1 ? h('i', {}, '×' + n) : null);
      soap.onclick = async e => {
        e.stopPropagation(); if (soap.dataset.busy) return; soap.dataset.busy = 1;
        const r = await api.claimHomeGift();
        if (!r.ok || !r.reward) { soap.remove(); return toast(r.msg || '이미 받은 선물이야'); }
        soap.classList.add('pop'); setTimeout(() => soap.remove(), 450);
        toast(gold ? '황금멸치 1마리를 받았어!' : `멸치 ${n}마리를 받았어!`, gold ? 'gold' : 'good', gold ? 'goldfish' : 'fish');
        bubble.firstChild && (bubble.firstChild.textContent = gold ? '반짝반짝 황금멸치다옹!' : '냠! 멸치 선물이다옹'); refreshMe(); st.main && st.main.jump();
      };
      bubble.append(soap); st.main && st.main.wave(2);
    }
  });
  return () => st.dispose();
}

/* ---------- D-day ---------- */
const SUNEUNG = ['2027-11-18', '2028-11-16'];   // 교육부 발표 수능 시행일 (2028·2029학년도)
const nextSuneung = () => { const t = new Date(); t.setHours(0, 0, 0, 0); return SUNEUNG.find(d => new Date(d + 'T00:00:00') >= t) || SUNEUNG[SUNEUNG.length - 1]; };
function myDday() { const d = me.settings && me.settings.dday; return d && d.date ? d : { name: '수능', date: nextSuneung() }; }
function ddayCount(date) { const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((new Date(date + 'T00:00:00') - t) / 86400000); }
function ddayModal(done) {
  const d = myDday();
  const name = h('input', { class: 'input', maxlength: 12, value: d.name, placeholder: '예) 기말고사, 모의고사' });
  const date = h('input', { class: 'input', type: 'date', value: d.date });
  const save = async v => { const r = await api.setSettings({ dday: v }); if (r && r.ok === false) return toast(r.msg || '저장 못 했어'); me = await api.me(); m.close(); done(); toast('디데이를 저장했어', 'good'); };
  const m = modal('디데이 바꾸기', h('div', { class: 'list' },
    h('label', { class: 'field' }, '이벤트 이름', name), h('label', { class: 'field' }, '날짜', date),
    h('button', { class: 'btn ghost block', onclick: () => save(null) }, `수능으로 되돌리기 (${nextSuneung().replace(/-/g, '.')})`),
    h('button', { class: 'btn block', onclick: () => { const n = name.value.trim(), dt = date.value; if (!n) return toast('이벤트 이름을 적어줘'); if (!/^\d{4}-\d{2}-\d{2}$/.test(dt)) return toast('날짜를 골라줘'); save({ name: n, date: dt }); } }, '저장')));
}

/* ================= 프로필 ================= */
async function profileScreen() {
  me = await api.me();
  return profileView(me, true);
}
async function friendProfileScreen(uid) {
  const u = await api.user(uid); if (!u) { location.hash = '#/friends'; return; }
  return profileView(u, false);
}
async function profileView(u, mine) {
  const s = h('div', { class: 'screen' }, topbar(mine ? '내 프로필' : `${u.nick}의 프로필`, { back: mine ? '#/home' : '#/friends', right: mine ? wallet(me) : null }));
  const pfp = avatarImg(u, 'avatar big');
  const top = h('div', { class: 'profile-top' }, pfp,
    mine ? h('button', { class: 'edit-dot', 'aria-label': '프로필 사진 바꾸기', onclick: () => pickPhoto(pfp) }, ic('pencil', 22)) : null,
    h('div', { class: 'profile-nick' }, u.nick, mine ? h('button', { class: 'btn ghost small', onclick: editNick }, '이름 바꾸기') : null),
    h('div', { class: 'muted' }, '@' + u.id + (u.seat ? ` · 스터디카페 ${u.seat}번 자리` : '')), mine ? null : onlineBadge(u.lastSeen));
  const stage = h('div', { class: 'card profile-stage', style: { padding: 0 } });
  const side = h('div', { class: 'col' });
  s.append(h('div', { class: 'cols' }, h('div', { class: 'col' }, top, stage), side));
  if (!mine) {
    if (me.role === 'admin' && api.adminPresence) {   // 관리자만: 지금 어느 맵에 얼마나 있었는지
      const box = h('div', { class: 'card admin-where' }, h('b', {}, '관리자 확인'), h('div', { class: 'muted' }, '불러오는 중…')); side.append(box);
      api.adminPresence(u.id).then(w => { box.innerHTML = ''; box.append(h('b', { class: 'lbl' }, ic('info', 18), '관리자 확인 · 지금 위치'));
        if (!w) return box.append(h('div', { class: 'muted' }, '정보를 못 불러왔어'));
        if (w.online && !w.label) box.append(h('div', { class: 'where-now' }, h('span', { class: 'online-badge on' }, h('i'), '접속 중'), h('span', { class: 'muted' }, '위치 정보는 아직 없어 (예전 버전 화면)')));
        else if (w.online && w.label) box.append(h('div', { class: 'where-now' }, h('span', { class: 'online-badge on' }, h('i'), '접속 중'), h('b', {}, w.label), h('span', { class: 'muted' }, sinceText(w.since))));
        else box.append(h('div', { class: 'muted' }, `지금은 접속 안 함 · ${onlineText(w.lastSeen).text}${w.label ? ` (마지막: ${w.label})` : ''}`)); });
    }
    const stats = await api.friendStats(u.id);
    side.append(stats ? statsBlock(stats, u.nick) : h('div', { class: 'card empty' }, '친구가 되면 공부 통계를 볼 수 있어'));
  } else {
    side.append(statsBlock(await api.stats()), h('div', { class: 'row' }, h('button', { class: 'btn ghost grow', onclick: () => location.hash = '#/storage' }, L('storage', '꾸미기')), h('button', { class: 'btn ghost grow', onclick: () => location.hash = '#/stats' }, L('stats', '내 통계'))),
      h('button', { class: 'btn ghost block', onclick: () => changeCatFlow() }, L('paws', `고양이 바꾸기 (황금멸치 ${CAT_CHANGE_GOLD})`)),
      h('button', { class: 'btn dark block', onclick: async () => { if (await confirmBox('로그아웃', '정말 나갈 거냥?', '로그아웃')) { await api.signOut(); location.hash = '#/entry'; } } }, '로그아웃'),
      h('button', { class: 'btn ghost block danger-link', onclick: deleteAccountFlow }, '계정 삭제'));
  }
  app.append(s);
  const st = miniStage(stage, { kind: u.equip.char || u.starter || 'yellow', acc: u.equip.acc, cam: [0, 1.2, 7.0], look: [0, 1.05, 0] });
  // 계정 삭제: 아이디를 똑같이 적어야 지워짐 (되돌릴 수 없음)
  function deleteAccountFlow() {
    const i = h('input', { class: 'input', placeholder: me.id, autocapitalize: 'off' });
    const go = h('button', { class: 'btn block danger', onclick: async () => { if (i.value.trim().toLowerCase() !== me.id) return toast('아이디를 똑같이 적어줘'); go.disabled = true; const r = await api.deleteAccount(); if (r && r.ok === false) { go.disabled = false; return toast(r.msg || '삭제하지 못했어'); } m.close(); toast('계정을 지웠어. 그동안 고마웠다냥…'); location.hash = '#/entry'; } }, '영원히 삭제하기');
    const m = modal('계정 삭제', h('div', { class: 'list' }, h('p', { style: { margin: 0, lineHeight: 1.55 } }, '고양이, 멸치·황금멸치, 아이템, 공부 기록, 친구가 모두 사라지고 되돌릴 수 없어.'), h('p', { class: 'muted', style: { margin: 0 } }, `정말 지우려면 아이디 ${me.id} 를 적어줘.`), i, go));
  }
  async function editNick() {
    const i = h('input', { class: 'input', value: me.nick, maxlength: 10 });
    const m = modal('닉네임 바꾸기', h('div', { class: 'list' }, i, h('button', { class: 'btn block', onclick: async () => { const r = await api.updateProfile({ nick: i.value.trim() }); if (!r.ok) return toast(r.msg); m.close(); route(); } }, '저장')));
  }
  // 프로필 사진: 직접 올리기 (위치정보 지우고 정사각형으로) · 기본 고양이 얼굴 · 예전에 뽑은 프사
  async function pickPhoto(imgEl) {
    const file = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' } });
    const inv = await api.inventory(); const old = inv.filter(x => ALL_ITEMS[x.item]?.type === 'pfp');
    const grid = h('div', { class: 'grid' });
    grid.append(h('button', { class: 'slot-item' + (!me.photo && !me.equip.pfp ? ' on' : ''), onclick: () => setOld(null) }, itemThumbDefault(me), '기본 얼굴'));
    old.forEach(x => grid.append(h('button', { class: 'slot-item' + (!me.photo && me.equip.pfp === x.item ? ' on' : ''), onclick: () => setOld(x.item) }, itemThumb(x.item), ALL_ITEMS[x.item].name)));
    const m = modal('프로필 사진', h('div', { class: 'list' }, file,
      h('button', { class: 'btn block', onclick: () => file.click() }, L('plus', '사진 올리기')),
      h('p', { class: 'muted', style: { margin: 0, fontSize: '12.5px' } }, '사진 속 위치정보는 지우고 작게 줄여서 올려. 승인된 친구들만 볼 수 있어.'),
      me.photo ? h('button', { class: 'btn ghost block', onclick: async () => { await api.setPhoto(null); me = await api.me(); m.close(); route(); } }, '올린 사진 지우기') : null,
      h('b', {}, '고양이 얼굴로 하기'), grid));
    file.onchange = async () => {
      const f = file.files[0]; if (!f) return;
      const url = await squarePhoto(f); const r = await api.setPhoto(url); if (!r.ok) return toast(r.msg || '사진을 못 올렸어');
      me = await api.me(); m.close(); imgEl.src = me.photo || url; imgEl.classList.add('photo'); toast('프로필 사진을 바꿨어', 'good');
    };
    async function setOld(id) { if (me.photo) await api.setPhoto(null); await api.updateProfile({ pfp: id }); me = await api.me(); m.close(); imgEl.classList.remove('photo'); pfpImage(id, me.equip.char).then(u2 => imgEl.src = u2); toast('프로필 사진을 바꿨어', 'good'); }
  }
  // 고양이 바꾸기: 황금멸치 30, 지금 고양이가 울면서 "진짜 바꿀거에요?"
  async function changeCatFlow() {   // 큰 미리보기(끌어서 돌려 보기) + 좌우 화살표·아래 발바닥 버튼으로 고르기
    const curK = me.equip.char || me.starter || 'yellow'; const opts = CAT_ORDER.filter(k => k !== curK); let i = 0;
    const enough = me.gold >= CAT_CHANGE_GOLD;
    const stage = h('div', { class: 'cc-stage' }); const name = h('b', { class: 'cc-name' }); const dots = h('div', { class: 'cc-thumbs' });
    const prev = h('button', { class: 'cc-arrow l', 'aria-label': '이전 고양이', onclick: () => go(i - 1) }, ic('back', 26));
    const next = h('button', { class: 'cc-arrow r', 'aria-label': '다음 고양이', onclick: () => go(i + 1) }, ic('next', 26));
    const ok = h('button', { class: 'btn block gold', disabled: !enough, onclick: () => { m.close(); cryConfirm(opts[i]); } });
    const wrap = h('div', { class: 'cc-wrap' }, prev, stage, next);
    const m = modal('고양이 바꾸기', h('div', { class: 'list cc' }, wrap, name, dots,
      h('p', { class: 'muted lbl', style: { margin: 0, justifyContent: 'center' } }, ic('goldfish', 18), enough ? `황금멸치 ${CAT_CHANGE_GOLD}마리가 들어 (지금 ${me.gold}마리)` : `황금멸치가 ${CAT_CHANGE_GOLD - me.gold}마리 모자라 (지금 ${me.gold}/${CAT_CHANGE_GOLD})`), ok), { onClose: () => st.dispose() });
    const st = miniStage(stage, { kind: opts[0], acc: me.equip.acc, ground: true, cam: [0, 1.7, 5.6], look: [0, 0.95, 0], fov: 30, spin: 0.5, onTap: () => st.main && st.main.jump() });
    opts.forEach((k, j) => dots.append(h('button', { class: 'cc-th', 'aria-label': CHARACTERS.find(x => x.kind === k).name, onclick: () => go(j) }, ic('paw_' + k, 30, 'e'))));
    function go(j) {
      i = (j + opts.length) % opts.length; const c = CHARACTERS.find(x => x.kind === opts[i]);
      st.setLook(opts[i], me.equip.acc); st.main && st.main.wave(1);
      name.textContent = c.name; ok.textContent = enough ? `${c.name}로 바꿀래` : '황금멸치가 모자라';
      dots.querySelectorAll('.cc-th').forEach((b, j2) => b.classList.toggle('on', j2 === i));
    }
    go(0);
  }
  async function cryConfirm(k) {
    const curK = me.equip.char || me.starter || 'yellow', cur = CHARACTERS.find(x => x.kind === curK), nw = CHARACTERS.find(x => x.kind === k);
    const stage = h('div', { class: 'cry-stage' }, h('i', { class: 'tear l' }), h('i', { class: 'tear r' }));
    const m = modal(null, h('div', { class: 'list', style: { textAlign: 'center' } }, stage,
      h('b', { style: { fontSize: '19px' } }, '진짜 바꿀거에요?'),
      h('p', { class: 'muted', style: { margin: 0 } }, `${cur.name}가 눈물을 글썽이고 있어… ${nw.name}로 바꾸면 황금멸치 ${CAT_CHANGE_GOLD}마리가 들어.`),
      h('div', { class: 'row' }, h('button', { class: 'btn grow', onclick: () => { m.close(); st2.dispose(); toast(`${cur.name}가 기뻐해!`, 'good'); } }, '안 바꿀래'),
        h('button', { class: 'btn ghost grow', onclick: async () => { const r = await api.changeCat(k); if (!r.ok) return toast(r.msg); st2.dispose(); m.close(); await refreshMe(); toast(`${nw.name}와 함께하게 됐어!`, 'good'); setAppIcon(k); if (isStandalone()) setTimeout(() => toast('홈 화면 아이콘은 사이트를 홈 화면에 다시 추가하면 바뀌어!', '', 'paws'), 2200); route(); } }, '바꿀래'))), { onClose: () => st2.dispose() });
    const st2 = miniStage(stage, { kind: curK, acc: me.equip.acc, cam: [0, 1.5, 4.6], look: [0, 1.3, 0], fov: 30 });
    st2.main && (st2.main.sad = true);
  }
  async function pickPfp(imgEl) {
    const inv = await api.inventory(); const owned = inv.filter(x => ALL_ITEMS[x.item]?.type === 'pfp');
    const grid = h('div', { class: 'grid' });
    grid.append(h('button', { class: 'slot-item' + (!me.equip.pfp ? ' on' : ''), onclick: () => set(null) }, itemThumbDefault(me), '기본'));
    owned.forEach(x => grid.append(h('button', { class: 'slot-item' + (me.equip.pfp === x.item ? ' on' : ''), onclick: () => set(x.item) }, itemThumb(x.item), ALL_ITEMS[x.item].name)));
    const m = modal('프로필 사진 고르기', h('div', { class: 'list' }, grid, owned.length ? null : h('p', { class: 'muted' }, '프로필사진 가챠에서 더 뽑을 수 있어!')));
    async function set(id) { await api.updateProfile({ pfp: id }); me = await api.me(); m.close(); pfpImage(id, me.equip.char).then(u2 => imgEl.src = u2); toast('프로필 사진을 바꿨어', 'good'); }
  }
  return () => st.dispose();
}
async function squarePhoto(file) {
  // 다시 그려서 위치정보(EXIF) 지우기 + 가운데 정사각형 256px
  const img = new Image(); img.src = URL.createObjectURL(file); await img.decode();
  const S = 256, m = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = S;
  c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S); URL.revokeObjectURL(img.src);
  return c.toDataURL('image/jpeg', 0.82);
}
function itemThumbDefault(u) { const b = h('div', { class: 'thumb' }); const i = h('img'); b.append(i); pfpImage(null, u.equip.char || 'yellow').then(x => i.src = x); return b; }

/* ================= 친구 ================= */
async function friendsScreen() {
  const s = h('div', { class: 'screen' }, topbar('친구'));
  const q = h('input', { class: 'input', placeholder: '아이디나 닉네임으로 친구 찾기', autocapitalize: 'off' });
  const results = h('div', { class: 'list' });
  let tab = 'friends';
  const tabs = h('div', { class: 'tabs' });
  const list = h('div', { class: 'list' });
  const search = async () => {
    results.innerHTML = ''; if (!q.value.trim()) return;
    const [r, F] = await Promise.all([api.searchUser(q.value), api.friends()]);
    const rel = id => F.friends.some(f => f.id === id) ? 'friend' : F.sent.some(f => f.id === id) ? 'sent' : F.received.some(f => f.id === id) ? 'received' : null;
    if (!r.length) results.append(h('div', { class: 'muted', style: { padding: '4px 6px' } }, '찾는 친구가 없어'));
    r.forEach(u => { const st = rel(u.id); results.append(h('div', { class: 'item-row' }, avatarImg(u), h('div', { class: 'grow' }, h('b', {}, u.nick), h('div', { class: 'muted' }, '@' + u.id)),
      st === 'friend' ? h('button', { class: 'btn small ghost', onclick: () => location.hash = '#/friend/' + u.id }, '내 친구 ›')
      : st === 'sent' ? h('button', { class: 'btn small ghost', disabled: true }, '신청 보냄')
      : st === 'received' ? h('button', { class: 'btn small green', onclick: () => { tab = 'received'; draw(); } }, '신청 왔어!')
      : h('button', { class: 'btn small', onclick: async e => { const x = await api.sendFriend(u.id); toast(x.ok ? `${u.nick}에게 친구 신청을 보냈어` : x.msg, x.ok ? 'good' : ''); if (x.ok) { e.target.disabled = true; e.target.textContent = '신청 보냄'; draw(); } } }, '친구 신청'))); });
  };
  q.addEventListener('keydown', e => { if (e.key === 'Enter') search(); });
  const draw = async () => {
    const F = await api.friends();
    tabs.innerHTML = '';
    [['friends', `내 친구 ${F.friends.length}`], ['received', `친구신청 ${F.received.length}`], ['sent', `친구요청 ${F.sent.length}`]].forEach(([k, l]) =>
      tabs.append(h('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; draw(); } }, l, k === 'received' && F.received.length ? h('span', { class: 'dot-new', style: { marginLeft: '4px' } }) : null)));
    list.innerHTML = '';
    const arr = F[tab];
    if (!arr.length) list.append(h('div', { class: 'empty' }, tab === 'friends' ? '아직 친구가 없어. 위에서 찾아봐!' : tab === 'received' ? '받은 친구 신청이 없어' : '보낸 친구 요청이 없어'));
    arr.forEach(u => list.append(h('div', { class: 'item-row' },
      h('button', { class: 'row grow', style: { textAlign: 'left' }, onclick: () => location.hash = '#/friend/' + u.id }, h('span', { class: 'av-wrap' }, avatarImg(u), tab === 'friends' && onlineText(u.lastSeen).on ? h('i', { class: 'av-dot' }) : null), h('div', {}, h('b', {}, u.nick), h('div', { class: 'muted' }, '@' + u.id), tab === 'friends' ? onlineBadge(u.lastSeen) : null)),
      tab === 'received' ? [h('button', { class: 'btn small green', onclick: async () => { await api.respondFriend(u.fid, true); toast(`${wa(u.nick)} 친구가 됐어!`, 'good'); draw(); } }, '수락'), h('button', { class: 'btn small ghost', onclick: async () => { await api.respondFriend(u.fid, false); draw(); } }, '거절')] : null,
      tab === 'sent' ? h('button', { class: 'btn small ghost', onclick: async () => { await api.cancelFriend(u.fid); draw(); } }, '취소') : null,
      tab === 'friends' ? h('span', { class: 'muted' }, '›') : null)));
  };
  s.append(h('div', { class: 'cols' }, h('div', { class: 'col' }, h('div', { class: 'row' }, q, h('button', { class: 'btn', style: { whiteSpace: 'nowrap', flex: 'none' }, onclick: search }, '검색')), results), h('div', { class: 'col' }, tabs, list)));
  app.append(s); await draw();
}

/* ================= 통계 ================= */
const TYPE_COLOR = { cafe: '#ff9f4a', library: '#8cc8ff', study: '#b48cff', home: '#8fd9b6' };
function donut(byType) {
  const total = Object.values(byType).reduce((a, b) => a + b, 0) || 1;
  let a0 = -Math.PI / 2; const R = 60, r = 36, cx = 70, cy = 70;
  let paths = '';
  for (const [k, v] of Object.entries(byType)) {
    if (!v) continue; const a1 = a0 + v / total * Math.PI * 2 - 0.0001;
    const big = a1 - a0 > Math.PI ? 1 : 0;
    const p = (ang, rr) => `${cx + Math.cos(ang) * rr} ${cy + Math.sin(ang) * rr}`;
    paths += `<path d="M${p(a0, R)} A${R} ${R} 0 ${big} 1 ${p(a1, R)} L${p(a1, r)} A${r} ${r} 0 ${big} 0 ${p(a0, r)}Z" fill="${TYPE_COLOR[k]}"/>`;
    a0 = a1;
  }
  if (!paths) paths = `<circle cx="70" cy="70" r="48" fill="none" stroke="#f2e3cd" stroke-width="24"/>`;
  return h('div', { html: `<svg viewBox="0 0 140 140" width="140" height="140">${paths}<text x="70" y="66" text-anchor="middle" font-size="12" fill="#9a7b5c" font-weight="700">전체</text><text x="70" y="84" text-anchor="middle" font-size="15" fill="#5b3f24" font-weight="900">${Math.round(Object.values(byType).reduce((a, b) => a + b, 0) / 3600)}시간</text></svg>` });
}
function statsBlock(st, who = '나') {
  let period = 'week';
  const box = h('div', { class: 'list' });
  const total = Object.values(st.byType).reduce((a, b) => a + b, 0) || 1;
  const legend = h('div', { class: 'legend' }, ...Object.entries(st.byType).map(([k, v]) => h('div', {}, h('i', { style: { background: TYPE_COLOR[k] } }), `${ROOM_TYPES[k].name} ${Math.round(v / total * 100)}%`)));
  const barsCard = h('div', { class: 'card' });
  const drawBars = () => {
    barsCard.innerHTML = '';
    const tabs = h('div', { class: 'tabs' }, ...[['today', '오늘'], ['week', '이번 주'], ['month', '이번 달']].map(([k, l]) => h('button', { class: period === k ? 'on' : '', onclick: () => { period = k; drawBars(); } }, l)));
    const val = st[period]; const goalMin = st.goals[period === 'today' ? 'day' : period];
    let bars;
    if (period === 'month') { const mx = Math.max(...st.weeks, 1); bars = h('div', { class: 'bars' }, ...st.weeks.map((v, i) => h('div', { class: 'b' + (i === 4 ? ' today' : '') }, h('span', { class: 'v' }, Math.round(v / 3600 * 10) / 10 + 'h'), h('i', { style: { height: (v / mx * 100) + '%' } }), i === 4 ? '이번주' : `${4 - i}주 전`))); }
    else { const mx = Math.max(...st.daily, 1); const di = (new Date().getDay() + 6) % 7; bars = h('div', { class: 'bars' }, ...st.daily.map((v, i) => h('div', { class: 'b' + (i === di ? ' today' : ''), style: { opacity: period === 'today' && i !== di ? .35 : 1 } }, h('span', { class: 'v' }, v >= 60 ? Math.round(v / 60) + '분' : ''), h('i', { style: { height: (v / mx * 100) + '%' } }), '월화수목금토일'[i]))); }
    const rate = goalMin ? Math.min(100, Math.round(val / 60 / goalMin * 100)) : 0;
    const short = Math.max(0, goalMin * 60 - val);
    barsCard.append(tabs, h('div', { class: 'row', style: { marginTop: '12px', alignItems: 'baseline' } }, h('div', { class: 'big-time grow' }, fmtTime(val)), h('div', { class: 'muted' }, `목표 ${fmtTime(goalMin * 60)}`)), bars,
      h('div', { style: { marginTop: '10px' } }, h('div', { class: 'row muted', style: { justifyContent: 'space-between', marginBottom: '4px' } }, h('b', { style: { color: '#5b3f24' } }, `달성률 ${rate}%`), short ? `${fmtTime(short)} 더 하면 달성!` : '목표 달성!'), h('div', { class: 'goal-line' }, h('i', { style: { width: rate + '%' } }))));
  };
  drawBars();
  box.classList.add('stats-pair');
  box.append(h('div', { class: 'card' }, h('b', {}, `${who === '나' ? '' : who + '의 '}공부방별 비중`), h('div', { class: 'donut-wrap', style: { marginTop: '8px' } }, donut(st.byType), legend)), barsCard);
  return box;
}
async function statsScreen() {
  me = await api.me(); const st = await api.stats();
  const s = h('div', { class: 'screen' }, topbar('공부 통계'), statsBlock(st),
    h('div', { class: 'card' }, h('b', { class: 'lbl' }, ic('target', 22), '목표 공부시간'), h('p', { class: 'muted', style: { margin: '4px 0 10px' } }, '하루·이번 주·이번 달 목표를 적어 두면 달성률을 보여줄게.'),
      h('div', { class: 'row' }, ...[['day', '하루'], ['week', '한 주'], ['month', '한 달']].map(([k, l]) => h('label', { class: 'field grow' }, l + ' (시간)', h('input', { class: 'input', type: 'number', min: 0, step: 0.5, value: me.goals[k] / 60, 'data-k': k })))),
      h('button', { class: 'btn block', style: { marginTop: '10px' }, onclick: async e => { const g = {}; e.target.closest('.card').querySelectorAll('input').forEach(i => g[i.dataset.k] = Math.round(parseFloat(i.value || 0) * 60)); await api.setGoals(g); toast('목표를 저장했어', 'good'); route(); } }, '목표 저장')));
  app.append(s);
}

/* ================= 가챠샵 ================= */
async function gachaScreen() {
  me = await api.me();
  let tab = 'melchi';
  const s = h('div', { class: 'screen' }, topbar('가챠샵', { right: wallet(me) }));
  const tabs = h('div', { class: 'tabs' });
  const wrap = h('div', {});
  const draw = () => {
    tabs.innerHTML = '';
    tabs.append(h('button', { class: tab === 'melchi' ? 'on' : '', onclick: () => { tab = 'melchi'; draw(); } }, L('fish', '멸치 가챠')), h('button', { class: tab === 'gold' ? 'on' : '', onclick: () => { tab = 'gold'; draw(); } }, L('goldfish', '황금멸치 거래소')));
    wrap.innerHTML = '';
    if (tab === 'gold') wrap.append(h('p', { class: 'muted', style: { margin: '0 0 4px' } }, '아이템은 종류마다 하나씩만 가질 수 있어. 이미 가진 아이템이 나오면 아이템 대신 황금멸치를 줘! 여기서 희귀 아이템과 캐릭터를 뽑을 수 있어.'));
    const row = h('div', { class: 'machines' });
    MACHINES.filter(m => m.currency === tab).forEach(M => row.append(machineCard(M)));
    wrap.append(row, h('p', { class: 'muted', style: { textAlign: 'center', margin: 0 } }, ' 옆으로 넘겨서 기계를 골라줘'));
  };
  s.append(tabs, wrap); app.append(s); draw();
}
function machineCard(M) {
  const curN = M.currency === 'gold' ? 'goldfish' : 'fish'; const cur = () => ic(curN, 18);
  const CP = [[10, 100], [44, 108], [78, 104], [112, 100], [24, 72], [60, 76], [96, 70], [40, 44], [76, 46], [116, 70], [6, 66]];
  const caps = Array.from({ length: 11 }, (_, i) => h('div', { class: 'cap', style: { left: CP[i][0] + 'px', top: CP[i][1] + 'px', background: ['#ff8fb3', '#8cc8ff', '#ffd34d', '#8fd9b6', '#b48cff'][i % 5] } }));
  const gm = h('div', { class: 'gm' }, h('div', { class: 'dome' }, ...caps), h('div', { class: 'base', style: { background: M.color } }, h('div', { class: 'knob' }, ic(curN, 28)), h('div', { class: 'slot' })));
  const rates = h('div', { class: 'rates' }, h('span', { class: 'muted' }, '등급별 확률'), ...Object.entries(M.rates).map(([k, v]) => h('span', {}, h('b', { style: { color: RARITY[k].color } }, RARITY[k].label), ` ${v}%`)),
    h('button', { class: 'muted', style: { textDecoration: 'underline' }, onclick: () => showPool(M) }, '구성품 보기'));
  const pull = async n => {
    const r = await api.pull(M.id, n);
    if (!r.ok) return toast(r.msg);
    updateWallet(r.melchi, r.gold);
    gm.classList.add('spin', 'shake'); setTimeout(() => gm.classList.remove('spin', 'shake'), 900);
    setTimeout(() => showResults(r.results, M), 650);
  };
  const have = () => (M.currency === 'gold' ? me.gold : me.melchi) ?? 0;
  const b1 = h('button', { class: 'btn', onclick: () => pull(1) }, '1회 뽑기', h('small', { class: 'lbl' }, cur(), String(M.price)));
  const b10 = h('button', { class: 'btn pink', onclick: () => pull(10) }, '10연 뽑기', h('small', { class: 'lbl', style: { whiteSpace: 'nowrap' } }, cur(), `${M.price * TEN_PULL_MULT} · 10% 할인`));
  const sync = () => { const el = document.getElementById(M.currency === 'gold' ? 'w-gold' : 'w-melchi'); const v = el ? +el.textContent : have(); b1.disabled = v < M.price; b10.disabled = v < M.price * TEN_PULL_MULT; };
  setTimeout(sync, 0); const syncT = setInterval(() => { if (!b1.isConnected) clearInterval(syncT); else sync(); }, 800);
  return h('div', { class: 'machine' }, h('h3', {}, M.name), gm, h('div', { class: 'price lbl' }, '1회 ', cur(), String(M.price)),
    M.dupRefund ? h('div', { class: 'muted lbl', style: { fontSize: '12px' } }, '이미 있는 캐릭터가 나오면 ', ic('goldfish', 16), `${M.dupRefund} 돌려줘`) : null,
    h('div', { class: 'pull-btns' }, b1, b10), rates);
}
function showPool(M) {
  const grid = h('div', { class: 'grid' }, ...M.pool.map(id => { const it = ALL_ITEMS[id]; return h('div', { class: 'slot-item' }, itemThumb(id), it.name, h('div', {}, rarityBadge(it.rarity))); }));
  const per = Object.entries(M.rates).map(([k, v]) => { const n = M.pool.filter(id => ALL_ITEMS[id].rarity === k).length; return `${RARITY[k].label} ${v}% (${n}종, 1종당 ${n ? (v / n).toFixed(2) : 0}%)`; }).join(' · ');
  modal(`${M.name} 구성품`, h('div', { class: 'list' }, h('p', { class: 'muted', style: { margin: 0 } }, per), grid));
}
function showResults(results, M) {
  const big = results.length === 1;
  const body = h('div', { class: 'list' });
  if (big) {
    const it = ALL_ITEMS[results[0].item];
    body.append(h('div', { class: 'capsule-anim' }, h('div', { class: 'ball', style: { background: RARITY[it.rarity].color } })));
    setTimeout(() => { body.innerHTML = ''; body.append(resultGrid(results)); const h2 = body.closest('.modal')?.querySelector('h2'); if (h2) h2.textContent = it.rarity === 'legend' ? '전설 등장!' : '뽑기 결과!'; }, 1500);
  } else body.append(resultGrid(results));
  const golds = results.reduce((a, r) => a + r.gold, 0);
  const m = modal(big ? '두근두근…' : '10연 뽑기 결과!', h('div', { class: 'list' }, body,
    golds ? h('div', { class: 'card lbl', style: { justifyContent: 'center', fontWeight: 900 } }, '중복 보상: ', ic('goldfish', 20), `황금멸치 +${golds}`) : null,
    h('div', { class: 'row' }, h('button', { class: 'btn ghost grow', onclick: () => { m.close(); location.hash = '#/storage'; } }, '보관함 가기'), h('button', { class: 'btn grow', onclick: () => m.close() }, '확인'))));
}
function resultGrid(results) {
  return h('div', { class: 'result-grid' }, ...results.map((r, i) => {
    const it = ALL_ITEMS[r.item];
    return h('div', { class: 'rcard ' + it.rarity + (r.dup ? ' dup' : ''), style: { animationDelay: (i * 0.07) + 's' } }, itemThumb(r.item), h('div', { class: 'nm' }, it.name),
      r.dup ? h('div', { class: 'dupnote' }, '이미 있어서', h('br'), ic('goldfish', 16), ` 황금멸치 +${r.gold}`) : h('div', { class: 'muted', style: { fontSize: '11px' } }, TYPE_LABEL[it.type]),
      h('span', { class: 'tag', style: { background: r.dup ? '#e8a51c' : '#ff6b8a' } }, r.dup ? '중복' : 'NEW'));
  }));
}

/* ================= 보관함 ================= */
async function storageScreen() {
  me = await api.me(); app.className = 'storage-wide';
  const kind = me.equip.char || me.starter || 'yellow';
  const inv = await api.inventory(); const owned = new Map(inv.map(x => [x.item, x.count]));
  let tab = 'hair', sub = 'all', look = { char: me.equip.char || me.starter || 'yellow', acc: [...(me.equip.acc || [])] };
  let showAll = (() => { try { return localStorage.getItem('yaong_show_unowned') !== '0'; } catch (e) { return true; } })();
  const TABS = [['hair', '머리', ['hair']], ['hat', '모자·목', ['hat']], ['outfit', '의상', ['outfit']], ['acc', '악세사리', ['acc']], ['bag', '가방·키링', ['bag', 'key']], ['room', '공부방 소품', ['pen', 'book', 'sleeve', 'ear', 'fig']], ['bg', '홈 배경', ['bg']], ['emoji', '이모지', ['emoji']]];
  const SUBS = { bag: [['all', '전체'], ['bag', '가방'], ['key', '키링']], room: [['all', '전체'], ['pen', '필기구'], ['book', '책'], ['sleeve', '컵홀더'], ['ear', '이어폰'], ['fig', '피규어']] };
  const typeOf = it => it.id.startsWith('acc_') ? 'legacy' : it.type;
  const s = h('div', { class: 'screen' }, topbar('보관함', { right: wallet(me) }));
  const pv = h('div', { class: 'card preview', style: { padding: 0 } });
  const pvTag = h('div', { class: 'pv-tag' }); const pvEmo = h('div', { class: 'pv-emo' });
  const saveBtn = h('button', { class: 'btn small green save', onclick: async () => { const acc = look.acc.filter(a => owned.has(a)); const dropped = look.acc.length - acc.length; const r = await api.equip({ acc }); if (!r.ok) return toast(r.msg); look.acc = acc; st.setLook(look.char, look.acc); toast(dropped ? '꾸미기를 저장했어 (안 가진 아이템은 빼고)' : '꾸미기를 저장했어', 'good'); me = await api.me(); preview(null); draw(); } }, '저장');
  pv.append(saveBtn, pvTag, pvEmo);
  const tabs = h('div', { class: 'tabs scroll' }); const subs = h('div', { class: 'subtabs' }); const grid = h('div', { class: 'grid' }); const note = h('p', { class: 'muted', style: { margin: 0 } });
  const toggle = h('button', { class: 'own-toggle', onclick: () => { showAll = !showAll; try { localStorage.setItem('yaong_show_unowned', showAll ? '1' : '0'); } catch (e) {} draw(); } });
  const NOTE = { hair: '머리 모양은 하나만! 다시 누르면 원래대로.', hat: '모자를 쓰면 머리카락 위로 씌워져. 후드는 머리를 감싸.', outfit: '옷은 한 벌만 입을 수 있어.', acc: '핀·안경·귀걸이처럼 자리마다 하나씩.', bag: '공부방에서 메는 가방이야. 키링은 가방 바깥쪽에 달려.', room: '누르면 고양이가 들어서 보여줘. 저장하면 공부방에서 써.', bg: '누르면 미리보기 배경이 바뀌어. 저장하면 홈 배경이 돼.', emoji: '누르면 미리보기로 띄워 줘. 공부방·상점가에서 반응으로 써.' };
  const draw = () => {
    tabs.innerHTML = '';
    TABS.forEach(([k, l]) => tabs.append(h('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; sub = 'all'; draw(); } }, l)));
    subs.innerHTML = ''; subs.style.display = SUBS[tab] ? '' : 'none';
    (SUBS[tab] || []).forEach(([k, l]) => subs.append(h('button', { class: sub === k ? 'on' : '', onclick: () => { sub = k; draw(); } }, l)));
    toggle.innerHTML = ''; toggle.classList.toggle('on', showAll); toggle.append(h('i'), showAll ? '안 가진 것도 보기' : '가진 것만 보기');
    grid.innerHTML = '';
    let types = TABS.find(t => t[0] === tab)[2]; if (sub !== 'all') types = [sub];
    const all = Object.values(ALL_ITEMS).filter(i => types.includes(typeOf(i)) && i.id !== 'b_basic' && typeOf(i) !== 'legacy');
    const items = all.filter(i => showAll || owned.has(i.id)).sort((a, b) => (owned.has(b.id) - owned.has(a.id)) || 'legend rare common'.indexOf(a.rarity) - 'legend rare common'.indexOf(b.rarity));
    note.textContent = `${NOTE[tab]}  (가진 것 ${all.filter(i => owned.has(i.id)).length}/${all.length})`;
    if (!items.length) grid.append(h('div', { class: 'empty', style: { gridColumn: '1/-1' } }, showAll ? '아이템이 없어' : '아직 가진 아이템이 없어. [안 가진 것도 보기]를 켜면 구경할 수 있어!'));
    for (const it of items) {
      const have = owned.has(it.id);
      const on = look.acc.includes(it.id) || held === it.id;
      grid.append(h('button', { class: 'slot-item' + (on ? ' on' : '') + (have ? '' : ' locked'), onclick: () => tap(it, have) }, itemThumb(it.id, kind), it.name, h('div', {}, rarityBadge(it.rarity), have ? null : h('span', { class: 'lock-tag' }, '미보유'))));
    }
  };
  let held = null;
  // 미리보기: 몸에 걸치지 않는 아이템(소품·배경·이모지)도 볼 수 있게
  const preview = async it => {
    held = null; st.main && st.main.holdProp(null); pvEmo.innerHTML = ''; pv.style.backgroundImage = ''; pv.classList.remove('has-bg');
    if (!it) { pvTag.textContent = ''; return; }
    const L = ITEM[it.id]?.look || {};
    if (it.type === 'bg') { pv.classList.add('has-bg'); pv.style.backgroundImage = `url(${homeBgUrl(L.bg)})`; }
    else if (it.type === 'emoji') { pvEmo.append(sticker(it.id, 120)); }
    else if (['pen', 'book', 'sleeve', 'ear', 'fig'].includes(it.type)) {
      const I3 = await import('./items3d.js'); const SC = await import('./scenes.js'); const THREE = await import('three'); let o, sc = 1;
      if (it.type === 'pen') { o = I3.buildPenModel(L); o.rotation.z = -0.5; sc = 1.6; }
      else if (it.type === 'book') { o = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.54, 0.07), [new THREE.MeshToonMaterial({ color: '#fffbf1' }), new THREE.MeshToonMaterial({ color: '#fffbf1' }), new THREE.MeshToonMaterial({ color: '#fffbf1' }), new THREE.MeshToonMaterial({ color: '#fffbf1' }), new THREE.MeshToonMaterial({ map: I3.bookCoverTex(L) }), new THREE.MeshToonMaterial({ color: L.c || '#7fb3e8' })]); o.position.y = 0.2; }
      else if (it.type === 'sleeve') { o = SC.buildDrink('아메리카노', 'tall'); const sl = I3.buildSleeve(L, 0.088, 0.1); sl.position.y = 0.13; o.add(sl); o.position.y = -0.05; sc = 1.7; }
      else if (it.type === 'ear') { o = I3.buildEarModel(L); sc = L.head ? 0.9 : 1.6; o.position.y = 0.1; }
      else if (it.type === 'fig') { o = I3.buildFigure(L, k => new Cat(k)); sc = 1.3; o.position.y = -0.05; }
      if (o && st.main) { const g = new THREE.Group(); g.add(o); g.position.y = 0.08; st.main.holdProp(g, sc); held = it.id; }
    }
    pvTag.textContent = (owned.has(it.id) ? '' : '미리보기 · ') + it.name;
  };
  const tap = (it, have) => {
    if (['emoji', 'bg', 'pen', 'book', 'sleeve', 'ear', 'fig'].includes(it.type)) {
      preview(it);
      if (!have) toast(ITEM[it.id]?.src?.startsWith('r_') ? '안 가진 아이템이야. 공부방 가챠머신에서 뽑을 수 있어!' : '안 가진 아이템이야. 상점가에서 찾아봐!');
      else if (it.type === 'emoji') toast('이모지는 공부방·상점가에서 반응으로 쓸 수 있어');
      else { if (look.acc.includes(it.id)) look.acc = look.acc.filter(a => a !== it.id); else if (ITEM[it.id]) look.acc = withItem(look.acc, it.id); toast(it.type === 'bg' ? '저장하면 홈 배경이 바뀌어' : '저장하면 공부방에서 쓸 수 있어'); }
      draw(); return;
    }
    preview(null);
    if (look.acc.includes(it.id)) look.acc = look.acc.filter(a => a !== it.id);
    else if (ITEM[it.id]) look.acc = withItem(look.acc, it.id);
    else if (it.type === 'acc') { const slot = accSlot(it.key); look.acc = look.acc.filter(a => !ALL_ITEMS[a]?.key || accSlot(ALL_ITEMS[a].key) !== slot); look.acc.push(it.id); }
    st.setLook(look.char, look.acc); st.main && st.main.wave(1); draw();
    if (['bag', 'key'].includes(it.type)) st.main && (st.main.setBackpack(true), st.main.root.rotation.y = Math.PI * 0.8);
    if (!have) { pvTag.textContent = '미리보기 · ' + it.name; toast('안 가진 아이템은 입어 보기만 돼. 저장할 땐 빠져!'); } else pvTag.textContent = '';
  };
  s.append(h('div', { class: 'storage' }, pv, h('div', { class: 'list' }, tabs, subs, h('div', { class: 'row', style: { alignItems: 'center' } }, note, toggle), grid)));
  app.append(s);
  const st = miniStage(pv, { kind: look.char, acc: look.acc, cam: [0, 1.3, 6.6], look: [0, 1.05, 0] });
  if ((look.acc || []).some(a => ['bag', 'key'].includes(ITEM[a]?.type))) st.main && st.main.setBackpack(true);
  draw();
  return () => st.dispose();
}
import { ACCESSORIES } from './cat3d.js';
const accSlot = key => ACCESSORIES[key]?.slot;

/* ================= 상점가 ================= */
async function shopScreen(host) { me = await api.me(); initTheme(me); return enterStreet(app, { api, me, refreshMe }, host && host !== me.id ? host : null); }

/* ================= 공부방 목록 / 만들기 ================= */
async function roomsScreen() {
  me = await api.me();
  const s = h('div', { class: 'screen' }, topbar('공부방', { right: wallet(me) }));
  const q = h('input', { class: 'input', placeholder: '방 이름이나 방장 닉네임 검색' });
  const list = h('div', { class: 'list' });
  const draw = async () => {
    const rooms = await api.listRooms(q.value.trim());
    list.innerHTML = '';
    list.append(h('button', { class: 'room-card studycafe', onclick: () => location.hash = '#/room/studycafe' },
      h('div', { class: 'ric' }, ic('study', 38)), h('div', { class: 'grow' }, h('b', {}, '스터디카페'), h('div', { class: 'muted' }, `혼공 광장 · 내 자리 ${me.seat || '-'}번`)), h('span', {}, '›')));
    if (!rooms.filter(r => r.type !== 'home').length) list.append(h('div', { class: 'empty' }, '열린 방이 없어. 첫 방을 만들어봐!'));
    rooms.filter(r => r.type !== 'home').forEach(r => list.append(h('button', { class: 'room-card', onclick: () => joinRoom(r) },
      h('div', { class: 'ric', style: { background: { cafe: '#ffe9d4', library: '#e3f0ff', home: '#e3f7ec' }[r.type] } }, ic(r.type, 38)),
      h('div', { class: 'grow' }, h('b', { class: 'lbl' }, r.title, r.locked ? ic('lock', 16) : null), h('div', { class: 'muted' }, `${VISIBILITY[r.visibility]} · ${r.memberCount}/${r.max}명`)), h('span', {}, '›'))));
  };
  q.addEventListener('input', () => draw());
  list.classList.add('room-grid');
  s.append(h('div', { class: 'row' }, q, h('button', { class: 'btn', style: { flex: 'none', whiteSpace: 'nowrap' }, onclick: () => location.hash = '#/newroom' }, L('plus', '새 방', 18))), list);
  app.append(s); await draw();
}
async function joinRoom(r) {
  let code;
  if (r.locked && r.host !== me.id) {
    code = await new Promise(res => { const i = h('input', { class: 'input', inputmode: 'numeric', placeholder: '입장 코드 4자리' }); const m = modal('비공개 방', h('div', { class: 'list' }, i, api.mode === 'demo' ? h('p', { class: 'muted', style: { margin: 0 } }, '체험 모드: 도윤이 방 코드는 7777이야') : null, h('button', { class: 'btn block', onclick: () => { m.close(); res(i.value); } }, '들어가기')), { onClose: () => res(null) }); });
    if (code == null) return;
  }
  const x = await api.joinRoom(r.id, code);
  if (!x.ok) return toast(x.msg);
  location.hash = '#/room/' + r.id;
}
async function newRoomScreen() {
  let type = 'cafe', vis = 'public', max = 8;
  const envBox = envPicker(null);
  const s = h('div', { class: 'screen' }, topbar('방 만들기', { back: '#/rooms' }));
  const types = h('div', { class: 'choice' }); const desc = h('p', { class: 'muted', style: { margin: 0 } });
  const visSeg = h('div', { class: 'seg' }); const maxSeg = h('div');
  const nameIn = h('input', { class: 'input', maxlength: 20, placeholder: '' });
  const autoName = () => `${me.nick}${(me.nick.charCodeAt(me.nick.length - 1) - 0xac00) % 28 ? '과' : '와'} ${ROOM_TYPES[type].name}`;
  const draw = () => {
    types.innerHTML = ''; ['cafe', 'library'].forEach(k => types.append(h('button', { class: type === k ? 'on' : '', onclick: () => { type = k; draw(); } }, ic(k, 40, 'e'), ROOM_TYPES[k].name)));
    desc.textContent = ROOM_TYPES[type].desc; nameIn.placeholder = `비워두면 자동: ${autoName()}`;
    visSeg.innerHTML = ''; Object.entries(VISIBILITY).forEach(([k, l]) => visSeg.append(h('button', { class: vis === k ? 'on' : '', onclick: () => { vis = k; draw(); } }, l)));
    maxSeg.innerHTML = ''; maxSeg.append(maxInput(max, { disabled: vis === 'solo', onChange: v => { max = v; } }));
  };
  s.append(h('b', {}, '어떤 방?'), types, desc, h('b', {}, '방 이름'), nameIn, h('b', {}, '공개 범위'), visSeg, h('b', {}, '최대 인원'), maxSeg, h('b', {}, '창밖 시간·날씨'), envBox,
    h('p', { class: 'muted', style: { margin: 0 } }, '공개 범위와 인원은 공부 중에도 방장이 바꿀 수 있어. 비공개 방은 입장 코드가 자동으로 만들어져.'),
    h('button', { class: 'btn block go-study', onclick: async () => { const r = await api.createRoom({ type, title: nameIn.value.trim(), visibility: vis, max: vis === 'solo' ? 1 : Math.max(1, Math.min(12, max)) }); if (r.ok && envBox.value().mode === 'manual' && api.setRoomEnv) await api.setRoomEnv(r.room.id, envBox.value()); if (r.ok) location.hash = '#/room/' + r.room.id; } }, '방 만들고 들어가기'));
  app.append(s); draw();
}
async function roomScreen(id) {
  me = await api.me(); initTheme(me);
  return enterRoom(app, id, { api, me, refreshMe, route });
}

/* ================= 관리자 ================= */
async function adminScreen() {
  me = await api.me(); if (me.role !== 'admin') { location.hash = '#/home'; return; }
  const s = h('div', { class: 'screen' }, topbar('관리자'));
  const reqBox = h('div', { class: 'list' }); const userBox = h('div', { class: 'list' }); const logBox = h('div', { class: 'list' }); const seatBox = h('div', { class: 'seat-map' });
  const uq = h('input', { class: 'input', placeholder: '유저 검색 (닉네임·아이디)', oninput: () => draw() }); let allUsers = [];
  const draw = async () => {
    const reqs = await api.signupRequests();
    reqBox.innerHTML = ''; if (!reqs.length) reqBox.append(h('div', { class: 'muted' }, '대기 중인 가입 신청이 없어'));
    reqs.forEach(r => reqBox.append(h('div', { class: 'req-card' },
      h('div', { class: 'item-row' }, h('div', { class: 'grow' }, h('b', {}, r.nick), h('div', { class: 'muted' }, '@' + r.uid), r.email ? h('div', { class: 'muted req-mail' }, r.email) : null),
        h('button', { class: 'btn small green', onclick: async () => { await api.approve(r.id); toast(`${r.nick} 승인!`, 'good'); draw(); } }, '승인'),
        h('button', { class: 'btn small ghost', onclick: async () => { if (await confirmBox('가입 거절', `${r.nick}의 가입 신청을 거절할까?`, '거절')) { await api.reject(r.id); draw(); } } }, '거절')),
      h('div', { class: 'req-msg' }, ic('letter', 18), r.message ? r.message : h('span', { class: 'muted' }, '(한마디 없음)')))));
    allUsers = await api.users(); const q = uq.value.trim().toLowerCase();   // 관리자도 지정석이 있어서 목록에 포함
    const users = allUsers.filter(u => !q || u.nick.toLowerCase().includes(q) || u.id.includes(q));
    userBox.innerHTML = ''; if (!users.length) userBox.append(h('div', { class: 'muted' }, '찾는 유저가 없어'));
    users.forEach(u => userBox.append(h('div', { class: 'item-row' }, h('button', { class: 'av-wrap', style: { background: 'none', border: 0, padding: 0, cursor: 'pointer' }, title: '프로필·지금 위치 보기', onclick: () => location.hash = '#/friend/' + u.id }, avatarImg(u), onlineText(u.lastSeen).on ? h('i', { class: 'av-dot' }) : null), h('div', { class: 'grow', style: { cursor: 'pointer' }, onclick: e => { if (e.target.closest('button')) return; location.hash = '#/friend/' + u.id; } }, h('b', {}, u.nick + (u.role === 'admin' ? ' (관리자)' : '')), h('div', { class: 'muted lbl' }, `@${u.id} · `, ic('fish', 15), String(u.melchi), ic('goldfish', 15), `${u.gold} · 좌석 ${u.seat || '-'}`)),
      h('button', { class: 'btn small', onclick: () => giftModal(u) }, '선물'), h('button', { class: 'btn small ghost', onclick: () => seatModal(null, u) }, '자리'), h('button', { class: 'btn small ghost', onclick: () => pwModal(u) }, '비번'), u.role === 'admin' ? null : h('button', { class: 'btn small ghost danger-link', onclick: async () => { if (!(await confirmBox('계정 삭제', `${u.nick}(@${u.id}) 계정을 지울까? 고양이·멸치·아이템·기록·친구가 모두 사라지고 되돌릴 수 없어.`, '삭제'))) return; const r = await api.adminDeleteUser(u.id); if (r && r.ok === false) return toast(r.msg || '삭제하지 못했어'); toast(`${u.nick} 계정을 지웠어`); route(); } }, '삭제'))));
    // 스터디카페 지정석 지도 (번호 + 닉네임) — 누르면 그 자리 주인을 바꿀 수 있음
    const sm = await api.seatMap(); seatBox.innerHTML = '';
    // 실제 스터디카페와 같은 배치: 4줄 × 6자리 + 오른쪽 뒤 포커스존 4자리 (위쪽이 창문, 아래쪽이 입구 쪽)
    const P = (x, z) => ({ left: ((x + 10) / 20 * 100) + '%', top: ((z + 8) / 16 * 100) + '%' });
    seatBox.append(h('div', { class: 'sm-window' }, '창문'), h('div', { class: 'sm-focus' }, '포커스존'), h('div', { class: 'sm-tag', style: P(8.2, 5.4) }, '키오스크'), h('div', { class: 'sm-tag', style: P(-8.4, 6.9) }, '카운터'), h('div', { class: 'sm-tag locker', style: P(9.4, 1.0) }, '사물함'), h('div', { class: 'sm-front' }, '앞 (카메라 쪽)'));
    const SPOTS = []; for (const rz of [-5.6, -3.0, -0.4, 2.2]) for (let c = 0; c < 6; c++) SPOTS.push([-6.6 + c * 2.0, rz]); for (const rz of [-5.6, -3.0]) for (const x of [6.3, 8.3]) SPOTS.push([x, rz]);
    SPOTS.forEach(([x, z], i) => { const n = i + 1, o = sm[n]; seatBox.append(h('button', { class: 'seat-cell' + (o ? ' on' : '') + (o && o.uid === me.id ? ' me' : ''), style: P(x, z + 0.3), onclick: () => seatModal(n, o ? allUsers.find(u => u.id === o.uid) : null) }, h('i', {}, n), h('span', {}, o ? o.nick : '빈자리'))); });
    const logs = await api.giftLogs(); logBox.innerHTML = '';
    if (!logs.length) logBox.append(h('div', { class: 'muted' }, '아직 선물 기록이 없어'));
    logs.forEach(l => logBox.append(h('div', { class: 'muted' }, `${new Date(l.at).toLocaleString()} @${l.to}: ${l.melchi ? '멸치 ' + l.melchi + ' ' : ''}${l.gold ? '황금멸치 ' + l.gold + ' ' : ''}${l.item ? ALL_ITEMS[l.item].name : ''} ${l.note || ''}`)));
  };
  const giftModal = u => {
    const mi = h('input', { class: 'input', type: 'number', placeholder: '멸치', min: 0 }), gi = h('input', { class: 'input', type: 'number', placeholder: '황금멸치', min: 0 });
    const sel = h('select', { class: 'input' }, h('option', { value: '' }, '아이템 선물 안 함'), ...Object.values(ALL_ITEMS).filter(i => i.type !== 'char' && !i.id.startsWith('char_')).map(i => h('option', { value: i.id }, `[${TYPE_LABEL[i.type]}] ${i.name}`)));   // 고양이는 선물 불가
    const note = h('input', { class: 'input', placeholder: '메모 (예: 이벤트 1등)' });
    const m = modal(`${u.nick}에게 선물`, h('div', { class: 'list' }, h('div', { class: 'row' }, mi, gi), sel, note,
      h('button', { class: 'btn block', onclick: async () => { await api.gift(u.id, { melchi: +mi.value || 0, gold: +gi.value || 0, item: sel.value || null, note: note.value }); toast('선물을 알림으로 보냈어 (받기를 눌러야 들어가)', 'good'); m.close(); draw(); } }, '보내기')));
  };
  const seatModal = (n, u) => {   // n: 자리 번호(지도에서 누름) · u: 유저(목록에서 누름)
    const sel = h('select', { class: 'input' }, h('option', { value: '' }, '유저 고르기'), ...allUsers.map(x => h('option', { value: x.id, selected: u && x.id === u.id }, `${x.nick} (@${x.id}) · 지금 ${x.seat || '-'}번`)));
    const num = h('input', { class: 'input', type: 'number', min: 1, max: 28, value: n || (u && u.seat) || '', placeholder: '자리 번호 1~28' });
    const m = modal(n ? `${n}번 자리 바꾸기` : `${u.nick}의 자리 바꾸기`, h('div', { class: 'list' }, sel, num,
      h('p', { class: 'muted', style: { margin: 0 } }, '다른 사람이 쓰던 자리면 두 사람 자리를 서로 바꿔 줘. 자리가 바뀐 사람에게 알림이 가.'),
      h('button', { class: 'btn block', onclick: async () => { if (!sel.value) return toast('유저를 골라줘'); const r = await api.setSeat(sel.value, +num.value); if (!r.ok) return toast(r.msg || '못 바꿨어'); toast(r.swapped ? `자리를 바꿨어 (${r.swapped}와 맞바꿈)` : '자리를 바꿨어', 'good'); m.close(); draw(); } }, '바꾸기')));
  };
  const noticeIn = h('input', { class: 'input', maxlength: 80, placeholder: '모든 유저에게 보낼 공지 (80자)' });
  const noticeBtn = h('button', { class: 'btn', style: { flex: 'none' }, onclick: async () => { const r = await api.adminNotice(noticeIn.value); if (!r.ok) return toast(r.msg); noticeIn.value = ''; toast('공지를 보냈어', 'good'); } }, '보내기');
  const pwModal = u => { const i = h('input', { class: 'input', placeholder: '새 비밀번호' }); const m = modal(`${u.nick} 비밀번호 초기화`, h('div', { class: 'list' }, i, h('button', { class: 'btn block', onclick: async () => { await api.resetPassword(u.id, i.value); toast('초기화했어', 'good'); m.close(); } }, '바꾸기'))); };
  s.classList.add('admin');
  s.append(h('div', { class: 'card list' }, h('b', { class: 'lbl' }, ic('list', 22), '가입 신청'), reqBox), h('div', { class: 'card list' }, h('b', { class: 'lbl' }, ic('megaphone', 22), '공지 보내기'), h('div', { class: 'row' }, noticeIn, noticeBtn)), h('div', { class: 'card list wide' }, h('b', { class: 'lbl' }, ic('gift', 22), '유저 · 선물 · 자리'), uq, userBox), h('div', { class: 'card list wide' }, h('b', { class: 'lbl' }, ic('chair', 22), '스터디카페 지정석'), h('p', { class: 'muted', style: { margin: 0 } }, '자리를 누르면 주인을 바꿀 수 있어. 선물은 알림으로 가고, 받는 사람이 [받기]를 눌러야 들어가.'), seatBox), h('div', { class: 'card list' }, h('b', { class: 'lbl' }, ic('list', 22), '선물 기록'), logBox),
    api.mode === 'demo' ? h('button', { class: 'btn ghost block', onclick: async () => { if (await confirmBox('체험 데이터 초기화', '이 브라우저의 체험 데이터를 처음 상태로 되돌릴까?', '초기화')) { api.reset(); await api.signOut(); location.hash = '#/entry'; } } }, L('reset', '체험 데이터 초기화')) : null);
  app.append(s); await draw();
}
