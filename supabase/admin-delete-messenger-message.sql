-- Food Cart: allow Admin to delete individual cloud messenger messages.
-- Run this once in the EXISTING Food Cart Supabase project's SQL Editor.
-- This does not delete any existing messages or conversations.
drop policy if exists "admin delete individual messages" on public.messages;
create policy "admin delete individual messages"
on public.messages
for delete
to authenticated
using (public.fc_is_admin());
