begin;

alter type public.request_status add value if not exists 'in_progress';

create or replace function zen_private.record_request_review()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status is distinct from new.status then
    if new.status::text = 'in_progress' or old.status::text = 'in_progress' then
      if old.status::text <> 'approved' or new.status::text <> 'in_progress'
        or not zen_private.is_admin() then
        raise insufficient_privilege using message = 'Invalid request status transition';
      end if;
    end if;
    if new.status = 'pending' then
      new.reviewed_by := null;
      new.reviewed_at := null;
    else
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    end if;
  end if;
  return new;
end;
$$;

commit;
