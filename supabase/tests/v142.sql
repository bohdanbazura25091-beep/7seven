create function pg_temp.ok(n text, c boolean) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL %', n; end if; raise notice 'ok %', n; end $$;
create function pg_temp.sent() returns text language sql as $$ select coalesce(string_agg(body->>'text', ' | ' order by id), '') from net.q where body is not null $$;
-- повторний запуск не дублює розклад
select pg_temp.ok('два завдання в розкладі', (select count(*) = 2 from cron.job));
select pg_temp.ok('копія є', (select zamiriv = 2 from kopii.spysok()));
-- другий день, зміна й видалення
update kopii.dni set day = day - 1;
update public.estimates set data = '{"id":"a","n":2}', saved = 5 where id = 'a'; update public.estimates set deleted = true, saved = 6 where id = 'b';
select kopii.zrobyty(); select pg_temp.ok('однакове не дублюється', (select count(*) = 2 from kopii.vmist where k = 'e' and id = 'a') and (select count(*) = 1 from kopii.vmist where k = 'm' and id like '%01'));
select pg_temp.ok('повернуто лише видалений', kopii.vidnovyty((now() at time zone 'UTC')::date - 1) = 1);
select pg_temp.ok('видалений знову є, новіший за телефонний', (select not deleted and saved > 1000000000000 and data->>'n' = '1' and created_by is not null from public.estimates where id = 'b'));
select pg_temp.ok('наявний не змінився', (select data->>'n' = '2' from public.estimates where id = 'a'));
select pg_temp.ok('один замір з копії', kopii.vidnovyty((now() at time zone 'UTC')::date - 1, 'a') = 1);
select pg_temp.ok('він такий, як був', (select data->>'n' = '1' from public.estimates where id = 'a'));
delete from public.estimates where id = 'b'; select pg_temp.ok('стертий повертається', kopii.vidnovyty((now() at time zone 'UTC')::date - 1) = 1);
insert into kopii.dni select current_date - g, 'e', 'a', (select h from kopii.vmist where k = 'e' limit 1) from generate_series(2, 30) g; select kopii.zrobyty();
select pg_temp.ok('лишилось 14 копій', (select count(*) = 14 from kopii.spysok()));
begin; delete from public.estimates; select pg_temp.ok('порожня база копій не псує', kopii.zrobyty() = 0 and (select count(*) = 14 from kopii.spysok())); rollback;
-- сповіщення
select spov.krok(); select pg_temp.ok('без ключа мовчить', (select count(*) = 0 from net.q));
insert into vault.decrypted_secrets values ('tg_token', ' 1:X '); select spov.krok(); select pg_temp.ok('питає, хто власник', (select url like '%/bot1:X/getUpdates' from net.q order by id desc limit 1));
insert into net._http_response values ((select max(id) from net.q), 200, '{"ok":true,"result":[{"message":{"text":"hi","chat":{"id":5,"type":"private"}}},{"message":{"text":"7Seven","chat":{"id":77,"type":"private"}}},{"edited_message":{}}]}');
select spov.krok(); select pg_temp.ok('підключено, старе не шле', pg_temp.sent() like '✅%' and pg_temp.sent() not like '%|%' and (select body->>'chat_id' = '77' from net.q order by id desc limit 1));
insert into net._http_response values ((select max(id) from net.q), 200, ''); select spov.krok(); select pg_temp.ok('надіслане не повторює', pg_temp.sent() not like '%|%' and (select count(*) = 0 from spov.cherha));
insert into public.estimates(id, org_id, created_by, client_name, phone, saved, data) select v, (select id from public.orgs), u::uuid, 'Секретний Клієнт', '000', 1, '{}' from (values ('c', '00000000-0000-0000-0000-000000000002'), ('d', '00000000-0000-0000-0000-000000000002'), ('o', '00000000-0000-0000-0000-000000000001')) q(v, u);
update public.estimates set data = '{"vp":{"t":123,"u":"00000000-0000-0000-0000-000000000002"}}', saved = 9e12 where id = 'a'; update public.estimates set data = '{"vp":{"t":124,"u":"00000000-0000-0000-0000-000000000001"}}', saved = 2 where id = 'o';
insert into storage.objects values ('backups', (select id from public.orgs) || '/fb/1700000000000-00000000-0000-0000-0000-000000000002.json'), ('backups', (select id from public.orgs) || '/x.json');
select spov.krok(); select pg_temp.ok('три події, без клієнтів і без дій власника: ' || pg_temp.sent(), pg_temp.sent() like '%Замірник Один: новий замір × 2%' and pg_temp.sent() like '%Один: передано у виробництво%' and pg_temp.sent() like '%Один: пише%' and pg_temp.sent() not like '%Секретний%' and pg_temp.sent() not like '%Власник%' and (select count(*) = 3 from spov.cherha));
insert into net._http_response select req, 500, '' from spov.cherha; select spov.krok(); select pg_temp.ok('невдале надсилає ще раз', (select min(sprob) = 2 from spov.cherha));
insert into net._http_response select req, 200, '' from spov.cherha; select spov.krok(); select pg_temp.ok('черга порожня', (select count(*) = 0 from spov.cherha));
update kopii.dni set day = day - 20; select spov.krok(); select spov.krok(); select pg_temp.ok('попереджає, що копії немає, один раз', (select count(*) = 1 from net.q where body->>'text' like '⚠️%'));
-- доступ
set role authenticated;
do $$ begin perform * from kopii.vmist; raise exception 'FAIL копії видно з програми'; exception when insufficient_privilege then raise notice 'ok копії з програми закриті'; end $$;
do $$ begin perform kopii.vidnovyty(current_date); raise exception 'FAIL відновлення з програми'; exception when insufficient_privilege then raise notice 'ok відновлення з програми закрите'; end $$;
do $$ begin perform spov.krok(); raise exception 'FAIL сповіщення з програми'; exception when insufficient_privilege then raise notice 'ok сповіщення з програми закриті'; end $$;
