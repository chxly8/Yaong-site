// 테스트 전용: 여러 명 동시 접속 시험용 가짜 Supabase Realtime (주소에 ?mp=ws://... 가 있을 때만 사용)
let ws = null, ready = null; const chans = new Map();
function connect(url) {
  if (ready) return ready;
  ready = new Promise(res => { ws = new WebSocket(url); ws.onopen = () => res(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.op === 'room') return onRoomReply(m); const c = chans.get(m.topic); c && c._msg(m); }; });
  return ready;
}
class MockChannel {
  constructor(url, name) { this.url = url; this.topic = name; this.h = []; this.state = {}; this.subCb = null; this.closed = false; }
  on(type, filter, cb) { this.h.push({ type, ev: filter.event, cb }); return this; }
  _fire(type, ev, arg) { for (const x of this.h) if (x.type === type && x.ev === ev) x.cb(arg); }
  _msg(m) {
    if (this.closed) return;
    if (m.op === 'joined') { this.subCb && this.subCb('SUBSCRIBED'); }
    else if (m.op === 'state') {
      const prev = this.state; this.state = m.state;
      for (const k of Object.keys(m.state)) if (!prev[k]) this._fire('presence', 'join', { key: k, newPresences: m.state[k] });
      for (const k of Object.keys(prev)) if (!m.state[k]) this._fire('presence', 'leave', { key: k, leftPresences: prev[k] });
      this._fire('presence', 'sync');
    } else if (m.op === 'bc') this._fire('broadcast', m.event, { payload: m.payload });
  }
  _send(o) { if (!this.closed && ws && ws.readyState === 1) ws.send(JSON.stringify({ topic: this.topic, ...o })); }
  subscribe(cb) { this.subCb = cb; chans.set(this.topic, this); connect(this.url).then(() => this._send({ op: 'join' })); return this; }
  presenceState() { return this.state; }
  async track(meta) { this.key = this.key || meta.uid; this._send({ op: 'track', key: this.key, meta }); return 'ok'; }
  async untrack() { if (this.key) this._send({ op: 'untrack', key: this.key }); return 'ok'; }
  async send(o) { if (o.type === 'broadcast') this._send({ op: 'bc', event: o.event, payload: o.payload }); return 'ok'; }
  _close() { this._send({ op: 'leave' }); this.closed = true; if (chans.get(this.topic) === this) chans.delete(this.topic); }
}
export function mockSb(url) { return { channel: (name, opts) => { const c = new MockChannel(url, name); c.key = opts && opts.config && opts.config.presence && opts.config.presence.key; return c; }, removeChannel: c => c._close() }; }
// 테스트 전용: 여러 브라우저가 같은 '공부방 목록'을 공유 (실제 서버의 방 정보 역할)
let rq = 0; const waits = new Map();
export async function roomOp(url, msg) {
  await connect(url); const rid = ++rq;
  return new Promise(res => { waits.set(rid, res); ws.send(JSON.stringify({ op: 'room', rid, ...msg })); });
}
export function onRoomReply(m) { const f = waits.get(m.rid); if (f) { waits.delete(m.rid); f(m.res); } }
