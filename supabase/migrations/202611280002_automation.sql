begin;

-- Imported institutional profiles do not imply an activated account.
alter table public.profiles alter column user_id drop not null;
alter table public.profiles add column joined_on date;
create table public.institutional_profile_identifiers (
  profile_id uuid primary key references public.profiles on delete cascade,
  staff_code text unique, institutional_email text unique, linkedin_url text
);
create table public.data_sources (
  code text primary key, label text not null,
  automation_level smallint not null check(automation_level between 1 and 3),
  enabled boolean not null default false
);
insert into public.data_sources(code,label,automation_level) values
 ('roster','Planilla institucional',1),('documents','Documentos institucionales',1),
 ('linkedin','Exportación de LinkedIn',3),('orcid','ORCID',2),('openalex','OpenAlex',1),
 ('crossref','Crossref',1),('projects','Proyectos',1),('training','Capacitaciones',1),
 ('mail','Correo institucional',2),('folders','Carpetas autorizadas',2),('whatsapp','WhatsApp',3),('web','Fuentes web',1);
create table public.source_connections (
 id uuid primary key default gen_random_uuid(), source_code text not null references public.data_sources,
 profile_id uuid references public.profiles on delete cascade, state text not null,
 created_at timestamptz not null default now(), revoked_at timestamptz,
 scope jsonb not null default '{}', credential_reference text
);
create table public.consent_records (
 id uuid primary key default gen_random_uuid(), connection_id uuid not null references public.source_connections on delete cascade,
 action text not null check(action in ('granted','revoked')), authorized_by uuid references public.users on delete set null,
 recorded_at timestamptz not null default now(), purpose text not null
);
create table public.sync_jobs (
 id uuid primary key default gen_random_uuid(), source_code text not null references public.data_sources,
 profile_id uuid references public.profiles on delete cascade, kind text not null check(kind in ('discovery','sync','import')),
 status text not null check(status in ('queued','running','done','cancelled','failed')),
 due_at timestamptz not null, attempts integer not null default 0 check(attempts between 0 and 10),
 created_at timestamptz not null default now()
);
create unique index sync_jobs_active_profile on public.sync_jobs (source_code,kind,profile_id) nulls not distinct where status in ('queued','running');
create index sync_jobs_due on public.sync_jobs(due_at) where status='queued';
create table public.sync_runs (
 id uuid primary key default gen_random_uuid(), job_id uuid references public.sync_jobs on delete set null,
 source_code text not null references public.data_sources, started_at timestamptz not null default now(),
 finished_at timestamptz, status text not null, counts jsonb not null default '{}'
);
create table public.processing_errors (
 id uuid primary key default gen_random_uuid(), run_id uuid not null references public.sync_runs on delete cascade,
 code text not null, details text, created_at timestamptz not null default now()
);
create table public.document_imports (
 id uuid primary key default gen_random_uuid(), source_code text not null references public.data_sources,
 run_id uuid references public.sync_runs on delete set null, profile_id uuid references public.profiles on delete set null,
 checksum text not null unique, object_path text not null unique, source_uid text, source_version text,
 created_at timestamptz not null default now()
);
create table public.imported_records (
 id uuid primary key default gen_random_uuid(), run_id uuid references public.sync_runs on delete set null,
 document_id uuid references public.document_imports on delete set null, source_code text not null references public.data_sources,
 profile_id uuid references public.profiles on delete set null, external_id text, fingerprint text not null,
 kind text not null, payload jsonb not null, evidence jsonb not null default '{}', version integer not null default 1 check(version>0),
 collected_at timestamptz not null default now(), unique(source_code,fingerprint,version)
);
create table public.identity_candidates (
 id uuid primary key default gen_random_uuid(), imported_record_id uuid not null references public.imported_records on delete cascade,
 profile_id uuid references public.profiles on delete cascade, identity_state text not null check(identity_state in ('confirmed','strong','ambiguous','insufficient','conflict')),
 reasons jsonb not null default '[]', decided_by uuid references public.users on delete set null, decided_at timestamptz
);
create table public.record_sources (
 id uuid primary key default gen_random_uuid(), imported_record_id uuid not null references public.imported_records on delete cascade,
 credential_id uuid references public.credentials on delete cascade,
 publication_id uuid references public.publications on delete cascade,
 check(num_nonnulls(credential_id,publication_id)=1)
);
create unique index record_sources_credential on public.record_sources(imported_record_id,credential_id) where credential_id is not null;
create unique index record_sources_publication on public.record_sources(imported_record_id,publication_id) where publication_id is not null;
create table public.review_queue (
 id uuid primary key default gen_random_uuid(), imported_record_id uuid not null references public.imported_records on delete cascade,
 candidate_id uuid references public.identity_candidates on delete set null,
 kind text not null check(kind in ('identity','duplicate','unattributed_document','conflict','inferred_skill','authorization')),
 status text not null default 'pending', reason text not null,
 decision jsonb, decided_by uuid references public.users on delete set null,
 created_at timestamptz not null default now(), decided_at timestamptz
);
create index review_queue_status on public.review_queue(status,created_at);
create table public.institutional_events (
 id uuid primary key default gen_random_uuid(), profile_id uuid references public.profiles on delete cascade,
 kind text not null, dedupe_key text not null unique, payload jsonb not null default '{}',
 created_at timestamptz not null default now()
);
create table public.automation_settings (
 source_code text primary key references public.data_sources, interval_days integer not null check(interval_days>0),
 paused boolean not null default true
);

do $$
declare t text;
begin
 foreach t in array array['institutional_profile_identifiers','data_sources','source_connections','consent_records','sync_jobs','sync_runs','processing_errors','document_imports','imported_records','identity_candidates','record_sources','review_queue','institutional_events','automation_settings'] loop
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on public.%I from public, anon, authenticated',t);
   execute format('grant select on public.%I to authenticated',t);
 end loop;
 foreach t in array array['sync_jobs','sync_runs','processing_errors','identity_candidates','review_queue','automation_settings'] loop
   execute format('create policy staff_read on public.%I for select to authenticated using ((select public.talent_role()) in (''hr'',''admin''))',t);
 end loop;
end $$;
create policy source_catalog on public.data_sources for select to authenticated using ((select public.talent_role()) is not null);
create policy private_identifiers on public.institutional_profile_identifiers for select to authenticated using (public.talent_owns(profile_id) or (select public.talent_role())='hr');
create policy private_events on public.institutional_events for select to authenticated using (public.talent_owns(profile_id) or (select public.talent_role()) in ('hr','admin'));
create policy private_source_metadata on public.source_connections for select to authenticated using (public.talent_owns(profile_id) or (select public.talent_role())='hr');
revoke select on public.source_connections from authenticated;
grant select(id,source_code,profile_id,state,created_at,revoked_at,scope) on public.source_connections to authenticated;
create policy private_consent on public.consent_records for select to authenticated using (
 exists(select 1 from public.source_connections c where c.id=connection_id)
);
create policy sensitive_document_imports on public.document_imports for select to authenticated using ((select public.talent_role())='hr');
create policy sensitive_import_payloads on public.imported_records for select to authenticated using ((select public.talent_role())='hr');
create policy private_source_links on public.record_sources for select to authenticated using ((select public.talent_role())='hr');

-- The worker, object storage and write operations require deployment-specific authorization.
commit;