-- 7Seven · оновлення бази для v 1.42: щоденна копія замірів і сповіщення власнику в Telegram.
-- Запустити один раз: Supabase → SQL Editor → New query → вставити весь файл → Run. Повторний запуск безпечний.
-- Таблиць програми файл не змінює. Секретів тут немає: ключ бота вводиться окремо, у Vault (KRESLYARKA.md, розділ «Автоматизації»).

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- ================= 1. Щоденна копія =================
-- Окрема схема, з програми й інтернету недоступна. Однаковий вміст зберігається один раз, тож 14 копій займають небагато.
create schema if not exists kopii;
revoke all on schema kopii from public, anon, authenticated;

create table if not exists kopii.vmist (       -- вміст рядка: k = e (замір), s (налаштування), m (людина)
  k text not null, id text not null, h text not null, r jsonb not null, primary key (k, id, h));
create table if not exists kopii.dni (         -- що було в який день
  day date not null, k text not null, id text not null, h text not null, primary key (day, k, id));

create or replace function kopii.zrobyty() returns int language plpgsql set search_path = '' as $$
declare d date := (now() at time zone 'UTC')::date; n int;
begin
  -- порожню базу не копіюємо, щоб вона не витіснила добрі копії
  if not exists (select 1 from public.estimates) then return 0; end if;
  create temp table t_k on commit drop as
    select q.k, q.id, md5(q.r::text) as h, q.r from (
      select 'e' as k, e.id::text as id, to_jsonb(e) as r from public.estimates e
      union all select 's', s.org_id::text, to_jsonb(s) from public.settings s
      union all select 'm', m.org_id::text || '/' || m.user_id::text, to_jsonb(m) from public.members m) q;
  insert into kopii.vmist (k, id, h, r) select k, id, h, r from pg_temp.t_k on conflict do nothing;
  delete from kopii.dni where day = d;
  insert into kopii.dni (day, k, id, h) select d, k, id, h from pg_temp.t_k;
  select count(*) into n from pg_temp.t_k where k = 'e';
  drop table pg_temp.t_k;
  -- лишаємо 14 останніх копій
  delete from kopii.dni where day not in (select x.day from (select distinct day from kopii.dni) x order by x.day desc limit 14);
  delete from kopii.vmist v where not exists (select 1 from kopii.dni q where q.k = v.k and q.id = v.id and q.h = v.h);
  return n;
end $$;

-- які копії є:  select * from kopii.spysok();
create or replace function kopii.spysok() returns table (den date, zamiriv bigint) language sql set search_path = '' as
$$ select day, count(*) from kopii.dni where k = 'e' group by day order by day desc $$;

-- повернути зниклі й видалені заміри з копії за день:  select kopii.vidnovyty('2026-12-24');
-- повернути один замір таким, як був того дня:         select kopii.vidnovyty('2026-12-24', 'id заміру');
-- наявних замірів перший варіант не чіпає
create or replace function kopii.vidnovyty(den date, zamir text default null) returns int
language plpgsql set search_path = '' as $$
declare n int; t bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  if not exists (select 1 from kopii.dni where day = den) then raise exception 'Копії за % немає', den; end if;
  insert into public.estimates as e (id, org_id, created_by, updated_by, client_name, phone, addr, mdate, status, ord, total, area, saved, deleted, data)
    select x.id, x.org_id, x.created_by, x.updated_by, x.client_name, x.phone, x.addr, x.mdate, x.status, x.ord, x.total, x.area,
           greatest(t, x.saved + 1, coalesce(c.saved, 0) + 1), false, x.data
      from kopii.dni q join kopii.vmist v on v.k = q.k and v.id = q.id and v.h = q.h
      cross join lateral jsonb_populate_record(null::public.estimates, v.r) x
      left join public.estimates c on c.id = x.id
     where q.day = den and q.k = 'e' and not x.deleted
       and case when zamir is null then c.id is null or c.deleted else x.id = zamir end
    on conflict (id) do update set client_name = excluded.client_name, phone = excluded.phone, addr = excluded.addr, mdate = excluded.mdate,
      status = excluded.status, ord = excluded.ord, total = excluded.total, area = excluded.area, saved = excluded.saved, deleted = false, data = excluded.data;
  get diagnostics n = row_count;
  return n;
end $$;

-- ================= 2. Сповіщення в Telegram =================
-- Раз на 2 хвилини перевіряє, що нового, і пише власнику. На збереження замірів не впливає: лише читає.
-- У повідомленнях немає клієнтів, телефонів і адрес — тільки ім'я замірника й подія.
create schema if not exists spov;
revoke all on schema spov from public, anon, authenticated;
create table if not exists spov.stan (k text primary key, v text not null);
create table if not exists spov.bachyly (k text primary key, at timestamptz not null default now());
create table if not exists spov.cherha (id bigint generated always as identity primary key, txt text not null,
  req bigint, sprob int not null default 0, at timestamptz not null default now(), nadisl timestamptz);

-- усе, що сталось і про що ще не повідомляли
create or replace function spov.novi() returns table (k text, vyd text, uid uuid) language sql stable set search_path = '' as $$
  select 'z:' || e.id, 'z', e.created_by from public.estimates e
   where not e.deleted and not exists (select 1 from public.members m where m.org_id = e.org_id and m.user_id = e.created_by and m.role = 'owner')
     and not exists (select 1 from spov.bachyly b where b.k = 'z:' || e.id)
  union all
  select 'p:' || e.id || ':' || (e.data->'vp'->>'t'), 'p', case when e.data->'vp'->>'u' ~ '^[0-9a-f-]{36}$' then (e.data->'vp'->>'u')::uuid end
    from public.estimates e
   where not e.deleted and e.data->'vp'->>'t' is not null
     and not exists (select 1 from public.members m where m.org_id = e.org_id and m.role = 'owner' and m.user_id::text = e.data->'vp'->>'u')
     and not exists (select 1 from spov.bachyly b where b.k = 'p:' || e.id || ':' || (e.data->'vp'->>'t'))
  union all
  select 'f:' || o.name, 'f', substring(o.name from '/fb/\d+-([0-9a-f-]{36})\.json$')::uuid from storage.objects o
   where o.bucket_id = 'backups' and o.name ~ '/fb/\d+-[0-9a-f-]{36}\.json$'
     and not exists (select 1 from public.members m where m.role = 'owner' and m.user_id::text = substring(o.name from '/fb/\d+-([0-9a-f-]{36})\.json$'))
     and not exists (select 1 from spov.bachyly b where b.k = 'f:' || o.name)
$$;

create or replace function spov.krok() returns void language plpgsql set search_path = '' as $$
declare tok text; chat text; rq bigint; st int; body text; q record; d date := (now() at time zone 'UTC')::date;
begin
  select trim(decrypted_secret) into tok from vault.decrypted_secrets where name = 'tg_token';
  if coalesce(tok, '') = '' then return; end if;                  -- бота ще не підключено
  select v into chat from spov.stan where k = 'chat';

  if chat is null then                                            -- чекаємо, поки власник напише боту «7seven»
    select v::bigint into rq from spov.stan where k = 'req';
    if rq is not null then
      select status_code, content into st, body from net._http_response where id = rq;
      if st = 200 then
        select u->'message'->'chat'->>'id' into chat from jsonb_array_elements(body::jsonb->'result') u
         where lower(trim(u->'message'->>'text')) = '7seven' and u->'message'->'chat'->>'type' = 'private' limit 1;
      end if;
    end if;
    if chat is null then
      insert into spov.stan values ('req', net.http_get('https://api.telegram.org/bot' || tok || '/getUpdates')::text)
        on conflict (k) do update set v = excluded.v;
      return;
    end if;
    insert into spov.stan values ('chat', chat);
    insert into spov.bachyly (k) select n.k from spov.novi() n on conflict do nothing;   -- старе не надсилаємо
    insert into spov.cherha (txt) values ('✅ Сповіщення креслярки 7Seven підключено');
  end if;

  -- нове → одне повідомлення на людину й подію
  for q in with n as (select * from spov.novi()), i as (insert into spov.bachyly (k) select n.k from n on conflict do nothing)
           select n.vyd, count(*) c, coalesce((select max(coalesce(m.name, m.email)) from public.members m where m.user_id = n.uid), 'Замірник') nm
             from n group by n.vyd, n.uid loop
    insert into spov.cherha (txt) values (case q.vyd
      when 'z' then '📐 ' || q.nm || ': новий замір' when 'p' then '🏭 ' || q.nm || ': передано у виробництво'
      else '💬 ' || q.nm || ': пише, чого не вистачає (Налаштування → Хмара)' end || case when q.c > 1 then ' × ' || q.c else '' end);
  end loop;

  -- копії не було понад добу
  if exists (select 1 from kopii.dni) and (select max(day) from kopii.dni) < d - 1 then
    insert into spov.bachyly (k) values ('k:' || d) on conflict do nothing;
    if found then insert into spov.cherha (txt) values ('⚠️ Щоденна копія замірів не зробилась. Напишіть про це Claude'); end if;
  end if;

  -- відправка: до 5 спроб
  delete from spov.cherha c using net._http_response r where r.id = c.req and r.status_code = 200;
  delete from spov.cherha where sprob >= 5 and nadisl < now() - interval '10 minutes';
  for q in select c.id, c.txt from spov.cherha c left join net._http_response r on r.id = c.req
            where c.sprob < 5 and (c.req is null or r.id is not null or c.nadisl < now() - interval '10 minutes') order by c.id limit 20 loop
    update spov.cherha set sprob = sprob + 1, nadisl = now(), req = net.http_post(url := 'https://api.telegram.org/bot' || tok || '/sendMessage',
      body := jsonb_build_object('chat_id', chat, 'text', q.txt), timeout_milliseconds := 8000) where id = q.id;
  end loop;
end $$;

revoke all on all functions in schema kopii, spov from public, anon, authenticated;

-- ================= Розклад =================
create or replace function kopii.nich() returns void language plpgsql set search_path = '' as $$
begin
  perform kopii.zrobyty();
  delete from cron.job_run_details where end_time < now() - interval '3 days';
end $$;
revoke all on function kopii.nich() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname in ('7s-kopia', '7s-spov');
select cron.schedule('7s-kopia', '20 0 * * *', 'select kopii.nich()');      -- о 2:20 (влітку 3:20) за Києвом
select cron.schedule('7s-spov', '*/2 * * * *', 'select spov.krok()');

-- перша копія одразу; внизу має з'явитись сьогоднішня дата й кількість замірів
select kopii.zrobyty();
select * from kopii.spysok();
