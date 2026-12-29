begin;

create table public.digital_products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) <= 120),
  description text not null check (char_length(btrim(description)) between 1 and 2000),
  price integer not null check (price between 0 and 100000000),
  icon_url text check (icon_url is null or char_length(icon_url) <= 2048),
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index digital_products_active_created_idx on public.digital_products (status, created_at desc);

alter table public.digital_products enable row level security;
revoke all on public.digital_products from public, anon, authenticated;
grant select on public.digital_products to anon, authenticated;

create policy "Public active products" on public.digital_products for select to anon, authenticated
  using (status = 'active');

commit;
