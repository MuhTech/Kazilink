-- Persist extended candidate profile data on the user's Supabase profile row.
-- Existing profile RLS policies already restrict updates to the owner or an admin.
alter table public.profiles
  add column if not exists skills text[] not null default '{}',
  add column if not exists experience jsonb not null default '[]'::jsonb,
  add column if not exists education jsonb not null default '[]'::jsonb,
  add column if not exists certificates jsonb not null default '[]'::jsonb,
  add column if not exists portfolio_links jsonb not null default '{}'::jsonb,
  add column if not exists extended_profile_migrated_at timestamptz;

alter table public.profiles
  add constraint profiles_experience_is_array
    check (jsonb_typeof(experience) = 'array'),
  add constraint profiles_education_is_array
    check (jsonb_typeof(education) = 'array'),
  add constraint profiles_certificates_is_array
    check (jsonb_typeof(certificates) = 'array'),
  add constraint profiles_portfolio_links_is_object
    check (jsonb_typeof(portfolio_links) = 'object');
