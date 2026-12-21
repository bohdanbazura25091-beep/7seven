-- 7Seven · оновлення бази для v80: ціни товарів із сайту-каталогу (price.seven-steli.com.ua, WooCommerce).
-- Запустити один раз у Supabase → SQL Editor. Безпечно запускати повторно.
-- Таблицю наповнює лише хмарна функція shop-sync (ключ сервісу), програма тільки читає.
-- Ціни й так публічні на сайті, тому читати може будь-хто з publishable-ключем (і без входу в хмару) — замірник теж бачить ціни кутиків.

create table if not exists public.shop_products (
  woo_id        int primary key,            -- ID товару в WooCommerce
  sku           text,                       -- «Артикул» (поки порожній; коли заповнять — стане головним ключем)
  name          text,
  status        text,                       -- publish / draft / private …
  stock_status  text,                       -- instock / outofstock / onbackorder
  currency      text,                       -- UAH / USD (із символу товару custom_currency_symbol)
  unit          text,                       -- шт / м … (мета unit/_unit або атрибут «Одиниця виміру»)
  regular_price numeric,
  sale_price    numeric,
  price         numeric,
  tiers         jsonb not null default '[]', -- qty_tiers: [{from, price}] — ціна від кількості
  image_url     text,
  woo_modified  timestamptz,
  synced_at     timestamptz not null default now()
);
create index if not exists shop_products_sku on public.shop_products (sku) where sku is not null and sku <> '';

create table if not exists public.shop_sync_log (
  id        bigint generated always as identity primary key,
  at        timestamptz not null default now(),
  by_user   uuid,
  products  int,
  pages     int,
  error     text
);

alter table public.shop_products enable row level security;
alter table public.shop_sync_log enable row level security;

drop policy if exists shop_r on public.shop_products;
create policy shop_r on public.shop_products for select to anon, authenticated using (true);
-- запису для anon/authenticated немає: пише лише функція shop-sync через service_role

drop policy if exists shop_log_r on public.shop_sync_log;
create policy shop_log_r on public.shop_sync_log for select to authenticated
  using (exists (select 1 from public.members m where m.user_id = auth.uid() and m.role = 'owner'));
