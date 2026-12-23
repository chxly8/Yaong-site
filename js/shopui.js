import { lineupModal } from './gachamachine.js';
// 상점가 화면 조각: 가게 메뉴 · 카탈로그(확정 구매) · 뽑기 결과 · 입어보기
import { h, toast, modal, confirmBox, updateWallet, miniStage } from './ui.js';
import { ic, L } from './icons.js';
import { RARITY, TYPE_LABEL } from './data.js';
import { SHOPS, GACHA_MACHINES, ITEMS, ITEM, SLOT_OF, buyPrice, FIVE_MULT } from './catalog.js';
import { itemIcon } from './itemicons.js';

const WEAR_TYPES = new Set(['hair', 'outfit', 'hat', 'acc', 'bag', 'key']);
export const itemsOf = src => ITEMS.filter(i => i.src === src);
const cur = c => ic(c === 'gold' ? 'goldfish' : 'fish', 16);
export function iconImg(id, kind, size = 120, cls = 'it-ico') { const img = h('img', { class: cls, alt: ITEM[id]?.name || '' }); itemIcon(id, kind, size).then(u => img.src = u); return img; }
const badge = r => h('span', { class: 'badge', style: { background: RARITY[r].color } }, RARITY[r].label);

// 착용 목록에 아이템 넣기 (같은 자리 것은 바꿔 끼움)
export function withItem(list, id) { const it = ITEM[id]; if (!it) return list; const sl = SLOT_OF(it); return [...list.filter(x => { const o = ITEM[x]; return !o || SLOT_OF(o) !== sl; }), id]; }

export function completeToast(c) { if (!c) return; setTimeout(() => { toast(`올클리어! 다 모아서 황금멸치 ${c.gold}마리를 받았어`, 'gold', 'goldfish'); }, 600); }
export function resultsModal(results, ctx, title = '뽑기 결과', complete = null) {
  completeToast(complete);
  const kind = ctx.me.equip.char || 'yellow';
  const grid = h('div', { class: 'res-grid' + (results.length > 1 ? ' five' : '') }, ...results.map(r => { const it = ITEM[r.item];
    return h('div', { class: 'res-it ' + it.rarity }, iconImg(r.item, kind, 140), badge(it.rarity), h('b', {}, it.name), h('small', { class: 'muted' }, r.dup ? (r.gold ? `이미 있어서 황금멸치 +${r.gold}` : `이미 있어서 멸치 +${r.melchi}`) : 'NEW!')); }));
  const wearable = results.filter(r => !r.dup && WEAR_TYPES.has(ITEM[r.item].type)).map(r => r.item);
  const m = modal(title, h('div', { class: 'list' }, grid,
    h('div', { class: 'row' },
      wearable.length ? h('button', { class: 'btn grow', onclick: async () => { let acc = ctx.me.equip.acc || []; for (const id of wearable) acc = withItem(acc, id); const r = await ctx.api.equip({ acc }); if (r.ok) { await ctx.refreshMe(); ctx.onEquip && ctx.onEquip(); toast('바로 착용했어!', 'good'); } m.close(); } }, '바로 착용하기') : null,
      h('button', { class: 'btn ghost grow', onclick: () => m.close() }, '확인'))));
  return m;
}

// 카탈로그: 확정 구매 (일반 = 랜덤가×2 멸치, 레어 = 랜덤가 황금멸치, 전설 = 랜덤가×2 황금멸치)
export async function catalogModal(srcs, ctx, title) {
  const kind = ctx.me.equip.char || 'yellow';
  const inv = new Set((await ctx.api.inventory()).map(x => x.item));
  let tab = srcs[0];
  const body = h('div', { class: 'list' });
  const draw = () => {
    body.innerHTML = '';
    if (srcs.length > 1) body.append(h('div', { class: 'seg scroll' }, ...srcs.map(s => h('button', { class: s === tab ? 'on' : '', onclick: () => { tab = s; draw(); } }, (GACHA_MACHINES.find(m => m.id === s) || SHOPS.find(m => m.id === s)).name))));
    body.append(h('p', { class: 'muted', style: { margin: 0 } }, '마음에 드는 걸 골라서 바로 살 수 있어. 일반은 멸치, 레어·전설은 황금멸치!'));
    const grid = h('div', { class: 'cat-grid' });
    for (const it of itemsOf(tab).sort((a, b) => ['common', 'rare', 'legend'].indexOf(a.rarity) - ['common', 'rare', 'legend'].indexOf(b.rarity))) {
      const P = buyPrice(it.id), own = inv.has(it.id);
      grid.append(h('button', { class: 'cat-it ' + it.rarity + (own ? ' own' : ''), onclick: () => detail(it) }, iconImg(it.id, kind, 120), badge(it.rarity), h('b', {}, it.name),
        own ? h('small', { class: 'own-tag' }, '가지고 있음') : P ? h('small', { class: 'price' }, cur(P.currency), ' ' + P.price) : h('small', { class: 'muted' }, it.limited ? '판매 종료' : '뽑기로만'), it.limited ? h('span', { class: 'xmas-tag' }, '한정') : null));
    }
    body.append(grid);
  };
  const detail = it => itemDetail(it.id, ctx, { owned: inv.has(it.id), onBought: () => { inv.add(it.id); draw(); } });
  draw();
  return modal(title || '카탈로그', body);
}

export function itemDetail(id, ctx, { owned = false, onBought } = {}) {
  const it = ITEM[id], P = buyPrice(id), kind = ctx.me.equip.char || 'yellow';
  const wear = WEAR_TYPES.has(it.type);
  const stage = h('div', { class: 'try-stage' });
  const body = h('div', { class: 'list' }, wear ? stage : h('div', { class: 'try-ico' }, iconImg(id, kind, 220)),
    h('div', { class: 'row', style: { alignItems: 'center', gap: '8px' } }, badge(it.rarity), h('b', { style: { fontSize: '18px' } }, it.name)),
    h('p', { class: 'muted', style: { margin: 0 } }, `${TYPE_LABEL[it.type] || ''} · ${it.desc}`), it.limited ? h('p', { class: 'xmas-note' }, '크리스마스 한정 · 12월 25일까지만 판매') : null);
  let st = null;
  const close = () => { st && st.dispose(); };
  const m = modal(null, body, { onClose: close });
  if (wear) { const acc = withItem(ctx.me.equip.acc || [], id); st = miniStage(stage, { kind, acc, cam: [0, 1.5, 6.6], look: [0, 1.1, 0], fov: 28, ground: true, spin: it.type === 'bag' || it.type === 'key' ? 0.9 : 0.4 }); }
  const btns = h('div', { class: 'row' });
  if (owned) btns.append(h('button', { class: 'btn ghost grow', disabled: true }, '이미 가지고 있어'));
  else if (P) btns.append(h('button', { class: 'btn grow' + (P.currency === 'gold' ? ' gold' : ''), onclick: async () => {
    if (!(await confirmBox('살까?', `${it.name}을(를) ${P.currency === 'gold' ? '황금멸치' : '멸치'} ${P.price}마리에 살까?`, '살래!'))) return;
    const r = await ctx.api.shopBuy(id); if (!r.ok) return toast(r.msg);
    updateWallet(r.melchi, r.gold); await ctx.refreshMe(); toast(`${it.name} 샀어!`, 'good'); completeToast(r.complete); onBought && onBought(); m.close(); close();
    if (wear) resultsModal([{ item: id, dup: false, gold: 0 }], ctx, '새 아이템!');
  } }, '사기 ', cur(P.currency), ' ' + P.price));
  else btns.append(h('p', { class: 'muted', style: { margin: 0 } }, it.gift ? '크리스마스 선물로만 받을 수 있는 비매품이야' : it.limited ? '크리스마스 한정 판매가 끝났어 (가진 건 그대로 남아)' : '이건 가챠머신에서만 나와'));
  btns.append(h('button', { class: 'btn ghost', onclick: () => { m.close(); close(); } }, '닫기'));
  body.append(btns);
  return m;
}

// 가게 직원 메뉴: 아무거나 (멸치 랜덤) · 5연뽑 · 카탈로그
export async function shopMenu(shop, ctx, { say, staffSay } = {}) {
  const P = shop.price; const done = (await ctx.api.completedMachines()).includes(shop.id);
  const have = () => +(document.getElementById('w-melchi')?.textContent ?? ctx.me.melchi);
  const pull = async n => {
    m.close();
    say && say(n === 5 ? `${shop.ask.replace(/[!.]$/, '')} 다섯 번!` : shop.ask);
    const r = await ctx.api.shopPull(shop.id, n);
    if (!r.ok) { staffSay && staffSay('앗, 멸치가 모자란다냥…'); return toast(r.msg); }
    updateWallet(r.melchi, r.gold); ctx.refreshMe();
    staffSay && staffSay(shop.reply);
    setTimeout(() => resultsModal(r.results, ctx, n === 5 ? '5연뽑 결과' : '짜잔!', r.complete), 900);
  };
  const m = modal(shop.name, h('div', { class: 'list' },
    h('p', { class: 'muted', style: { margin: 0 } }, `직원냥: "어서오라냥! 무엇을 도와줄까냥?"`),
    done ? h('div', { class: 'allclear' }, ic('goldfish', 20), ' 올클리어! 여긴 다 모았어') : null,
    h('button', { class: 'btn block', disabled: done || have() < P, onclick: () => pull(1) }, `"${shop.ask}"`, h('small', { style: { marginLeft: '6px' } }, ic('fish', 16), ` ${P}`)),
    h('button', { class: 'btn block pink', disabled: done || have() < P * FIVE_MULT, onclick: () => pull(5) }, '5연뽑 ', h('small', {}, ic('fish', 16), ` ${P * FIVE_MULT} (1회 공짜)`)),
    h('button', { class: 'btn ghost block', onclick: () => lineupModal(ctx.api, ctx.me, shop.id, shop.name) }, L('search', '안에 뭐가 있어?')),
    h('button', { class: 'btn ghost block', onclick: () => { m.close(); catalogModal([shop.id], ctx, `${shop.name} 카탈로그`); } }, L('storage', '카탈로그 보고 골라 사기')),
    h('p', { class: 'muted', style: { margin: 0, fontSize: '12px' } }, '랜덤은 멸치로! 가진 게 또 나오면 일반은 멸치 절반, 레어는 황금멸치 1, 전설은 2로 돌려줘. 다 모으면 황금멸치 5!')));
  return m;
}
