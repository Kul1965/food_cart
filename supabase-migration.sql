-- Run this in Supabase SQL Editor for Babita_Smart_Food_Cart.
-- It modifies only food_cart_* tables and auth profile records.
alter table public.food_cart_profiles
  add column if not exists phone text,
  add column if not exists image_url text;

notify pgrst, 'reload schema';
