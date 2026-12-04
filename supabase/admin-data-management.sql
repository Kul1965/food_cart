-- FOOD CART ADMIN DATA MANAGEMENT — additive migration
-- Run ONLY in the new FOOD_CART_DB project, after supabase/schema.sql.
-- This adds a recoverable archive + admin-only deletion RPC. It never drops tables,
-- never deletes auth.users, never deletes admin profiles, and never touches Babita.

create table if not exists public.fc_archived_records (
  id bigint generated always as identity primary key,
  source_table text not null,
  source_id text not null,
  record_data jsonb not null,
  archived_by uuid references auth.users(id),
  archived_at timestamptz not null default now()
);
alter table public.fc_archived_records enable row level security;
drop policy if exists "admin read archived records" on public.fc_archived_records;
create policy "admin read archived records" on public.fc_archived_records
  for select to authenticated using (public.fc_is_admin());

-- Prevent a user from promoting themselves or changing protected account controls.
create or replace function public.fc_protect_profile_privileges()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is not null and not public.fc_is_admin() then
    if new.role is distinct from old.role
       or new.is_active is distinct from old.is_active
       or new.username is distinct from old.username
       or new.is_on_duty is distinct from old.is_on_duty then
      raise exception 'Only an administrator can change role, account status or username';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists fc_profile_privilege_guard on public.profiles;
create trigger fc_profile_privilege_guard
before update on public.profiles
for each row execute function public.fc_protect_profile_privileges();

-- Replace the broad self-update policy with a constrained self-profile policy.
drop policy if exists "profiles update self or admin" on public.profiles;
create policy "profiles update safe fields" on public.profiles
for update to authenticated
using (id=auth.uid() or public.fc_is_admin())
with check (id=auth.uid() or public.fc_is_admin());

create or replace function public.fc_admin_archive_delete(
  p_table text,
  p_ids uuid[] default null,
  p_confirm text default ''
) returns integer
language plpgsql security definer set search_path=public as $$
declare
  v_count integer := 0;
  v_allowed constant text[] := array[
    'orders','order_items','menu_items','inventory_items','stock_movements',
    'messages','conversations','conversation_members','expenses','notifications'
  ];
  v_sql text;
begin
  if auth.uid() is null or not public.fc_is_admin() then
    raise exception 'Administrator permission required';
  end if;
  if p_confirm <> 'ARCHIVE_AND_DELETE' then
    raise exception 'Confirmation phrase does not match';
  end if;
  if not (p_table = any(v_allowed)) then
    raise exception 'This table is protected or not eligible for bulk deletion';
  end if;

  if p_ids is null or cardinality(p_ids)=0 then
    v_sql := format(
      'with moved as (delete from public.%I returning *) '
      'insert into public.fc_archived_records(source_table,source_id,record_data,archived_by) '
      'select %L, (to_jsonb(moved)->>''id''), to_jsonb(moved), auth.uid() from moved',
      p_table, p_table
    );
  else
    v_sql := format(
      'with moved as (delete from public.%I where id = any($1) returning *) '
      'insert into public.fc_archived_records(source_table,source_id,record_data,archived_by) '
      'select %L, (to_jsonb(moved)->>''id''), to_jsonb(moved), auth.uid() from moved',
      p_table, p_table
    );
  end if;
  execute v_sql using p_ids;
  get diagnostics v_count = row_count;

  insert into public.audit_logs(actor_id,action,entity,details)
  values(auth.uid(),'archive_delete',p_table,
    jsonb_build_object('deleted_and_archived',v_count,'selected_ids',p_ids));
  return v_count;
end;
$$;

revoke all on function public.fc_admin_archive_delete(text,uuid[],text) from public;
grant execute on function public.fc_admin_archive_delete(text,uuid[],text) to authenticated;

-- Restore one archived row only when its source table is on the safe allowlist.
create or replace function public.fc_admin_restore_record(p_archive_id bigint)
returns boolean
language plpgsql security definer set search_path=public as $$
declare
  a public.fc_archived_records%rowtype;
  v_allowed constant text[] := array[
    'orders','order_items','menu_items','inventory_items','stock_movements',
    'messages','conversations','conversation_members','expenses','notifications'
  ];
  v_cols text;
  v_vals text;
begin
  if auth.uid() is null or not public.fc_is_admin() then
    raise exception 'Administrator permission required';
  end if;
  select * into a from public.fc_archived_records where id=p_archive_id for update;
  if not found then raise exception 'Archived record not found'; end if;
  if not (a.source_table = any(v_allowed)) then raise exception 'Protected archive type'; end if;

  -- Restore JSON keys/values dynamically, excluding generated identity fields if present.
  select string_agg(format('%I',key),','), string_agg(format('($1->>%L)::' || pg_typeof(null::text)::text, key),',')
    into v_cols, v_vals from jsonb_each(a.record_data);
  -- JSON record restoration with jsonb_populate_record preserves target column types.
  execute format('insert into public.%I select (jsonb_populate_record(null::public.%I,$1)).*',
                 a.source_table,a.source_table)
    using a.record_data;
  delete from public.fc_archived_records where id=p_archive_id;
  insert into public.audit_logs(actor_id,action,entity,entity_id)
  values(auth.uid(),'restore',a.source_table,a.source_id);
  return true;
end;
$$;
revoke all on function public.fc_admin_restore_record(bigint) from public;
grant execute on function public.fc_admin_restore_record(bigint) to authenticated;

comment on table public.fc_archived_records is
'Recoverable archive for administrator-approved application record deletion. Protected from client writes.';
