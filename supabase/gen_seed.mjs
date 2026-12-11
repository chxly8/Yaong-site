// js/data.js → supabase/seed.sql (아이템·가챠 기계 목록)
import fs from 'fs';
const D = await import(new URL('../js/data.js', import.meta.url));
const C = await import(new URL('../js/catalog.js', import.meta.url));
const q = v => `'${String(v).replace(/'/g, "''")}'`;
const items = [...D.CHARACTERS].map(i => {
  const data = i.type === 'char' ? { kind: i.kind, desc: i.desc } : i.type === 'acc' ? { key: i.key } : i.type === 'emoji' ? { emoji: i.emoji } : { bg: i.bg, kind: i.kind, acc: i.acc };
  return `(${q(i.id)},${q(i.type)},${q(i.name)},${q(i.rarity)},${q(JSON.stringify(data))})`;
});
const shopItems = C.ITEMS.map(i => `(${q(i.id)},${q(i.type)},${q(i.name)},${q(i.rarity)},${q(JSON.stringify({ src: i.src, look: i.look }))})`);
const sms = C.SHOP_MACHINES.map((m, i) => `(${q(m.id)},${q(m.name)},'melchi',${m.price},array[${m.pool.map(q).join(',')}],${q(JSON.stringify(m.rates))},${m.dupRefund ?? 1},${100 + i},${q(m.kind)})`);
const ms = [].map((m, i) => `(${q(m.id)},${q(m.name)},${q(m.currency)},${m.price},array[${m.pool.map(q).join(',')}],${q(JSON.stringify(m.rates))},${m.dupRefund ?? 1},${i})`);
const sql = `-- 아이템·가챠 기계 목록 (js/data.js 에서 자동 생성: node gen_seed.mjs). schema.sql 다음에 실행.
insert into public.items(id,type,name,rarity,data) values
${[...items, ...shopItems].join(',\n')}
on conflict (id) do update set type=excluded.type, name=excluded.name, rarity=excluded.rarity, data=excluded.data;


-- 상점가 가게(랜덤 뽑기) · 뽑기방 · 공부방 가챠머신
insert into public.gacha_machines(id,name,currency,price,pool,rates,dup_refund,sort,kind) values
${sms.join(',\n')}
on conflict (id) do update set name=excluded.name, currency=excluded.currency, price=excluded.price, pool=excluded.pool, rates=excluded.rates, dup_refund=excluded.dup_refund, sort=excluded.sort, kind=excluded.kind, active=true;

-- 고양이는 처음 고른 친구로 고정 → 캐릭터 가챠는 닫음. 옛 가챠샵 기계는 상점가로 바뀌어서 닫음 (뽑은 아이템·기록은 그대로 보존)
update public.gacha_machines set active = false where kind = 'machine';
-- 기본 이모지 3개 (승인된 사람 모두)
insert into public.inventory(user_id, item_id, source) select p.id, x, 'default' from public.profiles p, unnest(array['e_thumb','e_clap','e_study']) x where p.approved on conflict do nothing;
`;
fs.writeFileSync(new URL('./seed.sql', import.meta.url), sql); console.log('items', items.length + shopItems.length, 'machines', ms.length + sms.length);
