-- FOOD CART Messenger permission repair.
-- Run this in Supabase SQL Editor for the FOOD_CART project only.
-- Does not modify data, disable RLS, or grant access to anon/public.

grant select on table public.conversation_members to authenticated;
grant select on table public.conversations to authenticated;
grant select, insert on table public.messages to authenticated;

-- Existing RLS policies in supabase/schema.sql still decide which rows
-- each signed-in user may read or insert. These grants only restore
-- the table-level privileges needed to reach those policies.
