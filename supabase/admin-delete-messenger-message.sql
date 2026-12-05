-- Food Cart Messenger delete permissions
-- Each signed-in user can delete only their own messages.
-- Admin can delete any message in any conversation.
-- No existing messages are deleted by this policy change.

drop policy if exists "admin delete individual messages" on public.messages;
drop policy if exists "message sender or admin delete" on public.messages;

create policy "message sender or admin delete"
on public.messages
for delete
to authenticated
using (
  sender_id = auth.uid()
  or public.fc_is_admin()
);
