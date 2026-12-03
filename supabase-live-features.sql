-- Babita Food Cart: live member/admin chat and public recipe catalog.
-- Run once in Supabase SQL Editor for project qztxvucjyjygmhhgomiz.

create table if not exists public.food_cart_conversations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete cascade,
  customer_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (customer_id)
);

create table if not exists public.food_cart_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.food_cart_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists food_cart_messages_conversation_created_idx
  on public.food_cart_messages (conversation_id, created_at);

create table if not exists public.food_cart_recipes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '',
  ingredients text not null default '',
  instructions text not null default '',
  image_data text not null default '',
  is_published boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.food_cart_is_staff()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.food_cart_profiles p
    where p.user_id = auth.uid()
      and p.active is true
      and p.role in ('owner', 'admin')
  );
$$;
revoke all on function public.food_cart_is_staff() from public;
grant execute on function public.food_cart_is_staff() to anon, authenticated;

grant select, insert, update, delete on public.food_cart_conversations to authenticated;
grant select, insert on public.food_cart_messages to authenticated;
grant select, insert, update, delete on public.food_cart_recipes to authenticated;
grant select on public.food_cart_recipes to anon;

alter table public.food_cart_conversations enable row level security;
alter table public.food_cart_messages enable row level security;
alter table public.food_cart_recipes enable row level security;

drop policy if exists food_cart_conversations_read on public.food_cart_conversations;
create policy food_cart_conversations_read on public.food_cart_conversations
  for select to authenticated
  using (customer_id = auth.uid() or public.food_cart_is_staff());
drop policy if exists food_cart_conversations_create on public.food_cart_conversations;
create policy food_cart_conversations_create on public.food_cart_conversations
  for insert to authenticated
  with check (customer_id = auth.uid());
drop policy if exists food_cart_conversations_staff_update on public.food_cart_conversations;
create policy food_cart_conversations_staff_update on public.food_cart_conversations
  for update to authenticated
  using (public.food_cart_is_staff()) with check (public.food_cart_is_staff());
drop policy if exists food_cart_conversations_staff_delete on public.food_cart_conversations;
create policy food_cart_conversations_staff_delete on public.food_cart_conversations
  for delete to authenticated using (public.food_cart_is_staff());

drop policy if exists food_cart_messages_read on public.food_cart_messages;
create policy food_cart_messages_read on public.food_cart_messages
  for select to authenticated
  using (exists (
    select 1 from public.food_cart_conversations c
    where c.id = conversation_id
      and (c.customer_id = auth.uid() or public.food_cart_is_staff())
  ));
drop policy if exists food_cart_messages_create on public.food_cart_messages;
create policy food_cart_messages_create on public.food_cart_messages
  for insert to authenticated
  with check (sender_id = auth.uid() and exists (
    select 1 from public.food_cart_conversations c
    where c.id = conversation_id
      and (c.customer_id = auth.uid() or public.food_cart_is_staff())
  ));

drop policy if exists food_cart_recipes_public_read on public.food_cart_recipes;
create policy food_cart_recipes_public_read on public.food_cart_recipes
  for select to anon, authenticated
  using (is_published is true or public.food_cart_is_staff());
drop policy if exists food_cart_recipes_staff_create on public.food_cart_recipes;
create policy food_cart_recipes_staff_create on public.food_cart_recipes
  for insert to authenticated
  with check (public.food_cart_is_staff() and (created_by = auth.uid() or created_by is null));
drop policy if exists food_cart_recipes_staff_update on public.food_cart_recipes;
create policy food_cart_recipes_staff_update on public.food_cart_recipes
  for update to authenticated
  using (public.food_cart_is_staff()) with check (public.food_cart_is_staff());
drop policy if exists food_cart_recipes_staff_delete on public.food_cart_recipes;
create policy food_cart_recipes_staff_delete on public.food_cart_recipes
  for delete to authenticated using (public.food_cart_is_staff());

-- Realtime subscriptions are used by both sides of the chat.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'food_cart_messages') then
      alter publication supabase_realtime add table public.food_cart_messages;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'food_cart_conversations') then
      alter publication supabase_realtime add table public.food_cart_conversations;
    end if;
  end if;
end $$;

notify pgrst, 'reload schema';
