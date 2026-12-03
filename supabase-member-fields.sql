-- Contact number and compressed member photo support.
alter table public.food_cart_profiles
  add column if not exists phone text,
  add column if not exists image_url text;

notify pgrst, 'reload schema';
