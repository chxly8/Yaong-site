// 백엔드 연결
// - 체험 모드(demo): 이 브라우저(localStorage) 안에서 '가짜 서버'가 돌아감. Supabase 없이 모든 화면을 써볼 수 있음.
// - Supabase 모드: config.js 에 주소·키를 넣으면 supabase-backend.js 를 사용 (멸치·뽑기는 서버 RPC로만 변경)
import { isXmasSrc, xmasShopOpen } from './theme.js';
import { ALL_ITEMS, MACHINES, TEN_PULL_MULT, DRINKS, LINES, START_MELCHI, MELCHI_PER_SECONDS, STUDY_CAFE_SEATS, DEFAULT_EMOJIS, CHARACTERS, LEGACY_PREFIX, wa } from './data.js';
import { CONFIG } from '../config.js';
import { bgHandle } from './bgserver.js';
import { ocCanPlay, ocSuit, bellSums, hwMonth, turnUid } from './bgrules.js';
import { SHOP_MACHINES, ITEM, buyPrice, FIVE_MULT, CAT_CHANGE_GOLD, dupRefund, COMPLETE_GOLD } from './catalog.js';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const cleanTitle = t => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 20);

const DAY = 86400000;
const now = () => Date.now();
const rid = (p = '') => p + Math.random().toString(36).slice(2, 9);
const pick = a => a[Math.floor(Math.random() * a.length)];
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

/* ================= 체험 모드 '서버' ================= */
const KEY = 'yaong_demo_db_v2';
function seed() {
  const t = now();
  const db = { users: {}, signupRequests: [], inventory: {}, sessions: [], rooms: [], friendships: [], gachaLogs: [], giftLogs: [], eventLogs: [], drinks: [], seats: {}, notifs: [], clock: 0 };
  const mk = (id, nick, kind, extra = {}) => {
    db.users[id] = { id, pw: '1234', nick, role: 'user', melchi: START_MELCHI, gold: 0, remainder: 0, starter: kind,
      equip: { char: kind, acc: [], pfp: null }, goals: { day: 120, week: 840, month: 3600 }, lastSeen: t, created: t - 20 * DAY, homePhoto: null, ...extra };
    db.inventory[id] = [{ item: 'char_' + kind, at: t - 20 * DAY }, ...DEFAULT_EMOJIS.map(e => ({ item: e, at: t - 20 * DAY }))];
  };
  // 체험용 친구들
  const bots = [['minji', '민지', 'yellow', ['h_bob', 'o_scarf_check']], ['seojun', '서준', 'black', ['o_cap', 'o_hoodie']], ['harin', '하린', 'calico', ['a_flower_crown', 'a_round_glasses']], ['doyun', '도윤', 'siamese', ['o_beanie']]];
  for (const [id, nick, kind, acc] of bots) {
    mk(id, nick, kind, { bot: true });
    db.users[id].equip.acc = acc;
    acc.forEach(a => db.inventory[id].push({ item: a, at: t - 5 * DAY }));
    // 지난 3주 공부 기록
    for (let d = 0; d < 21; d++) {
      const n = Math.random() < 0.8 ? 1 + Math.floor(Math.random() * 3) : 0;
      for (let k = 0; k < n; k++) {
        const type = pick(['cafe', 'library', 'study', 'study', 'home']);
        const sec = (25 + Math.floor(Math.random() * 90)) * 60;
        const start = t - d * DAY - (k + 1) * 3 * 3600000;
        db.sessions.push({ id: rid('s'), uid: id, roomType: type, roomId: null, start, end: start + sec * 1000, sec, paused: false, done: true });
      }
    }
  }
  // (베타: 체험/관리자 계정 없음 — 직접 가입하면 바로 시작)
  for (const [a, b] of [['minji', 'seojun'], ['harin', 'doyun']]) db.friendships.push({ id: rid('f'), from: a, to: b, status: 'accepted', at: t - 10 * DAY });
  // 친구들이 만든 방
  db.rooms.push({ id: 'r_minji', type: 'cafe', host: 'minji', title: '민지와 카페', visibility: 'public', max: 8, code: null, track: 'jazz', members: ['minji', 'seojun'], note: '', created: t - 3600000 });
  db.rooms.push({ id: 'r_harin', type: 'library', host: 'harin', title: '하린과 도서관', visibility: 'friends', max: 8, code: null, track: 'rain', members: ['harin'], note: '', created: t - 7200000 });
  db.rooms.push({ id: 'r_doyun', type: 'home', host: 'doyun', title: '도윤과 줌', visibility: 'code', max: 4, code: '7777', track: null, members: ['doyun', 'minji'], note: '', created: t - 1800000 });
  // 체험용: 내가 방장인 방 (친구가 같이 있음 → 방장 넘기기·줌 분할 화면 체험)
  // 스터디카페 지정좌석 (기본안: 가입 순서대로 자동 배정)
  let n = 1; for (const id of Object.keys(db.users)) db.seats[id] = n++;
  return db;
}
// 저장된 체험 데이터는 지우지 않고, 새 버전에 필요한 것만 덧붙임 (데이터 보존)
function migrate(d) {
  if (!d.v3) {
    for (const [id, k] of [['harin', 'calico'], ['doyun', 'siamese']]) { const u = d.users[id]; if (u && u.bot) { u.starter = k; u.equip.char = k; } }
    for (const r of d.signupRequests || []) { r.email = r.email || ''; r.message = r.message || ''; }
    for (const u of Object.values(d.users)) { if (u.starter && u.equip) u.equip.char = u.starter; u.settings = u.settings || {}; }
    d.v3 = true; save(d);
  }
  if (!d.v4) {   // 예전 악세사리·이모지·프사 정리 (사용자 요청) + 기본 이모지 새로 지급
    for (const [uid, inv] of Object.entries(d.inventory || {})) { d.inventory[uid] = inv.filter(x => !LEGACY_PREFIX.test(x.item)); for (const e of DEFAULT_EMOJIS) if (!d.inventory[uid].some(x => x.item === e)) d.inventory[uid].push({ item: e, at: Date.now() }); }
    for (const u of Object.values(d.users)) { if (u.equip) { u.equip.acc = (u.equip.acc || []).filter(a => !LEGACY_PREFIX.test(a)); u.equip.pfp = null; } }
    for (const [id, acc] of [['minji', ['h_bob', 'o_scarf_check']], ['seojun', ['o_cap', 'o_hoodie']], ['harin', ['a_flower_crown', 'a_round_glasses']], ['doyun', ['o_beanie']]]) { const u = d.users[id]; if (u && u.bot) { u.equip.acc = acc; acc.forEach(a => d.inventory[id].push({ item: a, at: Date.now() })); } }
    d.gachaLogs = (d.gachaLogs || []).filter(l => !LEGACY_PREFIX.test(l.item || ''));
    d.v4 = true; save(d);
  }
  if (!d.v5) {   // 알림 탭: 기존 데이터는 그대로 두고 알림 목록만 새로 추가
    d.notifs = d.notifs || [];
    if (d.users.demo) seedNotifs(d);
    d.v5 = true; save(d);
  }
  if (!d.v7) {   // 베타 배포: 체험(demo)·관리자(admin) 계정과 그 기록 삭제
    for (const id of ['demo', 'admin']) { delete d.users[id]; delete d.inventory[id]; if (d.seats) delete d.seats[id]; }
    d.friendships = (d.friendships || []).filter(f => !['demo', 'admin'].includes(f.from) && !['demo', 'admin'].includes(f.to));
    d.rooms = (d.rooms || []).filter(r => r.host !== 'demo').map(r => ({ ...r, members: r.members.filter(m => m !== 'demo') }));
    d.sessions = (d.sessions || []).filter(x => x.uid !== 'demo'); d.notifs = (d.notifs || []).filter(n => !['demo', 'admin'].includes(n.to));
    d.signupRequests = (d.signupRequests || []).filter(r => r.uid !== 'jiwoo'); d.v7 = true; save(d);
  }
  if (!d.v6) {   // 관리자도 스터디카페 지정석을 가짐
    if (d.seats && d.users.admin && !d.seats.admin) { const used = new Set(Object.values(d.seats)); let k = 1; while (used.has(k) && k < 28) k++; d.seats.admin = k; }
    d.v6 = true; save(d);
  }
  return d;
}
// 체험용 첫 알림: 관리자 선물 · 도윤 친구 신청 · 민지 상점가 초대
function seedNotifs(d) {
  return;   // 베타: 체험 계정이 없어서 미리 넣는 알림도 없음
  const t = now();
  d.notifs.push({ id: rid('n'), to: 'demo', kind: 'gift', from: 'admin', data: { melchi: 5, gold: 0, item: null, note: '알림 탭 오픈 기념 선물이야!' }, at: t - 7200000, read: false, claimed: false });
  const fr = (d.friendships || []).find(f => f.from === 'doyun' && f.to === 'demo' && f.status === 'pending');
  if (fr) d.notifs.push({ id: rid('n'), to: 'demo', kind: 'friend', from: 'doyun', data: { fid: fr.id }, at: t - 86400000, read: false });
  d.notifs.push({ id: rid('n'), to: 'demo', kind: 'invite', from: 'minji', data: { kind: 'room', roomId: 'r_minji', title: '민지와 카페' }, at: t - 1800000, read: false });
  d.notifs.push({ id: rid('n'), to: 'admin', kind: 'signup', from: null, data: { nick: '지우' }, at: t - 3600000, read: false });
}
function load() { try { const s = localStorage.getItem(KEY); if (s) return migrate(JSON.parse(s)); } catch (e) {} const d = seed(); d.notifs = []; seedNotifs(d); d.v3 = true; d.v4 = true; d.v5 = true; d.v6 = true; d.v7 = true; save(d); return d; }
const BG_BOTS = { bot_minji: '민지냥(컴)', bot_harin: '하린냥(컴)', bot_seojun: '서준냥(컴)', bot_yuna: '유나냥(컴)', bot_doyun: '도윤냥(컴)', bot_sua: '수아냥(컴)', bot_jiho: '지호냥(컴)', bot_hayul: '하율냥(컴)', bot_eunu: '은우냥(컴)' };
function save(db) { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} }

class DemoBackend {
  constructor() { this.mode = 'demo'; this.db = load(); this.uid = sessionStorage.getItem('yaong_uid') || localStorage.getItem('yaong_uid_keep'); }
  _commit() { save(this.db); }
  _me() { return this.db.users[this.uid]; }
  _need() { if (!this._me()) throw new Error('로그인이 필요해요'); return this._me(); }
  _now() { return now() + (this.db.clock || 0); }
  _pub(u) { if (!u) return null; const { pw, ...rest } = u; return { ...rest, seat: this.db.seats[u.id] }; }
  reset() { localStorage.removeItem(KEY); this.db = load(); }

  /* ----- 계정 ----- */
  async signUp({ id, pw, pw2, nick, email, message }) {
    id = (id || '').trim().toLowerCase(); email = (email || '').trim(); message = (message || '').trim();
    if (!/^[a-z0-9_]{3,16}$/.test(id)) return { ok: false, msg: '아이디는 영어 소문자·숫자·_ 3~16자로 해줘' };
    if ((pw || '').length < 6) return { ok: false, msg: '비밀번호는 6자 이상!' };
    if (!nick || nick.length > 10) return { ok: false, msg: '닉네임은 1~10자로 해줘' };
    if (!EMAIL_RE.test(email)) return { ok: false, msg: '이메일 주소를 확인해줘' };
    if (pw2 !== undefined && pw !== pw2) return { ok: false, msg: '비밀번호 두 개가 서로 달라' };
    if (!message || message.length > 30) return { ok: false, msg: '관리자에게 한마디를 1~30자로 적어줘' };
    if (this.db.users[id] || this.db.signupRequests.some(r => r.uid === id && r.status === 'pending')) return { ok: false, msg: '이미 있는 아이디야' };
    const req = { id: rid('q'), uid: id, pw, nick, email, message, status: 'pending', at: now() }; this.db.signupRequests.push(req);
    const admins = Object.values(this.db.users).filter(a => a.role === 'admin'); for (const a of admins) this._notify(a.id, 'signup', null, { nick });
    if (!admins.length) { await this._approveReq(req); if (email.toLowerCase() === 'newchaelyn@gmail.com') { this.db.users[id].role = 'admin'; } this._commit(); return { ok: true, msg: '가입 완료! 바로 로그인해 봐' }; }   // 체험 모드엔 관리자가 없어서 바로 승인
    this._commit();
    return { ok: true, msg: '가입 신청 완료! 관리자가 승인하면 로그인할 수 있어' };
  }
  async signIn({ id, pw, keep }) {
    id = (id || '').trim().toLowerCase();
    const req = this.db.signupRequests.find(r => r.uid === id && r.status === 'pending');
    if (req && !this.db.users[id]) return { ok: false, msg: '아직 관리자 승인 대기 중이야 ⏳' };
    const u = this.db.users[id];
    if (!u || u.pw !== pw) return { ok: false, msg: '아이디나 비밀번호가 달라' };
    this.uid = id; sessionStorage.setItem('yaong_uid', id);
    if (keep) localStorage.setItem('yaong_uid_keep', id); else localStorage.removeItem('yaong_uid_keep');
    const prev = u.lastSeen; u.lastSeen = now(); this._commit();
    return { ok: true, user: this._pub(u), prevSeen: prev };
  }
  async signOut() { this.uid = null; sessionStorage.removeItem('yaong_uid'); localStorage.removeItem('yaong_uid_keep'); }
  _deleteUser(id) {
    const db = this.db; if (!db.users[id]) return;
    for (const r of [...db.rooms]) { if (!r.members.includes(id) && r.host !== id) continue; r.members = r.members.filter(m => m !== id); if (!r.members.length) db.rooms = db.rooms.filter(x => x !== r); else if (r.host === id) r.host = r.members[0]; }
    db.friendships = db.friendships.filter(f => f.from !== id && f.to !== id); delete db.users[id]; delete db.seats[id];
    for (const k of ['inventory', 'sessions', 'notifs']) if (Array.isArray(db[k])) db[k] = db[k].filter(x => x.uid !== id && x.user !== id);
    this._commit();
  }
  async deleteAccount() { const u = this._need(); this._deleteUser(u.id); await this.signOut(); return { ok: true }; }
  async adminDeleteUser(id) { this._admin(); const u = this.db.users[id]; if (!u) return { ok: false, msg: '없는 계정이야' }; if (u.role === 'admin') return { ok: false, msg: '관리자 계정은 여기서 지울 수 없어' }; this._deleteUser(id); return { ok: true }; }
  async session() { return this._me() ? this._pub(this._me()) : null; }
  async me() { return this._pub(this._need()); }
  async user(uid) { return this._pub(this.db.users[uid]); }
  async chooseStarter(kind) {
    const u = this._need();
    if (u.starter) return { ok: false, msg: '고양이는 이미 정해졌어' };
    if (!CHARACTERS.some(c => c.kind === kind)) return { ok: false, msg: '없는 고양이' };
    u.starter = kind; u.equip.char = kind;
    this.db.inventory[u.id].push({ item: 'char_' + kind, at: now() }); this._commit(); return { ok: true };
  }
  async updateProfile({ nick, pfp }) {
    const u = this._need();
    if (nick !== undefined) { if (!nick || nick.length > 10) return { ok: false, msg: '닉네임은 1~10자' }; u.nick = nick; }
    if (pfp !== undefined) { if (pfp && !this._has(pfp)) return { ok: false }; u.equip.pfp = pfp; }
    this._commit(); return { ok: true };
  }
  async equip({ char, acc }) {
    const u = this._need();
    if (char && char !== u.starter) return { ok: false, msg: '고양이는 처음 고른 친구로 고정이야' };
    if (acc) u.equip.acc = acc.filter(a => this._has(a));
    this._commit(); return { ok: true };
  }
  async setGoals(goals) { const u = this._need(); u.goals = { ...u.goals, ...goals }; this._commit(); return { ok: true }; }
  async setHomePhoto(dataUrl) { const u = this._need(); u.homePhoto = dataUrl; this._commit(); return { ok: true }; }
  async setSettings(s) { const u = this._need(); u.settings = { ...(u.settings || {}), ...s }; this._commit(); return { ok: true }; }
  _has(itemId, uid = this.uid) { return (this.db.inventory[uid] || []).some(x => x.item === itemId); }
  async inventory(uid = this.uid) {
    const m = {};
    for (const x of this.db.inventory[uid] || []) { if (!m[x.item]) m[x.item] = { item: x.item, count: 1, at: x.at }; }  // 아이템은 종류마다 1개만
    return Object.values(m);
  }

  /* ----- 가챠 (서버에서만 추첨) ----- */
  async pull(machineId, count = 1) {
    const u = this._need(); const M = MACHINES.find(m => m.id === machineId); if (!M) return { ok: false, msg: '없는 기계' };
    const cost = count === 10 ? M.price * TEN_PULL_MULT : M.price * count;
    const wallet = M.currency === 'gold' ? 'gold' : 'melchi';
    if (u[wallet] < cost) return { ok: false, msg: M.currency === 'gold' ? '황금멸치가 부족해 🐟' : '멸치가 부족해 🐟 공부하러 가자!' };
    u[wallet] -= cost;
    const results = [];
    for (let i = 0; i < count; i++) {
      // 등급 먼저 → 그 등급 안에서 고르게
      let r = Math.random() * 100, rar = null;
      for (const [k, p] of Object.entries(M.rates)) { if ((r -= p) < 0) { rar = k; break; } }
      rar = rar || Object.keys(M.rates).pop();
      const pool = M.pool.filter(id => ALL_ITEMS[id].rarity === rar);
      const item = pick(pool.length ? pool : M.pool);
      const dup = this._has(item);
      let gold = 0;
      if (dup) { gold = M.dupRefund ?? 1; u.gold += gold; }
      else this.db.inventory[u.id].push({ item, at: now() });
      results.push({ item, dup, gold });
      this.db.gachaLogs.push({ uid: u.id, machine: M.id, item, dup, at: now() });
    }
    this._commit();
    return { ok: true, results, melchi: u.melchi, gold: u.gold };
  }

  /* ----- 상점가: 랜덤 뽑기 (1회 · 5연뽑) / 확정 구매 / 고양이 바꾸기 / 프로필 사진 ----- */
  _roll(M) {
    let r = Math.random() * 100, rar = null;
    for (const [k, p] of Object.entries(M.rates)) { if ((r -= p) < 0) { rar = k; break; } }
    const pool = M.pool.filter(id => ITEM[id].rarity === (rar || 'common'));
    return pick(pool.length ? pool : M.pool);
  }
  // 올클 확인: 다 모으면 황금멸치 5 (한 번만), 그 뒤론 그 뽑기는 닫힘
  _complete(u, M) {
    const done = M.pool.every(id => this._has(id, u.id)); if (!done) return 0;
    this.db.completes = this.db.completes || {}; const c = this.db.completes[u.id] = this.db.completes[u.id] || {};
    if (c[M.id]) return 0; c[M.id] = now(); u.gold += COMPLETE_GOLD; return COMPLETE_GOLD;
  }
  async completedMachines() { const u = this._need(); return SHOP_MACHINES.filter(M => M.pool.every(id => this._has(id, u.id))).map(M => M.id); }
  async shopPull(machineId, count = 1) {
    const u = this._need(); const M = SHOP_MACHINES.find(m => m.id === machineId); if (!M) return { ok: false, msg: '없는 가게' };
    if (count !== 1 && count !== 5) return { ok: false, msg: '1회 또는 5연뽑만 돼' };
    if (isXmasSrc(M.id) && !xmasShopOpen()) return { ok: false, msg: '크리스마스 한정 판매가 끝났어' };
    if (M.pool.every(id => this._has(id))) return { ok: false, msg: '이미 다 모았어! 올클리어 축하해' };
    const cost = count === 5 ? M.price * FIVE_MULT : M.price;
    if (u.melchi < cost) return { ok: false, msg: '멸치가 부족해 공부하러 가자!' };
    u.melchi -= cost;
    const results = []; let bonus = 0;
    for (let i = 0; i < count; i++) {
      const item = this._roll(M), dup = this._has(item); let gold = 0, melchi = 0;
      if (dup) { const R = dupRefund(ITEM[item].rarity, M.price); gold = R.gold; melchi = R.melchi; u.gold += gold; u.melchi += melchi; }
      else this.db.inventory[u.id].push({ item, at: now() });
      results.push({ item, dup, gold, melchi }); this.db.gachaLogs.push({ uid: u.id, machine: M.id, item, dup, at: now() });
      if (!bonus) bonus = this._complete(u, M);
    }
    this._commit(); return { ok: true, results, melchi: u.melchi, gold: u.gold, complete: bonus ? { machine: M.id, gold: bonus } : null };
  }
  async shopBuy(itemId) {
    const u = this._need(); const P = buyPrice(itemId); if (!P) return { ok: false, msg: '이건 살 수 없는 물건이야' };
    if (this._has(itemId)) return { ok: false, msg: '이미 가지고 있어' };
    const w = P.currency === 'gold' ? 'gold' : 'melchi';
    if (u[w] < P.price) return { ok: false, msg: P.currency === 'gold' ? '황금멸치가 부족해' : '멸치가 부족해' };
    u[w] -= P.price; this.db.inventory[u.id].push({ item: itemId, at: now() }); this.db.gachaLogs.push({ uid: u.id, machine: 'buy', item: itemId, dup: false, at: now() });
    const M = SHOP_MACHINES.find(m => m.pool.includes(itemId)); const bonus = M ? this._complete(u, M) : 0;
    this._commit(); return { ok: true, melchi: u.melchi, gold: u.gold, complete: bonus ? { machine: M.id, gold: bonus } : null };
  }
  async changeCat(kind) {
    const u = this._need();
    if (!CHARACTERS.some(c => c.kind === kind)) return { ok: false, msg: '없는 고양이' };
    if (kind === u.starter) return { ok: false, msg: '지금 고양이랑 같아' };
    if (u.gold < CAT_CHANGE_GOLD) return { ok: false, msg: `황금멸치 ${CAT_CHANGE_GOLD}마리가 필요해` };
    u.gold -= CAT_CHANGE_GOLD; u.starter = kind; u.equip.char = kind;
    if (!this._has('char_' + kind)) this.db.inventory[u.id].push({ item: 'char_' + kind, at: now() });
    this._commit(); return { ok: true, gold: u.gold };
  }
  async setPhoto(dataUrl) { const u = this._need(); if (dataUrl && (typeof dataUrl !== 'string' || dataUrl.length > 400000)) return { ok: false, msg: '사진이 너무 커' }; u.photo = dataUrl || null; this._commit(); return { ok: true }; }

  /* ----- 홈 말풍선 + 이벤트 (기본안: 하루 첫 접속에 1번) ----- */
  async homeEvent(prevSeen) {
    const u = this._need(); const t = now(); const st = await this.stats();
    let kind = 'welcome';
    const hr = new Date().getHours();
    if (prevSeen && t - prevSeen > 3 * DAY) kind = 'longAbsence';
    else if (st.week < 60 * 60 * 3) kind = 'lowStudy';
    else if (st.week > 60 * 60 * 12) kind = 'good';
    else if (hr >= 23 || hr < 4) kind = 'night';
    else if (hr >= 5 && hr < 9) kind = 'morning';
    const line = pick(LINES[kind]);
    let reward = null;
    const today = dayKey(t);
    const e = this.db.eventLogs.find(x => x.uid === u.id && x.day === today);
    if (e) { if (e.claimed === false) reward = e.reward; }      // 아직 안 받은 선물은 그대로 남아 있음
    else if (Math.random() < 0.6) {
      reward = Math.random() < 0.08 ? { gold: 1 } : { melchi: 1 + Math.floor(Math.random() * 3) };
      this.db.eventLogs.push({ uid: u.id, day: today, reward, claimed: false, at: t }); this._commit();
    }
    return { line, kind, reward };
  }
  // 비눗방울을 눌러야 선물이 지갑에 들어감 (한 번만)
  async claimHomeGift() {
    const u = this._need(); const e = this.db.eventLogs.find(x => x.uid === u.id && x.day === dayKey(now()) && x.claimed === false);
    if (!e) return { ok: false, msg: '받을 선물이 없어' };
    e.claimed = true; if (e.reward.gold) u.gold += e.reward.gold; if (e.reward.melchi) u.melchi += e.reward.melchi; this._commit();
    return { ok: true, reward: e.reward };
  }

  /* ----- 공부 시간 (1분마다 '아직 공부 중' 신호) ----- */
  async startStudy({ roomType, roomId, pomodoro }) {
    const u = this._need(); const t = this._now();
    const s = { id: rid('s'), uid: u.id, roomType, roomId, start: t, lastBeat: t, sec: 0, paused: false, done: false, pomodoro: pomodoro || null };
    this.db.sessions.push(s); this._commit(); return { ok: true, session: s };
  }
  _credit(u, s, add) {
    // 멸치는 '이번 공부(세션)'에서 이어서 공부한 시간 기준. 쉬기는 이어지지만, 끝내고 새로 시작하면 처음부터.
    const prev = s.sec; s.sec += add;
    const got = Math.floor(s.sec / MELCHI_PER_SECONDS) - Math.floor(prev / MELCHI_PER_SECONDS); u.melchi += got; u.remainder = Math.floor(s.sec % MELCHI_PER_SECONDS);
    // 카페 음료 목표 달성 → 환급
    let refund = null;
    const d = this.db.drinks.find(x => x.session === s.id && !x.refunded);
    if (d && s.sec >= d.minutes * 60) { d.refunded = true; const back = Math.round(d.cost * d.mult); u.melchi += back; refund = { back, drink: d }; }
    return { got, refund };
  }
  async heartbeat(sid, { studying = true } = {}) {
    const u = this._need(); const s = this.db.sessions.find(x => x.id === sid && x.uid === u.id); if (!s || s.done) return { ok: false };
    const t = this._now();
    let res = { got: 0 };
    if (studying && !s.paused) res = this._credit(u, s, Math.min(75, Math.max(0, (t - s.lastBeat) / 1000)));
    s.lastBeat = t; this._commit();
    return { ok: true, sec: s.sec, melchi: u.melchi, gold: u.gold, ...res, remainder: u.remainder };
  }
  async pauseStudy(sid, paused) { await this.heartbeat(sid, { studying: !paused }); const s = this.db.sessions.find(x => x.id === sid); if (s) { s.paused = paused; s.lastBeat = this._now(); this._commit(); } return { ok: true }; }
  async endStudy(sid) {
    const r = await this.heartbeat(sid);
    const s = this.db.sessions.find(x => x.id === sid); if (s) { s.done = true; s.end = this._now(); }
    const d = this.db.drinks.find(x => x.session === sid && !x.refunded); if (d) d.lost = true;
    this._commit(); return r;
  }
  // 체험 모드 전용: 시간 빨리 감기
  async orderDrink(sid, size, menu) {
    const u = this._need(); const D = DRINKS.find(d => d.size === size); if (!D) return { ok: false };
    if (u.melchi < D.cost) return { ok: false, msg: '멸치가 부족해 🐟' };
    u.melchi -= D.cost;
    const d = { id: rid('d'), uid: u.id, session: sid, size, menu, minutes: D.minutes, cost: D.cost, mult: D.refundMult, refunded: false, at: now() };
    this.db.drinks.push(d); this._commit(); return { ok: true, drink: d, melchi: u.melchi };
  }

  /* ----- 통계 ----- */
  async stats(uid = this.uid) {
    const t = now(); const S = this.db.sessions.filter(s => s.uid === uid);
    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    const sod = startOfDay.getTime();
    const dow = (new Date().getDay() + 6) % 7; const sow = sod - dow * DAY;
    const som = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
    const byType = { cafe: 0, library: 0, study: 0, home: 0 };
    let today = 0, week = 0, month = 0;
    const daily = Array(7).fill(0); // 이번 주 월~일
    const weeks = Array(5).fill(0);  // 최근 5주
    for (const s of S) {
      byType[s.roomType] = (byType[s.roomType] || 0) + s.sec;
      if (s.start >= sod) today += s.sec;
      if (s.start >= sow) { week += s.sec; daily[Math.min(6, Math.floor((s.start - sow) / DAY))] += s.sec; }
      if (s.start >= som) month += s.sec;
      const wi = Math.floor((sow + 7 * DAY - s.start) / (7 * DAY)); if (wi >= 0 && wi < 5) weeks[4 - wi] += s.sec;
    }
    const u = this.db.users[uid];
    return { byType, today, week, month, daily, weeks, goals: u?.goals || { day: 120, week: 840, month: 3600 } };
  }

  /* ----- 친구 ----- */
  async searchUser(q) {
    q = (q || '').trim().toLowerCase(); if (!q) return [];
    return Object.values(this.db.users).filter(u => u.id !== this.uid && u.role !== 'admin' && (u.id.includes(q) || u.nick.includes(q))).map(u => this._pub(u));
  }
  async friends() {
    const me = this.uid; const F = this.db.friendships;
    const friends = F.filter(f => f.status === 'accepted' && (f.from === me || f.to === me)).map(f => ({ ...this._pub(this.db.users[f.from === me ? f.to : f.from]), fid: f.id }));
    const received = F.filter(f => f.status === 'pending' && f.to === me).map(f => ({ ...this._pub(this.db.users[f.from]), fid: f.id }));
    const sent = F.filter(f => f.status === 'pending' && f.from === me).map(f => ({ ...this._pub(this.db.users[f.to]), fid: f.id }));
    return { friends, received, sent };
  }
  _isFriend(a, b) { return this.db.friendships.some(f => f.status === 'accepted' && ((f.from === a && f.to === b) || (f.from === b && f.to === a))); }
  async sendFriend(uid) {
    if (uid === this.uid || !this.db.users[uid]) return { ok: false, msg: '없는 친구' };
    if (this.db.friendships.some(f => (f.from === this.uid && f.to === uid) || (f.from === uid && f.to === this.uid))) return { ok: false, msg: '이미 친구거나 신청 중이야' };
    const fr = { id: rid('f'), from: this.uid, to: uid, status: 'pending', at: now() }; this.db.friendships.push(fr); this._notify(uid, 'friend', this.uid, { fid: fr.id }); this._commit();
    // 체험 친구는 잠시 뒤 자동 수락
    if (this.db.users[uid].bot) setTimeout(() => { const f = this.db.friendships.find(x => x.from === this.uid && x.to === uid); if (f) { f.status = 'accepted'; this._commit(); } }, 4000);
    return { ok: true };
  }
  async respondFriend(fid, accept) {
    const f = this.db.friendships.find(x => x.id === fid && x.to === this.uid); if (!f) return { ok: false };
    if (accept) f.status = 'accepted'; else this.db.friendships = this.db.friendships.filter(x => x !== f);
    this._commit(); return { ok: true };
  }
  async cancelFriend(fid) { this.db.friendships = this.db.friendships.filter(x => !(x.id === fid && (x.from === this.uid || x.to === this.uid))); this._commit(); return { ok: true }; }
  async friendStats(uid) { if (!this._isFriend(this.uid, uid)) return null; return this.stats(uid); }

  /* ----- 공부방 ----- */
  async listRooms(q = '') {
    const me = this.uid;
    return this.db.rooms.filter(r => {
      if (r.members.length === 0) return false;
      if (r.visibility === 'solo' && r.host !== me) return false;
      if (r.visibility === 'friends' && r.host !== me && !this._isFriend(me, r.host)) return false;
      if (q && !(r.title.includes(q) || this.db.users[r.host]?.nick.includes(q))) return false;
      return true;
    }).map(r => ({ ...r, code: undefined, locked: r.visibility === 'code', hostNick: this.db.users[r.host]?.nick, memberCount: r.members.length }));
  }
  async createRoom({ type, visibility, max, title }) {
    const u = this._need();
    const r = { id: rid('r'), type, host: u.id, title: `${wa(u.nick)} ${({ cafe: '카페', library: '도서관', home: '줌' })[type]}`, customTitle: false, visibility, max: Math.max(1, Math.min(12, max | 0 || 8)),
      code: visibility === 'code' ? String(1000 + Math.floor(Math.random() * 9000)) : null, track: type === 'home' ? null : 'lofi1', members: [u.id], note: '', created: now() };
    if (visibility === 'solo') r.max = 1;
    if (cleanTitle(title)) { r.title = cleanTitle(title); r.customTitle = true; }
    this.db.rooms.push(r); this._commit(); return { ok: true, room: r };
  }
  async getRoom(id) { const r = this.db.rooms.find(x => x.id === id); if (!r) return null; return { ...r, code: r.host === this.uid ? r.code : undefined, hostNick: this.db.users[r.host]?.nick }; }
  async joinRoom(id, code) {
    const r = this.db.rooms.find(x => x.id === id); if (!r) return { ok: false, msg: '방이 닫혔어' };
    if (r.members.includes(this.uid)) return { ok: true, room: { ...r, code: undefined, hostNick: this.db.users[r.host]?.nick } };
    if (r.members.length >= r.max) return { ok: false, msg: '방이 꽉 찼어' };
    const invited = (r.invites || []).includes(this.uid);
    if (r.visibility === 'code' && code !== r.code && !invited) return { ok: false, msg: '입장 코드가 달라' };
    if (r.visibility === 'friends' && !this._isFriend(this.uid, r.host) && !invited) return { ok: false, msg: '친구만 들어갈 수 있는 방이야' };
    if (r.visibility === 'solo' && !invited) return { ok: false, msg: '혼공 방이야' };
    r.members.push(this.uid); this._commit(); return { ok: true, room: { ...r, code: undefined, hostNick: this.db.users[r.host]?.nick } };
  }
  async updateRoom(id, patch) {
    const r = this.db.rooms.find(x => x.id === id); if (!r) return { ok: false, msg: '방이 없어' };
    const onlyTrack = Object.keys(patch).every(k => k === 'track');
    if (r.host !== this.uid && !(onlyTrack && r.type === 'cafe' && r.members.includes(this.uid))) return { ok: false, msg: '방장만 바꿀 수 있어' };
    if (patch.max !== undefined) { const m = Math.max(1, Math.min(12, patch.max | 0)); if (m < r.members.length) return { ok: false, msg: `지금 ${r.members.length}명이 있어서 그보다 적게는 못 줄여` }; patch.max = m; }
    for (const k of ['visibility', 'max', 'track']) if (patch[k] !== undefined) r[k] = patch[k];
    if (patch.title !== undefined) { const t = cleanTitle(patch.title); if (t) { r.title = t; r.customTitle = true; } else { r.customTitle = false; r.title = `${wa(this.db.users[r.host].nick)} ${({ cafe: '카페', library: '도서관', home: '줌' })[r.type]}`; } }
    if (r.visibility === 'solo') r.max = 1;
    if (patch.visibility === 'code' && !r.code) r.code = String(1000 + Math.floor(Math.random() * 9000));
    this._commit(); return { ok: true, room: r };
  }
  async roomAway(id) { }
  async claimXmasGift() { const u = this._need(); if (Date.now() >= Date.parse('2026-12-26T00:00:00+09:00')) return { ok: false, msg: '선물 받을 수 있는 기간이 끝났어' }; const had = this._has('x_gift_mustache'); if (!had) this.db.inventory[u.id].push({ item: 'x_gift_mustache', at: now() }); this._commit(); return { ok: true, new: !had }; }
  async setRoomEnv(id, env) { const r = this.db.rooms.find(x => x.id === id); if (!r) return { ok: false, msg: '방이 닫혔어' }; if (r.host !== this.uid) return { ok: false, msg: '방장만 바꿀 수 있어' };
    r.env = env && env.mode === 'manual' ? { mode: 'manual', time: ['dawn', 'day', 'sunset', 'night'].includes(env.time) ? env.time : 'day', weather: ['clear', 'cloudy', 'rain', 'snow'].includes(env.weather) ? env.weather : 'clear' } : { mode: 'real' };
    this._commit(); return { ok: true, room: await this.getRoom(id) }; }
  async roomBeat(id) { const r = this.db.rooms.find(x => x.id === id); if (!r) return { gone: true }; if (!r.members.includes(this.uid)) r.members.push(this.uid); this._commit(); return { ...r, code: undefined, hostNick: this.db.users[r.host]?.nick }; }
  async presence(kind, label) { const u = this.db.users[this.uid]; if (!u) return; const w = u.where || {}; u.where = { kind, label, since: w.kind === kind && w.label === label && now() - (u.lastSeen || 0) < 120000 ? w.since : now() }; u.lastSeen = now(); this._commit(); }
  async adminPresence(login) { const u = this.db.users[login]; if (!u) return null; const w = u.where || {}; return { online: now() - (u.lastSeen || 0) < 90000, lastSeen: u.lastSeen ? new Date(u.lastSeen).toISOString() : null, kind: w.kind || '', label: w.label || '', since: w.since ? new Date(w.since).toISOString() : null }; }
  async leaveRoom(id, { newHost, note } = {}) {
    const r = this.db.rooms.find(x => x.id === id); if (!r) return { ok: true };
    r.members = r.members.filter(m => m !== this.uid);
    if (r.host === this.uid) {
      if (r.members.length === 0) this.db.rooms = this.db.rooms.filter(x => x !== r);
      else { r.host = newHost && r.members.includes(newHost) ? newHost : r.members[0]; r.note = note || ''; if (!r.customTitle) r.title = `${wa(this.db.users[r.host].nick)} ${({ cafe: '카페', library: '도서관', home: '줌' })[r.type]}`; }
    }
    this._commit(); return { ok: true };
  }
  async mySeat() { return this.db.seats[this.uid] || null; }

  /* ----- 관리자 ----- */
  _admin() { const u = this._need(); if (u.role !== 'admin') throw new Error('관리자만'); return u; }
  async signupRequests() { this._admin(); return this.db.signupRequests.filter(r => r.status === 'pending'); }
  async approve(reqId) {
    this._admin(); const r = this.db.signupRequests.find(x => x.id === reqId); if (!r) return { ok: false };
    return this._approveReq(r);
  }
  async _approveReq(r) {
    r.status = 'approved';
    this.db.users[r.uid] = { id: r.uid, pw: r.pw, nick: r.nick, role: 'user', melchi: START_MELCHI, gold: 0, remainder: 0, starter: null, email: r.email || '', equip: { char: null, acc: [], pfp: null }, goals: { day: 120, week: 840, month: 3600 }, lastSeen: null, created: now() };
    this.db.inventory[r.uid] = DEFAULT_EMOJIS.map(e => ({ item: e, at: now() }));
    { const used = new Set(Object.values(this.db.seats)); let k = 1; while (used.has(k) && k < STUDY_CAFE_SEATS) k++; this.db.seats[r.uid] = k; }
    this._commit(); return { ok: true };
  }
  async reject(reqId) { this._admin(); const r = this.db.signupRequests.find(x => x.id === reqId); if (r) r.status = 'rejected'; this._commit(); return { ok: true }; }
  async users() { this._admin(); return Object.values(this.db.users).map(u => this._pub(u)); }
  async gift(uid, { melchi = 0, gold = 0, item = null, note = '' }) {
    const a = this._admin(); const u = this.db.users[uid]; if (!u) return { ok: false, msg: '없는 유저' };
    // 바로 넣지 않고 알림으로 보냄 → 받는 사람이 알림에서 [받기]를 눌러야 들어감
    if (item && String(item).startsWith('char_')) return { ok: false, msg: '고양이는 선물할 수 없어' };
    this._notify(uid, 'gift', a.id, { melchi: Math.max(0, melchi | 0), gold: Math.max(0, gold | 0), item: item && ALL_ITEMS[item] ? item : null, note: (note || '').slice(0, 40) });
    this.db.giftLogs.push({ from: a.id, to: uid, melchi, gold, item, note, at: now() }); this._commit(); return { ok: true };
  }
  async giftLogs() { this._admin(); return this.db.giftLogs.slice(-30).reverse(); }
  async resetPassword(uid, pw) { this._admin(); const u = this.db.users[uid]; if (!u) return { ok: false }; u.pw = pw; this._commit(); return { ok: true }; }
  async setSeat(uid, seat) {   // 자리가 겹치면 서로 바꿔 줌 + 자리가 바뀐 사람 모두에게 알림
    this._admin(); seat = seat | 0; if (!this.db.users[uid] || seat < 1 || seat > STUDY_CAFE_SEATS) return { ok: false, msg: '자리 번호를 확인해줘' };
    const old = this.db.seats[uid] || null; if (old === seat) return { ok: true };
    const other = Object.keys(this.db.seats).find(k => k !== uid && this.db.seats[k] === seat);
    this.db.seats[uid] = seat; this._notify(uid, 'seat', this.uid, { seat, old });
    if (other) { if (old) this.db.seats[other] = old; else delete this.db.seats[other]; this._notify(other, 'seat', this.uid, { seat: old, old: seat }); }
    this._commit(); return { ok: true, swapped: other ? this.db.users[other].nick : null };
  }
  async seatMap() { const m = {}; for (const [uid, n] of Object.entries(this.db.seats)) { const u = this.db.users[uid]; if (u) m[n] = { uid, nick: u.nick, acc: (u.equip && u.equip.acc) || [] }; } return m; }
  async adminNotice(text) { const a = this._admin(); text = (text || '').trim().slice(0, 80); if (!text) return { ok: false, msg: '공지 내용을 적어줘' }; for (const u of Object.values(this.db.users)) if (u.role !== 'admin') this._notify(u.id, 'notice', a.id, { text }); this._commit(); return { ok: true }; }

  /* ----- 알림 (최근 20개) ----- */
  _notify(to, kind, from, data = {}) {
    const n = { id: rid('n'), to, kind, from, data, at: now(), read: false, claimed: false }; this.db.notifs = this.db.notifs || []; this.db.notifs.push(n);
    const mine = this.db.notifs.filter(x => x.to === to); if (mine.length > 40) { const drop = new Set(mine.slice(0, mine.length - 40).filter(x => !(x.kind === 'gift' && !x.claimed)).map(x => x.id)); this.db.notifs = this.db.notifs.filter(x => !drop.has(x.id)); }
    if (to === this.uid) setTimeout(() => (this._notifCbs || []).forEach(f => f(this._notifView(n))), 0);
    return n;
  }
  _notifView(n) {
    const f = n.from ? this.db.users[n.from] : null; const v = { id: n.id, kind: n.kind, from: n.from, nick: f ? f.nick : (n.kind === 'gift' || n.kind === 'notice' || n.kind === 'seat' ? '관리자' : ''), data: n.data, at: n.at, read: n.read, claimed: !!n.claimed };
    if (n.kind === 'friend') { const fr = this.db.friendships.find(x => x.id === n.data.fid); v.state = !fr ? 'gone' : fr.status === 'accepted' ? 'accepted' : 'pending'; }
    if (n.kind === 'signup') v.pending = this.db.signupRequests.filter(r => r.status === 'pending').length;
    return v;
  }
  async notifications() { const u = this._need(); return (this.db.notifs || []).filter(n => n.to === u.id).sort((a, b) => b.at - a.at).slice(0, 20).map(n => this._notifView(n)); }
  async unreadNotifs() { const u = this._need(); return (this.db.notifs || []).filter(n => n.to === u.id).sort((a, b) => b.at - a.at).slice(0, 20).filter(n => !n.read || (n.kind === 'gift' && !n.claimed)).length; }
  async readNotifs() { const u = this._need(); for (const n of this.db.notifs || []) if (n.to === u.id) n.read = true; this._commit(); return { ok: true }; }
  async claimGift(nid) {
    const u = this._need(); const n = (this.db.notifs || []).find(x => x.id === nid && x.to === u.id && x.kind === 'gift');
    if (!n) return { ok: false, msg: '없는 선물이야' }; if (n.claimed) return { ok: false, msg: '이미 받은 선물이야' };
    const g = n.data; let dupGold = 0; u.melchi += g.melchi | 0; u.gold += g.gold | 0;
    if (g.item && ALL_ITEMS[g.item] && !String(g.item).startsWith('char_')) { if (this._has(g.item, u.id)) { u.gold += 1; dupGold = 1; } else this.db.inventory[u.id].push({ item: g.item, at: now(), gift: true }); }   // 이미 있으면 황금멸치 1
    n.claimed = true; n.read = true; this._commit(); return { ok: true, melchi: g.melchi | 0, gold: (g.gold | 0) + dupGold, item: g.item, dup: !!dupGold };
  }
  async savePush(sub) { const u = this._need(); this.db.pushSubs = (this.db.pushSubs || []).filter(x => x.endpoint !== sub.endpoint); this.db.pushSubs.push({ ...sub, uid: u.id }); this._commit(); return { ok: true }; }   // 체험 모드: 저장만 (실제 발송은 Supabase에서)
  async deletePush(endpoint) { this.db.pushSubs = (this.db.pushSubs || []).filter(x => x.endpoint !== endpoint); this._commit(); return { ok: true }; }
  async sendFeedback(text) {   // 빨간 우체통: 관리자에게 개선사항·피드백 편지
    const u = this._need(); text = (text || '').trim(); if (text.length < 2) return { ok: false, msg: '두 글자 이상 적어줘' }; if (text.length > 500) return { ok: false, msg: '500자까지 쓸 수 있어' };
    const day = new Date().toDateString(); u.fb = u.fb && u.fb.day === day ? u.fb : { day, n: 0 }; if (u.fb.n >= 10) return { ok: false, msg: '오늘은 편지를 많이 보냈어. 내일 또 보내줘!' }; u.fb.n++;
    this.db.letters = this.db.letters || []; this.db.letterSeq = (this.db.letterSeq || 0) + 1; this.db.letters.push({ id: this.db.letterSeq, uid: u.id, body: text, at: new Date().toISOString() });
    const admins = Object.values(this.db.users).filter(a => a.role === 'admin'); for (const a of admins) this._notify(a.id, 'feedback', u.id, {}); this._commit(); return { ok: true, admins: admins.length };
  }
  /* ----- 보드게임카페 (체험 모드: 이 브라우저 안에서 심판 · 컴퓨터 고양이가 같이 놀아줌) ----- */
  _bgDb() {
    const self = this; this.db.bg = this.db.bg || {};
    return {
      async load(id) { const r = self.db.bg[id]; return r ? JSON.parse(JSON.stringify(r)) : null; },
      async tables() { return Object.entries(self.db.bg).map(([id, r]) => ({ id, lobby: r.lobby })); },
      async profile(id) { if (String(id).startsWith('bot_')) return { id, nick: BG_BOTS[id] || '컴퓨터', kind: ['gray', 'calico', 'black', 'siamese'][Object.keys(BG_BOTS).indexOf(id) % 4], approved: true }; const u = self.db.users[id]; return u && { id, nick: u.nick, kind: (u.equip && u.equip.char) || 'yellow', approved: true }; },
      async save(id, d, ver, m) {
        const cur = (self.db.bg[id] && self.db.bg[id].ver) || 0; if (cur !== ver) return false;
        if (m.take) { const short = m.take.ids.filter(u => !u.startsWith('bot_') && (self.db.users[u]?.melchi || 0) < m.take.bet); if (short.length) throw new Error('멸치가 모자라: ' + short.map(u => self.db.users[u]?.nick || u).join(', ')); for (const u of m.take.ids) if (self.db.users[u]) self.db.users[u].melchi -= m.take.bet; }
        for (const [u, n] of Object.entries(m.pay || {})) if (self.db.users[u]) self.db.users[u].melchi += n;
        self.db.bg[id] = { ...JSON.parse(JSON.stringify(d)), ver: cur + 1 }; self._commit(); return true;
      },
    };
  }
  async bg(body) {
    const u = this._need(); const db = this._bgDb();
    try {
      if (body.op === 'bots') {   // 컴퓨터 고양이 부르기 (체험 모드 전용)
        const r = await db.load(body.table); const L = r && r.lobby; if (!L || L.host !== u.id || L.status === 'play') return { ok: false, msg: '방장만 부를 수 있어' };
        const want = Math.min(L.cap, (({ matgo: 2, gostop: 3 })[L.game]) || L.cap) - L.players.length; if (want <= 0) return { ok: false, msg: '자리가 다 찼어' };
        const busyBots = new Set(Object.entries(this.db.bg).filter(([id]) => id !== body.table).flatMap(([, r]) => (r.lobby?.players || []).map(p => p.id)));
        for (const b of Object.keys(BG_BOTS).filter(b => !L.players.some(p => p.id === b) && !busyBots.has(b)).slice(0, want)) await bgHandle(db, b, { op: 'join', table: body.table });
        body = { op: 'view', table: body.table };
      }
      let r = await bgHandle(db, u.id, body);
      // 사람이 다 떠나고 컴퓨터만 남으면 테이블 비우기
      if (body.op === 'leave' && this.db.bg[body.table]) { const row = this.db.bg[body.table]; if (row.lobby && row.lobby.players.length && row.lobby.players.every(p => p.id.startsWith('bot_')) && row.lobby.status !== 'play') { row.lobby.players = []; row.lobby.host = null; row.game = null; row.ver++; this._commit(); r = await bgHandle(db, u.id, { op: 'view', table: body.table }); } }
      this._bgBotLoop(); return { ...r, wallet: u.melchi };
    } catch (e) { return { ok: false, msg: e.message }; }
  }
  _bgBotLoop() {
    if (this._bgT) return; const db = this._bgDb();
    this._bgT = setInterval(async () => {
      let any = false;
      for (const [tid, row] of Object.entries(this.db.bg || {})) {
        const st = row.game; const L = row.lobby; if (!st || st.over || !L || L.status !== 'play') continue; any = true;
        for (const b of L.players.map(p => p.id).filter(x => x.startsWith('bot_'))) await bgHandle(db, b, { op: 'beat', table: tid }).catch(() => { });
        const now = Date.now(), turn = turnUid(st);
        try {
          if (st.game === 'bell') {
            const five = bellSums(st).includes(5);
            if (five) { st._seen = st._seen || now; if (now - st._seen > 1400 + Math.random() * 1600) { const bots = L.players.map(p => p.id).filter(x => x.startsWith('bot_') && st.alive[x]); if (bots.length) await bgHandle(db, bots[Math.floor(Math.random() * bots.length)], { op: 'act', table: tid, a: { t: 'bell' } }); } this.db.bg[tid].game._seen = st._seen; continue; }
            if (turn && turn.startsWith('bot_') && Math.random() < 0.55) await bgHandle(db, turn, { op: 'act', table: tid, a: { t: 'flip' } });
            continue;
          }
          if (!turn || !turn.startsWith('bot_') || Math.random() < 0.4) continue;
          let a;
          if (st.game === 'onecard') { const h = st.hands[turn], c = h.find(x => ocCanPlay(st, x)); if (c) { const cnt = {}; for (const x of h) if (ocSuit(x)) cnt[ocSuit(x)] = (cnt[ocSuit(x)] || 0) + 1; a = { t: 'play', card: c, suit: Object.entries(cnt).sort((p, q) => q[1] - p[1])[0]?.[0] || 'S' }; } else a = { t: 'draw' }; }
          else if (st.phase === 'gostop') a = { t: Math.random() < 0.7 ? 'stop' : 'go' };
          else { const h = st.hands[turn], months = new Set(st.floor.map(hwMonth)); a = { t: 'play', card: h.find(c => months.has(hwMonth(c))) ?? h[0] }; }
          await bgHandle(db, turn, { op: 'act', table: tid, a });
        } catch (e) { }
      }
      if (!any) { clearInterval(this._bgT); this._bgT = null; }
    }, 700);
  }
  async adminLetters() { const u = this._need(); if (u.role !== 'admin') return { ok: false, msg: '관리자만' }; return { ok: true, letters: (this.db.letters || []).slice().reverse().map(l => ({ id: l.id, body: l.body, at: l.at, nick: this.db.users[l.uid]?.nick || '(탈퇴한 친구)', login: l.uid, kind: this.db.users[l.uid]?.equip?.char || 'yellow' })) }; }
  async adminDeleteLetter(id) { const u = this._need(); if (u.role !== 'admin') return { ok: false, msg: '관리자만' }; this.db.letters = (this.db.letters || []).filter(l => l.id !== id); this._commit(); return { ok: true }; }
  async donateTry() { const u = this._need(); for (const a of Object.values(this.db.users)) if (a.role === 'admin') this._notify(a.id, 'donate', u.id, {}); this._commit(); return { ok: true }; }
  listenNotifs(cb) { this._notifCbs = [...(this._notifCbs || []), cb]; return () => { this._notifCbs = (this._notifCbs || []).filter(f => f !== cb); }; }

  /* ----- 실시간 (체험 모드: 같은 방의 친구들은 컴퓨터가 움직임) ----- */
  channel(room) { const c = new DemoChannel(this, room); this._chans = (this._chans || []).filter(x => x.timer !== 'stopped'); this._chans.push(c); return c; }
  /* ----- 친구 초대 · 접속 알림 (체험: 민지·서준이 접속 중) ----- */
  async onlineFriends() { const { friends } = await this.friends(); return friends.filter(f => ['minji', 'seojun'].includes(f.id)).map(f => f.id); }
  // where: { kind: 'street', host } 또는 { kind: 'room', roomId, title }
  async invite(uid, where) {
    if (!this._isFriend(this.uid, uid)) return { ok: false, msg: '친구에게만 초대를 보낼 수 있어' };
    if (where.kind === 'room') { const r = this.db.rooms.find(x => x.id === where.roomId); if (!r) return { ok: false, msg: '방이 없어' }; r.invites = [...new Set([...(r.invites || []), uid])]; this._commit(); }
    this._notify(uid, 'invite', this.uid, { ...where }); this._commit();
    const online = (await this.onlineFriends()).includes(uid);
    if (online) setTimeout(() => {   // 체험: 친구가 알림을 받고 2초 뒤 들어옴
      if (where.kind === 'room') { const r = this.db.rooms.find(x => x.id === where.roomId); if (r && !r.members.includes(uid) && r.members.length < r.max) { r.members.push(uid); this._commit(); } }
      for (const c of this._chans || []) c.addBot(uid, where);
    }, 2200);
    return { ok: true, online };
  }
  listenInvites(cb) {   // 체험: 접속하고 조금 지나면 민지가 상점가로 한 번 초대함
    if (this._inviteTimer || sessionStorage.getItem('yaong_demo_invited')) return () => {};
    this._inviteTimer = setTimeout(() => { sessionStorage.setItem('yaong_demo_invited', '1'); const u = this.db.users.minji; if (u && this.uid && this._isFriend(this.uid, 'minji')) cb({ from: 'minji', nick: u.nick, kind: 'street', host: 'minji' }); }, 45000);
    return () => clearTimeout(this._inviteTimer);
  }
}

// 체험 모드 방 채널: 방에 있는 친구들(봇)이 공부하고, 가끔 일어나 돌아다니고, 이모지를 보냄
class DemoChannel {
  constructor(be, room) {
    this.be = be; this.room = room; this.handlers = {}; this.timer = null;
    this.peers = room.members.filter(m => m !== be.uid && be.db.users[m]).map(uid => {
      const u = be.db.users[uid];
      return { map: 'town', x: (Math.random() - 0.5) * 4, z: 10 + Math.random() * 2, uid, nick: u.nick, kind: u.equip.char || 'yellow', acc: u.equip.acc || [], seat: be.db.seats[uid], state: 'study', msg: ({ minji: '수학 30문제 끝낼 때까지 집중!', seojun: '오늘 영어 단어 100개', harin: '모고 오답노트 중', doyun: '' })[uid] ?? '', bot: true };
    });
  }
  on(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); return this; }
  emit(ev, data) { (this.handlers[ev] || []).forEach(f => f(data)); }
  start() {
    this.emit('peers', this.peers);
    this.timer = setInterval(() => {
      if (!this.peers.length) return;
      const p = pick(this.peers); const r = Math.random();
      if (r < 0.25) this.emit('emoji', { uid: p.uid, emoji: pick(['e_thumb', 'e_clap', 'e_study', 'e_love', 'e_coffee', 'e_fight']) });
      else if (r < 0.37) { p.state = p.state === 'study' ? 'walk' : 'study'; this.emit('state', { uid: p.uid, state: p.state }); }
      else if (r < 0.42) this.emit('state', { uid: p.uid, state: 'jump' });
    }, 6000);
  }
  send(type, data) { /* 체험 모드에선 내 동작을 보낼 상대가 없음 */ }
  stop() { clearInterval(this.timer); this.timer = 'stopped'; }
  addBot(uid, where) {
    if (this.timer === 'stopped' || this.peers.some(p => p.uid === uid)) return;
    if (where.kind === 'street' ? this.room.id !== 'street_' + where.host : this.room.id !== where.roomId) return;
    const u = this.be.db.users[uid]; if (!u) return;
    const p = { uid, nick: u.nick, kind: u.equip.char || 'yellow', acc: u.equip.acc || [], seat: this.be.db.seats[uid], state: where.kind === 'room' ? 'study' : 'free', map: 'town', x: (Math.random() - 0.5) * 3, z: 13, msg: '초대받아서 왔어!', bot: true };
    this.peers.push(p); this.emit('peers', this.peers);
  }
}

/* ================= 선택 ================= */
let _api = null;
export async function getApi() {
  if (_api) return _api;
  if (CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY && !new URLSearchParams(location.search).has('demo')) {
    const { SupabaseBackend } = await import('./supabase-backend.js');
    _api = new SupabaseBackend(CONFIG);
    await _api.init();
  } else {
    _api = new DemoBackend();
    // 테스트 전용: ?mp=ws://... 이면 여러 브라우저가 진짜처럼 실시간으로 이어짐 (실제 사이트엔 영향 없음)
    const mp = new URLSearchParams(location.search).get('mp');
    if (mp) { _api.mpMode = true; const [{ SupabaseChannel }, { mockSb, roomOp }] = await Promise.all([import('./rtchannel.js'), import('./mprelay.js')]); const sb = mockSb(mp), be = _api; _api.channel = room => new SupabaseChannel({ me: () => be.me(), sb }, room);
      // 'mp'로 시작하는 공부방은 모든 브라우저가 같은 방 정보를 씀 (실제 서버처럼 방장·인원 공유)
      const shared = id => String(id || '').startsWith('mp'), view = r => r && { ...r, code: undefined, hostNick: be.db.users[r.host]?.nick || r.host, memberCount: r.members.length };
      const O = { getRoom: be.getRoom.bind(be), joinRoom: be.joinRoom.bind(be), leaveRoom: be.leaveRoom.bind(be), roomBeat: be.roomBeat.bind(be), listRooms: be.listRooms.bind(be) };
      be.mpInit = () => roomOp(mp, { rop: 'init', rooms: be.db.rooms.filter(r => shared(r.id)) });
      be.getRoom = async id => shared(id) ? view((await roomOp(mp, { rop: 'get', room: id })).room) : O.getRoom(id);
      be.joinRoom = async (id, code) => { if (!shared(id)) return O.joinRoom(id, code); const r = (await roomOp(mp, { rop: 'join', room: id, me: be.uid })).room; return r ? { ok: true, room: view(r) } : { ok: false, msg: '방이 닫혔어' }; };
      be.leaveRoom = async (id, o = {}) => shared(id) ? roomOp(mp, { rop: 'leave', room: id, me: be.uid, newHost: o.newHost, note: o.note }) : O.leaveRoom(id, o);
      be.roomBeat = async id => { if (!shared(id)) return O.roomBeat(id); const r = await roomOp(mp, { rop: 'beat', room: id, me: be.uid }); return r.gone ? { gone: true } : view(r.room); };
      be.listRooms = async q => { const mine = (await O.listRooms(q)).filter(r => !shared(r.id)); const all = (await roomOp(mp, { rop: 'list' })).rooms.map(view); return [...all, ...mine]; };
    }
  }
  return _api;
}
