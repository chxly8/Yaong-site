-- =====================================================================
-- 똥꼬양이 공부시키기 — Supabase 스키마
-- Supabase 대시보드 → SQL Editor 에 이 파일 전체를 붙여넣고 Run.
-- 그다음 seed.sql (아이템·가챠 기계 목록) 도 Run.
--
-- 원칙: 멸치·황금멸치·뽑기 결과·공부시간은 아래 서버 함수(RPC)로만 바뀜.
--       테이블에 직접 쓰는 건 RLS로 막혀 있음 (본인 데이터 읽기만 허용).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- 테이블 ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  login text unique not null,                         -- 로그인 아이디 (아이디@도메인 의 앞부분)
  nick text not null,
  role text not null default 'user' check (role in ('user','admin')),
  approved boolean not null default false,            -- 관리자가 승인해야 true
  melchi int not null default 0 check (melchi >= 0),
  gold int not null default 0 check (gold >= 0),
  remainder int not null default 0,                   -- 10분이 안 된 공부 초 (다음 멸치까지)
  starter text,                                       -- 처음 고른 고양이 (한 번 고르면 고정)
  equip jsonb not null default '{"char":null,"acc":[],"pfp":null}',
  goals jsonb not null default '{"day":120,"week":840,"month":3600}',   -- 분
  settings jsonb not null default '{}',
  seat int unique,                                    -- 스터디카페 지정좌석
  home_photo text,                                    -- Storage 경로
  last_seen timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.signup_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  login text not null, nick text not null,
  email text not null default '',                     -- 연락용 실제 이메일 (관리자·본인만 볼 수 있음)
  message text not null default '',                   -- 관리자에게 한마디 (30자)
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.items (
  id text primary key, type text not null check (type in ('char','acc','emoji','pfp')),
  name text not null, rarity text not null check (rarity in ('common','rare','legend')),
  data jsonb not null default '{}'                    -- 모델·그림 정보 (kind, key, emoji, bg, acc …)
);
create table if not exists public.gacha_machines (
  id text primary key, name text not null,
  currency text not null check (currency in ('melchi','gold')),
  price int not null check (price > 0),
  pool text[] not null,                               -- 들어 있는 아이템 id
  rates jsonb not null,                               -- {"common":70,"rare":25,"legend":5}
  dup_refund int not null default 1,
  active boolean not null default true,
  sort int not null default 0
);
create table if not exists public.inventory (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id text not null references public.items(id),
  source text not null default 'gacha',               -- gacha / gift / starter / default
  created_at timestamptz not null default now()
);
create index if not exists inventory_user on public.inventory(user_id);
-- 아이템은 종류마다 1개만 보유 (중복은 황금멸치로 바꿔 줌)
create unique index if not exists inventory_one on public.inventory(user_id, item_id);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('cafe','library','home')),
  host uuid not null references public.profiles(id),
  title text not null,
  visibility text not null check (visibility in ('public','friends','code','solo')),
  max_members int not null default 6 check (max_members between 1 and 12),
  code text,
  track text,
  custom_title boolean not null default false,
  members uuid[] not null default '{}',
  note text not null default '',
  created_at timestamptz not null default now()
);

alter table public.rooms add column if not exists invites uuid[] not null default '{}';
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  room_type text not null check (room_type in ('cafe','library','study','home')),
  room_id uuid,
  started_at timestamptz not null default now(),
  last_beat timestamptz not null default now(),
  ended_at timestamptz,
  seconds int not null default 0,
  paused boolean not null default false,
  pomodoro jsonb
);
create index if not exists sessions_user on public.study_sessions(user_id, started_at);

create table if not exists public.drink_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  session_id uuid not null references public.study_sessions(id) on delete cascade,
  size text not null, menu text, minutes int not null, cost int not null, mult numeric not null,
  refunded boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.profiles(id) on delete cascade,
  to_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  unique (from_id, to_id)
);
-- 알림 (친구 신청 · 초대 · 관리자 선물 · 자리 변경 · 공지 · 후원 시도 · 가입 신청). 앱은 최근 20개만 보여줌
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  from_id uuid references public.profiles(id) on delete set null,
  data jsonb not null default '{}',
  read boolean not null default false,
  claimed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);
create table if not exists public.gacha_logs (id bigserial primary key, user_id uuid, machine_id text, item_id text, dup boolean, created_at timestamptz default now());
create table if not exists public.gift_logs (id bigserial primary key, admin_id uuid, to_id uuid, melchi int, gold int, item_id text, note text, created_at timestamptz default now());
create table if not exists public.event_logs (id bigserial primary key, user_id uuid, day date, reward jsonb, claimed boolean not null default false, created_at timestamptz default now());
alter table public.event_logs add column if not exists claimed boolean not null default false;
update public.event_logs set claimed = true where claimed = false and created_at < now() - interval '2 days';

-- ---------- RLS: 직접 쓰기 금지, 읽기만 필요한 만큼 ----------
alter table public.profiles enable row level security;
alter table public.signup_requests enable row level security;
alter table public.items enable row level security;
alter table public.gacha_machines enable row level security;
alter table public.inventory enable row level security;
alter table public.rooms enable row level security;
alter table public.study_sessions enable row level security;
alter table public.drink_orders enable row level security;
alter table public.friendships enable row level security;
alter table public.gacha_logs enable row level security;
alter table public.gift_logs enable row level security;
alter table public.event_logs enable row level security;

-- 받침에 따라 '와/과'
create or replace function _wa(n text) returns text language sql immutable as $$
  select n || case when n ~ '[가-힣]$' and ((ascii(right(n,1)) - 44032) % 28) <> 0 then '과 ' else '와 ' end;
$$;

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from profiles where id = auth.uid() and role = 'admin' and approved) $$;
create or replace function public.is_approved() returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from profiles where id = auth.uid() and approved) $$;
create or replace function public.are_friends(a uuid, b uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from friendships where status='accepted' and ((from_id=a and to_id=b) or (from_id=b and to_id=a))) $$;

drop policy if exists p_profiles_read on public.profiles;
create policy p_profiles_read on public.profiles for select using (id = auth.uid() or (public.is_approved() and approved));
drop policy if exists p_items_read on public.items;
create policy p_items_read on public.items for select using (true);
drop policy if exists p_machines_read on public.gacha_machines;
create policy p_machines_read on public.gacha_machines for select using (true);
drop policy if exists p_inv_read on public.inventory;
create policy p_inv_read on public.inventory for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists p_rooms_read on public.rooms;
create policy p_rooms_read on public.rooms for select using (public.is_approved());
drop policy if exists p_sessions_read on public.study_sessions;
create policy p_sessions_read on public.study_sessions for select using (user_id = auth.uid());
drop policy if exists p_drinks_read on public.drink_orders;
create policy p_drinks_read on public.drink_orders for select using (user_id = auth.uid());
drop policy if exists p_friends_read on public.friendships;
create policy p_friends_read on public.friendships for select using (from_id = auth.uid() or to_id = auth.uid());
drop policy if exists p_req_read on public.signup_requests;
create policy p_req_read on public.signup_requests for select using (public.is_admin() or user_id = auth.uid());
drop policy if exists p_gift_read on public.gift_logs;
create policy p_gift_read on public.gift_logs for select using (public.is_admin() or to_id = auth.uid());
drop policy if exists p_gacha_read on public.gacha_logs;
create policy p_gacha_read on public.gacha_logs for select using (public.is_admin() or user_id = auth.uid());

-- ---------- 가입: 계정이 생기면 '승인 대기' 프로필 + 가입 신청 ----------
alter table public.signup_requests add column if not exists email text not null default '';
alter table public.signup_requests add column if not exists message text not null default '';
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare lg text := split_part(new.email, '@', 1); nk text := coalesce(new.raw_user_meta_data->>'nick', lg);
  em text := left(coalesce(new.raw_user_meta_data->>'contact_email', ''), 120); msg text := left(coalesce(new.raw_user_meta_data->>'message', ''), 30);
begin
  insert into profiles(id, login, nick) values (new.id, lg, left(nk, 10));
  insert into signup_requests(user_id, login, nick, email, message) values (new.id, lg, left(nk, 10), em, msg);
  -- 제작자 계정: 이 이메일로 가입하면 관리자 (아직 관리자가 한 명도 없을 때만 → 다른 사람이 나중에 같은 이메일을 적어도 관리자가 못 됨)
  if lower(em) = 'newchaelyn@gmail.com' and not exists (select 1 from profiles where role = 'admin') then
    update profiles set role = 'admin', approved = true, melchi = 10 where id = new.id;
    update signup_requests set status = 'approved' where user_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- 공통 확인
create or replace function public._me() returns profiles language plpgsql stable security definer set search_path = public as $$
declare p profiles; begin
  select * into p from profiles where id = auth.uid();
  if p.id is null then raise exception '로그인이 필요해요'; end if;
  if not p.approved then raise exception '아직 관리자 승인 대기 중이야'; end if;
  return p;
end $$;

-- ---------- 관리자 ----------
create or replace function public.admin_approve(req uuid) returns void language plpgsql security definer set search_path = public as $$
declare r signup_requests; s int;
begin
  if not is_admin() then raise exception '관리자만'; end if;
  select * into r from signup_requests where id = req and status = 'pending'; if r.id is null then return; end if;
  update signup_requests set status = 'approved' where id = req;
  select coalesce(min(n), (select coalesce(max(seat),0)+1 from profiles)) into s from generate_series(1, 28) n where n not in (select seat from profiles where seat is not null);
  update profiles set approved = true, melchi = 10, seat = s where id = r.user_id;
  insert into inventory(user_id, item_id, source) select r.user_id, x, 'default' from unnest(array['e_thumb','e_clap','e_study']) x;
end $$;
create or replace function public.admin_reject(req uuid) returns void language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception '관리자만'; end if; update signup_requests set status='rejected' where id=req; end $$;
create or replace function public.admin_gift(to_login text, p_melchi int, p_gold int, p_item text, p_note text) returns void language plpgsql security definer set search_path = public as $$
declare t uuid;
begin   -- 바로 넣지 않고 알림으로 보냄: 받는 사람이 알림에서 [받기]를 눌러야 들어감 (claim_gift)
  if not is_admin() then raise exception '관리자만'; end if;
  select id into t from profiles where login = to_login; if t is null then raise exception '없는 유저'; end if;
  if p_item is not null and p_item <> '' and not exists(select 1 from items where id = p_item) then raise exception '없는 아이템'; end if;
  perform _notify(t, 'gift', auth.uid(), jsonb_build_object('melchi', greatest(0, coalesce(p_melchi,0)), 'gold', greatest(0, coalesce(p_gold,0)), 'item', nullif(p_item,''), 'note', left(coalesce(p_note,''), 40)));
  insert into gift_logs(admin_id, to_id, melchi, gold, item_id, note) values (auth.uid(), t, p_melchi, p_gold, nullif(p_item,''), p_note);
end $$;
drop function if exists public.admin_set_seat(text, int);
create or replace function public.admin_set_seat(to_login text, p_seat int) returns jsonb language plpgsql security definer set search_path = public as $$
declare t profiles; o profiles; begin   -- 자리가 겹치면 서로 바꿔 주고, 바뀐 사람 모두에게 알림
  if not is_admin() then raise exception '관리자만'; end if;
  if p_seat < 1 or p_seat > 28 then raise exception '자리 번호를 확인해줘'; end if;
  select * into t from profiles where login = to_login; if t.id is null then raise exception '없는 유저'; end if;
  if t.seat = p_seat then return '{}'::jsonb; end if;
  select * into o from profiles where seat = p_seat and id <> t.id;
  update profiles set seat = null where id = t.id;
  if o.id is not null then update profiles set seat = t.seat where id = o.id; perform _notify(o.id, 'seat', auth.uid(), jsonb_build_object('seat', t.seat, 'old', p_seat)); end if;
  update profiles set seat = p_seat where id = t.id;
  perform _notify(t.id, 'seat', auth.uid(), jsonb_build_object('seat', p_seat, 'old', t.seat));
  return jsonb_build_object('swapped', o.nick);
end $$;

-- ---------- 내 정보 ----------
create or replace function public.touch_seen() returns timestamptz language plpgsql security definer set search_path = public as $$
declare prev timestamptz; begin select last_seen into prev from profiles where id = auth.uid(); update profiles set last_seen = now() where id = auth.uid(); return prev; end $$;
create or replace function public.choose_starter(p_kind text) returns void language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); begin
  if p.starter is not null then raise exception '이미 골랐어'; end if;
  if p_kind not in ('yellow','gray','black','calico','siamese') then raise exception '없는 고양이'; end if;
  update profiles set starter = p_kind, equip = jsonb_set(equip, '{char}', to_jsonb(p_kind)) where id = p.id;
  insert into inventory(user_id, item_id, source) values (p.id, 'char_' || p_kind, 'starter');
end $$;
create or replace function public.update_profile(p_nick text, p_pfp text, set_pfp boolean) returns void language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); begin
  if p_nick is not null then
    if length(p_nick) < 1 or length(p_nick) > 10 then raise exception '닉네임은 1~10자'; end if;
    update profiles set nick = p_nick where id = p.id;
  end if;
  if set_pfp then
    if p_pfp is not null and not exists(select 1 from inventory where user_id = p.id and item_id = p_pfp) then raise exception '없는 프로필 사진'; end if;
    update profiles set equip = jsonb_set(equip, '{pfp}', coalesce(to_jsonb(p_pfp), 'null'::jsonb)) where id = p.id;
  end if;
end $$;
create or replace function public.equip(p_char text, p_acc text[]) returns void language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); ok text[]; begin
  if p_char is not null then
    if p_char is distinct from p.starter then raise exception '고양이는 처음 고른 친구로 고정이야'; end if;
    update profiles set equip = jsonb_set(equip, '{char}', to_jsonb(p_char)) where id = p.id;
  end if;
  if p_acc is not null then
    select coalesce(array_agg(distinct a), '{}') into ok from unnest(p_acc) a where exists(select 1 from inventory where user_id = p.id and item_id = a);
    update profiles set equip = jsonb_set(equip, '{acc}', to_jsonb(ok)) where id = p.id;
  end if;
end $$;
create or replace function public.set_goals(p_goals jsonb) returns void language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); begin update profiles set goals = goals || p_goals where id = p.id; end $$;
create or replace function public.set_settings(p_settings jsonb) returns void language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); begin
  if length(p_settings::text) > 2000 then raise exception '설정이 너무 커'; end if;
  update profiles set settings = settings || p_settings where id = p.id; end $$;
create or replace function public.set_home_photo(p_path text) returns void language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); begin update profiles set home_photo = p_path where id = p.id; end $$;

-- ---------- 가챠 (서버에서만 추첨) ----------
create or replace function public.gacha_pull(p_machine text, p_count int) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); m gacha_machines; cost int; r numeric; rar text; k text; v numeric; it text; dup boolean; res jsonb := '[]'; gold_gain int; i int;
begin
  if p_count not in (1, 10) then raise exception '1회 또는 10연만'; end if;
  select * into m from gacha_machines where id = p_machine and active; if m.id is null then raise exception '없는 기계'; end if;
  cost := case when p_count = 10 then m.price * 9 else m.price end;
  if m.currency = 'gold' then
    if p.gold < cost then raise exception '황금멸치가 부족해'; end if;
    update profiles set gold = gold - cost where id = p.id;
  else
    if p.melchi < cost then raise exception '멸치가 부족해'; end if;
    update profiles set melchi = melchi - cost where id = p.id;
  end if;
  for i in 1..p_count loop
    r := random() * 100; rar := null;
    for k, v in select key, value::numeric from jsonb_each_text(m.rates) loop
      r := r - v; if r < 0 then rar := k; exit; end if;
    end loop;
    select x into it from unnest(m.pool) x join items on items.id = x where items.rarity = coalesce(rar, items.rarity) order by random() limit 1;
    if it is null then select x into it from unnest(m.pool) x order by random() limit 1; end if;
    dup := exists(select 1 from inventory where user_id = p.id and item_id = it);
    gold_gain := case when dup then m.dup_refund else 0 end;
    if dup then update profiles set gold = gold + gold_gain where id = p.id; end if;
    if not dup then insert into inventory(user_id, item_id, source) values (p.id, it, 'gacha'); end if;   -- 중복이면 아이템 대신 황금멸치만
    insert into gacha_logs(user_id, machine_id, item_id, dup) values (p.id, m.id, it, dup);
    res := res || jsonb_build_object('item', it, 'dup', dup, 'gold', gold_gain);
  end loop;
  return jsonb_build_object('results', res, 'melchi', (select melchi from profiles where id = p.id), 'gold', (select gold from profiles where id = p.id));
end $$;

-- ---------- 홈 말풍선 이벤트 (하루 첫 호출에 60% 확률, 그중 8%는 황금멸치) ----------
-- 홈 깜짝 선물: 하루 한 번 정해지고, 비눗방울을 눌러 '받기' 전까진 지갑에 안 들어감 (새로고침해도 사라지지 않음)
create or replace function public.home_event() returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); rw jsonb := null; e event_logs; today date := (now() at time zone 'Asia/Seoul')::date;
begin
  select * into e from event_logs where user_id = p.id and day = today order by id limit 1;
  if e.id is not null then
    if not e.claimed then return e.reward; end if;
    return null;
  end if;
  if random() < 0.6 then
    if random() < 0.08 then rw := '{"gold":1}'; else rw := jsonb_build_object('melchi', 1 + floor(random()*3)::int); end if;
    insert into event_logs(user_id, day, reward) values (p.id, today, rw);
  end if;
  return rw;
end $$;
create or replace function public.claim_home_gift() returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); e event_logs; today date := (now() at time zone 'Asia/Seoul')::date;
begin
  update event_logs set claimed = true where id = (select id from event_logs where user_id = p.id and day = today and not claimed order by id limit 1) and not claimed returning * into e;
  if e.id is null then return null; end if;
  update profiles set gold = gold + coalesce((e.reward->>'gold')::int, 0), melchi = melchi + coalesce((e.reward->>'melchi')::int, 0) where id = p.id;
  return e.reward;
end $$;

-- ---------- 공부 시간 ----------
create or replace function public.study_start(p_room_type text, p_room uuid, p_pomodoro jsonb) returns study_sessions language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); s study_sessions; begin
  update study_sessions set ended_at = last_beat where user_id = p.id and ended_at is null;   -- 끝내지 않은 예전 기록 정리
  insert into study_sessions(user_id, room_type, room_id, pomodoro) values (p.id, p_room_type, p_room, p_pomodoro) returning * into s;
  return s;
end $$;
-- 1분마다 '아직 공부 중' 신호. 마지막 신호 뒤로 최대 75초만 인정.
create or replace function public.study_heartbeat(p_session uuid, p_studying boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); s study_sessions; add_sec int := 0; got int := 0; rem int; d drink_orders; back int := null; dj jsonb := null;
begin
  select * into s from study_sessions where id = p_session and user_id = p.id for update;
  if s.id is null or s.ended_at is not null then return jsonb_build_object('ok', false); end if;
  if p_studying and not s.paused then add_sec := least(75, greatest(0, extract(epoch from now() - s.last_beat)::int)); end if;
  update study_sessions set seconds = seconds + add_sec, last_beat = now() where id = s.id returning * into s;
  rem := p.remainder + add_sec; got := rem / 600; rem := rem % 600;
  update profiles set remainder = rem, melchi = melchi + got where id = p.id;
  select * into d from drink_orders where session_id = s.id and not refunded;
  if d.id is not null and s.seconds >= d.minutes * 60 then
    back := round(d.cost * d.mult); update drink_orders set refunded = true where id = d.id;
    update profiles set melchi = melchi + back where id = p.id; dj := jsonb_build_object('size', d.size);
  end if;
  return jsonb_build_object('ok', true, 'sec', s.seconds, 'got', got, 'melchi', (select melchi from profiles where id = p.id), 'gold', (select gold from profiles where id = p.id),
    'refund', case when back is null then null else jsonb_build_object('back', back, 'drink', dj) end);
end $$;
create or replace function public.study_pause(p_session uuid, p_paused boolean) returns void language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); begin
  perform study_heartbeat(p_session, not p_paused);
  update study_sessions set paused = p_paused, last_beat = now() where id = p_session and user_id = p.id;
end $$;
create or replace function public.study_end(p_session uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); r jsonb; begin
  r := study_heartbeat(p_session, true);
  update study_sessions set ended_at = now() where id = p_session and user_id = p.id;
  return r;
end $$;
create or replace function public.order_drink(p_session uuid, p_size text, p_menu text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); mins int; c int; mu numeric; begin
  select x.m, x.c, x.u into mins, c, mu from (values ('tall',30,2,2.0),('grande',60,4,2.5),('venti',90,6,3.0)) as x(s,m,c,u) where x.s = p_size;
  if mins is null then raise exception '없는 사이즈'; end if;
  if p.melchi < c then raise exception '멸치가 부족해'; end if;
  if not exists(select 1 from study_sessions where id = p_session and user_id = p.id and ended_at is null) then raise exception '공부 기록이 없어'; end if;
  update profiles set melchi = melchi - c where id = p.id;
  insert into drink_orders(user_id, session_id, size, menu, minutes, cost, mult) values (p.id, p_session, p_size, p_menu, mins, c, mu);
  return jsonb_build_object('melchi', p.melchi - c);
end $$;

-- ---------- 통계 (본인 또는 친구만) ----------
create or replace function public.study_stats(p_login text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me profiles := _me(); t profiles; tz text := 'Asia/Seoul'; d0 timestamptz; w0 timestamptz; m0 timestamptz;
begin
  select * into t from profiles where login = coalesce(p_login, me.login);
  if t.id is null then return null; end if;
  if t.id <> me.id and not are_friends(me.id, t.id) then return null; end if;
  d0 := date_trunc('day', now() at time zone tz) at time zone tz;
  w0 := date_trunc('week', now() at time zone tz) at time zone tz;
  m0 := date_trunc('month', now() at time zone tz) at time zone tz;
  return jsonb_build_object(
    'byType', (select jsonb_build_object('cafe', coalesce(sum(seconds) filter (where room_type='cafe'),0), 'library', coalesce(sum(seconds) filter (where room_type='library'),0),
                                          'study', coalesce(sum(seconds) filter (where room_type='study'),0), 'home', coalesce(sum(seconds) filter (where room_type='home'),0)) from study_sessions where user_id = t.id),
    'today', (select coalesce(sum(seconds),0) from study_sessions where user_id = t.id and started_at >= d0),
    'week', (select coalesce(sum(seconds),0) from study_sessions where user_id = t.id and started_at >= w0),
    'month', (select coalesce(sum(seconds),0) from study_sessions where user_id = t.id and started_at >= m0),
    'daily', (select jsonb_agg(coalesce((select sum(seconds) from study_sessions where user_id = t.id and started_at >= w0 + (i || ' day')::interval and started_at < w0 + ((i+1) || ' day')::interval),0) order by i) from generate_series(0,6) i),
    'weeks', (select jsonb_agg(coalesce((select sum(seconds) from study_sessions where user_id = t.id and started_at >= w0 - ((4-i)*7 || ' day')::interval and started_at < w0 - ((3-i)*7 || ' day')::interval),0) order by i) from generate_series(0,4) i),
    'goals', t.goals);
end $$;

-- ---------- 친구 ----------
create or replace function public.search_users(q text) returns setof jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', login, 'nick', nick, 'equip', equip, 'starter', starter) from profiles
  where approved and role = 'user' and id <> auth.uid() and (login ilike '%' || q || '%' or nick ilike '%' || q || '%') and public.is_approved() limit 20 $$;
create or replace function public.send_friend(to_login text) returns void language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); t uuid; begin
  select id into t from profiles where login = to_login and approved; if t is null or t = p.id then raise exception '없는 친구'; end if;
  if exists(select 1 from friendships where (from_id = p.id and to_id = t) or (from_id = t and to_id = p.id)) then raise exception '이미 친구거나 신청 중이야'; end if;
  insert into friendships(from_id, to_id) values (p.id, t);
end $$;
create or replace function public.respond_friend(fid uuid, accept boolean) returns void language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); begin
  if accept then update friendships set status = 'accepted' where id = fid and to_id = p.id;
  else delete from friendships where id = fid and to_id = p.id; end if;
end $$;
create or replace function public.cancel_friend(fid uuid) returns void language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); begin delete from friendships where id = fid and (from_id = p.id or to_id = p.id); end $$;

-- ---------- 공부방 ----------
create or replace function public._room_json(r rooms, viewer uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', r.id, 'type', r.type, 'title', r.title, 'visibility', r.visibility, 'max', r.max_members, 'track', r.track, 'note', r.note,
    'code', case when r.host = viewer then r.code else null end, 'locked', r.visibility = 'code',
    'host', (select login from profiles where id = r.host), 'hostNick', (select nick from profiles where id = r.host),
    'members', (select coalesce(jsonb_agg(login), '[]') from profiles where id = any(r.members)), 'memberCount', coalesce(array_length(r.members,1),0)) $$;
create or replace function public.list_rooms(q text) returns setof jsonb language sql stable security definer set search_path = public as $$
  select _room_json(r, auth.uid()) from rooms r
  where public.is_approved() and coalesce(array_length(r.members,1),0) > 0
    and (r.visibility in ('public','code') or r.host = auth.uid() or (r.visibility = 'friends' and are_friends(auth.uid(), r.host)))
    and (coalesce(q,'') = '' or r.title ilike '%'||q||'%')
  order by r.created_at desc limit 50 $$;
create or replace function public.get_room(p_room uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select _room_json(r, auth.uid()) from rooms r where r.id = p_room and public.is_approved() $$;
alter table rooms add column if not exists custom_title boolean not null default false;
drop function if exists public.create_room(text, text, int);
drop function if exists public.update_room(uuid, text, int, text, boolean);
create or replace function public.create_room(p_type text, p_visibility text, p_max int, p_title text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); r rooms; begin
  insert into rooms(type, host, title, custom_title, visibility, max_members, code, track, members)
  values (p_type, p.id, coalesce(nullif(left(btrim(p_title), 20), ''), _wa(p.nick) || case p_type when 'cafe' then '카페' when 'library' then '도서관' else '줌' end), nullif(btrim(coalesce(p_title, '')), '') is not null, p_visibility,
          case when p_visibility = 'solo' then 1 else greatest(1, least(12, p_max)) end,
          case when p_visibility = 'code' then lpad((floor(random()*9000)+1000)::int::text, 4, '0') end,
          case when p_type = 'home' then null else 'lofi1' end, array[p.id]) returning * into r;
  return _room_json(r, p.id);
end $$;
create or replace function public.join_room(p_room uuid, p_code text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); r rooms; begin
  select * into r from rooms where id = p_room for update; if r.id is null then raise exception '방이 닫혔어'; end if;
  if p.id = any(r.members) then return _room_json(r, p.id); end if;
  if coalesce(array_length(r.members,1),0) >= r.max_members then raise exception '방이 꽉 찼어'; end if;
  if not (p.id = any(coalesce(r.invites, '{}'))) then   -- 초대받은 친구는 바로 들어옴
    if r.visibility = 'code' and coalesce(p_code,'') <> r.code then raise exception '입장 코드가 달라'; end if;
    if r.visibility = 'friends' and not are_friends(p.id, r.host) then raise exception '친구만 들어갈 수 있는 방이야'; end if;
    if r.visibility = 'solo' then raise exception '혼공 방이야'; end if;
  end if;
  update rooms set members = array_append(members, p.id) where id = r.id returning * into r;
  return _room_json(r, p.id);
end $$;
create or replace function public.update_room(p_room uuid, p_visibility text, p_max int, p_track text, set_track boolean, p_title text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); r rooms; begin
  select * into r from rooms where id = p_room;
  -- 카페는 방에 있는 누구나 직원에게 노래만 바꿔달라고 할 수 있음
  if r.host <> p.id and not (r.type = 'cafe' and p.id = any(r.members) and set_track and p_visibility is null and p_max is null and p_title is null) then raise exception '방장만 바꿀 수 있어'; end if;
  if p_max is not null and greatest(1, least(12, p_max)) < coalesce(array_length((select members from rooms where id = p_room),1),0) then raise exception '지금 있는 인원보다 적게는 못 줄여'; end if;
  update rooms set visibility = coalesce(p_visibility, visibility), max_members = case when coalesce(p_visibility, visibility) = 'solo' then 1 else greatest(1, least(12, coalesce(p_max, max_members))) end,
    code = case when coalesce(p_visibility, visibility) = 'code' then coalesce(code, lpad((floor(random()*9000)+1000)::int::text, 4, '0')) else code end,
    track = case when set_track then p_track else track end,
    custom_title = case when p_title is null then custom_title else btrim(p_title) <> '' end,
    title = case when p_title is null then title when btrim(p_title) <> '' then left(btrim(p_title), 20)
                 else _wa((select nick from profiles where id = r.host)) || case r.type when 'cafe' then '카페' when 'library' then '도서관' else '줌' end end
    where id = p_room returning * into r;
  return _room_json(r, p.id);
end $$;
create or replace function public.leave_room(p_room uuid, new_host_login text, p_note text) returns void language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); r rooms; nh uuid; begin
  select * into r from rooms where id = p_room for update; if r.id is null then return; end if;
  update rooms set members = array_remove(members, p.id) where id = r.id returning * into r;
  if r.host = p.id then
    if coalesce(array_length(r.members,1),0) = 0 then delete from rooms where id = r.id; return; end if;
    select id into nh from profiles where login = new_host_login and id = any(r.members);
    nh := coalesce(nh, r.members[1]);
    update rooms set host = nh, note = coalesce(p_note,''), title = case when r.custom_title then r.title else _wa((select nick from profiles where id = nh)) || case r.type when 'cafe' then '카페' when 'library' then '도서관' else '줌' end end where id = r.id;
  end if;
end $$;

-- 일반 유저는 함수만 부를 수 있게
revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant usage on schema public to anon, authenticated;

-- ================= 상점가 (2026-12 추가 · 기존 데이터는 그대로 두고 덧붙임) =================
alter table public.items drop constraint if exists items_type_check;
alter table public.items add constraint items_type_check check (type in ('char','acc','emoji','pfp','hair','outfit','hat','bag','bg','fig','key','pen','book','sleeve','ear'));
alter table public.gacha_machines add column if not exists kind text not null default 'machine';   -- machine(옛 가챠) · shop(가게 랜덤) · gacha(뽑기방) · room(공부방)
alter table public.profiles add column if not exists photo text;                                   -- 프로필 사진 Storage 경로

-- 올클리어 기록 (한 뽑기를 다 모으면 황금멸치 5, 한 번만)
create table if not exists public.gacha_completes (user_id uuid references public.profiles(id) on delete cascade, machine_id text, created_at timestamptz default now(), primary key (user_id, machine_id));
alter table public.gacha_completes enable row level security;
drop policy if exists p_complete_read on public.gacha_completes;
create policy p_complete_read on public.gacha_completes for select using (user_id = auth.uid());
create or replace function public._check_complete(p_user uuid, m gacha_machines) returns int language plpgsql security definer set search_path = public as $$
begin
  if exists(select 1 from unnest(m.pool) x where not exists(select 1 from inventory where user_id = p_user and item_id = x)) then return 0; end if;
  insert into gacha_completes(user_id, machine_id) values (p_user, m.id) on conflict do nothing;
  if not found then return 0; end if;
  update profiles set gold = gold + 5 where id = p_user; return 5;
end $$;
create or replace function public.completed_machines() returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(m.id), '{}') from gacha_machines m where m.active and m.kind in ('shop','gacha','room')
    and not exists(select 1 from unnest(m.pool) x where not exists(select 1 from inventory where user_id = auth.uid() and item_id = x)); $$;

-- 가게 랜덤 뽑기: 1회 또는 5연뽑 (5연뽑 = 1회 가격 × 4)
-- 중복: 일반 = 1회 값 절반(내림, 최소 1) 멸치, 레어 = 황금멸치 1, 전설 = 황금멸치 2 / 다 모은 뽑기는 못 뽑음
create or replace function public.shop_pull(p_machine text, p_count int) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); m gacha_machines; cost int; r numeric; rar text; k text; v numeric; it text; it_rar text; dup boolean; res jsonb := '[]'; g int; ml int; i int; bonus int := 0;
begin
  if p_count not in (1, 5) then raise exception '1회 또는 5연뽑만 돼'; end if;
  select * into m from gacha_machines where id = p_machine and active and kind in ('shop','gacha','room'); if m.id is null then raise exception '없는 가게'; end if;
  if not exists(select 1 from unnest(m.pool) x where not exists(select 1 from inventory where user_id = p.id and item_id = x)) then raise exception '이미 다 모았어! 올클리어 축하해'; end if;
  cost := case when p_count = 5 then m.price * 4 else m.price end;
  if p.melchi < cost then raise exception '멸치가 부족해'; end if;
  update profiles set melchi = melchi - cost where id = p.id;
  for i in 1..p_count loop
    r := random() * 100; rar := null;
    for k, v in select key, value::numeric from jsonb_each_text(m.rates) loop r := r - v; if r < 0 then rar := k; exit; end if; end loop;
    select x into it from unnest(m.pool) x join items on items.id = x where items.rarity = coalesce(rar, 'common') order by random() limit 1;
    if it is null then select x into it from unnest(m.pool) x order by random() limit 1; end if;
    select rarity into it_rar from items where id = it;
    dup := exists(select 1 from inventory where user_id = p.id and item_id = it);
    g := 0; ml := 0;
    if dup then
      if it_rar = 'common' then ml := greatest(1, m.price / 2); elsif it_rar = 'legend' then g := 2; else g := 1; end if;
      update profiles set gold = gold + g, melchi = melchi + ml where id = p.id;
    else insert into inventory(user_id, item_id, source) values (p.id, it, 'shop'); end if;
    insert into gacha_logs(user_id, machine_id, item_id, dup) values (p.id, m.id, it, dup);
    res := res || jsonb_build_object('item', it, 'dup', dup, 'gold', g, 'melchi', ml);
    if bonus = 0 then bonus := _check_complete(p.id, m); end if;
  end loop;
  return jsonb_build_object('results', res, 'melchi', (select melchi from profiles where id = p.id), 'gold', (select gold from profiles where id = p.id),
    'complete', case when bonus > 0 then jsonb_build_object('machine', m.id, 'gold', bonus) else null end);
end $$;

-- 확정 구매: 일반 = 랜덤가 × 2 멸치, 레어 = 랜덤가 황금멸치, 전설 = 랜덤가 × 2 황금멸치 (공부방 소품은 뽑기로만)
create or replace function public.shop_buy(p_item text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); m gacha_machines; it items; price int; cur text; bonus int := 0;
begin
  select * into it from items where id = p_item; if it.id is null then raise exception '없는 물건'; end if;
  select * into m from gacha_machines where active and kind in ('shop','gacha') and p_item = any(pool) limit 1;
  if m.id is null then raise exception '이건 살 수 없는 물건이야'; end if;
  if exists(select 1 from inventory where user_id = p.id and item_id = p_item) then raise exception '이미 가지고 있어'; end if;
  if it.rarity = 'common' then cur := 'melchi'; price := m.price * 2; elsif it.rarity = 'rare' then cur := 'gold'; price := m.price; else cur := 'gold'; price := m.price * 2; end if;
  if cur = 'melchi' then
    if p.melchi < price then raise exception '멸치가 부족해'; end if; update profiles set melchi = melchi - price where id = p.id;
  else
    if p.gold < price then raise exception '황금멸치가 부족해'; end if; update profiles set gold = gold - price where id = p.id;
  end if;
  insert into inventory(user_id, item_id, source) values (p.id, p_item, 'buy');
  insert into gacha_logs(user_id, machine_id, item_id, dup) values (p.id, 'buy', p_item, false);
  bonus := _check_complete(p.id, m);
  return jsonb_build_object('melchi', (select melchi from profiles where id = p.id), 'gold', (select gold from profiles where id = p.id),
    'complete', case when bonus > 0 then jsonb_build_object('machine', m.id, 'gold', bonus) else null end);
end $$;

-- 고양이 바꾸기: 황금멸치 30
create or replace function public.change_cat(p_kind text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); begin
  if p_kind not in ('yellow','gray','black','calico','siamese') then raise exception '없는 고양이'; end if;
  if p_kind = p.starter then raise exception '지금 고양이랑 같아'; end if;
  if p.gold < 30 then raise exception '황금멸치 30마리가 필요해'; end if;
  update profiles set gold = gold - 30, starter = p_kind, equip = jsonb_set(equip, '{char}', to_jsonb(p_kind)) where id = p.id;
  insert into inventory(user_id, item_id, source) values (p.id, 'char_' || p_kind, 'change') on conflict do nothing;
  return jsonb_build_object('gold', (select gold from profiles where id = p.id));
end $$;

create or replace function public.set_photo(p_path text) returns void language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); begin
  if p_path is not null and split_part(p_path, '/', 1) <> p.id::text then raise exception '내 사진만 올릴 수 있어'; end if;
  update profiles set photo = p_path where id = p.id; end $$;

-- 프로필 사진 저장소: 비공개 버킷, 내 폴더에만 쓰기, 승인된 사람만 보기
insert into storage.buckets (id, name, public) values ('profile-photos', 'profile-photos', false) on conflict (id) do nothing;
drop policy if exists "pfp own write" on storage.objects;
drop policy if exists "pfp own update" on storage.objects;
drop policy if exists "pfp own delete" on storage.objects;
drop policy if exists "pfp approved read" on storage.objects;
create policy "pfp own write" on storage.objects for insert to authenticated with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "pfp own update" on storage.objects for update to authenticated using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "pfp own delete" on storage.objects for delete to authenticated using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "pfp approved read" on storage.objects for select to authenticated using (bucket_id = 'profile-photos' and public.is_approved());

-- ================= 예전 악세사리·이모지·프사 정리 (2026-12-11 요청) =================
delete from public.inventory where item_id like 'acc\_%' or item_id like 'emo\_%' or item_id like 'pfp\_%';
delete from public.gacha_logs where item_id like 'acc\_%' or item_id like 'emo\_%' or item_id like 'pfp\_%';
update public.profiles set equip = jsonb_set(jsonb_set(equip, '{pfp}', 'null'::jsonb), '{acc}',
  coalesce((select jsonb_agg(a) from jsonb_array_elements_text(equip->'acc') a where a !~ '^(acc_|emo_|pfp_)'), '[]'::jsonb));
delete from public.gacha_machines where kind = 'machine';
delete from public.items where id like 'acc\_%' or id like 'emo\_%' or id like 'pfp\_%';
-- 새 기본 이모지 (이미 있는 사람은 건너뜀). items 가 seed.sql 로 들어간 뒤에만 실행되므로 seed.sql 끝에서도 한 번 더 실행함

-- ================= 친구 초대 =================
alter table public.rooms add column if not exists invites uuid[] not null default '{}';   -- 초대받은 친구는 코드·친구공개·혼공 방에도 들어올 수 있음
drop function if exists public.invite_friend(text, uuid);
create or replace function public.invite_friend(to_login text, p_room uuid, p_where jsonb default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); t uuid; r rooms; begin
  select id into t from profiles where login = to_login and approved; if t is null then raise exception '없는 친구'; end if;
  if not public.are_friends(p.id, t) then raise exception '친구에게만 초대를 보낼 수 있어'; end if;
  if p_room is not null then
    select * into r from rooms where id = p_room; if r.id is null then raise exception '방이 없어'; end if;
    if not (p.id = any(r.members)) then raise exception '내가 있는 방만 초대할 수 있어'; end if;
    update rooms set invites = (select array_agg(distinct x) from unnest(invites || t) x) where id = p_room;
  end if;
  perform _notify(t, 'invite', p.id, case when p_where is not null then p_where when p_room is null then jsonb_build_object('kind', 'street', 'host', p.login) else jsonb_build_object('kind', 'room', 'roomId', p_room, 'title', r.title) end);
  return jsonb_build_object('to', t);
end $$;

-- ---------- 알림 ----------
alter table notifications drop constraint if exists notifications_kind_check;   -- 예전 버전의 종류 제한 풀기 (편지 'feedback' 추가)
alter table notifications add constraint notifications_kind_check check (kind in ('friend','invite','gift','seat','notice','donate','signup','feedback'));
alter table notifications enable row level security;
drop policy if exists "own notifications" on notifications;
create policy "own notifications" on notifications for select to authenticated using (user_id = auth.uid());   -- 쓰기는 아래 함수로만
do $$ begin alter publication supabase_realtime add table public.notifications; exception when others then null; end $$;   -- 실시간 알림
create or replace function public._notify(p_to uuid, p_kind text, p_from uuid, p_data jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into notifications(user_id, kind, from_id, data) values (p_to, p_kind, p_from, coalesce(p_data, '{}'));
  -- 오래된 알림 정리 (40개 넘으면, 안 받은 선물은 남김)
  delete from notifications where user_id = p_to and id in (select id from notifications where user_id = p_to order by created_at desc offset 40) and not (kind = 'gift' and not claimed);
end $$;
create or replace function public.my_notifications() returns setof jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', n.id, 'kind', n.kind, 'from', f.login, 'nick', coalesce(f.nick, case when n.kind in ('gift','notice','seat') then '관리자' else '' end), 'data', n.data, 'at', extract(epoch from n.created_at) * 1000, 'read', n.read, 'claimed', n.claimed,
    'state', case when n.kind = 'friend' then coalesce((select case when fr.status = 'accepted' then 'accepted' else 'pending' end from friendships fr where fr.id = (n.data->>'fid')::uuid), 'gone') end,
    'pending', case when n.kind = 'signup' then (select count(*) from signup_requests where status = 'pending') end)
  from notifications n left join profiles f on f.id = n.from_id where n.user_id = auth.uid() order by n.created_at desc limit 20;
$$;
create or replace function public.read_notifications() returns void language sql security definer set search_path = public as $$ update notifications set read = true where user_id = auth.uid() and not read; $$;
create or replace function public.claim_gift(p_nid uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); n notifications; g jsonb; dup int := 0; begin
  select * into n from notifications where id = p_nid and user_id = p.id and kind = 'gift' for update;
  if n.id is null then raise exception '없는 선물이야'; end if; if n.claimed then raise exception '이미 받은 선물이야'; end if;
  g := n.data;
  update profiles set melchi = melchi + coalesce((g->>'melchi')::int, 0), gold = gold + coalesce((g->>'gold')::int, 0) where id = p.id;
  if coalesce(g->>'item', '') <> '' then
    if exists(select 1 from inventory where user_id = p.id and item_id = g->>'item') then update profiles set gold = gold + 1 where id = p.id; dup := 1;
    else insert into inventory(user_id, item_id, source) values (p.id, g->>'item', 'gift'); end if;
  end if;
  update notifications set claimed = true, read = true where id = n.id;
  return jsonb_build_object('melchi', coalesce((g->>'melchi')::int, 0), 'gold', coalesce((g->>'gold')::int, 0) + dup, 'item', g->>'item', 'dup', dup = 1);
end $$;
-- 빨간 우체통: 관리자에게 개선사항·피드백 편지 (하루 10통, 500자)
create table if not exists public.feedback_letters (id bigserial primary key, user_id uuid references public.profiles(id) on delete set null, body text not null, created_at timestamptz not null default now());
alter table public.feedback_letters enable row level security;
drop policy if exists "admin read letters" on public.feedback_letters;
create policy "admin read letters" on public.feedback_letters for select to authenticated using (public.is_admin());
create or replace function public.send_feedback(p_text text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); a uuid; n int := 0; t text := trim(coalesce(p_text, '')); begin
  if not p.approved then raise exception '승인된 계정만 보낼 수 있어'; end if;
  if char_length(t) < 2 then raise exception '두 글자 이상 적어줘'; end if; if char_length(t) > 500 then raise exception '500자까지 쓸 수 있어'; end if;
  if (select count(*) from feedback_letters where user_id = p.id and created_at > now() - interval '1 day') >= 10 then raise exception '오늘은 편지를 많이 보냈어. 내일 또 보내줘!'; end if;
  insert into feedback_letters(user_id, body) values (p.id, t);
  for a in select id from profiles where role = 'admin' loop perform _notify(a, 'feedback', p.id, jsonb_build_object('text', t)); n := n + 1; end loop;
  return jsonb_build_object('admins', n);
end $$;
create or replace function public.donate_try() returns void language plpgsql security definer set search_path = public as $$
declare p profiles := _me(); a uuid; begin for a in select id from profiles where role = 'admin' loop perform _notify(a, 'donate', p.id, '{}'); end loop; end $$;
create or replace function public.admin_notice(p_text text) returns void language plpgsql security definer set search_path = public as $$
declare u uuid; begin
  if not is_admin() then raise exception '관리자만'; end if; if coalesce(trim(p_text), '') = '' then raise exception '공지 내용을 적어줘'; end if;
  for u in select id from profiles where approved and role <> 'admin' loop perform _notify(u, 'notice', auth.uid(), jsonb_build_object('text', left(trim(p_text), 80))); end loop;
end $$;
create or replace function public.seat_map() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(seat::text, jsonb_build_object('uid', login, 'nick', nick)), '{}') from profiles where seat is not null and approved;
$$;
-- 친구 신청 · 가입 신청이 오면 알림
create or replace function public._friend_notify() returns trigger language plpgsql security definer set search_path = public as $$
begin if new.status = 'pending' then perform _notify(new.to_id, 'friend', new.from_id, jsonb_build_object('fid', new.id)); end if; return new; end $$;
drop trigger if exists friend_notify on friendships;
create trigger friend_notify after insert on friendships for each row execute function public._friend_notify();
create or replace function public._signup_notify() returns trigger language plpgsql security definer set search_path = public as $$
declare a uuid; begin for a in select id from profiles where role = 'admin' loop perform _notify(a, 'signup', null, jsonb_build_object('nick', new.nick)); end loop; return new; end $$;
drop trigger if exists signup_notify on signup_requests;
create trigger signup_notify after insert on signup_requests for each row execute function public._signup_notify();

-- 이미 그 이메일로 가입해 둔 계정이 있으면 (관리자가 아직 없을 때만) 관리자로 지정
update profiles set role = 'admin', approved = true where id = (select r.user_id from signup_requests r where lower(r.email) = 'newchaelyn@gmail.com' order by r.created_at limit 1) and not exists (select 1 from profiles where role = 'admin');
update signup_requests set status = 'approved' where lower(email) = 'newchaelyn@gmail.com' and user_id in (select id from profiles where role = 'admin');
-- 관리자도 스터디카페 지정석을 가짐 (비어 있는 가장 작은 번호)
do $$ declare a uuid; s int; begin
  for a in select id from profiles where role = 'admin' and seat is null loop
    select min(n) into s from generate_series(1, 28) n where n not in (select seat from profiles where seat is not null);
    if s is not null then update profiles set seat = s where id = a; end if;
  end loop;
end $$;

grant execute on all functions in schema public to authenticated;
revoke execute on function public._notify(uuid, text, uuid, jsonb) from authenticated, anon;
revoke execute on function public.handle_new_user() from authenticated, anon;

-- ---------- 집 사진 저장소 (Storage) ----------
-- 집 사진 버킷(비공개)과 정책을 자동으로 만듦 (경로 규칙: home-photos/<내 uuid>/home.jpg)
insert into storage.buckets (id, name, public) values ('home-photos', 'home-photos', false) on conflict (id) do nothing;
drop policy if exists "own photo write" on storage.objects; drop policy if exists "own photo update" on storage.objects; drop policy if exists "own photo delete" on storage.objects; drop policy if exists "approved read" on storage.objects;
create policy "own photo write" on storage.objects for insert to authenticated with check (bucket_id = 'home-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own photo update" on storage.objects for update to authenticated using (bucket_id = 'home-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own photo delete" on storage.objects for delete to authenticated using (bucket_id = 'home-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "approved read" on storage.objects for select to authenticated using (bucket_id = 'home-photos' and public.is_approved());

-- ---------- 첫 관리자 ----------
-- 사이트를 올린 뒤 '이메일' 칸에 newchaelyn@gmail.com 을 적어 회원가입하면 자동으로 관리자가 돼 (승인 필요 없음).
-- 단, 관리자가 아직 한 명도 없을 때만 적용돼서, 나중에 다른 사람이 같은 이메일을 적어도 관리자가 될 수 없어.
-- 혹시 안 됐다면 SQL Editor 에서: update public.profiles set role = 'admin', approved = true where login = '내아이디';
