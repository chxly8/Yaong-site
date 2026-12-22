// 알림 탭 — 친구 신청 · 맵 초대 · 관리자 선물(받기 눌러야 들어옴) · 자리 변경 · 공지 · (관리자) 가입 신청 · 후원 시도
// 최근 20개까지만 보여 줌
import { h, toast, topbar, wallet, itemThumb, avatarImg, confirmBox } from './ui.js';
import { ALL_ITEMS } from './data.js';
import { ic, L } from './icons.js';

const ago = t => { const s = Math.max(0, (Date.now() - t) / 1000); if (s < 60) return '방금'; if (s < 3600) return Math.floor(s / 60) + '분 전'; if (s < 86400) return Math.floor(s / 3600) + '시간 전'; if (s < 86400 * 7) return Math.floor(s / 86400) + '일 전'; const d = new Date(t); return `${d.getMonth() + 1}.${d.getDate()}`; };
const ida = n => { const c = n.charCodeAt(n.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 ? '이' : ''; };   // 민지 / 하린이
const KIND = { friend: ['friends', '#e3f7ec'], invite: ['invite', '#e3f0ff'], gift: ['gift', '#fff1d6'], seat: ['chair', '#f3e9ff'], notice: ['megaphone', '#ffe9ef'], donate: ['won', '#fff6c8'], signup: ['letter', '#ffeede'], feedback: ['mailbox', '#ffe3e0'] };

export async function notifsScreen({ api, me, refreshMe, app }) {
  const s = h('div', { class: 'screen notifs' }, topbar('알림', { right: wallet(me) }));
  const adminBox = h('div', { class: 'list' }); const list = h('div', { class: 'list notif-list' });
  const pushBox = h('div', {}); import('./homeextra.js').then(m => pushBox.append(m.pushPanel(api, { compact: true })));
  s.append(h('p', { class: 'muted', style: { margin: '0 4px' } }, '최근 알림 20개까지 보여줘. 관리자 선물은 [받기]를 눌러야 들어와!'), pushBox, adminBox, list);
  app.append(s);

  const goWhere = async w => {
    if (w.kind === 'street') { location.hash = '#/shop/' + w.host; return; }
    if (w.roomId === 'studycafe') { location.hash = '#/room/studycafe'; return; }
    const r = await api.joinRoom(w.roomId); if (!r.ok) return toast(r.msg || '방이 닫혔거나 꽉 찼어'); location.hash = '#/room/' + w.roomId;
  };
  const giftBody = d => h('div', { class: 'gift-items' },
    d.melchi ? h('span', { class: 'gchip' }, ic('fish', 18), '멸치 ' + d.melchi) : null,
    d.gold ? h('span', { class: 'gchip gold' }, ic('goldfish', 18), '황금멸치 ' + d.gold) : null,
    d.item && ALL_ITEMS[d.item] ? h('span', { class: 'gchip item' }, h('span', { class: 'gthumb' }, itemThumb(d.item, me.equip.char || 'yellow')), ALL_ITEMS[d.item].name) : null);

  const row = n => {
    const [icon, bg] = KIND[n.kind] || ['bell', '#eee']; const who = n.nick || '누군가';
    const acts = h('div', { class: 'n-acts' }); let title, sub = null;
    if (n.kind === 'friend') {
      title = `${who}${ida(who)}가 친구 신청을 보냈어`;
      if (n.state === 'pending') acts.append(
        h('button', { class: 'btn small green', onclick: async () => { const fr = await api.friends(); const f = fr.received.find(x => x.id === n.from); if (!f) return toast('이미 처리된 신청이야'); await api.respondFriend(f.fid, true); toast(`${who}${ida(who)}랑 친구가 됐어!`, 'good'); draw(); } }, '수락'),
        h('button', { class: 'btn small ghost', onclick: async () => { const fr = await api.friends(); const f = fr.received.find(x => x.id === n.from); if (f) await api.respondFriend(f.fid, false); draw(); } }, '거절'));
      else sub = n.state === 'accepted' ? '친구가 됐어' : '이미 처리된 신청이야';
    } else if (n.kind === 'invite') {
      const w = n.data || {}; title = w.kind === 'street' ? `${who}${ida(who)}가 상점가로 초대했어` : `${who}${ida(who)}가 공부방으로 초대했어`;
      sub = w.kind === 'street' ? '같이 상점가 구경하자!' : (w.title || '공부방');
      acts.append(h('button', { class: 'btn small', onclick: () => goWhere(w) }, '가기'));
    } else if (n.kind === 'gift') {
      title = '관리자가 선물을 보냈어'; sub = n.data.note || null;
      acts.append(n.claimed ? h('span', { class: 'n-done' }, ic('check', 16), '받음')
        : h('button', { class: 'btn small gold', onclick: async e => {
          e.target.disabled = true; const r = await api.claimGift(n.id); if (!r.ok) { toast(r.msg); return draw(); }
          const bits = [r.melchi ? `멸치 ${r.melchi}` : '', r.gold ? `황금멸치 ${r.gold}` : '', r.item && !r.dup ? ALL_ITEMS[r.item]?.name : ''].filter(Boolean).join(' · ');
          toast(`선물을 받았어! ${bits}${r.dup ? ' (아이템은 이미 있어서 황금멸치로)' : ''}`, r.gold ? 'gold' : 'good', 'gift'); await refreshMe(); draw(); } }, '받기'));
    } else if (n.kind === 'seat') {
      const d = n.data || {}; title = d.seat ? `스터디카페 내 자리가 ${d.seat}번으로 바뀌었어` : '스터디카페 지정석이 비워졌어';
      sub = d.old ? `관리자가 ${d.old}번 → ${d.seat || '-'}번으로 옮겼어` : '관리자가 자리를 정해 줬어';
      if (d.seat) acts.append(h('button', { class: 'btn small ghost', onclick: () => location.hash = '#/room/studycafe' }, '보러 가기'));
    } else if (n.kind === 'notice') { title = '관리자 공지'; sub = n.data.text; }
    else if (n.kind === 'feedback') { title = `${who}이(가) 편지를 썼어!`; sub = h('span', { class: 'n-letter' }, '상점가 빨간 우체통을 눌러서 읽어봐'); }
    else if (n.kind === 'donate') { title = `${who}님이 후원을 시도했습니다!`; sub = '9900₩ 버튼을 눌렀어 (마음만 받았어)'; }
    else if (n.kind === 'signup') { title = `${n.data.nick || '누군가'}${ida(n.data.nick || '가')}가 가입 신청했어`; sub = n.pending ? `대기 중 ${n.pending}명` : '모두 처리했어'; acts.append(h('button', { class: 'btn small ghost', onclick: () => location.hash = '#/admin' }, '관리')); }
    return h('div', { class: 'notif ' + n.kind + (n.read && !(n.kind === 'gift' && !n.claimed) ? '' : ' new') },
      h('div', { class: 'n-ic', style: { background: bg } }, ic(icon, 30)),
      h('div', { class: 'n-body' }, h('b', {}, title), sub ? h('div', { class: 'muted n-sub' }, sub) : null, n.kind === 'gift' ? giftBody(n.data) : null, h('div', { class: 'n-time' }, ago(n.at))),
      acts);
  };

  const draw = async () => {
    const items = await api.notifications();
    adminBox.innerHTML = '';
    if (me.role === 'admin') {   // 관리자: 가입 신청을 알림에서 바로 처리
      const reqs = await api.signupRequests();
      if (reqs.length) adminBox.append(h('div', { class: 'card list admin-quick' }, h('b', { class: 'lbl' }, ic('letter', 22), `가입 신청 ${reqs.length}명 대기 중`),
        ...reqs.slice(0, 5).map(r => h('div', { class: 'item-row' }, h('div', { class: 'grow' }, h('b', {}, r.nick), h('div', { class: 'muted' }, '@' + r.uid + (r.message ? ' · ' + r.message : ''))),
          h('button', { class: 'btn small green', onclick: async () => { await api.approve(r.id); toast(`${r.nick} 승인!`, 'good'); draw(); } }, '승인'),
          h('button', { class: 'btn small ghost', onclick: async () => { if (await confirmBox('가입 거절', `${r.nick}의 가입 신청을 거절할까?`, '거절')) { await api.reject(r.id); draw(); } } }, '거절'))),
        h('button', { class: 'btn ghost block small', onclick: () => location.hash = '#/admin' }, '관리자 화면에서 더 보기')));
    }
    list.innerHTML = '';
    if (!items.length) list.append(h('div', { class: 'empty' }, ic('bell', 40), h('div', {}, '아직 알림이 없어')));
    items.forEach(n => list.append(row(n)));
  };
  await draw();
  setTimeout(() => api.readNotifs().catch(() => {}), 1200);   // 보고 나면 읽음 처리 (안 받은 선물은 계속 표시)
  const off = api.listenNotifs ? api.listenNotifs(() => draw()) : null;
  return () => off && off();
}
