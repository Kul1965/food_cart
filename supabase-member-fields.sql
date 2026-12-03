-- Add member photo support to the existing isolated profile table.
alter table public.food_cart_profiles
  add column if not exists phone text,
  add column if not exists image_url text;

notify pgrst, 'reload schema';
