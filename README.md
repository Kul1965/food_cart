# Food Cart Smart Management

This repository is the new Food Cart app, separate from Babita Smart Food Cart.

## Selected business rules
- Admin approval is required for every customer order.
- Payments: cash and online (online gateway is not configured yet).
- Fulfilment: Porter delivery or customer pickup.
- Currency: NPR (selected in setup decisions).
- Customer accounts are created, password-changed and deleted by Admin. No public password signup.

## Setup required before production
1. Create a NEW Supabase project for Food Cart. Do not reuse Babita's Supabase project.
2. Run `supabase/schema.sql` in the new project's SQL Editor.
3. In Supabase Auth settings, disable public signups. The Edge Function creates accounts with confirmed internal username emails (`username@foodcart.local`).
4. Deploy `supabase/functions/admin-manage-user/index.ts` as an Edge Function named `admin-manage-user`.
5. Set the Edge Function secrets automatically provided by Supabase: SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY. Never expose service_role in this repository.
6. Create the first admin account securely in Supabase Auth and insert its matching profile row with role='admin'. Do not use a public signup form.
7. Put the new project's URL and anon/publishable key in `FC_CONFIG` at the top of index.html.
8. Configure online payment gateway through a trusted server-side integration and webhook. Do not mark online orders paid from the browser.
9. Enable Realtime for orders, messages, notifications and profiles in Supabase.
10. Test all roles and RLS with separate accounts before real customer use.

## Important current limitations
The UI shell and initial schema are committed, but the site is not production-ready until the separate Supabase project, first admin, Edge Function, RLS review, online payment provider, and end-to-end testing are completed. Map links are accepted as customer-provided location references; turn-by-turn maps and continuous location tracking require a map provider and explicit location permission.


## Administrator archive and deletion controls
- After running `supabase/schema.sql`, run `supabase/admin-data-management.sql` in the same NEW Food Cart project.
- The migration adds an archive-first, administrator-only deletion function for eligible application records.
- Supported tables: orders, order_items, menu_items, inventory_items, stock_movements, messages, conversations, conversation_members, expenses and notifications.
- Call `fc_admin_archive_delete(table_name, selected_uuid_array, 'ARCHIVE_AND_DELETE')`. Pass NULL for selected IDs to archive and clear all rows in that one eligible table.
- Restore an archived record with `fc_admin_restore_record(archive_id)`.
- It deliberately protects profiles/auth accounts, admin identities, audit logs, archive records, schema and project settings. User account deletion must go through the secured Edge Function.
- This is not a whole-database wipe. It is designed to prevent accidental loss of administrator access and security history.
