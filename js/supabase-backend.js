// Supabase 연결 (config.js 에 주소·키를 넣으면 사용)
// 멸치·황금멸치·뽑기·공부시간은 전부 서버 함수(RPC)로만 바뀜 — supabase/schema.sql 참고
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { LINES } from './data.js';

const pick = a => a[Math.floor(Math.random() * a.length)];
const errMsg = e => (e?.message || String(e)).replace(/^.*?:\s*/, '');

export class SupabaseBackend {
  constructor(cfg) { this.mode = 'supabase'; this.cfg = cfg; this.sb = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { persistSession: true } }); this.prof = null; }
  async init() { const { data } = await this.sb.auth.getSession(); this.authUid = data.session?.user?.id || null; }
  email(id) { return `${id}@${this.cfg.LOGIN_EMAIL_DOMAIN || 'yaong.local'}`; }
  async rpc(fn, args = {}) { const { data, error } = await this.sb.rpc(fn, args); if (error) throw new Error(errMsg(error)); return data; }
  async safe(fn) { try { return { ok: true, ...(await fn() || {}) }; } catch (e) { return { ok: false, msg: errMsg(e) }; } }
  async _map(p) {
    if (!p) return null;
    let homePhoto = null;
    if (p.home_photo && p.id === this.authUid) { const { data } = await this.sb.storage.from('home-photos').createSignedUrl(p.home_photo, 3600); homePhoto = data?.signedUrl || null; }
    let photo = null;
    if (p.photo) { const { data } = await this.sb.storage.from('profile-photos').createSignedUrl(p.photo.split('?')[0], 3600); photo = data?.signedUrl || null; }
    return { id: p.login, uid: p.id, photo, nick: p.nick, role: p.role, approved: p.approved, melchi: p.melchi, gold: p.gold, remainder: p.remainder, starter: p.starter,
      equip: p.equip || { char: null, acc: [], pfp: null }, goals: p.goals, settings: p.settings, seat: p.seat, homePhoto, lastSeen: p.last_seen };
  }
  async _profile(col, val) { const { data } = await this.sb.from('profiles').select('*').eq(col, val).maybeSingle(); return data; }

  /* ----- 계정 ----- */
  async signUp({ id, pw, pw2, nick, email, message }) {
    id = (id || '').trim().toLowerCase(); email = (email || '').trim(); message = (message || '').trim();
    if (!/^[a-z0-9_]{3,16}$/.test(id)) return { ok: false, msg: '아이디는 영어 소문자·숫자·_ 3~16자로 해줘' };
    if ((pw || '').length < 6) return { ok: false, msg: '비밀번호는 6자 이상!' };
    if (!nick || nick.length > 10) return { ok: false, msg: '닉네임은 1~10자로 해줘' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, msg: '이메일 주소를 확인해줘' };
    if (pw2 !== undefined && pw !== pw2) return { ok: false, msg: '비밀번호 두 개가 서로 달라' };
    if (!message || message.length > 30) return { ok: false, msg: '관리자에게 한마디를 1~30자로 적어줘' };
    // 로그인은 아이디로 하고, 실제 이메일·한마디는 관리자만 볼 수 있는 가입 신청서에 저장
    const { error } = await this.sb.auth.signUp({ email: this.email(id), password: pw, options: { data: { nick, contact_email: email, message } } });
    if (error) return { ok: false, msg: /registered|exists/i.test(error.message) ? '이미 있는 아이디야' : errMsg(error) };
    await this.sb.auth.signOut();
    return { ok: true, msg: '가입 신청 완료! 관리자가 승인하면 로그인할 수 있어' };
  }
  async signIn({ id, pw }) {
    const { data, error } = await this.sb.auth.signInWithPassword({ email: this.email((id || '').trim().toLowerCase()), password: pw });
    if (error) return { ok: false, msg: '아이디나 비밀번호가 달라' };
    this.authUid = data.user.id;
    const p = await this._profile('id', this.authUid);
    if (!p?.approved) { await this.sb.auth.signOut(); this.authUid = null; return { ok: false, msg: '아직 관리자 승인 대기 중이야 ⏳' }; }
    const prev = await this.rpc('touch_seen').catch(() => null);
    return { ok: true, user: await this._map(p), prevSeen: prev ? new Date(prev).getTime() : null };
  }
  async signOut() { await this.sb.auth.signOut(); this.authUid = null; }
  async session() { if (!this.authUid) return null; const p = await this._profile('id', this.authUid); return p?.approved ? this._map(p) : null; }
  async me() { const m = await this.session(); if (!m) throw new Error('로그인이 필요해요'); return m; }
  async user(login) { return this._map(await this._profile('login', login)); }
  async chooseStarter(kind) { return this.safe(() => this.rpc('choose_starter', { p_kind: kind })); }
  async updateProfile({ nick, pfp }) { return this.safe(() => this.rpc('update_profile', { p_nick: nick ?? null, p_pfp: pfp ?? null, set_pfp: pfp !== undefined })); }
  async equip({ char, acc }) { return this.safe(() => this.rpc('equip', { p_char: char ?? null, p_acc: acc ?? null })); }
  async setGoals(g) { return this.safe(() => this.rpc('set_goals', { p_goals: g })); }
  async setSettings(s) { return this.safe(() => this.rpc('set_settings', { p_settings: s })); }
  async setHomePhoto(dataUrl) {
    return this.safe(async () => {
      const path = `${this.authUid}/home.jpg`;
      if (!dataUrl) { await this.sb.storage.from('home-photos').remove([path]); return this.rpc('set_home_photo', { p_path: null }); }
      const blob = await (await fetch(dataUrl)).blob();
      const { error } = await this.sb.storage.from('home-photos').upload(path, blob, { upsert: true, contentType: 'image/jpeg' });
      if (error) throw error;
      return this.rpc('set_home_photo', { p_path: path });
    });
  }
  async inventory() {
    const { data } = await this.sb.from('inventory').select('item_id, created_at').eq('user_id', this.authUid);
    const m = {}; for (const x of data || []) { if (!m[x.item_id]) m[x.item_id] = { item: x.item_id, count: 1, at: x.created_at }; }
    return Object.values(m);
  }

  /* ----- 가챠 ----- */
  async shopPull(machineId, count = 1) { return this.safe(async () => { const r = await this.rpc('shop_pull', { p_machine: machineId, p_count: count }); return { results: r.results, melchi: r.melchi, gold: r.gold, complete: r.complete }; }); }
  async completedMachines() { try { return await this.rpc('completed_machines'); } catch (e) { return []; } }
  async shopBuy(itemId) { return this.safe(async () => { const r = await this.rpc('shop_buy', { p_item: itemId }); return { melchi: r.melchi, gold: r.gold, complete: r.complete }; }); }
  async changeCat(kind) { return this.safe(async () => { const r = await this.rpc('change_cat', { p_kind: kind }); return { gold: r.gold }; }); }
  // 프로필 사진: Storage 'profile-photos/<내 uuid>/photo.jpg' (EXIF 지운 jpg) → 경로만 저장
  async setPhoto(dataUrl) { return this.safe(async () => {
    if (!dataUrl) { await this.rpc('set_photo', { p_path: null }); return; }
    const blob = await (await fetch(dataUrl)).blob(); const path = `${this.authUid}/photo.jpg`;
    const { error } = await this.sb.storage.from('profile-photos').upload(path, blob, { upsert: true, contentType: 'image/jpeg' }); if (error) throw error;
    await this.rpc('set_photo', { p_path: path + '?v=' + Date.now() }); }); }
  async pull(machineId, count = 1) { return this.safe(async () => { const r = await this.rpc('gacha_pull', { p_machine: machineId, p_count: count }); return { results: r.results, melchi: r.melchi, gold: r.gold }; }); }
  async claimHomeGift() { return this.safe(async () => ({ reward: await this.rpc('claim_home_gift') })); }
  async homeEvent(prevSeen) {
    const reward = await this.rpc('home_event').catch(() => null); const st = await this.stats().catch(() => ({ week: 0 }));
    let kind = 'welcome'; const hr = new Date().getHours();
    if (prevSeen && Date.now() - prevSeen > 3 * 86400000) kind = 'longAbsence';
    else if (st.week < 3 * 3600) kind = 'lowStudy'; else if (st.week > 12 * 3600) kind = 'good';
    else if (hr >= 23 || hr < 4) kind = 'night'; else if (hr >= 5 && hr < 9) kind = 'morning';
    return { line: pick(LINES[kind]), kind, reward };
  }

  /* ----- 공부 ----- */
  async startStudy({ roomType, roomId, pomodoro }) { return this.safe(async () => ({ session: await this.rpc('study_start', { p_room_type: roomType, p_room: roomId && roomId !== 'studycafe' ? roomId : null, p_pomodoro: pomodoro || null }) })); }
  async heartbeat(sid, { studying = true } = {}) { return this.safe(() => this.rpc('study_heartbeat', { p_session: sid, p_studying: studying })); }
  async pauseStudy(sid, paused) { return this.safe(() => this.rpc('study_pause', { p_session: sid, p_paused: paused })); }
  async endStudy(sid) { return this.safe(() => this.rpc('study_end', { p_session: sid })); }
  async orderDrink(sid, size, menu) { return this.safe(async () => ({ drink: { size, menu }, ...(await this.rpc('order_drink', { p_session: sid, p_size: size, p_menu: menu })) })); }
  async stats(login = null) { return this.rpc('study_stats', { p_login: login }); }
  async friendStats(login) { return this.rpc('study_stats', { p_login: login }).catch(() => null); }

  /* ----- 친구 ----- */
  async searchUser(q) { const r = await this.rpc('search_users', { q }); return r || []; }
  async friends() {
    const { data } = await this.sb.from('friendships').select('*');
    const ids = [...new Set((data || []).flatMap(f => [f.from_id, f.to_id]))];
    const { data: ps } = ids.length ? await this.sb.from('profiles').select('*').in('id', ids) : { data: [] };
    const byId = Object.fromEntries(await Promise.all((ps || []).map(async p => [p.id, await this._map(p)])));
    const me = this.authUid, out = { friends: [], received: [], sent: [] };
    for (const f of data || []) {
      const other = byId[f.from_id === me ? f.to_id : f.from_id]; if (!other) continue;
      if (f.status === 'accepted') out.friends.push({ ...other, fid: f.id });
      else if (f.to_id === me) out.received.push({ ...other, fid: f.id }); else out.sent.push({ ...other, fid: f.id });
    }
    return out;
  }
  async sendFriend(login) { return this.safe(() => this.rpc('send_friend', { to_login: login })); }
  async respondFriend(fid, accept) { return this.safe(() => this.rpc('respond_friend', { fid, accept })); }
  async cancelFriend(fid) { return this.safe(() => this.rpc('cancel_friend', { fid })); }

  /* ----- 공부방 ----- */
  async listRooms(q = '') { return (await this.rpc('list_rooms', { q })) || []; }
  async createRoom({ type, visibility, max, title }) { return this.safe(async () => ({ room: await this.rpc('create_room', { p_type: type, p_visibility: visibility, p_max: max, p_title: title || null }) })); }
  async getRoom(id) { return this.rpc('get_room', { p_room: id }).catch(() => null); }
  async joinRoom(id, code) { return this.safe(async () => ({ room: await this.rpc('join_room', { p_room: id, p_code: code ?? null }) })); }
  async updateRoom(id, patch) { return this.safe(async () => ({ room: await this.rpc('update_room', { p_room: id, p_visibility: patch.visibility ?? null, p_max: patch.max ?? null, p_track: patch.track ?? null, set_track: 'track' in patch, p_title: 'title' in patch ? (patch.title || '') : null }) })); }
  async leaveRoom(id, { newHost, note } = {}) { return this.safe(() => this.rpc('leave_room', { p_room: id, new_host_login: newHost ?? null, p_note: note ?? '' })); }
  async mySeat() { return (await this.me()).seat; }

  /* ----- 관리자 ----- */
  async signupRequests() { const { data } = await this.sb.from('signup_requests').select('*').eq('status', 'pending').order('created_at'); return (data || []).map(r => ({ id: r.id, uid: r.login, nick: r.nick, email: r.email || '', message: r.message || '', at: r.created_at })); }
  async approve(id) { return this.safe(() => this.rpc('admin_approve', { req: id })); }
  async reject(id) { return this.safe(async () => { await this.rpc('admin_reject', { req: id }); await this.sb.functions.invoke('admin-users', { body: { action: 'delete-rejected', request: id } }); }); }
  async users() { const { data } = await this.sb.from('profiles').select('*').eq('approved', true).order('created_at'); return Promise.all((data || []).map(p => this._map(p))); }
  async gift(login, { melchi = 0, gold = 0, item = null, note = '' }) { return this.safe(() => this.rpc('admin_gift', { to_login: login, p_melchi: melchi, p_gold: gold, p_item: item, p_note: note })); }
  async giftLogs() {
    const { data } = await this.sb.from('gift_logs').select('*').order('created_at', { ascending: false }).limit(30);
    const { data: ps } = await this.sb.from('profiles').select('id, login'); const lg = Object.fromEntries((ps || []).map(p => [p.id, p.login]));
    return (data || []).map(l => ({ to: lg[l.to_id], melchi: l.melchi, gold: l.gold, item: l.item_id, note: l.note, at: l.created_at }));
  }
  async resetPassword(login, pw) { return this.safe(async () => { const { error } = await this.sb.functions.invoke('admin-users', { body: { action: 'reset-password', login, password: pw } }); if (error) throw error; }); }
  async setSeat(login, seat) { return this.safe(async () => ({ swapped: (await this.rpc('admin_set_seat', { to_login: login, p_seat: seat }))?.swapped || null })); }

  /* ----- 실시간 ----- */
  channel(room) { return new SupabaseChannel(this, room); }
  /* ----- 알림 (최근 20개) ----- */
  async notifications() { const d = await this.rpc('my_notifications'); return (d || []).map(n => ({ ...n, at: +n.at })); }
  async unreadNotifs() { const l = await this.notifications().catch(() => []); return l.filter(n => !n.read || (n.kind === 'gift' && !n.claimed)).length; }
  async readNotifs() { return this.safe(() => this.rpc('read_notifications')); }
  async claimGift(nid) { return this.safe(() => this.rpc('claim_gift', { p_nid: nid })); }
  async savePush({ endpoint, p256dh, auth }) { return this.safe(() => this.rpc('save_push_sub', { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth })); }
  async deletePush(endpoint) { return this.safe(() => this.rpc('delete_push_sub', { p_endpoint: endpoint })); }
  async sendFeedback(text) { return this.safe(() => this.rpc('send_feedback', { p_text: text })); }
  async donateTry() { return this.safe(() => this.rpc('donate_try')); }
  async adminNotice(text) { return this.safe(() => this.rpc('admin_notice', { p_text: text })); }
  async seatMap() { return (await this.rpc('seat_map')) || {}; }
  listenNotifs(cb) {   // notifications 테이블에 새 줄이 생기면 바로 알려 줌 (Realtime)
    let ch; this.me().then(me => { ch = this.sb.channel('notif:' + me.uid).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + me.uid }, async () => { const l = await this.notifications(); if (l[0]) cb(l[0]); }).subscribe(); });
    return () => { if (ch) this.sb.removeChannel(ch); };
  }
  /* ----- 접속 중 · 친구 초대 알림 (lobby 채널: Presence 로 누가 접속했는지, Broadcast 로 초대 알림) ----- */
  async _lobby() {
    if (this.lobby) return this.lobby;
    const me = await this.me(); this.online = new Set(); this.inviteCbs = [];
    const ch = this.sb.channel('lobby', { config: { presence: { key: me.uid } } });
    ch.on('presence', { event: 'sync' }, () => { this.online = new Set(Object.keys(ch.presenceState())); });
    ch.on('broadcast', { event: 'invite' }, ({ payload }) => { if (payload.to === me.uid) this.inviteCbs.forEach(f => f(payload)); });
    await new Promise(res => ch.subscribe(async s => { if (s === 'SUBSCRIBED') { await ch.track({ at: Date.now() }); res(); } }));
    return (this.lobby = ch);
  }
  async onlineFriends() { await this._lobby(); const { friends } = await this.friends(); return friends.filter(f => this.online.has(f.uid)).map(f => f.id); }
  async invite(login, where) { return this.safe(async () => {
    const r = await this.rpc('invite_friend', { to_login: login, p_room: where.kind === 'room' && where.roomId !== 'studycafe' ? where.roomId : null, p_where: where });   // 친구 확인 + 방 초대 명단
    const ch = await this._lobby(); const me = await this.me(); const online = this.online.has(r.to);
    if (online) await ch.send({ type: 'broadcast', event: 'invite', payload: { to: r.to, from: me.id, nick: me.nick, ...where } });
    return { online }; }); }
  listenInvites(cb) { this._lobby().then(() => this.inviteCbs.push(cb)); return () => { this.inviteCbs = (this.inviteCbs || []).filter(f => f !== cb); }; }
}

// 같은 방 사람들: Presence(누가 있는지·상태) + Broadcast(이모지·움직임·곡)
class SupabaseChannel {
  constructor(be, room) { this.be = be; this.room = room; this.handlers = {}; this.me = null; this.lastMove = 0; }
  on(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); return this; }
  emit(ev, d) { (this.handlers[ev] || []).forEach(f => f(d)); }
  async start() {
    const me = await this.be.me(); this.me = me;
    this.state = { uid: me.id, nick: me.nick, kind: me.equip.char || 'yellow', acc: me.equip.acc || [], seat: me.seat, state: 'free', seatId: null, msg: '', map: 'town', x: 0, z: 13 };
    const ch = this.ch = this.be.sb.channel('room:' + this.room.id, { config: { presence: { key: me.id }, broadcast: { self: false } } });
    ch.on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState(); const peers = [];
      for (const [k, arr] of Object.entries(st)) if (k !== me.id && arr[0]) peers.push({ ...arr[0], state: arr[0].state === 'studying' ? 'study' : arr[0].state });
      this.emit('peers', peers);
    });
    ch.on('presence', { event: 'leave' }, ({ key }) => this.emit('leave', { uid: key }));
    for (const ev of ['emoji', 'state', 'chat', 'track', 'move', 'sit']) ch.on('broadcast', { event: ev }, ({ payload }) => this.emit(ev, payload));
    ch.subscribe(async s => { if (s === 'SUBSCRIBED') await ch.track(this.state); });
  }
  send(type, data) {
    if (!this.ch) return;
    if (type === 'presence') { Object.assign(this.state, data); this.ch.track(this.state); return; }
    if (type === 'move') { const t = Date.now(); if (t - this.lastMove < 350) return; this.lastMove = t; } // 초당 최대 ~3회 (무료 플랜 실시간 한도 아끼기)
    if (type === 'chat') { this.state.msg = data.msg; this.ch.track(this.state); }
    this.ch.send({ type: 'broadcast', event: type, payload: { uid: this.me.id, ...data } });
  }
  stop() { if (this.ch) this.be.sb.removeChannel(this.ch); }
}
