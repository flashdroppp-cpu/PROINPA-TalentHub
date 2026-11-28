begin;

create type public.credential_status as enum ('declarado','pendiente','verificado','observado');
create table public.roles (code text primary key);
insert into public.roles values ('professional'),('hr'),('coordinator'),('admin');
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null references public.roles(code),
  created_at timestamptz not null default now()
);
create table public.departments (id uuid primary key default gen_random_uuid(), name text not null unique);
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  department_id uuid references public.departments(id),
  full_name text not null, title text not null, location text, bio text,
  not_applicable text[] not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.skill_categories (id uuid primary key default gen_random_uuid(), name text not null unique);
create table public.skills (id uuid primary key default gen_random_uuid(), category_id uuid references public.skill_categories(id), name text not null unique);
create table public.skill_synonyms (skill_id uuid references public.skills(id) on delete cascade, name text not null, primary key (skill_id,name));
create table public.crops (id uuid primary key default gen_random_uuid(), name text not null unique);
create table public.languages (id uuid primary key default gen_random_uuid(), name text not null unique);
create table public.projects (
  id uuid primary key default gen_random_uuid(), department_id uuid references public.departments(id),
  name text not null unique, description text, funding text, location text, status text not null check (status in ('active','completed')),
  starts_on date, ends_on date, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);
create table public.project_crops (project_id uuid references public.projects(id) on delete cascade, crop_id uuid references public.crops(id), primary key(project_id,crop_id));
create table public.profile_crops (profile_id uuid references public.profiles(id) on delete cascade, crop_id uuid references public.crops(id), primary key(profile_id,crop_id));
create table public.profile_languages (profile_id uuid references public.profiles(id) on delete cascade, language_id uuid references public.languages(id), level text, primary key(profile_id,language_id));
create table public.external_identifiers (
  profile_id uuid references public.profiles(id) on delete cascade, provider text not null, value text not null,
  linked_at timestamptz, primary key (profile_id,provider), unique(provider,value)
);

-- All verifiable subtypes share a parent. Evidence and reviews reference the parent.
create table public.credentials (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('education','experience','skill','project','publication','training')),
  source text not null default 'manual', status public.credential_status not null default 'declarado',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(id,profile_id,kind)
);
create table public.education (
  id uuid primary key, profile_id uuid not null, kind text generated always as ('education'::text) stored,
  title text not null, level text, institution text, country text, specialty text, study_status text, starts_on date, ends_on date,
  check(ends_on >= starts_on), foreign key(id,profile_id,kind) references public.credentials(id,profile_id,kind) on delete cascade
);
create table public.work_experience (
  id uuid primary key, profile_id uuid not null, kind text generated always as ('experience'::text) stored,
  title text not null, institution text, starts_on date not null, ends_on date, current_role boolean not null default false,
  responsibilities text, achievements text, check(ends_on >= starts_on), check(current_role or ends_on is not null),
  foreign key(id,profile_id,kind) references public.credentials(id,profile_id,kind) on delete cascade
);
create table public.profile_skills (
  id uuid primary key, profile_id uuid not null, kind text generated always as ('skill'::text) stored,
  skill_id uuid not null references public.skills(id), level text, years numeric check(years >= 0),
  last_used date, unique(profile_id,skill_id),
  foreign key(id,profile_id,kind) references public.credentials(id,profile_id,kind) on delete cascade
);
create table public.project_members (
  id uuid primary key, profile_id uuid not null, kind text generated always as ('project'::text) stored,
  project_id uuid not null references public.projects(id), member_role text, starts_on date, ends_on date,
  activities text, contributions text, check(ends_on >= starts_on), unique(profile_id,project_id),
  foreign key(id,profile_id,kind) references public.credentials(id,profile_id,kind) on delete cascade
);
create table public.publications (
  id uuid primary key default gen_random_uuid(), title text not null, kind text, journal text,
  publication_year integer check(publication_year >= 1800), doi text, url text, external_id text,
  created_at timestamptz not null default now(), check(doi is null or (doi=lower(btrim(doi)) and doi ~ '^10[.][0-9]{4,9}/[^[:space:]]+$'))
);
create unique index publications_doi_unique on public.publications(doi) where doi is not null;
create table public.publication_authors (
  publication_id uuid references public.publications(id) on delete cascade,
  position integer check(position > 0), full_name text not null, primary key(publication_id,position)
);
create table public.profile_publications (
  id uuid primary key, profile_id uuid not null, kind text generated always as ('publication'::text) stored,
  publication_id uuid not null references public.publications(id), unique(profile_id,publication_id),
  foreign key(id,profile_id,kind) references public.credentials(id,profile_id,kind) on delete cascade
);
create table public.training (
  id uuid primary key, profile_id uuid not null, kind text generated always as ('training'::text) stored,
  title text not null, institution text, held_on date, hours numeric check(hours > 0), modality text,
  foreign key(id,profile_id,kind) references public.credentials(id,profile_id,kind) on delete cascade
);
create table public.credential_skills (credential_id uuid references public.credentials(id) on delete cascade, skill_id uuid references public.skills(id), primary key(credential_id,skill_id));
create table public.credential_crops (credential_id uuid references public.credentials(id) on delete cascade, crop_id uuid references public.crops(id), primary key(credential_id,crop_id));

create table public.documents (
  id uuid primary key default gen_random_uuid(), credential_id uuid not null,
  profile_id uuid not null, kind text not null, path text not null unique, filename text not null,
  mime text not null check(mime in ('application/pdf','image/png','image/jpeg')),
  byte_size integer not null check(byte_size between 1 and 5242880), created_at timestamptz not null default now(),
  foreign key(credential_id,profile_id,kind) references public.credentials(id,profile_id,kind) on delete cascade
);
create table public.credential_reviews (
  id uuid primary key default gen_random_uuid(), credential_id uuid not null references public.credentials(id) on delete cascade,
  reviewer_id uuid not null references public.users(id), previous public.credential_status not null,
  next public.credential_status not null, observations text, created_at timestamptz not null default now(),
  check(next <> 'observado' or length(btrim(coalesce(observations,''))) > 0)
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.users(id) on delete cascade,
  message text not null, read_at timestamptz, created_at timestamptz not null default now()
);
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(), actor_id uuid references public.users(id) on delete set null,
  action text not null, subject_id uuid, details jsonb not null default '{}', created_at timestamptz not null default now()
);
create table public.profile_reviews (
  id uuid primary key default gen_random_uuid(), profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.team_proposals (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.users(id),
  name text not null, description text, crop_id uuid references public.crops(id), degree text,
  minimum_years integer not null default 0 check(minimum_years between 0 and 60),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.team_requirements (
  team_id uuid references public.team_proposals(id) on delete cascade, skill_id uuid references public.skills(id),
  mandatory boolean not null default false, primary key(team_id,skill_id)
);
create table public.team_members (
  team_id uuid references public.team_proposals(id) on delete cascade, profile_id uuid references public.profiles(id),
  availability_confirmed_at timestamptz, primary key(team_id,profile_id)
);

create index profiles_name_idx on public.profiles(lower(full_name));
create index profiles_department_idx on public.profiles(department_id);
create index credentials_profile_kind_idx on public.credentials(profile_id,kind);
create index credentials_pending_idx on public.credentials(updated_at) where status='pendiente';
create index profile_skills_lookup_idx on public.profile_skills(skill_id,profile_id);
create index profile_crops_lookup_idx on public.profile_crops(crop_id,profile_id);
create index project_members_lookup_idx on public.project_members(project_id,profile_id);
create index notifications_inbox_idx on public.notifications(user_id,created_at desc);
create index documents_credential_idx on public.documents(credential_id);
create index profile_reviews_profile_idx on public.profile_reviews(profile_id,created_at desc);

create function public.talent_role() returns text language sql stable security definer set search_path='' as $$
  select role from public.users where id=(select auth.uid())
$$;
create function public.talent_owns(profile uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.profiles where id=profile and user_id=(select auth.uid()))
$$;
revoke all on function public.talent_role(), public.talent_owns(uuid) from public, anon;
grant execute on function public.talent_role(), public.talent_owns(uuid) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['roles','users','departments','profiles','skill_categories','skills','skill_synonyms','crops','languages','projects','project_crops','profile_crops','profile_languages','external_identifiers','credentials','education','work_experience','profile_skills','project_members','publications','publication_authors','profile_publications','training','credential_skills','credential_crops','documents','credential_reviews','notifications','audit_logs','profile_reviews','team_proposals','team_requirements','team_members'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
  end loop;
  foreach t in array array['roles','departments','profiles','skill_categories','skills','skill_synonyms','crops','languages','projects','project_crops','profile_crops','profile_languages','external_identifiers','credentials','education','work_experience','profile_skills','project_members','publications','publication_authors','profile_publications','training','credential_skills','credential_crops'] loop
    execute format('create policy member_read on public.%I for select to authenticated using ((select public.talent_role()) is not null)',t);
  end loop;
  foreach t in array array['team_requirements','team_members'] loop
    execute format('create policy authorized_team_read on public.%I for select to authenticated using (exists(select 1 from public.team_proposals p where p.id=team_id))',t);
  end loop;
end $$;

create policy own_identity on public.users for select to authenticated using (id=(select auth.uid()) or (select public.talent_role())='admin');
create policy private_documents on public.documents for select to authenticated using (public.talent_owns(profile_id) or (select public.talent_role())='hr');
create policy private_review_history on public.credential_reviews for select to authenticated using (
  (select public.talent_role())='hr' or exists(select 1 from public.credentials c where c.id=credential_id and public.talent_owns(c.profile_id))
);
create policy own_inbox on public.notifications for select to authenticated using (user_id=(select auth.uid()));
create policy administrator_audit on public.audit_logs for select to authenticated using ((select public.talent_role())='admin');
create policy related_profile_review on public.profile_reviews for select to authenticated using (public.talent_owns(profile_id) or (select public.talent_role()) in ('hr','admin'));
create policy authorized_proposal_read on public.team_proposals for select to authenticated using (
  (select public.talent_role())='admin' or ((select public.talent_role())='coordinator' and owner_id=(select auth.uid()))
);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('talenthub-evidence','talenthub-evidence',false,5242880,array['application/pdf','image/png','image/jpeg']);
create policy talenthub_evidence_read on storage.objects for select to authenticated
using (bucket_id='talenthub-evidence' and exists(select 1 from public.documents d where d.path=storage.objects.name));

-- Mutation grants and transactional RPCs must be added with the connected adapter.
-- Client roles have read permissions only. No accounts or file writes are provisioned here.
commit;