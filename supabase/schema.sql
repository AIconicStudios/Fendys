-- =====================================================================
--  Fendy's Lux — database setup
--  Paste this whole file into Supabase → SQL Editor → New query → Run.
--  Safe to run more than once.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Admins: only users listed here can manage products and orders.
-- ---------------------------------------------------------------------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
grant execute on function public.is_admin() to anon, authenticated;

drop policy if exists "admins read self" on public.admins;
create policy "admins read self" on public.admins
  for select to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- updated_at helper
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------
create table if not exists public.products (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  brand            text,
  category         text not null default 'Perfumes',
  size             text,                       -- e.g. 100ml, 50g
  description      text,
  price            numeric(10,2) not null check (price >= 0),
  compare_at_price numeric(10,2) check (compare_at_price is null or compare_at_price >= 0),
  stock            integer not null default 0 check (stock >= 0),
  images           text[] not null default '{}',
  featured         boolean not null default false,
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists products_active_idx on public.products (active, created_at desc);

drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

alter table public.products enable row level security;

drop policy if exists "products public read" on public.products;
create policy "products public read" on public.products
  for select using (active or public.is_admin());

drop policy if exists "products admin insert" on public.products;
create policy "products admin insert" on public.products
  for insert to authenticated with check (public.is_admin());

drop policy if exists "products admin update" on public.products;
create policy "products admin update" on public.products
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "products admin delete" on public.products;
create policy "products admin delete" on public.products
  for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------
-- Store settings (single row)
-- ---------------------------------------------------------------------
create table if not exists public.settings (
  id            integer primary key default 1 check (id = 1),
  delivery_fee  numeric(10,2) not null default 0 check (delivery_fee >= 0),
  delivery_note text default 'Nationwide delivery. We will contact you on WhatsApp to confirm.',
  pickup_note   text default 'Pick up at Oyibi, Accra. We will WhatsApp you when your order is ready.',
  announcement  text default 'Nationwide delivery ✦ Pickup at Oyibi ✦ 100% authentic',
  updated_at    timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

alter table public.settings enable row level security;

drop policy if exists "settings public read" on public.settings;
create policy "settings public read" on public.settings for select using (true);

drop policy if exists "settings admin update" on public.settings;
create policy "settings admin update" on public.settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Orders (created only by the "paystack" Edge Function)
-- ---------------------------------------------------------------------
create table if not exists public.orders (
  id             uuid primary key default gen_random_uuid(),
  reference      text not null unique,
  status         text not null default 'pending'
                 check (status in ('pending','paid','processing','shipped','delivered','cancelled')),
  customer_name  text not null,
  customer_email text not null,
  customer_phone text not null,
  fulfilment     text not null default 'delivery' check (fulfilment in ('delivery','pickup')),
  address        text,
  city           text,
  note           text,
  items          jsonb not null,               -- [{id,name,price,qty,image,size}]
  subtotal       numeric(10,2) not null,
  delivery_fee   numeric(10,2) not null default 0,
  total          numeric(10,2) not null,
  paid_at        timestamptz,
  paystack       jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_status_idx  on public.orders (status);

drop trigger if exists orders_touch on public.orders;
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

alter table public.orders enable row level security;

drop policy if exists "orders admin read" on public.orders;
create policy "orders admin read" on public.orders
  for select to authenticated using (public.is_admin());

drop policy if exists "orders admin update" on public.orders;
create policy "orders admin update" on public.orders
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "orders admin delete" on public.orders;
create policy "orders admin delete" on public.orders
  for delete to authenticated using (public.is_admin());

-- Marks an order paid exactly once and reduces stock. Server-only.
create or replace function public.mark_order_paid(p_reference text, p_amount bigint, p_payload jsonb)
returns public.orders
language plpgsql security definer set search_path = public
as $$
declare
  o    public.orders;
  item jsonb;
begin
  select * into o from public.orders where reference = p_reference for update;
  if not found then
    raise exception 'Order % not found', p_reference;
  end if;
  if o.status <> 'pending' then
    return o;                                   -- already handled
  end if;
  if p_amount < round(o.total * 100) then
    raise exception 'Amount paid (%) is less than order total', p_amount;
  end if;

  update public.orders
     set status = 'paid', paid_at = now(), paystack = p_payload
   where id = o.id
   returning * into o;

  for item in select * from jsonb_array_elements(o.items) loop
    update public.products
       set stock = greatest(stock - (item->>'qty')::int, 0)
     where id = (item->>'id')::uuid;
  end loop;

  return o;
end $$;
revoke execute on function public.mark_order_paid(text, bigint, jsonb) from public, anon, authenticated;

-- Lets a customer check their order with reference + phone number.
create or replace function public.track_order(p_reference text, p_phone text)
returns table (
  reference text, status text, fulfilment text, items jsonb,
  subtotal numeric, delivery_fee numeric, total numeric,
  created_at timestamptz, paid_at timestamptz, updated_at timestamptz
)
language sql stable security definer set search_path = public
as $$
  select o.reference, o.status, o.fulfilment, o.items, o.subtotal, o.delivery_fee, o.total,
         o.created_at, o.paid_at, o.updated_at
    from public.orders o
   where upper(o.reference) = upper(trim(p_reference))
     and right(regexp_replace(o.customer_phone, '\D', '', 'g'), 9)
       = right(regexp_replace(p_phone, '\D', '', 'g'), 9)
   limit 1;
$$;
grant execute on function public.track_order(text, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Product image storage (public bucket, admin-only uploads)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880,
        array['image/webp','image/jpeg','image/png'])
on conflict (id) do update set public = true;

drop policy if exists "product images public read" on storage.objects;
create policy "product images public read" on storage.objects
  for select using (bucket_id = 'product-images');

drop policy if exists "product images admin insert" on storage.objects;
create policy "product images admin insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product images admin update" on storage.objects;
create policy "product images admin update" on storage.objects
  for update to authenticated using (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product images admin delete" on storage.objects;
create policy "product images admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'product-images' and public.is_admin());

-- =====================================================================
-- LAST STEP (run separately, after creating the owner's login under
-- Authentication → Users → Add user). Replace the email below:
--
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'OWNER-EMAIL@example.com';
-- =====================================================================
