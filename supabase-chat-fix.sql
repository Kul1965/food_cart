-- Run once in Supabase SQL Editor.
-- Customer may update only the conversation timestamp; staff may manage all.

grant select, insert, update on public.food_cart_conversations to authenticated;

drop policy if exists food_cart_conversations_customer_update on public.food_cart_conversations;
create policy food_cart_conversations_customer_update on public.food_cart_conversations
  for update to authenticated
  using (customer_id = auth.uid())
  with check (customer_id = auth.uid());

notify pgrst, 'reload schema';
