-- Apply the whole file together on the dedicated Supabase project.
begin;
create schema if not exists heytavo;
revoke all on schema heytavo from public, anon, authenticated;
create table if not exists heytavo.budgets(
  bucket text primary key, until_at timestamptz not null, hits int not null
);
revoke all on all tables in schema heytavo from public, anon, authenticated;
alter table heytavo.budgets enable row level security;

-- Retain the existing RPC signature and any prior tables. Only the server can call this function.
create or replace function public.heytavo_workspace(operation text, actor text, project_id text, payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  used integer;
begin
  if operation='health' then
    perform 1 from heytavo.budgets limit 1;
    return '{"schema":1}'::jsonb;
  end if;
  if coalesce(actor,'')='' then return '{"status":401,"error":"Sign in."}'::jsonb; end if;
  if operation is distinct from 'mentor' then
    return '{"status":404,"error":"Unknown operation."}'::jsonb;
  end if;
  delete from heytavo.budgets where until_at <= now();
  insert into heytavo.budgets as b values(
    actor || ':ai',
    now()+interval '1 minute',1
  ) on conflict(bucket) do update set hits=b.hits+1 returning hits into used;
  if used > 4 then
    return '{"status":429,"error":"Please wait a minute and retry."}'::jsonb;
  end if;
  return '{"ok":true}'::jsonb;
end $$;
revoke all on function public.heytavo_workspace(text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.heytavo_workspace(text,text,text,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
