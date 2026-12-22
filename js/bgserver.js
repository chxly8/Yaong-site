// 보드게임 테이블 서버 로직 — Supabase Edge Function('boardgame')과 체험 모드가 함께 씀
// db 인터페이스: load(table) → {lobby, game, ver}
//                save(table, {lobby, game}, ver, money{take:{ids,bet}, pay:{uid:n}, log}) → true/false(누가 먼저 바꿈) — 모자라면 Error
//                profile(uid) → {id, nick, kind, approved}
//                tables() → [{id, lobby, game}] (다른 테이블에 앉아 있는지 확인용)
import { BG_GAMES, BG_BET, josa, newGame, act, forfeit, tick, payout, view } from './bgrules.js';

export const BG_TABLES = [
  { id: 'b1', cap: 2 }, { id: 'b2', cap: 2 },
  { id: 'b3', cap: 4 }, { id: 'b4', cap: 4 }, { id: 'b5', cap: 4 }, { id: 'b6', cap: 4 },
];
const capOf = id => (BG_TABLES.find(t => t.id === id) || {}).cap || 0;
const emptyLobby = id => ({ id, cap: capOf(id), host: null, game: 'onecard', bet: 3, players: [], status: 'lobby', beats: {}, last: null });

export async function bgHandle(db, uid, body, now = Date.now()) {
  const op = body.op, tid = body.table;
  if (op === 'list') {   // 모든 테이블 요약 (맵에 표지판 띄우기용)
    const all = await db.tables();
    return { ok: true, tables: BG_TABLES.map(t => { const r = all.find(x => x.id === t.id); const L = (r && r.lobby) || emptyLobby(t.id); return { id: t.id, cap: t.cap, game: L.game, bet: L.bet, status: L.status, n: L.players.length, players: L.players.map(p => p.nick) }; }) };
  }
  if (!capOf(tid)) throw new Error('없는 테이블이야');
  for (let tries = 0; tries < 4; tries++) {
    const row = await db.load(tid) || { lobby: null, game: null, ver: 0 };
    const L = row.lobby || emptyLobby(tid); let st = row.game || null; let changed = false;
    const money = { take: null, pay: {}, log: null };   // 멸치 걸기·지급은 테이블 저장과 한 번에(같은 트랜잭션) → 두 번 주거나 빠지는 일 없음
    const me = L.players.find(p => p.id === uid);
    const settle = async () => {   // 게임이 끝났으면 멸치 정산
      if (!st || !st.over || L.status !== 'play') return;
      const pay = payout(st, L.bet);
      for (const [u, n] of Object.entries(pay)) if (n > 0) money.pay[u] = (money.pay[u] || 0) + n;
      L.status = 'lobby'; L.last = { game: st.game, winner: st.winner, draw: st.draw, why: st.why, pay, bet: L.bet, at: now, nicks: Object.fromEntries(L.players.concat(L.gone || []).map(p => [p.id, p.nick])) };
      L.gone = []; L.players = L.players.filter(p => !p.leaving); L.players.forEach(p => delete p.leaving);
      if (!L.players.find(p => p.id === L.host)) L.host = L.players[0]?.id || null;
      money.log = { table: tid, game: st.game, bet: L.bet, players: st.players, winner: st.winner, pay };
    };
    // 시간 확인 (누가 보든 매번)
    if (st && L.status === 'play' && !st.over) { if (tick(st, now, L.beats || {})) changed = true; }
    if (st && st.over && L.status === 'play') { await settle(); changed = true; }

    if (op === 'view' || op === 'beat') {
      if (op === 'beat' && me) { L.beats = { ...(L.beats || {}), [uid]: now }; changed = true; }
    } else if (op === 'join') {
      const p = await db.profile(uid); if (!p || !p.approved) throw new Error('승인된 계정만 앉을 수 있어');
      if (!me) {
        if (L.status === 'play') throw new Error('지금 게임 중인 테이블이야. 구경만 할 수 있어');
        if (L.players.length >= L.cap) throw new Error('자리가 다 찼어');
        for (const t of await db.tables()) if (t.id !== tid && t.lobby && t.lobby.players.some(x => x.id === uid && !x.leaving)) {
          if (t.lobby.status === 'play') throw new Error('다른 테이블에서 게임 중이야');
          await bgHandle(db, uid, { op: 'leave', table: t.id }, now);
        }
        let seat = body.seat != null ? Math.floor(+body.seat) : [...Array(L.cap).keys()].find(i => !L.players.some(x => x.seat === i));
        if (!(seat >= 0 && seat < L.cap)) seat = [...Array(L.cap).keys()].find(i => !L.players.some(x => x.seat === i));
        if (L.players.some(x => x.seat === seat)) throw new Error('누가 앉아 있는 의자야');
        L.players.push({ id: uid, nick: p.nick, kind: p.kind || 'yellow', seat }); if (!L.host) L.host = uid; changed = true;
      } else if (body.seat != null && me.seat !== +body.seat && L.status !== 'play' && !L.players.some(x => x.seat === +body.seat)) { me.seat = +body.seat; changed = true; }
    } else if (op === 'leave') {
      if (me) {
        if (L.status === 'play' && st && !st.over) {
          forfeit(st, uid, now, '나가서'); me.leaving = true; L.gone = (L.gone || []).concat([{ id: uid, nick: me.nick }]);
          if (st.over) await settle();
        } else { L.players = L.players.filter(x => x.id !== uid); if (L.host === uid) L.host = L.players[0]?.id || null; if (!L.players.length) { st = null; L.last = null; } }
        changed = true;
      }
    } else if (op === 'config') {
      if (!me) throw new Error('테이블에 앉아야 해'); if (L.host !== uid) throw new Error('게임은 방장(먼저 앉은 사람)이 골라'); if (L.status === 'play') throw new Error('게임 중엔 못 바꿔');
      if (body.game) { if (!BG_GAMES[body.game]) throw new Error('없는 게임이야'); L.game = body.game; }
      if (body.bet != null) { const b = Math.round(+body.bet); if (!(b >= BG_BET[0] && b <= BG_BET[1])) throw new Error(`멸치는 ${BG_BET[0]}~${BG_BET[1]}마리까지 걸 수 있어`); L.bet = b; }
      changed = true;
    } else if (op === 'start') {
      if (!me) throw new Error('테이블에 앉아야 해'); if (L.host !== uid) throw new Error('방장만 시작할 수 있어'); if (L.status === 'play') throw new Error('이미 게임 중이야');
      const G = BG_GAMES[L.game]; const n = L.players.length;
      if (n < G.min || n > G.max) throw new Error(`${G.name}${josa(G.name)} ${G.min === G.max ? G.min + '명' : G.min + '~' + G.max + '명'}이서 할 수 있어 (지금 ${n}명)`);
      money.take = { ids: L.players.map(p => p.id), bet: L.bet };   // 모자란 사람이 있으면 저장할 때 Error → 아무도 안 깎임
      st = newGame(L.game, L.players.map(p => p.id), now); L.status = 'play'; L.last = null; L.gone = [];
      L.beats = Object.fromEntries(L.players.map(p => [p.id, now])); changed = true;
    } else if (op === 'act') {
      if (!me || L.status !== 'play' || !st) throw new Error('게임 중이 아니야');
      act(st, uid, body.a || {}, now); L.beats = { ...(L.beats || {}), [uid]: now };
      if (st.over) await settle();
      changed = true;
    } else throw new Error('모르는 동작');

    if (changed) { const ok = await db.save(tid, { lobby: L, game: st }, row.ver, money); if (!ok) continue; }
    const v = st ? view(st, uid) : null;
    return { ok: true, lobby: publicLobby(L), view: v, me: uid };
  }
  throw new Error('동시에 너무 많이 눌렀어. 다시 해줘');
}
function publicLobby(L) { const { beats, ...rest } = L; return rest; }
