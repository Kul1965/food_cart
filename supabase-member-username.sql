-- Add username login support for members created by the admin.
-- Safe to run more than once in Supabase SQL Editor.
alter table public.food_cart_profiles add column if not exists username text;
create unique index if not exists food_cart_profiles_username_lower_uidx
  on public.food_cart_profiles (lower(username)) where username is not null;
grant select, insert, update, delete on public.food_cart_profiles to service_role;
grant usage on schema public to service_role;
notify pgrst, 'reload schema';
