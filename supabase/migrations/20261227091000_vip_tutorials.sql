begin;

create table public.vip_tutorials (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  video_url text not null check (
    char_length(video_url) <= 2048 and video_url ~* '^https://[^[:space:]"<>]+$'
  ),
  sort_order integer not null default 0 check (sort_order between 0 and 9999),
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index vip_tutorials_feed_idx on public.vip_tutorials (is_published, sort_order, created_at desc);

alter table public.vip_tutorials enable row level security;
revoke all on public.vip_tutorials from public, anon, authenticated;
grant select, insert, update, delete on public.vip_tutorials to authenticated;

create policy "VIP members read published tutorials" on public.vip_tutorials
  for select to authenticated
  using (
    is_published and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.plan = 'VIP'
    )
  );

create policy "Admins manage tutorials" on public.vip_tutorials
  for all to authenticated
  using ((select zen_private.is_admin()))
  with check ((select zen_private.is_admin()));

commit;
