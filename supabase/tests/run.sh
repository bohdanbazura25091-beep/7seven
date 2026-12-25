#!/bin/bash
# Перевірка update-v142.sql на тимчасовому PostgreSQL: bash supabase/tests/run.sh
set -eu; cd "$(dirname "$0")/.."; B=$(ls -d /usr/lib/postgresql/*/bin | tail -1); D=$(mktemp -d); chmod 755 "$D"
U=(); if [ "$(id -u)" = 0 ]; then chown postgres "$D"; U=(runuser -u postgres --); fi
trap '"${U[@]}" "$B/pg_ctl" -D "$D/d" -m immediate stop >/dev/null 2>&1; rm -rf "$D"' EXIT
(cd "$D"; "${U[@]}" "$B/initdb" -D d -U postgres -A trust -E UTF8 --locale=C.UTF-8 >/dev/null; "${U[@]}" "$B/pg_ctl" -D d -o "-k $D -p 5499 -c listen_addresses=''" -l "$D/log" -w start >/dev/null)
Q=(psql -h "$D" -p 5499 -U postgres -v ON_ERROR_STOP=1 -qAt); grep -v '^create extension' update-v142.sql >"$D/u.sql"
"${Q[@]}" -f tests/mock.sql; "${Q[@]}" -f schema.sql >/dev/null 2>&1
"${Q[@]}" >/dev/null <<'S'
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
insert into public.orgs(name) values ('Тест'); insert into public.members(org_id, user_id, role, name) select id, '00000000-0000-0000-0000-000000000001'::uuid, 'owner', 'Власник' from public.orgs union all select id, '00000000-0000-0000-0000-000000000002'::uuid, 'measurer', 'Замірник Один' from public.orgs;
insert into public.estimates(id, org_id, created_by, saved, data) select v, (select id from public.orgs), '00000000-0000-0000-0000-000000000002', 1, jsonb_build_object('id', v, 'n', 1) from unnest(array['a','b']) v;
insert into public.settings(org_id, data, saved) select id, '{}', 1 from public.orgs;
S
"${Q[@]}" -f "$D/u.sql" >/dev/null; "${Q[@]}" -f "$D/u.sql" >/dev/null 2>&1
"${Q[@]}" -f tests/v142.sql 2>&1 | grep -E 'ok|FAIL|ERROR|DETAIL|CONTEXT' | sed 's/^psql:[^ ]* NOTICE: *//'; [ "${PIPESTATUS[0]}" = 0 ] && echo 'БАЗА: УСЕ ДОБРЕ'
