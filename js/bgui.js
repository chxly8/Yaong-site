// 보드게임 테이블 화면: 게임은 3D 책상 위에서 보이고, 화면에는 위 안내줄 · 순위 · 내 손패/버튼만 작게
import { h, toast, modal, confirmBox, updateWallet } from './ui.js';
import { BG_GAMES, BG_BET, BG_RULES, ocCanPlay, hwMonth, HW, josa } from './bgrules.js';
import { hwatuUrl, cardEl, suitChar, HW_TYPE_NAME, bellFaces } from './bgcards.js';

const TABLE_NAME = { b1: '2인석 A', b2: '2인석 B', b3: '4인석 1', b4: '4인석 2', b5: '4인석 3', b6: '4인석 4' };
export const tableName = id => TABLE_NAME[id] || id;

export function openTable({ api, table, root, ch, seat, onStand, onClose, onState }) {
  let lobby = null, pub = null, mine = null, myId = null, busy = false, closed = false, lastSeq = -1, lastStart = 0, faces = null, fxShown = 0;
  const top = h('div', { class: 'bgh-top' }), rank = h('div', { class: 'bgh-rank' }), bot = h('div', { class: 'bgh-bot' });
  root.append(top, rank, bot);
  bellFaces().then(f => { faces = f; draw(); });
  const isPlayer = () => !!(lobby && myId && lobby.players.some(p => p.id === myId && !p.leaving));
  const playing = () => !!(lobby && lobby.status === 'play' && pub && !pub.over);
  const inGame = () => playing() && pub.players.includes(myId) && pub.alive[myId];
  const nick = id => (lobby && (lobby.players.find(p => p.id === id) || (lobby.gone || []).find(p => p.id === id))?.nick) || (lobby && lobby.last && lobby.last.nicks && lobby.last.nicks[id]) || '친구';
  const kind = id => (lobby && lobby.players.find(p => p.id === id)?.kind) || 'yellow';
  const face = (id, size) => { const k = kind(id), el = h('span', { class: 'bg-face', style: { width: size + 'px', height: size + 'px' } }); if (faces && faces[k]) el.append(h('img', { src: faces[k], alt: '' })); else el.textContent = '🐱'; return el; };

  async function call(body, quiet) {
    if (busy && !quiet) return null; if (!quiet) busy = true;
    try {
      const r = await api.bg({ table, ...body });
      if (!r || !r.ok) { if (!quiet) toast((r && r.msg) || '앗, 잘 안 됐어'); return r; }
      apply(r, true);
      if (r.wallet != null) updateWallet(r.wallet);
      if (body.op !== 'view' && body.op !== 'beat') try { ch && ch.send('bg', { table, lobby: r.lobby, pub: r.view ? r.view.pub : null }); } catch (e) { }
      return r;
    } finally { if (!quiet) busy = false; }
  }
  function apply(r, full) {
    if (closed) return;
    if (r.me) myId = r.me;
    const prevStatus = lobby && lobby.status;
    if (r.lobby) lobby = r.lobby;
    const v = full ? r.view : (r.pub ? { pub: r.pub } : null);
    if (v && v.pub) {
      if (v.pub.startedAt !== lastStart) { lastStart = v.pub.startedAt; if (!full) mine = null; }
      if (full) mine = v.mine || null;
      if (v.pub.seq >= lastSeq || full || v.pub.startedAt !== (pub && pub.startedAt)) { pub = v.pub; lastSeq = v.pub.seq; }
    } else if (full && !r.view) { pub = null; mine = null; }
    if (!full && lobby && lobby.status === 'play' && isPlayer() && !mine && pub && pub.game !== 'bell') call({ op: 'view' }, true);
    if (prevStatus === 'play' && lobby && lobby.status === 'lobby' && lobby.last) resultFx();
    showFx(); draw();
    onState && onState(lobby, lobby && lobby.status === 'play' ? pub : null, myId);
  }
  function resultFx() {
    const L0 = lobby.last; if (!L0) return; const mineN = (L0.pay && L0.pay[myId]) || 0;
    if (L0.winner === myId) toast(`🎉 1등! 멸치 ${mineN}마리를 가져왔어`, 'good');
    else if (L0.draw) toast(`무승부 · ${L0.why}${mineN ? ` (멸치 ${mineN}마리 돌려받음)` : ''}`);
    else if (L0.pay && myId in L0.pay) toast(`${nick(L0.winner)} 승리! ${L0.why}`);
  }
  function fxEl(text, cls = '') { const el = h('div', { class: 'bg-fx ' + cls }, text); root.append(el); setTimeout(() => el.remove(), 1300); }
  function showFx() {
    if (!pub) return;
    if (pub.game === 'bell' && pub.bellAt && pub.bellAt !== fxShown) { fxShown = pub.bellAt; fxEl(pub.bellOk ? `🔔 ${nick(pub.bellBy)} 딩!` : `🔕 ${nick(pub.bellBy)} 잘못 침!`, pub.bellOk ? 'ok' : 'bad'); }
  }

  /* ---------- 화면 ---------- */
  function draw() {
    if (closed) return;
    top.innerHTML = ''; rank.innerHTML = ''; bot.innerHTML = '';
    if (!lobby) { top.append(h('div', { class: 'bgh-banner' }, '테이블 불러오는 중…')); return; }
    const G = BG_GAMES[(lobby.status === 'play' && pub && pub.game) || lobby.game];
    // 위 안내줄
    if (lobby.status === 'play' && pub) {
      const myTurn = pub.turn === myId && inGame();
      const myCnt = pub.game === 'onecard' || pub.game === 'matgo' || pub.game === 'gostop' ? (pub.counts[myId] != null ? ` · 내 패 ${pub.counts[myId]}장` : '') : pub.down && pub.down[myId] != null ? ` · 내 카드 ${pub.down[myId] + (pub.upN[myId] || 0)}장` : '';
      top.append(h('div', { class: 'bgh-banner' + (myTurn ? ' me' : '') }, h('span', { 'data-left': '1' }, ''), h('b', {}, pub.over ? '게임 끝!' : myTurn ? (pub.phase === 'gostop' ? '고? 스톱?' : '내 차례!') : `${nick(pub.turn)}의 차례`), h('span', { class: 'sec', 'data-sec': '1' }), h('span', {}, myCnt), h('div', { class: 'bgh-timer' }, h('i'))));
      // 순위
      const ids = pub.players.slice();
      const val = id => pub.game === 'onecard' ? -(pub.counts[id] ?? 99) : pub.game === 'bell' ? (pub.down[id] || 0) + (pub.upN[id] || 0) : pub.scores[id].total;
      ids.sort((a, b) => (pub.alive[b] ? 1 : 0) - (pub.alive[a] ? 1 : 0) || val(b) - val(a));
      ids.forEach((id, i) => rank.append(h('div', { class: 'bgh-r' + (id === myId ? ' me' : '') + (pub.turn === id ? ' turn' : '') + (pub.alive[id] ? '' : ' out') }, h('i', {}, i + 1), face(id, 22), h('b', {}, nick(id) + (id === myId ? '(나)' : '')),
        h('span', {}, pub.game === 'onecard' ? `${pub.counts[id]}장` : pub.game === 'bell' ? `${(pub.down[id] || 0) + (pub.upN[id] || 0)}장` : `${pub.scores[id].total}점`))));
    } else {
      const n = lobby.players.length;
      top.append(h('div', { class: 'bgh-banner' }, h('b', {}, `<${G.name}>`), ` 인원을 기다리는 중 (${n}/${G.max === G.min ? G.min : lobby.cap})`, api.mode === 'demo' ? ' · 컴퓨터 친구를 불러도 돼' : ''));
      if (lobby.last) rank.append(h('div', { class: 'bgh-last' }, lobby.last.draw ? `🤝 지난 판 무승부` : `🏆 지난 판 ${nick(lobby.last.winner)} 승리 (+${(lobby.last.pay || {})[lobby.last.winner] || 0})`));
    }
    // 아래: 내 패 · 버튼
    const tools = h('div', { class: 'bgh-tools' }, h('button', { class: 'chip', onclick: () => rules((pub && lobby.status === 'play' && pub.game) || lobby.game) }, '규칙'));
    if (!isPlayer()) { tools.append(h('button', { class: 'chip', onclick: () => ctl.close() }, '구경 그만')); bot.append(h('div', { class: 'bgh-card' }, h('span', { class: 'muted' }, lobby.status === 'play' ? '👀 구경 중' : '👀 구경 중 · 빈 의자에 앉으면 참가!'), tools)); return; }
    if (lobby.status !== 'play') { drawLobby(tools); return; }
    drawPlay(tools);
  }
  function drawLobby(tools) {
    const host = lobby.host === myId, G = BG_GAMES[lobby.game], n = lobby.players.length, ok = n >= G.min && n <= G.max;
    const card = h('div', { class: 'bgh-card' });
    if (host) {
      card.append(h('div', { class: 'bgh-games' }, ...Object.entries(BG_GAMES).map(([k, g]) => h('button', { class: 'chip' + (k === lobby.game ? ' on' : ''), disabled: g.min > lobby.cap, onclick: () => call({ op: 'config', game: k }) }, `${g.icon} ${g.name}`))));
      card.append(h('div', { class: 'bgh-bet' }, h('span', {}, '걸 멸치'), h('button', { class: 'chip', disabled: lobby.bet <= BG_BET[0], onclick: () => call({ op: 'config', bet: lobby.bet - 1 }) }, '−'), h('b', {}, `🐟 ${lobby.bet}`), h('button', { class: 'chip', disabled: lobby.bet >= BG_BET[1], onclick: () => call({ op: 'config', bet: lobby.bet + 1 }) }, '+'), h('small', { class: 'muted' }, `1등 ${lobby.bet * Math.max(G.min, n)}마리`)));
      card.append(h('div', { class: 'bgh-row' }, h('button', { class: 'btn green grow', disabled: !ok, onclick: start }, ok ? `${G.name} 시작!` : `${G.min === G.max ? G.min + '명' : G.min + '명 이상'} 모이면 시작`),
        api.mode === 'demo' && n < lobby.cap ? h('button', { class: 'btn ghost', onclick: () => call({ op: 'bots' }) }, '🤖 컴퓨터') : null));
    } else card.append(h('div', { class: 'muted' }, `방장이 고르는 중 · ${G.icon} ${G.name} · 멸치 ${lobby.bet}마리씩`));
    tools.append(h('button', { class: 'chip', onclick: () => leaveSeat() }, '일어나기'));
    card.append(tools); bot.append(card);
  }
  async function start() {
    const G = BG_GAMES[lobby.game];
    if (!(await confirmBox(`${G.name} 시작`, `모두 멸치 ${lobby.bet}마리씩 걸어. 1등이 ${lobby.bet * lobby.players.length}마리를 다 가져가!`, '시작'))) return;
    await call({ op: 'start' });
  }
  function drawPlay(tools) {
    const myTurn = pub.turn === myId && inGame();
    const card = h('div', { class: 'bgh-card play' });
    if (pub.game === 'onecard' && mine && inGame()) {
      const fake = { pile: [pub.top], suit: pub.suit, attack: pub.attack };
      card.append(h('div', { class: 'hand' }, ...mine.hand.map(c => { const can = myTurn && ocCanPlay(fake, c); return cardEl(c, { dim: myTurn && !can, onclick: can ? () => playOne(c) : null }); })));
      card.append(h('div', { class: 'bgh-row' }, h('button', { class: 'btn ' + (pub.attack ? 'red' : 'green') + ' grow', disabled: !myTurn, onclick: () => call({ op: 'act', a: { t: 'draw' } }) }, myTurn ? (pub.attack ? `💥 ${pub.attack}장 받기` : '낼 카드가 없으면 한 장 받기') : '기다리는 중…')));
    }
    if (pub.game === 'bell' && inGame()) card.append(h('div', { class: 'bell-ctl' },
      h('button', { class: 'btn big green', disabled: !myTurn, onclick: () => call({ op: 'act', a: { t: 'flip' } }) }, myTurn ? '뒤집기!' : '기다려'),
      h('button', { class: 'bell-btn', onpointerdown: e => { e.preventDefault(); ring(); } }, '🔔')));
    if ((pub.game === 'matgo' || pub.game === 'gostop') && mine && inGame()) {
      const months = new Set(pub.floor.map(hwMonth));
      if (myTurn && pub.phase === 'gostop') card.append(h('div', { class: 'bgh-row' }, h('button', { class: 'btn big grow', onclick: () => call({ op: 'act', a: { t: 'go' } }) }, `고! (${pub.go[myId] + 1}고)`), h('button', { class: 'btn big green grow', onclick: () => call({ op: 'act', a: { t: 'stop' } }) }, `스톱! ${pub.scores[myId].total}점`)));
      else card.append(h('div', { class: 'hand hw-hand' }, ...mine.hand.map(c => { const el = h(myTurn ? 'button' : 'div', { class: 'hw ' + (myTurn ? 'can' : '') + (months.has(hwMonth(c)) ? ' match' : ''), onclick: myTurn ? () => call({ op: 'act', a: { t: 'play', card: c } }) : null }); el.style.backgroundImage = `url(${hwatuUrl(c)})`; el.title = `${hwMonth(c)}월 ${HW_TYPE_NAME[HW[c].t]}`; return el; })));
    }
    if (!inGame()) card.append(h('div', { class: 'muted' }, pub.out && pub.out[myId] ? `탈락 · ${pub.out[myId]}` : '게임 중'));
    tools.append(h('button', { class: 'chip', onclick: () => leaveSeat() }, inGame() ? '게임 나가기' : '일어나기'));
    card.append(tools); bot.append(card);
  }
  function playOne(c) {
    if (c.slice(1) === '7' && c !== 'BJ' && c !== 'CJ') {
      const m = modal('무늬 바꾸기', h('div', { class: 'oc-suits' }, ...['S', 'H', 'D', 'C'].map(s => h('button', { class: 'btn ' + (s === 'H' || s === 'D' ? 'red' : 'dark'), onclick: () => { m.close(); call({ op: 'act', a: { t: 'play', card: c, suit: s } }); } }, suitChar(s)))));
      return;
    }
    call({ op: 'act', a: { t: 'play', card: c } });
  }
  async function ring() { const b = bot.querySelector('.bell-btn'); if (b) { b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); } try { navigator.vibrate && navigator.vibrate(30); } catch (e) { } busy = false; ctl.onRing && ctl.onRing(); await call({ op: 'act', a: { t: 'bell' } }); }
  function rules(game) {
    const g = BG_GAMES[game] || BG_GAMES.onecard;
    const m = modal(`${g.icon} ${g.name} 규칙`, h('div', { class: 'bg-rules' }, ...BG_RULES[game].map(t => { const p = h('p'); p.innerHTML = '· ' + t; return p; }), h('hr'), ...BG_RULES.common.map(t => { const p = h('p', { class: 'muted' }); p.innerHTML = '· ' + t; return p; }),
      h('button', { class: 'btn block', onclick: () => m.close() }, '알겠어!')));
  }
  async function leaveSeat() {
    if (inGame() && !(await confirmBox('게임 나가기', `지금 나가면 진 걸로 처리되고 건 멸치 ${lobby.bet}마리는 돌려받지 못해. 그래도 나갈래?`, '나가기'))) return false;
    if (isPlayer()) await call({ op: 'leave' }, false);
    onStand && onStand(); return true;
  }
  // 남은 시간 · 신호
  const t1 = setInterval(() => {
    if (closed || !pub) return;
    const bar = top.querySelector('.bgh-timer i'), sec = top.querySelector('[data-sec]');
    if (pub.deadline && playing()) { const left = Math.max(0, pub.deadline - Date.now()); if (bar) { bar.style.width = (left / 300) + '%'; bar.parentElement.classList.toggle('hurry', left < 8000); } if (sec) sec.textContent = ` ${Math.ceil(left / 1000)}초`; }
    if (pub.game === 'bell' && playing()) { const l2 = top.querySelector('[data-left]'); if (l2) { const left = Math.max(0, Math.ceil((pub.limitAt - Date.now()) / 1000)); l2.textContent = `⏱${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} `; } }
    if (playing() && pub.deadline && Date.now() > pub.deadline + 1500 && ctl._ticked !== pub.deadline) { ctl._ticked = pub.deadline; call({ op: 'view' }, true); }
  }, 250);
  const t2 = setInterval(() => { if (closed) return; if (inGame()) call({ op: 'beat' }, true); else if (!isPlayer() || api.mode === 'demo') call({ op: 'view' }, true); }, api.mode === 'demo' ? 900 : 8000);
  const ctl = {
    table, apply: msg => apply(msg, false), get playing() { return inGame(); }, get seated() { return isPlayer(); },
    get state() { return { lobby, pub, mine, myId }; },
    act: a => call({ op: 'act', a }), ring,
    refresh: () => call({ op: 'view' }, true), join: () => call({ op: 'join', seat }), leave: leaveSeat,
    close() { if (closed) return; closed = true; clearInterval(t1); clearInterval(t2); top.remove(); rank.remove(); bot.remove(); onClose && onClose(); },
  };
  draw(); call({ op: 'view' }, true);
  return ctl;
}
