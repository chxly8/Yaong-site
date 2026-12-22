// 실시간 방 채널 (같은 방·상점가 친구들의 위치·상태 주고받기) — Supabase Realtime 위에서 동작
export class SupabaseChannel {
  constructor(be, room) { this.be = be; this.room = room; this.handlers = {}; this.me = null; this.lastMove = 0; this.known = new Set(); this.missing = new Map(); this.moveTimer = null; this.trackTimer = null; this.hideTimer = null; this.away = false; }
  on(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); return this; }
  emit(ev, d) { (this.handlers[ev] || []).forEach(f => f(d)); }
  async start() {
    const me = await this.be.me(); this.me = me;
    this.state = { uid: me.id, nick: me.nick, kind: me.equip.char || 'yellow', acc: me.equip.acc || [], seat: me.seat, state: 'free', seatId: null, msg: '', map: 'town', x: 0, z: 13 };
    const ch = this.ch = this.be.sb.channel('room:' + this.room.id, { config: { presence: { key: me.id }, broadcast: { self: false } } });
    ch.on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState(); const peers = []; const now = new Set();
      for (const [k, arr] of Object.entries(st)) if (k !== me.id && arr[0]) { now.add(k); peers.push({ ...arr[0], state: arr[0].state === 'studying' ? 'study' : arr[0].state }); }
      // 목록에서 4초 넘게 안 보이는 사람만 '나감' 처리 → 정보 갱신 순간 잠깐 빠졌다 들어오는 걸로 깜빡이지 않게
      const t = Date.now();
      for (const k of now) this.missing.delete(k);
      for (const k of this.known) if (!now.has(k) && !this.missing.has(k)) this.missing.set(k, t);
      for (const k of now) this.known.add(k);
      this.emit('peers', peers);
    });
    this.gone = setInterval(() => { const t = Date.now(); for (const [k, t0] of this.missing) if (t - t0 > 4000) { this.missing.delete(k); this.known.delete(k); this.emit('leave', { uid: k }); } }, 1000);
    this.lastSq = new Map();   // 위치 메시지가 늦게 도착해 순서가 뒤바뀌면 옛날 것은 버림
    for (const ev of ['emoji', 'state', 'chat', 'track', 'move', 'sit', 'bg', 'env', 'drink', 'order']) ch.on('broadcast', { event: ev }, ({ payload }) => {
      if (ev === 'move' && payload && payload.sq != null) { const k = payload.uid + '|' + (payload.sid || ''); if (payload.sq <= (this.lastSq.get(k) || 0)) return; this.lastSq.set(k, payload.sq); }
      this.emit(ev, payload); });
    ch.subscribe(async s => { if (s === 'SUBSCRIBED' && !this.away) await ch.track(this.state); });
    // 앱을 15초 넘게 내려두면 '자리 비움'으로 목록에서 빠지고, 돌아오면 다시 나타남
    this.onVis = () => {
      if (document.visibilityState === 'hidden') { clearTimeout(this.hideTimer); this.hideTimer = setTimeout(() => { if (document.visibilityState === 'hidden' && this.ch) { this.away = true; this.ch.untrack(); } }, 15000); }
      else { clearTimeout(this.hideTimer); if (this.away && this.ch) { this.away = false; this.ch.track(this.state); } }
    };
    document.addEventListener('visibilitychange', this.onVis);
  }
  _retrack(delay = 1200) { clearTimeout(this.trackTimer); this.trackTimer = setTimeout(() => { if (this.ch && !this.away) this.ch.track(this.state); }, delay); }
  send(type, data) {
    if (!this.ch) return;
    if (type === 'presence') { Object.assign(this.state, data); this._retrack(300); return; }
    if (type === 'move') {
      // 내 위치는 접속 정보에도 기록 → 늦게 들어온 친구도 진짜 위치에서 보임
      if (data.x != null) { this.state.x = data.x; this.state.z = data.z; this.state.moved = 1; } if (data.map) this.state.map = data.map; this._retrack(2500);
      const t = Date.now(); clearTimeout(this.moveTimer);
      // 초당 최대 ~3회 (무료 플랜 실시간 한도 아끼기) — 너무 빨라서 못 보낸 '마지막 위치'는 잠깐 뒤에 꼭 보냄 (멈춘 자리가 어긋나지 않게)
      if (t - this.lastMove < 350) { const d = { ...data }; this.moveTimer = setTimeout(() => this.send('move', d), 350 - (t - this.lastMove) + 10); return; }
      this.lastMove = t;
    }
    if (type === 'chat') { this.state.msg = data.msg; this._retrack(200); }
    if (type === 'move') { this.sq = (this.sq || 0) + 1; if (!this.sid) this.sid = Math.random().toString(36).slice(2, 8); data = { ...data, sq: this.sq, sid: this.sid }; }
    this.ch.send({ type: 'broadcast', event: type, payload: { uid: this.me.id, ...data } });
  }
  stop() { clearInterval(this.gone); clearTimeout(this.moveTimer); clearTimeout(this.trackTimer); clearTimeout(this.hideTimer); if (this.onVis) document.removeEventListener('visibilitychange', this.onVis); if (this.ch) { try { this.ch.untrack(); } catch (e) {} this.be.sb.removeChannel(this.ch); this.ch = null; } }
}
