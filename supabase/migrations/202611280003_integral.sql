begin;

alter table public.profiles add column employment text not null default 'active'
  check(employment in ('active','unavailable','leave','departed','archived'));
create index profiles_employment_idx on public.profiles(employment);
create table public.employment_status_history (
 id uuid primary key default gen_random_uuid(), profile_id uuid not null references public.profiles on delete cascade,
 actor_id uuid references public.users, previous text not null, state text not null, reason text not null,
 changed_at timestamptz not null default now()
);
create table public.taxonomy_concepts (
 id uuid primary key default gen_random_uuid(), slug text unique not null, label text not null,
 description text, language text not null default 'es', level smallint not null check(level between 1 and 3),
 source text not null, status text not null, version integer not null default 1,
 merged_into uuid references public.taxonomy_concepts, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.taxonomy_aliases (
 concept_id uuid references public.taxonomy_concepts on delete cascade, language text, label text,
 primary key(concept_id,language,label)
);
create index taxonomy_aliases_label_idx on public.taxonomy_aliases(lower(label));
create table public.taxonomy_relations (
 concept_id uuid references public.taxonomy_concepts on delete cascade,
 target_id uuid references public.taxonomy_concepts on delete cascade,
 relation text check(relation in ('broader','related')),
 primary key(concept_id,target_id,relation), check(concept_id<>target_id)
);
create table public.taxonomy_external_mappings (
 concept_id uuid references public.taxonomy_concepts on delete cascade, source text, uri text,
 relation text not null check(relation in ('exactMatch','closeMatch','relatedMatch')),
 payload jsonb not null default '{}', checked_at timestamptz not null,
 primary key(concept_id,source,uri)
);
create table public.taxonomy_change_history (
 id uuid primary key default gen_random_uuid(), concept_id uuid references public.taxonomy_concepts,
 actor_id uuid references public.users, version integer not null, details jsonb not null,
 created_at timestamptz not null default now()
);
alter table public.skills add column concept_id uuid references public.taxonomy_concepts;
create table public.classification_results (
 id uuid primary key default gen_random_uuid(), credential_id uuid not null references public.credentials on delete cascade,
 concept_id uuid references public.taxonomy_concepts, original_text text not null,
 provenance jsonb not null default '{}', classification_state text not null, taxonomy_version integer,
 created_at timestamptz not null default now()
);
create index classification_results_credential on public.classification_results(credential_id);
create table public.document_validation_results (
 id uuid primary key default gen_random_uuid(), document_import_id uuid references public.document_imports on delete set null,
 checksum text, media_type text, state text not null, details jsonb not null default '{}',
 created_at timestamptz not null default now()
);
create index document_validation_hash_idx on public.document_validation_results(checksum);
create table public.document_upload_limits (
 media_type text primary key, maximum_bytes bigint not null check(maximum_bytes>0)
);
create table public.credential_validity_rules (
 id uuid primary key default gen_random_uuid(), slug text not null, version integer not null,
 issuer text not null, duration_months integer check(duration_months>0), base_field text not null,
 official_source text not null, checked_on date not null, approved boolean not null default false,
 exceptions text, unique(slug,version)
);
create table public.credential_expirations (
 credential_id uuid primary key references public.credentials on delete cascade,
 rule_id uuid references public.credential_validity_rules, issued_on date, exam_on date, expires_on date,
 permanent boolean not null default false, renewal_pending boolean not null default false
);
create table public.credential_renewals (
 id uuid primary key default gen_random_uuid(), credential_id uuid not null references public.credentials on delete cascade,
 previous_expiry date, new_expiry date, created_at timestamptz not null default now()
);
create table public.expiration_notifications (
 credential_id uuid references public.credentials on delete cascade, expires_on date, days_before integer check(days_before>=0),
 notification_id uuid references public.notifications on delete cascade, primary key(credential_id,expires_on,days_before)
);
create table public.access_requests (
 id uuid primary key default gen_random_uuid(), requester_id uuid not null references public.users,
 profile_id uuid not null references public.profiles on delete cascade, purpose text not null,
 scope text not null default 'brief_cv' check(scope='brief_cv'), state text not null,
 decided_by uuid references public.users, created_at timestamptz not null default now()
);
create table public.access_grants (
 request_id uuid primary key references public.access_requests on delete cascade,
 expires_at timestamptz not null, revoked_at timestamptz
);
create table public.private_access_logs (
 id uuid primary key default gen_random_uuid(), actor_id uuid references public.users,
 action text not null, target_id uuid, occurred_at timestamptz not null default now()
);
create table public.funding_opportunities (
 id uuid primary key default gen_random_uuid(), created_by uuid not null references public.users,
 name text not null, funder text, requirements jsonb not null default '[]', created_at timestamptz not null default now()
);
create table public.cv_documents (
 id uuid primary key default gen_random_uuid(), profile_id uuid not null references public.profiles on delete cascade,
 opportunity_id uuid references public.funding_opportunities, title text not null, template text not null,
 language text not null, status text not null default 'draft', created_at timestamptz not null default now()
);
create table public.cv_versions (
 cv_id uuid references public.cv_documents on delete cascade, version integer check(version>0),
 author_id uuid not null references public.users, body text not null, manual boolean not null,
 matches jsonb not null default '[]', created_at timestamptz not null default now(),
 primary key(cv_id,version)
);

do $$
declare t text;
begin
 foreach t in array array['employment_status_history','taxonomy_concepts','taxonomy_aliases','taxonomy_relations','taxonomy_external_mappings','taxonomy_change_history','classification_results','document_validation_results','document_upload_limits','credential_validity_rules','credential_expirations','credential_renewals','expiration_notifications','access_requests','access_grants','private_access_logs','funding_opportunities','cv_documents','cv_versions'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public, anon, authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
 end loop;
 foreach t in array array['profiles','credentials','education','work_experience','profile_skills','project_members','profile_publications','training','profile_languages','external_identifiers','profile_crops'] loop
  execute format('drop policy member_read on public.%I',t);
  if t='profiles' then
   execute 'create policy private_profile on public.profiles for select to authenticated using (user_id=(select auth.uid()) or (select public.talent_role())=''hr'')';
  else
   execute format('create policy private_record on public.%I for select to authenticated using (public.talent_owns(profile_id) or (select public.talent_role())=''hr'')',t);
  end if;
 end loop;
 foreach t in array array['taxonomy_concepts','taxonomy_aliases','taxonomy_relations','taxonomy_external_mappings','credential_validity_rules','document_upload_limits'] loop
  execute format('create policy member_read on public.%I for select to authenticated using ((select public.talent_role()) is not null)',t);
 end loop;
 foreach t in array array['document_validation_results','private_access_logs','employment_status_history'] loop
  execute format('create policy hr_read on public.%I for select to authenticated using ((select public.talent_role())=''hr'')',t);
 end loop;
end $$;
drop policy staff_read on public.identity_candidates;
drop policy staff_read on public.review_queue;
create policy hr_identities on public.identity_candidates for select to authenticated using ((select public.talent_role())='hr');
create policy hr_exceptions on public.review_queue for select to authenticated using ((select public.talent_role())='hr');
create policy private_cv on public.cv_documents for select to authenticated using (public.talent_owns(profile_id) or (select public.talent_role())='hr');
create policy private_cv_versions on public.cv_versions for select to authenticated using (exists(select 1 from public.cv_documents d where d.id=cv_id));
create policy access_parties on public.access_requests for select to authenticated using (
 requester_id=(select auth.uid()) or public.talent_owns(profile_id) or (select public.talent_role())='hr'
);
create policy grant_parties on public.access_grants for select to authenticated using (
 exists(select 1 from public.access_requests a where a.id=request_id)
);
create policy private_expiration on public.credential_expirations for select to authenticated using (
 exists(select 1 from public.credentials c where c.id=credential_id)
);
create policy private_renewal on public.credential_renewals for select to authenticated using (
 exists(select 1 from public.credentials c where c.id=credential_id)
);
create policy private_classification on public.classification_results for select to authenticated using (
 exists(select 1 from public.credentials c where c.id=credential_id)
);
create policy opportunity_owner on public.funding_opportunities for select to authenticated using (
 created_by=(select auth.uid()) or (select public.talent_role())='hr'
);

-- The view intentionally exposes only institutional display fields.
create view public.institutional_directory with (security_barrier=true) as
select p.id,p.full_name,p.title,p.department_id,p.employment
from public.profiles p where p.employment not in ('departed','archived')
and (select public.talent_role()) is not null;
revoke all on public.institutional_directory from public,anon;
grant select on public.institutional_directory to authenticated;

commit;