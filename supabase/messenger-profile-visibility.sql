-- Safe profile fields for authenticated Food Cart messenger contacts.
-- This view exposes only identity and avatar fields, never phone numbers or account metadata.
create or replace view public.fc_messenger_profiles as
select id, full_name, username, role, avatar_url
from public.profiles;

grant select on public.fc_messenger_profiles to authenticated;
