# Babita Food Cart — Supabase setup

The browser configuration is set in `supabase-config.js`:

- Project URL: `https://qztxvucjyjygmhhgomiz.supabase.co`
- Browser key: publishable/anon key only
- Secret/service-role key: never place in this repository

## One-time database setup

1. Open the Supabase SQL Editor for `Babita_Smart_Food_Cart`.
2. Run `supabase-migration.sql` once.
3. Create an owner/admin account in Supabase Authentication.
4. Insert the matching owner profile in `food_cart_profiles` after replacing values:

```sql
insert into public.food_cart_profiles (user_id, display_name, role, active)
select id, 'Owner', 'owner', true
from auth.users
where email = 'OWNER_EMAIL'
  on conflict (user_id) do update
  set display_name = excluded.display_name,
      role = excluded.role,
      active = true;
```

## Member creation

Deploy `supabase/functions/food-cart-create-member/index.ts` with Supabase CLI. It uses the server-side service-role key and only allows an active owner/admin to create or delete customer accounts.

## Data isolation

All Food Cart tables start with `food_cart_`. The migration does not delete or rename existing project tables. Chat and orders use Supabase Realtime and Row Level Security.

## Disconnection and deletion

Disconnecting the frontend only stops browser access. It does not delete database data. To remove Food Cart data only, back up first, then run an explicit table-drop script in SQL Editor. Do not delete the whole Supabase project.
