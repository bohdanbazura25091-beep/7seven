-- заглушки Supabase для перевірки update-v142.sql на звичайному PostgreSQL
create role anon; create role authenticated; create role service_role;
create schema auth; create table auth.users(id uuid primary key, email text);
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
create schema storage; create table storage.buckets(id text primary key, name text, public boolean); create table storage.objects(bucket_id text, name text);
create function storage.foldername(n text) returns text[] language sql as $$ select string_to_array(n, '/') $$;
create schema cron; create table cron.job(jobid serial, jobname text, schedule text, command text); create table cron.job_run_details(end_time timestamptz);
create function cron.schedule(a text, b text, c text) returns int language sql as $$ insert into cron.job(jobname, schedule, command) values (a, b, c) returning jobid $$;
create function cron.unschedule(i int) returns boolean language sql as $$ delete from cron.job where jobid = i returning true $$;
create schema vault; create table vault.decrypted_secrets(name text, decrypted_secret text);
create schema net; create table net._http_response(id bigint, status_code int, content text); create table net.q(id bigserial, url text, body jsonb);
create function net.http_get(url text) returns bigint language sql as $$ insert into net.q(url) values (url) returning id $$;
create function net.http_post(url text, body jsonb, timeout_milliseconds int) returns bigint language sql as $$ insert into net.q(url, body) values (url, body) returning id $$;
