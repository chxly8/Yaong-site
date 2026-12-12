// 친구 초대: 공부방 · 상점가에서 친구를 부르고, 접속해 있는 친구에겐 알림이 감
import { h, toast, modal, avatarImg } from './ui.js';
import { ic, L } from './icons.js';

// where: { kind: 'street', host, title } | { kind: 'room', roomId, title }
export async function inviteModal(api, me, where, { max = 8, count = () => 1, here = () => [] } = {}) {
  const [{ friends }, online] = await Promise.all([api.friends(), api.onlineFriends().catch(() => [])]);
  const list = h('div', { class: 'list' });
  const sent = new Set();
  const draw = () => {
    list.innerHTML = '';
    list.append(h('p', { class: 'muted', style: { margin: 0 } }, where.kind === 'street' ? `친구를 부르면 같은 상점가를 함께 구경할 수 있어 (최대 ${max}명, 지금 ${count()}명).` : '친구를 부르면 이 공부방에 바로 들어올 수 있어.'));
    if (!friends.length) list.append(h('div', { class: 'card empty' }, '아직 친구가 없어. 친구 화면에서 친구를 추가해봐!'));
    const H = new Set(here());   // 이미 같은 맵에 있는 친구
    const sorted = [...friends].sort((a, b) => (H.has(a.id) - H.has(b.id)) || (online.includes(b.id) - online.includes(a.id)));
    for (const f of sorted) {
      const on = online.includes(f.id), done = sent.has(f.id), with_ = H.has(f.id);
      if (with_) { list.append(h('div', { class: 'item-row', style: { opacity: .75 } }, h('span', { class: 'av-wrap' }, avatarImg(f), h('i', { class: 'online-dot on' })), h('div', { class: 'grow', style: { textAlign: 'left' } }, h('b', {}, f.nick), h('div', { class: 'muted' }, '지금 여기 같이 있어')), h('button', { class: 'btn small ghost', disabled: true }, '같이 있어'))); continue; }
      list.append(h('div', { class: 'item-row' }, h('span', { class: 'av-wrap' }, avatarImg(f), h('i', { class: 'online-dot' + (on ? ' on' : '') })),
        h('div', { class: 'grow', style: { textAlign: 'left' } }, h('b', {}, f.nick), h('div', { class: 'muted' }, on ? '접속 중 · 바로 알림을 받아' : '지금은 접속 안 함')),
        h('button', { class: 'btn small' + (done ? ' ghost' : ''), disabled: done || (where.kind === 'street' && count() >= max), onclick: async () => {
          const r = await api.invite(f.id, where); if (!r.ok) return toast(r.msg || '초대를 못 보냈어');
          sent.add(f.id); toast(r.online ? `${f.nick}에게 초대 알림을 보냈어!` : `${f.nick}${(f.nick.charCodeAt(f.nick.length - 1) - 0xac00) % 28 ? '은' : '는'} 지금 접속해 있지 않아서 알림이 안 갔어`, r.online ? 'good' : ''); draw();
        } }, done ? '보냈어' : '초대')));
    }
  };
  draw();
  return modal('친구 초대', list);
}

const iga = n => { const c = n.charCodeAt(n.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? '이가' : '가'; };
// 초대를 받았을 때 화면 위에 뜨는 카드
export function showInviteCard(inv) {
  document.querySelectorAll('.invite-card').forEach(e => e.remove());
  const where = inv.kind === 'street' ? `${inv.nick}의 상점가` : (inv.title || '공부방');
  const go = () => { card.remove(); location.hash = inv.kind === 'street' ? '#/shop/' + inv.host : (inv.roomId === 'studycafe' ? '#/room/studycafe' : '#/room/' + inv.roomId); };
  const card = h('div', { class: 'invite-card' }, ic(inv.kind === 'street' ? 'shop' : 'friends', 34),
    h('div', { class: 'grow' }, h('b', {}, `${inv.nick}${iga(inv.nick)} 초대했어!`), h('div', { class: 'muted' }, `${where}에 같이 가자옹`)),
    h('button', { class: 'btn small', onclick: go }, '가기'), h('button', { class: 'btn small ghost', onclick: () => card.remove() }, '나중에'));
  document.body.append(card); setTimeout(() => card.isConnected && card.classList.add('in'), 20);
  setTimeout(() => card.isConnected && card.remove(), 30000);
}
