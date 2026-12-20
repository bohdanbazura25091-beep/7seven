-- 7Seven · оновлення до v78: облік фото ескізів, які розпізнав ШІ (для ліміту на місяць).
-- Запускати один раз: Supabase → SQL Editor → New query → вставити весь файл → Run. Можна запускати повторно.

create table if not exists public.ai_uses (
  id      bigint generated always as identity primary key,
  org_id  uuid not null references public.orgs(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  at      timestamptz not null default now(),
  kind    text not null default 'eskiz'
);
create index if not exists ai_uses_org_at on public.ai_uses(org_id, at);
alter table public.ai_uses enable row level security;

drop policy if exists ai_r on public.ai_uses;
create policy ai_r on public.ai_uses for select using (public.is_member(org_id));
drop policy if exists ai_i on public.ai_uses;
create policy ai_i on public.ai_uses for insert with check (public.is_member(org_id) and user_id = auth.uid());
