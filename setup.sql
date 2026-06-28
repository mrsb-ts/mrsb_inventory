create extension if not exists pgcrypto;

create table if not exists inventory_items (
  id uuid primary key default gen_random_uuid(),
  sku text unique not null,
  main text not null,
  sub text not null,
  name text not null,
  country text,
  shop text,
  local_price numeric default 0,
  currency text default 'USD',
  sale_price numeric default 0,
  krw_cost numeric default 0,
  fee numeric default 0,
  profit numeric default 0,
  profit_rate numeric default 0,
  status text default '보유중',
  note text,
  photos jsonb default '[]'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists inventory_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz default now()
);

alter table inventory_items enable row level security;
alter table inventory_settings enable row level security;

drop policy if exists "public read items" on inventory_items;
drop policy if exists "public insert items" on inventory_items;
drop policy if exists "public update items" on inventory_items;
drop policy if exists "public delete items" on inventory_items;
create policy "public read items" on inventory_items for select using (true);
create policy "public insert items" on inventory_items for insert with check (true);
create policy "public update items" on inventory_items for update using (true) with check (true);
create policy "public delete items" on inventory_items for delete using (true);

drop policy if exists "public read settings" on inventory_settings;
drop policy if exists "public insert settings" on inventory_settings;
drop policy if exists "public update settings" on inventory_settings;
create policy "public read settings" on inventory_settings for select using (true);
create policy "public insert settings" on inventory_settings for insert with check (true);
create policy "public update settings" on inventory_settings for update using (true) with check (true);
