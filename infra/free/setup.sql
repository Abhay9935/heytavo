-- Run on a dedicated new Supabase Free project. Apply the whole file together.
begin;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists heytavo;
revoke all on schema heytavo from public, anon, authenticated;
create table if not exists heytavo.checkpoints(
  scope text, version bigint, files jsonb not null, primary key(scope,version)
);
create table if not exists heytavo.inboxes(
  scope text primary key, history jsonb not null
);
create table if not exists heytavo.staff(
  scope text references heytavo.inboxes on delete cascade, login text,
  passhash text not null, staff_role text not null check(staff_role in ('manager','reviewer')),
  primary key(scope,login)
);
create table if not exists heytavo.sessions(
  scope text, client_digest text, login text, expires timestamptz not null,
  primary key(scope,client_digest), foreign key(scope,login) references heytavo.staff on delete cascade
);
create table if not exists heytavo.requests(
  scope text references heytavo.inboxes on delete cascade,
  id bigint generated always as identity primary key, reference uuid not null,
  message text not null check(length(message) between 1 and 1000),
  state text not null default 'pending' check(state in ('pending','accepted','declined')),
  created timestamptz not null default now(), unique(scope,reference)
);
create table if not exists heytavo.budgets(
  bucket text primary key, until_at timestamptz not null, hits int not null
);
revoke all on all tables in schema heytavo from public, anon, authenticated;
alter table heytavo.checkpoints enable row level security;
alter table heytavo.inboxes enable row level security;
alter table heytavo.staff enable row level security;
alter table heytavo.sessions enable row level security;
alter table heytavo.requests enable row level security;
alter table heytavo.budgets enable row level security;

-- Only PostgREST's server role may call the RPC. The Worker verifies Firebase
-- ownership and supplies actor/project_id separately from the client payload.
create or replace function public.heytavo_workspace(operation text, actor text, project_id text, payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  tenant text := encode(sha256(convert_to(jsonb_build_array(actor,project_id)::text,'UTF8')),'hex');
  op text := case when operation='data' then payload->>'operation' else payload->>'action' end;
  args jsonb := case when operation='records' then payload->'body' else payload end;
  login_name text := lower(args->>'login');
  session_id text := encode(sha256(convert_to(payload->>'clientId','UTF8')),'hex');
  secret text := encode(sha256(convert_to(args->>'password','UTF8')),'hex');
  history_items jsonb;
  n integer;
  revision bigint;
  result jsonb;
  staff_type text;
  used integer;
begin
  if operation='health' then
    perform 1 from heytavo.checkpoints limit 1;
    return '{"schema":1}'::jsonb;
  end if;
  if coalesce(actor,'')='' then return '{"status":401,"error":"Sign in."}'::jsonb; end if;
  delete from heytavo.budgets where until_at <= now();
  insert into heytavo.budgets as b values(
    actor || case when operation='mentor' then ':ai' else ':studio' end,
    now()+interval '1 minute',1
  ) on conflict(bucket) do update set hits=b.hits+1 returning hits into used;
  if used> (case when operation='mentor' then 4 else 60 end) then
    return '{"status":429,"error":"Please wait a minute and retry."}'::jsonb;
  end if;
  if operation='mentor' then return '{"ok":true}'::jsonb; end if;
  if coalesce(project_id,'')='' then return '{"status":400,"error":"Select a saved project."}'::jsonb; end if;
  if operation='simulate' then
    -- Exercise the same RPC on a fresh scope unreachable from a real project.
    -- Roll back the whole subtransaction, including test logins and rate buckets.
    declare
      visitor text := gen_random_uuid()::text;
      sandbox text := 'simulation/' || gen_random_uuid()::text;
      account jsonb := jsonb_build_object('login','manager','password',gen_random_uuid());
      sample jsonb := jsonb_build_object('message','Fictional request','reference',gen_random_uuid());
      envelope jsonb := jsonb_build_object('clientId',gen_random_uuid());
      actions text[] := array['requests','submit','submit','login','decide','decide'];
      labels text[] := array['Visitor tries to read private requests','Visitor submits a request',
        'Visitor retries the same submission','Manager signs in','Manager declines the request',
        'Stale tab tries to accept it'];
      expected integer[] := array[401,200,409,200,200,409];
      steps jsonb := '[]';
      started timestamptz;
      item_id bigint;
      correct boolean := true;
      preserved boolean;
    begin
      perform public.heytavo_workspace('data',visitor,sandbox,account ||
        '{"operation":"create","version":0,"config":{}}'::jsonb);
      for i in 1..6 loop
        if i=5 then
          result:=public.heytavo_workspace('records',visitor,sandbox,envelope || '{"action":"requests"}'::jsonb);
          item_id:=(result#>>'{data,items,0,id}')::bigint;
        end if;
        args:=case when i in (2,3) then sample when i=4 then account
          when i in (5,6) then jsonb_build_object('id',item_id,'state',case when i=5 then 'declined' else 'accepted' end)
          else '{}'::jsonb end;
        started:=clock_timestamp();
        result:=public.heytavo_workspace('records',visitor,sandbox,
          envelope || jsonb_build_object('action',actions[i],'body',args));
        steps:=steps || jsonb_build_array(jsonb_build_object('label',labels[i],
          'actual',result->'status','expected',expected[i],
          'ms',round(extract(epoch from clock_timestamp()-started)*1000,2)));
        correct:=correct and (result->>'status')::integer is not distinct from expected[i];
      end loop;
      result:=public.heytavo_workspace('records',visitor,sandbox,envelope || '{"action":"requests"}'::jsonb);
      preserved:=coalesce(jsonb_array_length(result#>'{data,items}')=1 and
        result#>>'{data,items,0,state}'='declined',false);
      raise exception using errcode='HT001',message='Discard simulated inbox';
    exception when sqlstate 'HT001' then
      return jsonb_build_object('steps',steps,'preserved',preserved,'passed',correct and preserved);
    end;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(tenant,0));
  if operation in ('save','list') then
    if operation='save' then
      if octet_length((payload->'files')::text)>510000 then
        return '{"status":413,"error":"Export your files or reduce their size."}'::jsonb;
      end if;
      select greatest(floor(extract(epoch from clock_timestamp())*1000)::bigint,coalesce(max(version),0)+1)
        into revision from heytavo.checkpoints where scope=tenant;
      insert into heytavo.checkpoints values(tenant,revision,payload->'files');
      delete from heytavo.checkpoints where scope=tenant and version in
        (select version from heytavo.checkpoints where scope=tenant order by version desc offset 10);
    end if;
    select coalesce(jsonb_agg(version::text order by version desc),'[]') into result
      from heytavo.checkpoints where scope=tenant;
    return jsonb_build_object('versions',result,'message',case when operation='save'
      then 'Checkpoint saved. The 10 newest versions are kept.' else 'Showing up to 10 saved checkpoints.' end);
  elsif operation='restore' then
    select files into result from heytavo.checkpoints where scope=tenant and version=(payload->>'version')::bigint;
    if not found then return '{"status":404,"error":"Checkpoint unavailable."}'::jsonb; end if;
    return jsonb_build_object('files',result,'message','Restored checkpoint.');
  end if;

  select history into history_items from heytavo.inboxes where scope=tenant;
  n:=coalesce(jsonb_array_length(history_items),0);
  if operation='data' then
    if op<>'status' and (payload->>'version')::integer is distinct from n then
      return '{"status":409,"error":"Settings changed. Reconnect and try again."}'::jsonb;
    end if;
    if op='create' and n=0 then
      history_items:=jsonb_build_array(payload->'config');
      insert into heytavo.inboxes values(tenant,history_items);
      insert into heytavo.staff values(tenant,login_name,extensions.crypt(secret,extensions.gen_salt('bf',10)),'manager');
    elsif op='update' and n between 1 and 99 then
      history_items:=history_items||jsonb_build_array(payload->'config');
      update heytavo.inboxes set history=history_items where scope=tenant;
    elsif op='rollback' and n>1 then
      history_items:=history_items - (n-1);
      update heytavo.inboxes set history=history_items where scope=tenant;
    elsif op is distinct from 'status' then
      return '{"status":409,"error":"Revision unavailable. Check the current version or the 100 revision limit."}'::jsonb;
    end if;
    return jsonb_build_object('path',case when history_items is null then '' else 'embedded' end,
      'storage','Supabase','config',history_items->-1,'version',coalesce(jsonb_array_length(history_items),0));
  end if;
  if operation<>'records' or n=0 then return '{"status":404,"error":"Create the inbox first."}'::jsonb; end if;
  if op='health' then return '{"status":200,"data":{"database":true,"schema":1}}'::jsonb; end if;
  if op='submit' then
    if (select count(*) from heytavo.requests where scope=tenant)>=1000 then
      return '{"status":409,"data":{"error":"This test inbox is full."}}'::jsonb;
    end if;
    insert into heytavo.requests(scope,reference,message)
      values(tenant,(args->>'reference')::uuid,btrim(args->>'message')) on conflict do nothing;
    if not found then return '{"status":409,"data":{"error":"Already received."}}'::jsonb; end if;
    return '{"status":200,"data":{"received":true}}'::jsonb;
  end if;
  delete from heytavo.sessions where expires<=now();
  if op in ('login','logout') then
    delete from heytavo.sessions where scope=tenant and client_digest=session_id;
    if op='logout' then return '{"status":200,"data":{"signedOut":true}}'::jsonb; end if;
    select staff_role into staff_type from heytavo.staff
      where scope=tenant and login=login_name and passhash=extensions.crypt(secret,passhash);
    if not found then return '{"status":401,"data":{"error":"Check your username and password."}}'::jsonb; end if;
    insert into heytavo.sessions values(tenant,session_id,login_name,now()+interval '1 hour');
    return jsonb_build_object('status',200,'data',jsonb_build_object('role',staff_type));
  end if;
  select s.staff_role into staff_type from heytavo.staff s join heytavo.sessions t using(scope,login)
    where s.scope=tenant and t.client_digest=session_id and t.expires>now();
  if not found then return '{"status":401,"data":{"error":"Sign in to view private records."}}'::jsonb; end if;
  if op='requests' then
    select coalesce(jsonb_agg(r order by id desc),'[]') into result from
      (select id,message,state,to_char(created at time zone 'UTC','YYYY-MM-DD HH24:MI:SS') as created
       from heytavo.requests where scope=tenant order by id desc limit 100) r;
    return jsonb_build_object('status',200,'data',jsonb_build_object('items',result,'role',staff_type));
  elsif op='reviewer' then
    if staff_type<>'manager' then return '{"status":403,"data":{"error":"Manager access required."}}'::jsonb; end if;
    if (select count(*) from heytavo.staff where scope=tenant)>=20 then
      return '{"status":409,"data":{"error":"Staff limit reached."}}'::jsonb;
    end if;
    insert into heytavo.staff values(tenant,login_name,extensions.crypt(secret,extensions.gen_salt('bf',10)),'reviewer') on conflict do nothing;
    if not found then return '{"status":409,"data":{"error":"Username already in use."}}'::jsonb; end if;
    return '{"status":200,"data":{"created":true}}'::jsonb;
  elsif op='decide' then
    update heytavo.requests set state=args->>'state' where scope=tenant and id=(args->>'id')::bigint
      and state='pending' and args->>'state' in ('accepted','declined');
    if not found then return '{"status":409,"data":{"error":"Decision unavailable. Refresh records."}}'::jsonb; end if;
    return '{"status":200,"data":{"changed":true}}'::jsonb;
  end if;
  return '{"status":400,"error":"Unknown inbox operation."}'::jsonb;
end $$;
revoke all on function public.heytavo_workspace(text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.heytavo_workspace(text,text,text,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
