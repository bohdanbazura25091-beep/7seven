-- 7Seven · креслярка замірника → Supabase
-- Запускати один раз: Supabase → SQL Editor → New query → вставити весь файл → Run.
-- Нічого секретного тут немає. Доступ до даних обмежують правила RLS нижче.

-- ---------- Фірма і люди ----------
create table if not exists public.orgs (
  id   uuid primary key default gen_random_uuid(),
  name text not null
);

create table if not exists public.members (
  org_id  uuid not null references public.orgs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role    text not null default 'measurer' check (role in ('owner','measurer','production')),
  primary key (org_id, user_id)
);
alter table public.members add column if not exists email text;
alter table public.members add column if not exists name  text;

-- чи входить поточний користувач у фірму (security definer — щоб правила не зациклювались)
create or replace function public.is_member(o uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.members m where m.org_id = o and m.user_id = auth.uid()) $$;

create or replace function public.is_owner(o uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.members m where m.org_id = o and m.user_id = auth.uid() and m.role = 'owner') $$;

-- ---------- Об'єкти (заміри + кошториси + креслення) ----------
-- data — весь об'єкт так, як його зберігає програма (той самий JSON, що в історії на телефоні).
-- Решта колонок — копії полів для пошуку і списку.
create table if not exists public.estimates (
  id          text primary key,                 -- id об'єкта з програми (E.id)
  org_id      uuid not null references public.orgs(id) on delete cascade,
  created_by  uuid not null default auth.uid() references auth.users(id),
  updated_by  uuid default auth.uid() references auth.users(id),
  client_name text,
  phone       text,
  addr        text,
  mdate       date,                             -- дата заміру
  status      text,
  ord         text,                             -- номер замовлення
  total       numeric,
  area        numeric,
  saved       bigint not null,                  -- час збереження на телефоні, мс (для «новіша зміна перемагає»)
  deleted     boolean not null default false,   -- видалення м'яке: щоб інші телефони теж його прибрали
  data        jsonb not null,
  updated_at  timestamptz not null default now()
);
create index if not exists estimates_org_upd on public.estimates (org_id, updated_at);

-- ---------- Налаштування фірми (прайс, профілі, полотна) ----------
create table if not exists public.settings (
  org_id     uuid primary key references public.orgs(id) on delete cascade,
  data       jsonb not null,
  saved      bigint not null,
  updated_at timestamptz not null default now()
);

-- updated_at ставить сервер, а не телефон
create or replace function public.touch() returns trigger language plpgsql as
$$ begin new.updated_at = now(); new.updated_by = auth.uid(); return new; end $$;
drop trigger if exists estimates_touch on public.estimates;
create trigger estimates_touch before insert or update on public.estimates for each row execute function public.touch();
create or replace function public.touch2() returns trigger language plpgsql as
$$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before insert or update on public.settings for each row execute function public.touch2();

-- новіша зміна перемагає: старіша (менший saved) не перезапише новішу
create or replace function public.keep_newer() returns trigger language plpgsql as
$$ begin if tg_op = 'UPDATE' and new.saved < old.saved then return null; end if; return new; end $$;
drop trigger if exists estimates_newer on public.estimates;
create trigger estimates_newer before update on public.estimates for each row execute function public.keep_newer();
drop trigger if exists settings_newer on public.settings;
create trigger settings_newer before update on public.settings for each row execute function public.keep_newer();

-- ---------- Правила доступу (RLS): уся фірма бачить усе своє, чуже — ніхто ----------
alter table public.orgs      enable row level security;
alter table public.members   enable row level security;
alter table public.estimates enable row level security;
alter table public.settings  enable row level security;

drop policy if exists orgs_r on public.orgs;
create policy orgs_r on public.orgs for select using (public.is_member(id));

drop policy if exists members_r on public.members;
create policy members_r on public.members for select using (public.is_member(org_id));
drop policy if exists members_w on public.members;
create policy members_w on public.members for all using (public.is_owner(org_id)) with check (public.is_owner(org_id));

drop policy if exists est_r on public.estimates;
create policy est_r on public.estimates for select using (public.is_member(org_id));
drop policy if exists est_i on public.estimates;
create policy est_i on public.estimates for insert with check (public.is_member(org_id));
drop policy if exists est_u on public.estimates;
create policy est_u on public.estimates for update using (public.is_member(org_id)) with check (public.is_member(org_id));
-- справжнє видалення рядка — лише власник (у програмі видалення м'яке: deleted = true)
drop policy if exists est_d on public.estimates;
create policy est_d on public.estimates for delete using (public.is_owner(org_id));

drop policy if exists set_r on public.settings;
create policy set_r on public.settings for select using (public.is_member(org_id));
drop policy if exists set_w on public.settings;
create policy set_w on public.settings for all using (public.is_member(org_id)) with check (public.is_member(org_id));

-- ---------- Сховище файлів: JSON-копії і фото ----------
-- шлях файлу завжди починається з id фірми: <org_id>/...
insert into storage.buckets (id, name, public) values ('backups','backups',false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('photos','photos',false)  on conflict (id) do nothing;

drop policy if exists files_r on storage.objects;
create policy files_r on storage.objects for select
  using (bucket_id in ('backups','photos') and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists files_i on storage.objects;
create policy files_i on storage.objects for insert
  with check (bucket_id in ('backups','photos') and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists files_u on storage.objects;
create policy files_u on storage.objects for update
  using (bucket_id in ('backups','photos') and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists files_d on storage.objects;
create policy files_d on storage.objects for delete
  using (bucket_id in ('backups','photos') and public.is_owner(((storage.foldername(name))[1])::uuid));

-- ---------- Заявки: людина реєструється сама, власник підтверджує ----------
-- Після реєстрації в програмі створюється заявка. Поки власник її не підтвердив,
-- людина нічого не бачить у хмарі і нічого туди не відправляє (дані лише на її телефоні).
create table if not exists public.join_requests (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  org_id     uuid not null references public.orgs(id) on delete cascade,
  email      text,
  name       text,                -- ім'я, яке людина вказала при реєстрації
  phone      text,
  created_at timestamptz not null default now()
);
alter table public.join_requests enable row level security;
drop policy if exists jr_i on public.join_requests;
create policy jr_i on public.join_requests for insert with check (user_id = auth.uid());
drop policy if exists jr_r on public.join_requests;
create policy jr_r on public.join_requests for select using (user_id = auth.uid() or public.is_owner(org_id));
drop policy if exists jr_d on public.join_requests;
create policy jr_d on public.join_requests for delete using (user_id = auth.uid() or public.is_owner(org_id));

-- власник підтверджує: людина стає членом фірми з потрібною роллю, заявка зникає
create or replace function public.approve_request(uid uuid, r text default 'measurer') returns void
language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  select org_id into o from public.join_requests where user_id = uid;
  if o is null then raise exception 'Заявку не знайдено'; end if;
  if not public.is_owner(o) then raise exception 'Підтверджувати може лише власник'; end if;
  if r not in ('owner','measurer','production') then raise exception 'Невідома роль'; end if;
  insert into public.members(org_id, user_id, role, email, name)
    select o, uid, r, j.email, j.name from public.join_requests j where j.user_id = uid
    on conflict (org_id, user_id) do update set role = excluded.role;
  delete from public.join_requests where user_id = uid;
end $$;
-- відхилити = просто видалити заявку (delete from join_requests), це дозволено власнику

-- ---------- Вхід із програми: хто я і в якій фірмі ----------
-- Програма викликає це після кожного входу.
-- Перший, хто зареєструється після запуску цього файлу, стає ВЛАСНИКОМ (створюється фірма 7Seven).
-- Усі наступні потрапляють у заявки, і власник підтверджує їх у програмі: Налаштування → Хмара.
create or replace function public.cloud_hello(p_name text default '', p_phone text default '') returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); mo uuid; mr text; o uuid; em text;
begin
  if u is null then raise exception 'Потрібно увійти'; end if;
  select email into em from auth.users where id = u;
  select org_id, role into mo, mr from public.members where user_id = u limit 1;
  if mo is not null then return json_build_object('org_id', mo, 'role', mr); end if;
  if not exists (select 1 from public.orgs) then
    insert into public.orgs(name) values ('7Seven') returning id into o;
    insert into public.members(org_id, user_id, role, email, name) values (o, u, 'owner', em, nullif(p_name, ''));
    return json_build_object('org_id', o, 'role', 'owner');
  end if;
  select id into o from public.orgs limit 1;
  insert into public.join_requests(user_id, org_id, email, name, phone)
    values (u, o, em, nullif(p_name, ''), nullif(p_phone, ''))
    on conflict (user_id) do nothing;
  return json_build_object('pending', true);
end $$;

-- ---------- Оновлення v76 (те саме, що supabase/update-v76.sql) ----------
-- кому власник увімкнув «Файл для Аркулятора (.glc)»
alter table public.members add column if not exists ark boolean not null default false;

-- власник і виробництво бачать усі заміри фірми, замірник — лише свої
create or replace function public.sees_all(o uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.members m where m.org_id = o and m.user_id = auth.uid() and m.role in ('owner','production')) $$;
grant execute on function public.sees_all(uuid) to authenticated;

drop policy if exists est_r on public.estimates;
create policy est_r on public.estimates for select
  using (public.is_member(org_id) and (created_by = auth.uid() or public.sees_all(org_id)));
drop policy if exists est_u on public.estimates;
create policy est_u on public.estimates for update
  using (public.is_member(org_id) and (created_by = auth.uid() or public.sees_all(org_id)))
  with check (public.is_member(org_id));

-- вхід із програми: тепер повертає ще й ark (доступ до файлу для Аркулятора)
create or replace function public.cloud_hello(p_name text default '', p_phone text default '') returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); mo uuid; mr text; ma boolean; o uuid; em text;
begin
  if u is null then raise exception 'Потрібно увійти'; end if;
  select email into em from auth.users where id = u;
  select org_id, role, ark into mo, mr, ma from public.members where user_id = u limit 1;
  if mo is not null then return json_build_object('org_id', mo, 'role', mr, 'ark', (mr = 'owner' or ma)); end if;
  if not exists (select 1 from public.orgs) then
    insert into public.orgs(name) values ('7Seven') returning id into o;
    insert into public.members(org_id, user_id, role, email, name) values (o, u, 'owner', em, nullif(p_name, ''));
    return json_build_object('org_id', o, 'role', 'owner', 'ark', true);
  end if;
  select id into o from public.orgs limit 1;
  insert into public.join_requests(user_id, org_id, email, name, phone)
    values (u, o, em, nullif(p_name, ''), nullif(p_phone, ''))
    on conflict (user_id) do nothing;
  return json_build_object('pending', true);
end $$;

-- ---------- Доступ для програми (увійшли користувачі; решту обмежують правила RLS) ----------
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.orgs, public.members, public.estimates, public.settings, public.join_requests to authenticated;
grant execute on function public.cloud_hello(text, text), public.approve_request(uuid, text), public.is_member(uuid), public.is_owner(uuid) to authenticated;
