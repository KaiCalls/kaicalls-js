-- Review in a dedicated Supabase test project. Single transaction.
begin;
create table public.kai_inbox (
  business_id text not null,
  call_id text not null,
  state text not null default 'review',
  created_at timestamptz not null default now(),
  primary key (business_id, call_id)
);
alter table public.kai_inbox enable row level security;
revoke all on public.kai_inbox from public, anon, authenticated;
grant select,insert on public.kai_inbox to service_role;
commit;
