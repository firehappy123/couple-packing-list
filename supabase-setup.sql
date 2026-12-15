-- 在 Supabase 控制台左侧点击「SQL Editor」->「New query」，粘贴下面全部内容并点击「Run」即可

create table if not exists public.packing_rooms (
  room_code text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text not null default ''
);

-- 授予匿名密钥对表的读写权限（新版 Supabase 必需）
grant usage on schema public to anon;
grant select, insert, update on public.packing_rooms to anon;

-- 开启行级安全策略（RLS），并允许匿名密钥按房间暗号读写
alter table public.packing_rooms enable row level security;

drop policy if exists "Allow anon read packing_rooms" on public.packing_rooms;
create policy "Allow anon read packing_rooms"
  on public.packing_rooms
  for select
  to anon
  using (true);

drop policy if exists "Allow anon insert packing_rooms" on public.packing_rooms;
create policy "Allow anon insert packing_rooms"
  on public.packing_rooms
  for insert
  to anon
  with check (true);

drop policy if exists "Allow anon update packing_rooms" on public.packing_rooms;
create policy "Allow anon update packing_rooms"
  on public.packing_rooms
  for update
  to anon
  using (true)
  with check (true);
