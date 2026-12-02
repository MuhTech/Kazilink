-- Allow a company to see only profiles belonging to people who applied to its jobs.
drop policy if exists "Profiles: employers read applicants" on public.profiles;
create policy "Profiles: employers read applicants"
on public.profiles for select to authenticated
using (
  exists (
    select 1
    from public.applications a
    join public.jobs j on j.id = a.job_id
    where a.applicant_id = profiles.id
      and public.can_manage_company(auth.uid(), j.company_id)
  )
);

-- Employers may read a private CV only when the candidate attached it to an application
-- for a company they manage. Candidates retain access to their own UUID folder.
drop policy if exists "Candidate resumes: assigned employer read" on storage.objects;
create policy "Candidate resumes: assigned employer read"
on storage.objects for select to authenticated
using (
  bucket_id = 'candidate-resumes'
  and exists (
    select 1
    from public.applications a
    join public.jobs j on j.id = a.job_id
    where a.resume_path = storage.objects.name
      and public.can_manage_company(auth.uid(), j.company_id)
  )
);

-- Applicants can withdraw their own applications, but cannot change hiring decisions
-- or edit employer notes. Employers can change status/notes but not rewrite applications.
create or replace function public.guard_application_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_manages_company boolean;
begin
  if auth.role() = 'service_role' then
    return new;
  end if;

  select public.can_manage_company(auth.uid(), j.company_id)
    into actor_manages_company
  from public.jobs j
  where j.id = old.job_id;

  if actor_manages_company then
    if new.job_id is distinct from old.job_id
      or new.applicant_id is distinct from old.applicant_id
      or new.cover_letter is distinct from old.cover_letter
      or new.resume_path is distinct from old.resume_path
      or new.applied_at is distinct from old.applied_at then
      raise exception 'Employers may only update application status and employer notes';
    end if;
  elsif auth.uid() = old.applicant_id then
    if new.status <> 'withdrawn'
      or new.job_id is distinct from old.job_id
      or new.applicant_id is distinct from old.applicant_id
      or new.cover_letter is distinct from old.cover_letter
      or new.resume_path is distinct from old.resume_path
      or new.employer_notes is distinct from old.employer_notes
      or new.applied_at is distinct from old.applied_at then
      raise exception 'Applicants may only withdraw their own application';
    end if;
  else
    raise exception 'Not authorized to update this application';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_application_updates on public.applications;
create trigger trg_guard_application_updates
before update on public.applications
for each row execute function public.guard_application_updates();
