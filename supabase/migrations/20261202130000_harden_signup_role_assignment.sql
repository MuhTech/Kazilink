-- Prevent self-assignment of privileged application roles during signup.
-- The public signup form may request job_seeker or employer, but it must never
-- be able to create admin, super_admin, moderator, recruiter, or support users.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
  assigned_role public.app_role;
begin
  insert into public.profiles (id, full_name, preferred_language)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    coalesce((new.raw_user_meta_data->>'preferred_language')::public.language_code, 'en')
  )
  on conflict (id) do nothing;

  requested_role := new.raw_user_meta_data->>'role';
  assigned_role := case
    when requested_role = 'employer' then 'employer'::public.app_role
    else 'job_seeker'::public.app_role
  end;

  insert into public.user_roles (user_id, role)
  values (new.id, assigned_role)
  on conflict (user_id, role) do nothing;

  return new;
end;
$$;
