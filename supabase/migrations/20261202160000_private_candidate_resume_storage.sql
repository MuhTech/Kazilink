-- Private candidate CV storage. Objects are scoped to the owning user's UUID folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'candidate-resumes',
  'candidate-resumes',
  false,
  10485760,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Candidate resumes: owner read" on storage.objects;
create policy "Candidate resumes: owner read"
on storage.objects for select to authenticated
using (
  bucket_id = 'candidate-resumes'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Candidate resumes: owner upload" on storage.objects;
create policy "Candidate resumes: owner upload"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'candidate-resumes'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Candidate resumes: owner update" on storage.objects;
create policy "Candidate resumes: owner update"
on storage.objects for update to authenticated
using (
  bucket_id = 'candidate-resumes'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'candidate-resumes'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Candidate resumes: owner delete" on storage.objects;
create policy "Candidate resumes: owner delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'candidate-resumes'
  and (storage.foldername(name))[1] = auth.uid()::text
);
