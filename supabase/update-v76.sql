-- 7Seven · оновлення до v76: доступ до «Файл для Аркулятора» і хто які заміри бачить.
-- Запускати один раз: Supabase → SQL Editor → New query → вставити весь файл → Run. Можна запускати повторно.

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
