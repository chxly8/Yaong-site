// 보드게임카페 규칙 (원카드 · 냥냥 종치기 · 맞고/고스톱)
// 이 파일 하나를 화면(체험 모드)과 서버(Supabase Edge Function 'boardgame')가 똑같이 씀 → 서버가 심판
// 모든 함수는 상태(st)를 직접 바꾸고, 잘못된 동작이면 Error('안내 문구')를 던짐

export const BG_GAMES = {
  onecard: { name: '원카드', min: 2, max: 4, icon: '🃏' },
  bell:    { name: '냥냥 종치기', min: 2, max: 4, icon: '🔔' },
  matgo:   { name: '맞고', min: 2, max: 2, icon: '🎴' },
  gostop:  { name: '고스톱', min: 3, max: 3, icon: '🎴' },
};
export const BG_BET = [3, 12];
export const TURN_MS = 30000;          // 30초 넘게 가만히 있으면 패배
export const ALIVE_MS = 20000;         // 이 시간 넘게 신호가 없으면 '연결 끊김' → 무승부
export const BELL_LIMIT_MS = 5 * 60000; // 종치기는 5분 지나면 카드 많은 사람이 1등

export const BG_RULES = {
  onecard: [
    '각자 7장씩 받고, 맨 위 카드와 <b>무늬나 숫자가 같은 카드</b>를 한 장씩 내.',
    '낼 카드가 없으면 [한 장 받기]. 먼저 손패를 다 털면 1등!',
    '<b>공격 카드</b>: 2(+2장) · A(+3장, ♠A는 +5장) · 흑백조커(+5장) · 컬러조커(+7장). 공격받으면 공격 카드로 막거나 쌓인 장수만큼 받아.',
    '<b>7</b>: 다음 무늬를 바꿔 · <b>J</b>: 다음 사람 건너뛰기 · <b>Q</b>: 순서 반대로 · <b>K</b>: 한 번 더.',
    '조커는 언제든 낼 수 있어. 손패가 20장이 되면 파산(탈락).',
  ],
  bell: [
    '각자 카드 더미를 받고, 차례대로 한 장씩 뒤집어 앞에 놓아.',
    '펼쳐진 맨 위 카드들 중 <b>같은 고양이가 딱 5마리</b>가 되면 제일 먼저 🔔 종을 친 사람이 펼쳐진 카드를 다 가져가!',
    '잘못 치면 다른 사람들에게 카드를 1장씩 줘. 카드가 다 떨어지면 탈락.',
    '마지막까지 남은 사람이 1등. 5분이 지나면 카드가 가장 많은 사람이 1등이야.',
  ],
  matgo: [
    '<b>2명</b>이서 해. 각자 10장, 바닥에 8장. 손패를 하나 내고 더미에서 한 장 뒤집어.',
    '<b>같은 달(그림)</b>끼리 짝이 맞으면 가져와. 바닥에 같은 달 3장이면 다 가져와.',
    '<b>뻑</b>(내 패와 뒤집은 패가 같은 달인데 바닥에 1장 있을 때 → 3장 다 바닥에), <b>쪽</b>·<b>따닥</b>·<b>싹쓸이</b>를 하면 상대 피를 1장 뺏어.',
    '점수: 광 3장 3점(비광 끼면 2점)·4장 4점·5장 15점 / 열끗 5장 1점부터 / 띠 5장 1점부터 / 피 10장 1점부터 / 고도리 5점 / 홍단·청단·초단 각 3점.',
    '<b>7점</b>이 넘으면 [고] 또는 [스톱]. 스톱하면 1등! 고를 하면 점수가 더 붙지만 상대가 먼저 나면 져. 패가 다 떨어지면 나가리(무승부).',
  ],
  gostop: [
    '<b>3명</b>이서 해. 각자 7장, 바닥에 6장. 나머지 규칙은 맞고와 같아.',
    '<b>3점</b>이 넘으면 [고] 또는 [스톱]. 스톱하면 1등!',
    '점수: 광·열끗·띠·피·고도리·홍단·청단·초단은 맞고와 같아.',
  ],
  common: [
    '같이 앉은 사람 모두 <b>똑같은 수의 멸치(3~12마리)</b>를 걸고, 1등이 건 멸치를 다 가져가.',
    '게임 중 <b>나가거나 30초 넘게 가만히</b> 있으면 그 사람이 진 걸로 처리돼.',
    '인터넷이 <b>끊기면 무승부</b>(건 멸치를 돌려받아).',
  ],
};

/* ---------- 공통 ---------- */
const rnd = n => Math.floor(Math.random() * n);
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const err = m => { throw new Error(m); };
export const josa = w => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c % 28 ? '은' : '는'; };
function aliveList(st) { return st.players.filter(u => st.alive[u]); }
function nextAlive(st, from, dir = 1, skipFn = null) {
  const n = st.players.length; let i = from;
  for (let k = 0; k < n; k++) { i = ((i + dir) % n + n) % n; const u = st.players[i]; if (st.alive[u] && !(skipFn && skipFn(u))) return i; }
  return from;
}
function setTurn(st, i, now) { st.turn = i; st.deadline = now + TURN_MS; }
function finish(st, winner, now, why) { st.over = true; st.winner = winner || null; st.draw = !winner; st.why = why || ''; st.deadline = 0; st.endedAt = now; }
function logp(st, txt) { st.log = (st.log || []).concat([txt]).slice(-6); }

export function turnUid(st) { if (st.over) return null; if (st.game === 'gostop' || st.game === 'matgo') return st.phase === 'gostop' ? st.chooser : st.players[st.turn]; return st.players[st.turn]; }

/* ---------- 새 게임 ---------- */
export function newGame(game, players, now = Date.now()) {
  const G = BG_GAMES[game]; if (!G) err('없는 게임이야');
  if (players.length < G.min || players.length > G.max) err(`${G.name}${josa(G.name)} ${G.min === G.max ? G.min + '명' : G.min + '~' + G.max + '명'}이서 할 수 있어`);
  const st = { game, players: players.slice(), alive: Object.fromEntries(players.map(u => [u, true])), turn: 0, seq: 0, over: false, startedAt: now, log: [] };
  if (game === 'onecard') ocNew(st); else if (game === 'bell') bellNew(st, now); else hwNew(st);
  setTurn(st, game === 'bell' ? 0 : rnd(players.length), now);
  return st;
}

// 동작: a = { t: '...', ... }
export function act(st, uid, a, now = Date.now()) {
  if (st.over) err('이미 끝난 게임이야');
  if (!st.players.includes(uid)) err('이 게임 참가자가 아니야');
  if (!st.alive[uid]) err('이미 탈락했어');
  if (st.game === 'onecard') ocAct(st, uid, a, now);
  else if (st.game === 'bell') bellAct(st, uid, a, now);
  else hwAct(st, uid, a, now);
  st.seq++;
  return st;
}

// 나가기 · 30초 가만히 → 그 사람 탈락(진 걸로)
export function forfeit(st, uid, now = Date.now(), why = '나감') {
  if (st.over || !st.alive[uid]) return st;
  const wasTurn = turnUid(st) === uid;
  st.alive[uid] = false; st.out = { ...(st.out || {}), [uid]: why }; logp(st, `@${uid} 탈락 (${why})`);
  const left = aliveList(st);
  if (st.game === 'matgo' || st.game === 'gostop') {
    // 화투는 한 명이라도 빠지면 끝: 남은 사람 중 점수가 높은 사람이 1등 (같으면 무승부)
    let best = null, bs = -1, tie = false;
    for (const u of left) { const s = hwScore(st, u).total; if (s > bs) { bs = s; best = u; tie = false; } else if (s === bs) tie = true; }
    finish(st, tie ? null : best, now, `상대가 ${why.replace(/서$/, "서")} 게임 끝`); st.seq++; return st;
  }
  if (left.length <= 1) { finish(st, left[0] || null, now, why); st.seq++; return st; }
  if (st.game === 'onecard') { st.pile = st.pile.concat([]); st.deck = shuffle(st.deck.concat(st.hands[uid])); st.hands[uid] = []; }
  if (wasTurn) { if (st.game === 'onecard') setTurn(st, nextAlive(st, st.turn, st.dir), now); else bellNextTurn(st, st.turn, now); }
  st.seq++; return st;
}

// 시간 확인: 차례인 사람이 30초 넘게 가만히 → (연결은 살아 있으면) 패배 / (연결이 끊겼으면) 무승부
// beats: { uid: 마지막 신호 시각 }
export function tick(st, now, beats = {}) {
  if (st.over) return false;
  if (st.game === 'bell' && now - st.startedAt > BELL_LIMIT_MS) { bellTimeUp(st, now); st.seq++; return true; }
  if (!st.deadline || now < st.deadline) return false;
  const u = turnUid(st); if (!u) return false;
  if (now - (beats[u] || 0) > ALIVE_MS) { finish(st, null, now, '연결이 끊겨서 무승부'); st.seq++; return true; }
  forfeit(st, u, now, '30초 동안 가만히 있어서'); return true;
}

// 정산: 각 사람이 돌려받을 멸치
export function payout(st, bet) {
  const pot = bet * st.players.length, res = Object.fromEntries(st.players.map(u => [u, 0]));
  if (!st.over) return res;
  if (st.winner) { res[st.winner] = pot; return res; }
  // 무승부: 끝까지 남은 사람끼리 나눔 (나가서 진 사람 몫은 남은 사람들에게)
  const left = st.players.filter(u => st.alive[u]); const share = left.length ? Math.floor(pot / left.length) : 0;
  for (const u of left) res[u] = share;
  return res;
}

// 화면에 보여줄 정보: 모두 볼 수 있는 것(pub) + 내 손패(mine)
export function view(st, uid) {
  const pub = { game: st.game, players: st.players, alive: st.alive, out: st.out || {}, turn: turnUid(st), deadline: st.deadline, seq: st.seq, over: st.over, winner: st.winner, draw: st.draw, why: st.why || '', log: st.log || [], startedAt: st.startedAt };
  let mine = null;
  if (st.game === 'onecard') {
    Object.assign(pub, { top: st.pile[st.pile.length - 1], pileN: st.pile.length, deckN: st.deck.length, suit: st.suit, attack: st.attack, dir: st.dir, counts: Object.fromEntries(st.players.map(u => [u, st.hands[u].length])) });
    if (st.hands[uid]) mine = { hand: st.hands[uid] };
  } else if (st.game === 'bell') {
    Object.assign(pub, { down: Object.fromEntries(st.players.map(u => [u, st.down[u].length])), up: Object.fromEntries(st.players.map(u => [u, st.up[u].slice(-1)[0] || null])), upN: Object.fromEntries(st.players.map(u => [u, st.up[u].length])), bellAt: st.bellAt || 0, bellBy: st.bellBy || null, bellOk: st.bellOk, limitAt: st.startedAt + BELL_LIMIT_MS });
  } else {
    Object.assign(pub, { floor: st.floor, pileN: st.pile.length, caps: st.caps, counts: Object.fromEntries(st.players.map(u => [u, st.hands[u].length])), phase: st.phase, chooser: st.chooser, go: st.go, scores: Object.fromEntries(st.players.map(u => [u, hwScore(st, u)])), need: st.need, lastFx: st.lastFx || null });
    if (st.hands[uid]) mine = { hand: st.hands[uid] };
  }
  return { pub, mine };
}

/* =========================================================
   원카드
   ========================================================= */
const SUITS = ['S', 'H', 'D', 'C'], RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const ocSuit = c => (c === 'BJ' || c === 'CJ') ? null : c[0];
export const ocRank = c => (c === 'BJ' || c === 'CJ') ? 'JK' : c.slice(1);
const ocAttack = c => c === 'CJ' ? 7 : c === 'BJ' ? 5 : c === 'SA' ? 5 : ocRank(c) === 'A' ? 3 : ocRank(c) === '2' ? 2 : 0;
function ocNew(st) {
  const deck = []; for (const s of SUITS) for (const r of RANKS) deck.push(s + r); deck.push('BJ', 'CJ'); shuffle(deck);
  st.hands = {}; for (const u of st.players) st.hands[u] = deck.splice(0, 7);
  // 첫 카드는 공격·특수 카드가 아닌 것으로
  let i = deck.findIndex(c => ocSuit(c) && !ocAttack(c) && !['7', 'J', 'Q', 'K'].includes(ocRank(c)));
  const first = deck.splice(i < 0 ? 0 : i, 1)[0];
  st.deck = deck; st.pile = [first]; st.suit = ocSuit(first); st.attack = 0; st.dir = 1;
}
export function ocCanPlay(st, c) {
  const top = st.pile[st.pile.length - 1];
  if (c === 'BJ' || c === 'CJ') return true;
  const sameRank = ocRank(c) === ocRank(top) && ocSuit(top) !== null, sameSuit = st.suit == null || ocSuit(c) === st.suit;
  if (st.attack > 0) return ocAttack(c) > 0 && (sameSuit || sameRank || ocSuit(top) === null);
  return sameSuit || sameRank;
}
function ocDraw(st, uid, n) {
  for (let k = 0; k < n; k++) {
    if (!st.deck.length) { const top = st.pile.pop(); st.deck = shuffle(st.pile); st.pile = [top]; }
    if (!st.deck.length) break;
    st.hands[uid].push(st.deck.pop());
  }
}
function ocAct(st, uid, a, now) {
  if (st.players[st.turn] !== uid) err('네 차례가 아니야');
  if (a.t === 'play') {
    const h = st.hands[uid], i = h.indexOf(a.card); if (i < 0) err('그 카드가 없어');
    if (!ocCanPlay(st, a.card)) err(st.attack > 0 ? `공격받는 중이야! 공격 카드로 막거나 ${st.attack}장 받아` : '무늬나 숫자가 같은 카드만 낼 수 있어');
    const r = ocRank(a.card);
    if (r === '7' && !SUITS.includes(a.suit)) err('바꿀 무늬를 골라줘');
    h.splice(i, 1); st.pile.push(a.card);
    st.suit = r === '7' ? a.suit : ocSuit(a.card);
    st.attack += ocAttack(a.card);
    logp(st, `@${uid} ${a.card}${r === '7' ? '→' + a.suit : ''}`);
    if (!h.length) { finish(st, uid, now, '손패를 다 털었어!'); return; }
    let next;
    if (r === 'K') next = st.turn;
    else if (r === 'Q') { st.dir = -st.dir; next = aliveList(st).length === 2 ? st.turn : nextAlive(st, st.turn, st.dir); }
    else if (r === 'J') next = nextAlive(st, nextAlive(st, st.turn, st.dir), st.dir);
    else next = nextAlive(st, st.turn, st.dir);
    setTurn(st, next, now); return;
  }
  if (a.t === 'draw') {
    const n = st.attack > 0 ? st.attack : 1; ocDraw(st, uid, n); st.attack = 0; logp(st, `@${uid} ${n}장 받음`);
    if (st.hands[uid].length >= 20) { forfeitInline(st, uid, now, '손패 20장 파산'); return; }
    setTurn(st, nextAlive(st, st.turn, st.dir), now); return;
  }
  err('알 수 없는 동작');
}
function forfeitInline(st, uid, now, why) { st.seq--; forfeit(st, uid, now, why); }

/* =========================================================
   냥냥 종치기 (같은 고양이 딱 5마리면 종!) — 고양이 5종 × 14장
   ========================================================= */
export const BELL_CATS = ['yellow', 'gray', 'black', 'calico', 'siamese'];
function bellNew(st, now) {
  const deck = []; for (let c = 0; c < 5; c++) for (const [n, k] of [[1, 5], [2, 3], [3, 3], [4, 2], [5, 1]]) for (let i = 0; i < k; i++) deck.push({ c, n });
  shuffle(deck); const per = Math.floor(deck.length / st.players.length);
  st.down = {}; st.up = {}; st.players.forEach((u, i) => { st.down[u] = deck.slice(i * per, (i + 1) * per); st.up[u] = []; });
  st.flips = 0; st.bellOk = null;
}
export function bellSums(st) { const s = [0, 0, 0, 0, 0]; for (const u of st.players) { const t = st.up[u][st.up[u].length - 1]; if (t) s[t.c] += t.n; } return s; }
function bellNextTurn(st, from, now) {
  // 다음 차례: 뒤집을 카드가 없는 사람은 탈락
  for (let k = 0; k < st.players.length; k++) {
    const i = nextAlive(st, k === 0 ? from : st.turn); st.turn = i; const u = st.players[i];
    if (st.down[u].length) { setTurn(st, i, now); return; }
    st.alive[u] = false; st.out = { ...(st.out || {}), [u]: '카드가 다 떨어짐' }; logp(st, `@${u} 카드 소진`);
    const left = aliveList(st); if (left.length <= 1) { finish(st, left[0] || null, now, '마지막까지 남았어!'); return; }
  }
}
function bellAct(st, uid, a, now) {
  if (a.t === 'flip') {
    if (st.players[st.turn] !== uid) err('네 차례가 아니야');
    const c = st.down[uid].pop(); if (!c) err('뒤집을 카드가 없어'); st.up[uid].push(c); st.flips++; st.bellOk = null;
    bellNextTurn(st, st.turn, now); return;
  }
  if (a.t === 'bell') {
    // 방금 다른 사람이 맞게 쳤고 그 뒤로 뒤집은 카드가 없으면: 늦은 종 (벌칙 없음)
    if (st.lastBellFlips === st.flips && st.bellOk) err('앗, 한 발 늦었어!');
    const ok = bellSums(st).includes(5);
    st.bellAt = now; st.bellBy = uid; st.bellOk = ok; st.lastBellFlips = st.flips;
    if (ok) {
      let got = []; for (const u of st.players) { got = got.concat(st.up[u]); st.up[u] = []; }
      st.down[uid] = shuffle(got).concat(st.down[uid]); logp(st, `@${uid} 종! ${got.length}장 획득`);
      setTurn(st, st.players.indexOf(uid), now);
    } else {
      for (const u of aliveList(st)) { if (u === uid) continue; const c = st.down[uid].shift(); if (!c) break; st.down[u].unshift(c); }
      logp(st, `@${uid} 잘못 친 종 (벌칙)`);
      if (!st.down[uid].length && !st.up[uid].length) {
        const wasTurn = st.players[st.turn] === uid; st.alive[uid] = false; st.out = { ...(st.out || {}), [uid]: '카드가 다 떨어짐' };
        const left = aliveList(st); if (left.length <= 1) return finish(st, left[0] || null, now, '마지막까지 남았어!');
        if (wasTurn) bellNextTurn(st, st.turn, now);
      }
    }
    // 차례인 사람이 벌칙으로 뒤집을 카드가 없어졌으면 다음 사람에게
    if (!st.over && !st.down[st.players[st.turn]].length) bellNextTurn(st, st.turn, now);
    return;
  }
  err('알 수 없는 동작');
}
function bellTimeUp(st, now) {
  let best = null, bn = -1, tie = false;
  for (const u of aliveList(st)) { const n = st.down[u].length + st.up[u].length; if (n > bn) { bn = n; best = u; tie = false; } else if (n === bn) tie = true; }
  finish(st, tie ? null : best, now, '5분 끝! 카드가 가장 많은 사람');
}

/* =========================================================
   화투 (맞고 2명 · 고스톱 3명) — 카드 번호 0~47: 달 = floor(id/4)+1
   ========================================================= */
// 종류: G 광, Y 열끗, R 띠, P 피, PP 쌍피 / 띠 묶음: hong 홍단, chung 청단, cho 초단
export const HW = [];
(() => {
  const T = { 1: ['G', 'R:hong', 'P', 'P'], 2: ['Y:bird', 'R:hong', 'P', 'P'], 3: ['G', 'R:hong', 'P', 'P'], 4: ['Y:bird', 'R:cho', 'P', 'P'], 5: ['Y', 'R:cho', 'P', 'P'], 6: ['Y', 'R:chung', 'P', 'P'],
    7: ['Y', 'R:cho', 'P', 'P'], 8: ['G', 'Y:bird', 'P', 'P'], 9: ['Y', 'R:chung', 'P', 'P'], 10: ['Y', 'R:chung', 'P', 'P'], 11: ['G', 'PP', 'P', 'P'], 12: ['G:rain', 'Y', 'R', 'PP'] };
  for (let m = 1; m <= 12; m++) T[m].forEach((s, k) => { const [t, x] = s.split(':'); HW.push({ id: (m - 1) * 4 + k, m, t, x: x || null }); });
})();
export const hwMonth = id => Math.floor(id / 4) + 1;
const hwVal = id => ({ G: 5, Y: 4, R: 3, PP: 2, P: 1 })[HW[id].t];
function hwNew(st) {
  const n = st.players.length, handN = n === 2 ? 10 : 7, floorN = n === 2 ? 8 : 6;
  for (let tries = 0; tries < 50; tries++) {
    const deck = shuffle([...Array(48).keys()]);
    const floor = deck.slice(0, floorN), hands = {}; st.players.forEach((u, i) => { hands[u] = deck.slice(floorN + i * handN, floorN + (i + 1) * handN).sort((a, b) => a - b); });
    const pile = deck.slice(floorN + n * handN);
    const cnt = {}; for (const c of floor) cnt[hwMonth(c)] = (cnt[hwMonth(c)] || 0) + 1;
    if (Object.values(cnt).some(v => v >= 4)) continue;   // 바닥에 같은 달 4장이면 다시 섞기
    Object.assign(st, { floor, hands, pile, caps: Object.fromEntries(st.players.map(u => [u, []])), phase: 'play', chooser: null, go: Object.fromEntries(st.players.map(u => [u, 0])), goAt: Object.fromEntries(st.players.map(u => [u, 0])), need: n === 2 ? 7 : 3 });
    return;
  }
}
export function hwScore(st, uid) {
  const cs = (st.caps && st.caps[uid]) || [], C = cs.map(i => HW[i]);
  const g = C.filter(c => c.t === 'G'), y = C.filter(c => c.t === 'Y'), r = C.filter(c => c.t === 'R');
  const pv = C.reduce((s, c) => s + (c.t === 'P' ? 1 : c.t === 'PP' ? 2 : 0), 0);
  let gs = 0; if (g.length === 5) gs = 15; else if (g.length === 4) gs = 4; else if (g.length === 3) gs = g.some(c => c.x === 'rain') ? 2 : 3;
  const ys = y.length >= 5 ? y.length - 4 : 0, rs = r.length >= 5 ? r.length - 4 : 0, ps = pv >= 10 ? pv - 9 : 0;
  const godori = y.filter(c => c.x === 'bird').length === 3 ? 5 : 0;
  const dan = ['hong', 'chung', 'cho'].reduce((s, k) => s + (r.filter(c => c.x === k).length === 3 ? 3 : 0), 0);
  const base = gs + ys + rs + ps + godori + dan, goN = (st.go && st.go[uid]) || 0;
  let total = base + goN; if (goN >= 3) total *= 2 ** (goN - 2);
  return { total, base, g: g.length, y: y.length, r: r.length, p: pv, godori: !!godori, dan, goN };
}
// 같은 달 바닥 패 중 가장 좋은 것 (점수 큰 순) 고르기
function bestOf(list) { return list.slice().sort((a, b) => hwVal(b) - hwVal(a) || a - b)[0]; }
function stealPi(st, uid) {
  for (const o of st.players) { if (o === uid || !st.alive[o]) continue; const c = st.caps[o]; let i = c.findIndex(x => HW[x].t === 'P'); if (i < 0) i = c.findIndex(x => HW[x].t === 'PP'); if (i >= 0) st.caps[uid].push(c.splice(i, 1)[0]); }
}
function hwAct(st, uid, a, now) {
  if (st.phase === 'gostop') {
    if (st.chooser !== uid) err('지금은 다른 사람이 고·스톱을 고르는 중이야');
    if (a.t === 'stop') { const s = hwScore(st, uid); logp(st, `@${uid} 스톱! ${s.total}점`); finish(st, uid, now, `스톱! ${s.total}점으로 승리`); return; }
    if (a.t === 'go') { st.go[uid]++; st.goAt[uid] = hwScore(st, uid).total; logp(st, `@${uid} ${st.go[uid]}고!`); st.phase = 'play'; st.chooser = null; hwAdvance(st, now); return; }
    err('[고] 또는 [스톱]을 골라줘');
  }
  if (st.players[st.turn] !== uid) err('네 차례가 아니야');
  if (a.t !== 'play') err('낼 패를 골라줘');
  const h = st.hands[uid], hi = h.indexOf(a.card); if (hi < 0) err('그 패가 없어');
  h.splice(hi, 1);
  const p = a.card, pm = hwMonth(p), fx = [];
  const take = [];                                   // 이번 차례에 가져올 패
  const onFloor = m => st.floor.filter(c => hwMonth(c) === m);
  const m1 = onFloor(pm);
  let pState;                                        // 내가 낸 패의 결과: 'floor' | 'pair' | 'triple' | 'all'
  if (m1.length === 0) { st.floor.push(p); pState = 'floor'; }
  else if (m1.length === 1) pState = 'pair';
  else if (m1.length === 2) pState = 'triple';
  else pState = 'all';
  const f = st.pile.pop();
  const fm = f == null ? -1 : hwMonth(f);
  if (f != null && fm === pm) {
    if (pState === 'floor') { take.push(p, f); st.floor = st.floor.filter(c => c !== p); fx.push('쪽'); stealPi(st, uid); }
    else if (pState === 'pair') { st.floor.push(p, f); fx.push('뻑'); }
    else if (pState === 'triple') { take.push(p, f, ...m1); st.floor = st.floor.filter(c => !m1.includes(c)); fx.push('따닥'); stealPi(st, uid); }
    else { take.push(p, ...m1); st.floor = st.floor.filter(c => !m1.includes(c)); st.floor.push(f); }
  } else {
    if (pState === 'pair') { take.push(p, m1[0]); st.floor = st.floor.filter(c => c !== m1[0]); }
    else if (pState === 'triple') { const b = a.pick != null && m1.includes(a.pick) ? a.pick : bestOf(m1); take.push(p, b); st.floor = st.floor.filter(c => c !== b); }
    else if (pState === 'all') { take.push(p, ...m1); st.floor = st.floor.filter(c => !m1.includes(c)); fx.push('싹 가져가기'); stealPi(st, uid); }
    if (f != null) {
      const m2 = onFloor(fm);
      if (m2.length === 0) st.floor.push(f);
      else if (m2.length === 1) { take.push(f, m2[0]); st.floor = st.floor.filter(c => c !== m2[0]); }
      else if (m2.length === 2) { const b = bestOf(m2); take.push(f, b); st.floor = st.floor.filter(c => c !== b); }
      else { take.push(f, ...m2); st.floor = st.floor.filter(c => !m2.includes(c)); fx.push('뻑 먹기'); stealPi(st, uid); }
    }
  }
  st.caps[uid].push(...take);
  if (!st.floor.length && st.pile.length) { fx.push('싹쓸이'); stealPi(st, uid); }
  st.lastFx = { by: uid, played: p, flipped: f, took: take, fx, at: now };
  if (fx.length) logp(st, `@${uid} ${fx.join(' · ')}`);
  const sc = hwScore(st, uid).total;
  if (sc >= st.need && sc > st.goAt[uid]) {
    // 더 낼 패가 없으면 고를 할 수 없으니 바로 스톱
    if (!h.length) { finish(st, uid, now, `${sc}점으로 승리`); return; }
    st.phase = 'gostop'; st.chooser = uid; st.deadline = now + TURN_MS; return;
  }
  hwAdvance(st, now);
}
function hwAdvance(st, now) {
  const next = nextAlive(st, st.turn);
  if (st.players.every(u => !st.alive[u] || !st.hands[u].length)) { finish(st, null, now, '나가리! 아무도 못 났어 (무승부)'); return; }
  setTurn(st, next, now);
}
