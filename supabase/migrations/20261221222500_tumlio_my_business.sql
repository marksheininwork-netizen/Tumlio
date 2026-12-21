create table public.tumlio_businesses (
 user_id uuid primary key references auth.users(id) on delete cascade,
 snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object' and snapshot->>'version' is not distinct from '1' and octet_length(snapshot::text) <= 20000),
 updated_at timestamptz not null default now()
);
alter table public.tumlio_businesses enable row level security;
revoke all on public.tumlio_businesses from public, anon, authenticated;
grant select on public.tumlio_businesses to authenticated;
grant insert (user_id,snapshot,updated_at), update (user_id,snapshot,updated_at) on public.tumlio_businesses to authenticated;
create policy business_select_self on public.tumlio_businesses for select to authenticated using ((select auth.uid()) = user_id);
create policy business_insert_self on public.tumlio_businesses for insert to authenticated with check ((select auth.uid()) = user_id);
create policy business_update_self on public.tumlio_businesses for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
