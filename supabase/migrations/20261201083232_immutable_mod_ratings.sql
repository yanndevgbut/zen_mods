begin;

-- A user can submit only one score per mod; existing scores stay in the tally.
revoke update (score) on public.mod_ratings from authenticated;
revoke update, delete on public.mod_ratings from public, anon, authenticated;
drop policy "Mod ratings: update own live rating" on public.mod_ratings;

create or replace function public.rate_mod(target_app_id uuid, new_score smallint)
returns void
language sql security invoker set search_path = '' as $$
  insert into public.mod_ratings (app_id, user_id, score)
  values (target_app_id, (select auth.uid()), new_score);
$$;

commit;
