-- =====================================================================
-- DEMO2 SUPABASE SCHEMA
-- ISOLATED TABLES + MEDIA/ACTIVITY LOGS + TRIGGERS + CLEANUP RPC
-- Path: demo2/supabase/schema.sql
-- =====================================================================

create extension if not exists pgcrypto;

-- 1. DEMO2 APP / SHOP STATE TABLE
create table if not exists public.demo2_app_state (
  id text primary key default 'default_demo2',
  title text not null default 'Demo2 App',
  subtitle text not null default 'Standalone Demo2 Workspace',
  owner_name text not null default 'Owner',
  owner_photo text default '',
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. DEMO2 ITEMS / CATALOG / RECORDS TABLE
create table if not exists public.demo2_items (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  category text not null default 'General',
  amount numeric(12,2) not null default 0,
  quantity integer not null default 0,
  status text not null default 'ACTIVE',
  image_url text default '',
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. DEMO2 ENTRIES / ORDERS / TRANSACTIONS TABLE
create table if not exists public.demo2_entries (
  id uuid primary key default gen_random_uuid(),
  entry_no text not null unique,
  entry_type text not null default 'ENTRY',
  status text not null default 'OPEN',
  actor_name text not null default 'Guest',
  actor_contact text default '',
  details jsonb not null default '{}'::jsonb,
  total_amount numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. DEMO2 MESSAGES / NOTES TABLE
create table if not exists public.demo2_messages (
  id uuid primary key default gen_random_uuid(),
  room_id text not null default 'DEMO2-ROOM',
  sender_name text not null default 'User',
  sender_role text not null default 'USER',
  body text not null,
  created_at timestamptz not null default now()
);

-- 5. DEMO2 IMAGE & MEDIA LOGS TABLE
create table if not exists public.demo2_image_logs (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null,
  entity_ref text not null default 'default_demo2',
  file_name text default '',
  mime_type text default 'image/jpeg',
  compressed_data_url text not null,
  size_bytes integer not null default 0,
  uploaded_by text default 'USER',
  created_at timestamptz not null default now()
);

-- 6. DEMO2 ACTIVITY LOGS TABLE
create table if not exists public.demo2_activity_logs (
  id uuid primary key default gen_random_uuid(),
  log_category text not null,
  ref_code text default '',
  actor_role text default 'USER',
  summary text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- FUNCTIONS & TRIGGERS
-- =====================================================================

create or replace function public.demo2_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_demo2_app_state_updated on public.demo2_app_state;
create trigger trg_demo2_app_state_updated
before update on public.demo2_app_state
for each row execute function public.demo2_set_updated_at();

drop trigger if exists trg_demo2_items_updated on public.demo2_items;
create trigger trg_demo2_items_updated
before update on public.demo2_items
for each row execute function public.demo2_set_updated_at();

drop trigger if exists trg_demo2_entries_updated on public.demo2_entries;
create trigger trg_demo2_entries_updated
before update on public.demo2_entries
for each row execute function public.demo2_set_updated_at();

create or replace function public.demo2_trg_log_state_photo()
returns trigger
language plpgsql
as $$
begin
  if coalesce(new.owner_photo, '') <> '' and coalesce(new.owner_photo, '') <> coalesce(old.owner_photo, '') then
    insert into public.demo2_image_logs (
      entity_type, entity_ref, file_name, mime_type, compressed_data_url, size_bytes, uploaded_by
    ) values (
      'OWNER_PHOTO', new.id, 'demo2-owner.jpg', 'image/jpeg',
      new.owner_photo, octet_length(new.owner_photo), new.owner_name
    );

    insert into public.demo2_activity_logs (
      log_category, ref_code, actor_role, summary, payload
    ) values (
      'IMAGE', new.id, 'USER', 'Demo2 owner photo updated',
      jsonb_build_object('owner_name', new.owner_name, 'bytes', octet_length(new.owner_photo))
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_demo2_state_photo_log on public.demo2_app_state;
create trigger trg_demo2_state_photo_log
after update on public.demo2_app_state
for each row execute function public.demo2_trg_log_state_photo();

create or replace function public.demo2_trg_log_item_image()
returns trigger
language plpgsql
as $$
begin
  if coalesce(new.image_url, '') <> '' and (tg_op = 'INSERT' or coalesce(new.image_url, '') <> coalesce(old.image_url, '')) then
    insert into public.demo2_image_logs (
      entity_type, entity_ref, file_name, mime_type, compressed_data_url, size_bytes, uploaded_by
    ) values (
      'ITEM_IMAGE', new.code, new.code || '.jpg', 'image/jpeg',
      new.image_url, octet_length(new.image_url), 'USER'
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_demo2_item_image_log on public.demo2_items;
create trigger trg_demo2_item_image_log
after insert or update on public.demo2_items
for each row execute function public.demo2_trg_log_item_image();

create or replace function public.demo2_trg_log_entry_activity()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.demo2_activity_logs (
      log_category, ref_code, actor_role, summary, payload
    ) values (
      new.entry_type, new.entry_no, 'USER',
      'New demo2 entry ' || new.entry_no || ' (' || new.actor_name || ')',
      jsonb_build_object('status', new.status, 'total_amount', new.total_amount)
    );
  elsif tg_op = 'UPDATE' and coalesce(new.status, '') <> coalesce(old.status, '') then
    insert into public.demo2_activity_logs (
      log_category, ref_code, actor_role, summary, payload
    ) values (
      new.entry_type, new.entry_no, 'USER',
      'Entry ' || new.entry_no || ' status: ' || coalesce(old.status, '') || ' -> ' || new.status,
      jsonb_build_object('old_status', old.status, 'new_status', new.status)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_demo2_entry_activity_log on public.demo2_entries;
create trigger trg_demo2_entry_activity_log
after insert or update on public.demo2_entries
for each row execute function public.demo2_trg_log_entry_activity();

create or replace function public.demo2_trg_log_message_activity()
returns trigger
language plpgsql
as $$
begin
  insert into public.demo2_activity_logs (
    log_category, ref_code, actor_role, summary, payload
  ) values (
    'MESSAGE', new.room_id, new.sender_role,
    'Message from ' || new.sender_name,
    jsonb_build_object('preview', left(new.body, 120))
  );
  return new;
end;
$$;

drop trigger if exists trg_demo2_message_activity_log on public.demo2_messages;
create trigger trg_demo2_message_activity_log
after insert on public.demo2_messages
for each row execute function public.demo2_trg_log_message_activity();

create or replace function public.demo2_cleanup_old_logs(
  p_days integer default 30
)
returns bigint
language plpgsql
as $$
declare
  v_days integer := greatest(1, coalesce(p_days, 30));
  v_deleted bigint := 0;
begin
  delete from public.demo2_activity_logs
  where created_at < (now() - make_interval(days => v_days));
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

-- Default row
insert into public.demo2_app_state (id)
values ('default_demo2')
on conflict (id) do nothing;

-- RLS & policies
alter table public.demo2_app_state enable row level security;
alter table public.demo2_items enable row level security;
alter table public.demo2_entries enable row level security;
alter table public.demo2_messages enable row level security;
alter table public.demo2_image_logs enable row level security;
alter table public.demo2_activity_logs enable row level security;

do $$
declare
  t text;
begin
  for t in
    select unnest(array[
      'demo2_app_state',
      'demo2_items',
      'demo2_entries',
      'demo2_messages',
      'demo2_image_logs',
      'demo2_activity_logs'
    ])
  loop
    execute format('drop policy if exists "Allow all access on %I" on public.%I', t, t);
    execute format('create policy "Authenticated access on %I" on public.%I for all to authenticated using (auth.role() = ''authenticated'') with check (auth.role() = ''authenticated'')', t, t);
  end loop;
end $$;

-- Realtime publication
do $$
declare
  t text;
begin
  for t in
    select unnest(array[
      'demo2_app_state',
      'demo2_items',
      'demo2_entries',
      'demo2_messages',
      'demo2_image_logs',
      'demo2_activity_logs'
    ])
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
