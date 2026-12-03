-- Fix service-role table privileges for the Food Cart member Edge Function.
-- Run in the Supabase SQL Editor for the Babita Food Cart project.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.food_cart_profiles TO service_role;

NOTIFY pgrst, 'reload schema';
