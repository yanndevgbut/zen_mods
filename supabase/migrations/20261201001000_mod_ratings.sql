create table public.mod_ratings (
  app_id uuid not null references public.apps (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  score smallint not null check (score between 1 and 5),
  primary key (app_id, user_id)
);

create index mod_ratings_user_id_idx on public.mod_ratings (user_id);
alter table public.mod_ratings enable row level security;
revoke all on table public.mod_ratings from public, anon, authenticated;
grant select, insert (app_id, user_id, score), update (score) on public.mod_ratings to authenticated;

create policy "Mod ratings: own live rating"
  on public.mod_ratings for select to authenticated
  using (
    user_id = (select auth.uid())
    and exists (select 1 from public.apps where id = mod_ratings.app_id and status = 'Live')
  );

create policy "Mod ratings: insert own live rating"
  on public.mod_ratings for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
    and exists (select 1 from public.apps where id = mod_ratings.app_id and status = 'Live')
  );

create policy "Mod ratings: update own live rating"
  on public.mod_ratings for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
    and exists (select 1 from public.apps where id = mod_ratings.app_id and status = 'Live')
  );

-- Hold a share lock so status changes cannot race a vote. RLS alone uses a snapshot.
create function zen_private.require_live_mod_rating()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.apps where id = new.app_id and status = 'Live' for share;
  if not found then
    raise exception 'Only Live mods can be rated' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function zen_private.require_live_mod_rating() from public, anon, authenticated;

create trigger zen_require_live_mod_rating
  before insert or update on public.mod_ratings
  for each row execute function zen_private.require_live_mod_rating();

-- Public tally; only the caller's personal score is returned, never voter IDs.
create function public.get_mod_ratings(app_ids uuid[])
returns table (app_id uuid, average_score numeric, vote_count bigint, own_score smallint)
language sql stable security definer set search_path = '' as $$
  select r.app_id, round(avg(r.score), 1), count(*),
    max(r.score) filter (where r.user_id = (select auth.uid()))
  from public.mod_ratings r
  join public.apps a on a.id = r.app_id and a.status = 'Live'
  where r.app_id = any(app_ids)
  group by r.app_id;
$$;
revoke all on function public.get_mod_ratings(uuid[]) from public, anon, authenticated;
grant execute on function public.get_mod_ratings(uuid[]) to anon, authenticated;

-- Invoker keeps the upsert under RLS and never accepts a voter ID from its caller.
create function public.rate_mod(target_app_id uuid, new_score smallint)
returns void
language sql security invoker set search_path = '' as $$
  insert into public.mod_ratings (app_id, user_id, score)
  values (target_app_id, (select auth.uid()), new_score)
  on conflict (app_id, user_id) do update set score = excluded.score;
$$;
revoke all on function public.rate_mod(uuid, smallint) from public, anon, authenticated;
grant execute on function public.rate_mod(uuid, smallint) to authenticated;
