-- Şantiye Proje Yönetim Merkezi · Supabase şeması
-- Yeni/boş Supabase projesinde SQL Editor üzerinden tek sefer çalıştırılır.
-- Mevcut tabloları silmez; tekrar çalıştırılabilir kurulum adımları kullanır.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  created_at timestamptz not null default now()
);

create table if not exists public.allowed_editors (
  email text primary key check (email = lower(trim(email))),
  label text,
  is_admin boolean not null default false,
  role_key text not null default 'saha_gorevlisi',
  role_title text not null default 'Saha Görevlisi',
  discipline_role text,
  access_level text not null default 'editor' check (access_level in ('viewer', 'subcontractor', 'editor')),
  permission_profile_id text not null default 'editor',
  module_permissions jsonb,
  company_name text,
  created_at timestamptz not null default now()
);

alter table public.allowed_editors
  add column if not exists is_admin boolean not null default false;
alter table public.allowed_editors
  add column if not exists role_key text not null default 'saha_gorevlisi';
alter table public.allowed_editors
  add column if not exists role_title text not null default 'Saha Görevlisi';
alter table public.allowed_editors
  add column if not exists discipline_role text;
alter table public.allowed_editors
  add column if not exists access_level text not null default 'editor';
alter table public.allowed_editors
  add column if not exists permission_profile_id text not null default 'editor';
alter table public.allowed_editors
  add column if not exists module_permissions jsonb;
alter table public.allowed_editors
  add column if not exists company_name text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.allowed_editors'::regclass
      and conname = 'allowed_editors_access_level_check'
  ) then
    alter table public.allowed_editors
      add constraint allowed_editors_access_level_check
      check (access_level in ('viewer', 'subcontractor', 'editor'));
  end if;
end;
$$;

update public.allowed_editors
set permission_profile_id = 'admin',
    access_level = 'editor'
where is_admin = true
  and (permission_profile_id is distinct from 'admin' or access_level is distinct from 'editor');

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  location text,
  client text,
  manager text,
  start_date date,
  target_date date,
  template_name text not null default 'construction-v1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_revisions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  revision_number integer not null check (revision_number > 0),
  source_file_name text not null,
  source_format text not null,
  imported_by uuid references auth.users(id) on delete set null,
  imported_at timestamptz not null default now(),
  unique(project_id, revision_number)
);

create table if not exists public.phases (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  sort_order integer not null default 0,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(project_id, name)
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  phase_id uuid not null references public.phases(id) on delete cascade,
  task_code text not null,
  name text not null,
  description text,
  owner text,
  contractor text,
  start_date date,
  end_date date,
  actual_start_date date,
  actual_end_date date,
  progress integer check (progress between 0 and 100),
  status text not null check (status in ('Planlandı','Devam Ediyor','Bekliyor','Teyit Bekliyor','Tamamlandı','Hariç')),
  priority text,
  delay_days integer not null default 0 check (delay_days between 0 and 365),
  dependencies jsonb not null default '[]'::jsonb,
  source_document text,
  document_revision text,
  note text,
  position integer not null default 0,
  is_archived boolean not null default false,
  version integer not null default 1,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(project_id, task_code),
  check (start_date is null or end_date is null or end_date >= start_date)
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  code text not null,
  name text not null,
  discipline text,
  document_revision text,
  document_date date,
  status text,
  related_tasks jsonb not null default '[]'::jsonb,
  file_name text,
  note text,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(project_id, code)
);

create table if not exists public.confirmations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  code text not null,
  subject text not null,
  discipline text,
  owner text,
  due_date date,
  status text not null check (status in ('Açık','Teyit Bekliyor','Kapatıldı','Hariç')),
  source text,
  decision text,
  closing_document text,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(project_id, code)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  code text not null,
  period_start date not null,
  period_end date not null,
  report_date date,
  record_type text,
  general_note text,
  progress_note text,
  team_note text,
  safety_quality_note text,
  source_document text,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(project_id, code),
  check (period_end >= period_start)
);

create table if not exists public.room_handovers (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  code text not null,
  name text not null,
  floor text,
  area_sqm numeric(10,2),
  regime text not null default 'Islak Üretim' check (regime in ('Islak Üretim','Kuru Alan','Soğuk Oda','İdari / Sosyal')),
  record_no text,
  specs jsonb,
  checklist jsonb not null default '[]'::jsonb,
  handovers jsonb not null default '[]'::jsonb,
  punch_list jsonb not null default '[]'::jsonb,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(project_id, code)
);

alter table public.room_handovers
  add column if not exists specs jsonb;

create table if not exists public.project_app_state (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  state_key text not null check (state_key in (
    'manpower_log',
    'procurement_packages',
    'document_drive_links',
    'role_access_config',
    'webhook_config',
    'project_drawings',
    'project_profile',
    'permission_profiles'
  )),
  payload jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  updated_by_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(project_id, state_key)
);

do $$
declare
  v_constraint_name text;
begin
  for v_constraint_name in
    select conname
    from pg_constraint
    where conrelid = 'public.project_app_state'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%state_key%'
  loop
    execute format(
      'alter table public.project_app_state drop constraint if exists %I',
      v_constraint_name
    );
  end loop;

  alter table public.project_app_state
    add constraint project_app_state_state_key_check
    check (state_key in (
      'manpower_log',
      'procurement_packages',
      'document_drive_links',
      'role_access_config',
      'webhook_config',
      'project_drawings',
      'project_profile',
      'permission_profiles',
      'ai_chat_config'
    ));
end;
$$;

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  project_id uuid not null references public.projects(id) on delete cascade,
  actor_id uuid,
  actor_email text,
  actor_name text,
  entity_type text not null,
  entity_id uuid not null,
  action text not null check (action in ('INSERT','UPDATE','DELETE')),
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now()
);

create index if not exists phases_project_sort_idx on public.phases(project_id, sort_order);
create index if not exists tasks_project_phase_position_idx on public.tasks(project_id, phase_id, position);
create index if not exists tasks_project_active_idx on public.tasks(project_id, is_archived, status);
create index if not exists documents_project_code_idx on public.documents(project_id, code);
create index if not exists confirmations_project_status_idx on public.confirmations(project_id, status);
create index if not exists reports_project_period_idx on public.reports(project_id, period_start desc);
create index if not exists room_handovers_project_code_idx on public.room_handovers(project_id, code);
create index if not exists project_app_state_project_key_idx on public.project_app_state(project_id, state_key);
create index if not exists audit_project_created_idx on public.audit_logs(project_id, created_at desc);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles(id, full_name, email)
  values(
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email
  )
  on conflict (id) do update
  set full_name = excluded.full_name, email = excluded.email;
  return new;
end;
$$;

create or replace function public.is_project_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.allowed_editors
    where email = lower(coalesce(auth.jwt()->>'email', ''))
  );
$$;

revoke all on function public.is_project_member() from public, anon;
grant execute on function public.is_project_member() to authenticated;

create or replace function public.effective_module_permission(p_module text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text := lower(coalesce(auth.jwt()->>'email', ''));
  v_is_admin boolean;
  v_access_level text;
  v_modules jsonb;
  v_raw text;
  v_level text;
begin
  if v_email = '' then
    return 'none';
  end if;

  select ae.is_admin, ae.access_level, ae.module_permissions
  into v_is_admin, v_access_level, v_modules
  from public.allowed_editors as ae
  where ae.email = v_email
  limit 1;

  if not found then
    return 'none';
  end if;

  if coalesce(v_is_admin, false) then
    if p_module = 'overview' then
      return 'view';
    end if;
    return 'edit';
  end if;

  v_access_level := coalesce(nullif(trim(v_access_level), ''), 'editor');
  if v_access_level not in ('viewer', 'subcontractor', 'editor') then
    v_access_level := 'editor';
  end if;

  if v_modules is not null and jsonb_typeof(v_modules) = 'object' then
    v_raw := nullif(trim(coalesce(v_modules->>p_module, '')), '');
  end if;

  if v_raw in ('none', 'view', 'edit') then
    v_level := v_raw;
  elsif v_access_level = 'viewer' then
    v_level := 'view';
  elsif v_access_level = 'subcontractor' then
    if p_module in ('rooms', 'coordination', 'chat') then
      v_level := 'edit';
    elsif p_module in ('overview', 'drawings', 'plan', 'documents') then
      v_level := 'view';
    else
      v_level := 'none';
    end if;
  else
    if p_module = 'overview' then
      v_level := 'view';
    else
      v_level := 'edit';
    end if;
  end if;

  -- Sert güvenlik kuralı: Genel Bakış asla yazılamaz; İzleyici hiçbir modülde yazamaz.
  if p_module = 'overview' and v_level = 'edit' then
    v_level := 'view';
  end if;
  if v_access_level = 'viewer' and v_level = 'edit' then
    v_level := 'view';
  end if;

  return v_level;
end;
$$;

revoke all on function public.effective_module_permission(text) from public, anon;
grant execute on function public.effective_module_permission(text) to authenticated;

create or replace function public.can_read_module(p_module text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.effective_module_permission(p_module) in ('view', 'edit');
$$;

revoke all on function public.can_read_module(text) from public, anon;
grant execute on function public.can_read_module(text) to authenticated;

create or replace function public.can_write_module(p_module text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.effective_module_permission(p_module) = 'edit';
$$;

revoke all on function public.can_write_module(text) from public, anon;
grant execute on function public.can_write_module(text) to authenticated;

create or replace function public.is_editor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.allowed_editors as ae
    where ae.email = lower(coalesce(auth.jwt()->>'email', ''))
      and (
        coalesce(ae.is_admin, false) = true
        or (
          coalesce(ae.access_level, 'editor') <> 'viewer'
          and exists (
            select 1
            from unnest(array[
              'drawings',
              'plan',
              'rooms',
              'procurement',
              'reports',
              'documents',
              'coordination',
              'chat',
              'admin'
            ]) as m(mod)
            where public.effective_module_permission(m.mod) = 'edit'
          )
        )
      )
  );
$$;

revoke all on function public.is_editor() from public, anon;
grant execute on function public.is_editor() to authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.allowed_editors
    where email = lower(coalesce(auth.jwt()->>'email', ''))
      and is_admin = true
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create or replace function public.get_my_editor_profile()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select jsonb_build_object(
        'authorized', true,
        'canEdit', public.is_editor(),
        'isAdmin', coalesce(ae.is_admin, false),
        'email', ae.email,
        'label', coalesce(ae.label, ''),
        'roleKey', coalesce(nullif(trim(ae.role_key), ''), 'saha_gorevlisi'),
        'roleTitle', coalesce(nullif(trim(ae.role_title), ''), 'Saha Görevlisi'),
        'disciplineRole', case
          when coalesce(ae.is_admin, false) then ae.discipline_role
          when coalesce(ae.access_level, 'editor') = 'viewer' then null::text
          else ae.discipline_role
        end,
        'accessLevel', case
          when coalesce(ae.is_admin, false) then 'admin'
          when ae.access_level in ('viewer', 'subcontractor', 'editor') then ae.access_level
          else 'editor'
        end,
        'permissionProfileId', case
          when coalesce(ae.is_admin, false) then 'admin'
          else coalesce(nullif(trim(ae.permission_profile_id), ''), coalesce(ae.access_level, 'editor'))
        end,
        'modulePermissions', jsonb_build_object(
          'overview', public.effective_module_permission('overview'),
          'drawings', public.effective_module_permission('drawings'),
          'plan', public.effective_module_permission('plan'),
          'rooms', public.effective_module_permission('rooms'),
          'procurement', public.effective_module_permission('procurement'),
          'reports', public.effective_module_permission('reports'),
          'documents', public.effective_module_permission('documents'),
          'coordination', public.effective_module_permission('coordination'),
          'admin', public.effective_module_permission('admin')
        ),
        'companyName', coalesce(ae.company_name, '')
      )
      from public.allowed_editors as ae
      where ae.email = lower(coalesce(auth.jwt()->>'email', ''))
      limit 1
    ),
    jsonb_build_object(
      'authorized', false,
      'canEdit', false,
      'isAdmin', false,
      'email', lower(coalesce(auth.jwt()->>'email', '')),
      'label', '',
      'roleKey', '',
      'roleTitle', '',
      'disciplineRole', null::text,
      'accessLevel', 'viewer',
      'permissionProfileId', '',
      'modulePermissions', null::jsonb,
      'companyName', ''
    )
  );
$$;

revoke all on function public.get_my_editor_profile() from public, anon;
grant execute on function public.get_my_editor_profile() to authenticated;

create or replace function public.guard_allowed_editors_admin()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  remaining_admins integer;
begin
  if (tg_op = 'DELETE' and old.is_admin)
     or (tg_op = 'UPDATE' and old.is_admin and not new.is_admin) then
    select count(*) into remaining_admins
    from public.allowed_editors
    where is_admin = true and email <> old.email;
    if remaining_admins = 0 then
      raise exception 'Son yönetici hesabı kaldırılamaz veya yetkisi düşürülemez.'
        using errcode = '42501';
    end if;
  end if;

  if tg_op in ('INSERT', 'UPDATE') then
    if coalesce(new.is_admin, false) then
      new.access_level := 'editor';
      new.permission_profile_id := 'admin';
      new.module_permissions := null;
    elsif coalesce(new.access_level, 'editor') = 'viewer' then
      new.discipline_role := null;
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists allowed_editors_guard_admin on public.allowed_editors;
create trigger allowed_editors_guard_admin
before insert or update or delete on public.allowed_editors
for each row execute function public.guard_allowed_editors_admin();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert or update on auth.users
for each row execute function public.handle_new_user();

create or replace function public.touch_versioned_row()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  new.version = old.version + 1;
  return new;
end;
$$;

drop trigger if exists phases_touch_version on public.phases;
create trigger phases_touch_version before update on public.phases
for each row execute function public.touch_versioned_row();
drop trigger if exists tasks_touch_version on public.tasks;
create trigger tasks_touch_version before update on public.tasks
for each row execute function public.touch_versioned_row();
drop trigger if exists documents_touch_version on public.documents;
create trigger documents_touch_version before update on public.documents
for each row execute function public.touch_versioned_row();
drop trigger if exists confirmations_touch_version on public.confirmations;
create trigger confirmations_touch_version before update on public.confirmations
for each row execute function public.touch_versioned_row();
drop trigger if exists reports_touch_version on public.reports;
create trigger reports_touch_version before update on public.reports
for each row execute function public.touch_versioned_row();
drop trigger if exists room_handovers_touch_version on public.room_handovers;
create trigger room_handovers_touch_version before update on public.room_handovers
for each row execute function public.touch_versioned_row();
drop trigger if exists project_app_state_touch_version on public.project_app_state;
create trigger project_app_state_touch_version before update on public.project_app_state
for each row execute function public.touch_versioned_row();

create or replace function public.touch_project()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists projects_touch on public.projects;
create trigger projects_touch before update on public.projects
for each row execute function public.touch_project();

create or replace function public.sync_task_completion_date()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.progress = 100 and new.completed_at is null then
    new.completed_at = now();
  elsif coalesce(new.progress, 0) < 100 then
    new.completed_at = null;
  end if;
  return new;
end;
$$;

drop trigger if exists tasks_sync_completion_date on public.tasks;
create trigger tasks_sync_completion_date
before insert or update on public.tasks
for each row execute function public.sync_task_completion_date();

create or replace function public.capture_audit_log()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  profile_record public.profiles%rowtype;
  row_project_id uuid;
  row_entity_id uuid;
begin
  select * into profile_record from public.profiles where id = auth.uid();
  row_project_id := coalesce(new.project_id, old.project_id);
  row_entity_id := coalesce(new.id, old.id);

  insert into public.audit_logs(
    project_id, actor_id, actor_email, actor_name,
    entity_type, entity_id, action, old_values, new_values
  ) values (
    row_project_id,
    auth.uid(),
    coalesce(profile_record.email, auth.jwt()->>'email'),
    coalesce(
      profile_record.full_name,
      auth.jwt()->'user_metadata'->>'full_name',
      auth.jwt()->>'email'
    ),
    tg_table_name,
    row_entity_id,
    tg_op,
    case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) else null end,
    case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) else null end
  );
  return coalesce(new, old);
end;
$$;

drop trigger if exists phases_audit on public.phases;
create trigger phases_audit after insert or update or delete on public.phases
for each row execute function public.capture_audit_log();
drop trigger if exists tasks_audit on public.tasks;
create trigger tasks_audit after insert or update or delete on public.tasks
for each row execute function public.capture_audit_log();
drop trigger if exists documents_audit on public.documents;
create trigger documents_audit after insert or update or delete on public.documents
for each row execute function public.capture_audit_log();
drop trigger if exists confirmations_audit on public.confirmations;
create trigger confirmations_audit after insert or update or delete on public.confirmations
for each row execute function public.capture_audit_log();
drop trigger if exists reports_audit on public.reports;
create trigger reports_audit after insert or update or delete on public.reports
for each row execute function public.capture_audit_log();
drop trigger if exists room_handovers_audit on public.room_handovers;
create trigger room_handovers_audit after insert or update or delete on public.room_handovers
for each row execute function public.capture_audit_log();
drop trigger if exists project_app_state_audit on public.project_app_state;
create trigger project_app_state_audit after insert or update or delete on public.project_app_state
for each row execute function public.capture_audit_log();

alter table public.profiles enable row level security;
alter table public.allowed_editors enable row level security;
alter table public.projects enable row level security;
alter table public.project_revisions enable row level security;
alter table public.phases enable row level security;
alter table public.tasks enable row level security;
alter table public.documents enable row level security;
alter table public.confirmations enable row level security;
alter table public.reports enable row level security;
alter table public.room_handovers enable row level security;
alter table public.project_app_state enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists "public read projects" on public.projects;
drop policy if exists "public read phases" on public.phases;
drop policy if exists "public read active tasks" on public.tasks;

drop policy if exists "authenticated read profiles" on public.profiles;
drop policy if exists "own profile read" on public.profiles;
create policy "own profile read" on public.profiles
for select to authenticated using (id = auth.uid());
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles
for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Sıfır Silme & Modül Bazlı RBAC Politikaları:
-- Tüm proje tablolarında yalnızca SELECT / INSERT / UPDATE izinli, DELETE yasaktır.
-- Okuma/yazma erişimi allowed_editors.access_level ve module_permissions üzerinden RLS düzeyinde zorlanır.
drop policy if exists "authenticated projects" on public.projects;
drop policy if exists "editors select projects" on public.projects;
create policy "editors select projects" on public.projects
for select to authenticated using ((select public.is_project_member()));
drop policy if exists "editors insert projects" on public.projects;
create policy "editors insert projects" on public.projects
for insert to authenticated
with check ((select public.can_write_module('plan')) or (select public.can_write_module('admin')));
drop policy if exists "editors update projects" on public.projects;
create policy "editors update projects" on public.projects
for update to authenticated
using ((select public.can_write_module('plan')) or (select public.can_write_module('admin')))
with check ((select public.can_write_module('plan')) or (select public.can_write_module('admin')));

drop policy if exists "authenticated revisions" on public.project_revisions;
drop policy if exists "editors select revisions" on public.project_revisions;
create policy "editors select revisions" on public.project_revisions
for select to authenticated using ((select public.is_project_member()));
drop policy if exists "editors insert revisions" on public.project_revisions;
create policy "editors insert revisions" on public.project_revisions
for insert to authenticated with check ((select public.can_write_module('plan')));
drop policy if exists "editors update revisions" on public.project_revisions;
create policy "editors update revisions" on public.project_revisions
for update to authenticated
using ((select public.can_write_module('plan')))
with check ((select public.can_write_module('plan')));

drop policy if exists "authenticated phases" on public.phases;
drop policy if exists "editors select phases" on public.phases;
create policy "editors select phases" on public.phases
for select to authenticated using ((select public.can_read_module('plan')));
drop policy if exists "editors insert phases" on public.phases;
create policy "editors insert phases" on public.phases
for insert to authenticated with check ((select public.can_write_module('plan')));
drop policy if exists "editors update phases" on public.phases;
create policy "editors update phases" on public.phases
for update to authenticated
using ((select public.can_write_module('plan')))
with check ((select public.can_write_module('plan')));

drop policy if exists "authenticated tasks" on public.tasks;
drop policy if exists "editors select all tasks" on public.tasks;
create policy "editors select all tasks" on public.tasks
for select to authenticated using ((select public.can_read_module('plan')));
drop policy if exists "editors insert tasks" on public.tasks;
create policy "editors insert tasks" on public.tasks
for insert to authenticated with check ((select public.can_write_module('plan')));
drop policy if exists "editors update tasks" on public.tasks;
create policy "editors update tasks" on public.tasks
for update to authenticated
using ((select public.can_write_module('plan')))
with check ((select public.can_write_module('plan')));

drop policy if exists "authenticated documents" on public.documents;
drop policy if exists "editors select documents" on public.documents;
create policy "editors select documents" on public.documents
for select to authenticated using ((select public.can_read_module('documents')));
drop policy if exists "editors insert documents" on public.documents;
create policy "editors insert documents" on public.documents
for insert to authenticated with check ((select public.can_write_module('documents')));
drop policy if exists "editors update documents" on public.documents;
create policy "editors update documents" on public.documents
for update to authenticated
using ((select public.can_write_module('documents')))
with check ((select public.can_write_module('documents')));

drop policy if exists "authenticated confirmations" on public.confirmations;
drop policy if exists "editors select confirmations" on public.confirmations;
create policy "editors select confirmations" on public.confirmations
for select to authenticated using ((select public.can_read_module('coordination')));
drop policy if exists "editors insert confirmations" on public.confirmations;
create policy "editors insert confirmations" on public.confirmations
for insert to authenticated with check ((select public.can_write_module('coordination')));
drop policy if exists "editors update confirmations" on public.confirmations;
create policy "editors update confirmations" on public.confirmations
for update to authenticated
using ((select public.can_write_module('coordination')))
with check ((select public.can_write_module('coordination')));

drop policy if exists "authenticated reports" on public.reports;
drop policy if exists "editors select reports" on public.reports;
create policy "editors select reports" on public.reports
for select to authenticated using ((select public.can_read_module('reports')));
drop policy if exists "editors insert reports" on public.reports;
create policy "editors insert reports" on public.reports
for insert to authenticated with check ((select public.can_write_module('reports')));
drop policy if exists "editors update reports" on public.reports;
create policy "editors update reports" on public.reports
for update to authenticated
using ((select public.can_write_module('reports')))
with check ((select public.can_write_module('reports')));

drop policy if exists "authenticated room_handovers" on public.room_handovers;
drop policy if exists "editors select room_handovers" on public.room_handovers;
create policy "editors select room_handovers" on public.room_handovers
for select to authenticated using ((select public.can_read_module('rooms')));
drop policy if exists "editors insert room_handovers" on public.room_handovers;
create policy "editors insert room_handovers" on public.room_handovers
for insert to authenticated with check ((select public.can_write_module('rooms')));
drop policy if exists "editors update room_handovers" on public.room_handovers;
create policy "editors update room_handovers" on public.room_handovers
for update to authenticated
using ((select public.can_write_module('rooms')))
with check ((select public.can_write_module('rooms')));

drop policy if exists "editors select project_app_state" on public.project_app_state;
create policy "editors select project_app_state" on public.project_app_state
for select to authenticated
using (
  case state_key
    when 'project_profile' then (select public.is_project_member())
    when 'permission_profiles' then (select public.is_project_member())
    when 'role_access_config' then (select public.is_project_member())
    when 'ai_chat_config' then (select public.is_project_member())
    when 'webhook_config' then (select public.is_admin())
    when 'project_drawings' then (select public.can_read_module('drawings'))
    when 'manpower_log' then (select public.can_read_module('reports'))
    when 'procurement_packages' then (select public.can_read_module('procurement'))
    when 'document_drive_links' then (select public.can_read_module('documents'))
    else (select public.is_admin())
  end
);

drop policy if exists "editors insert project_app_state" on public.project_app_state;
create policy "editors insert project_app_state" on public.project_app_state
for insert to authenticated
with check (
  case state_key
    when 'project_profile' then (select public.can_write_module('admin'))
    when 'permission_profiles' then (select public.is_admin())
    when 'role_access_config' then (select public.is_admin())
    when 'ai_chat_config' then (select public.is_admin())
    when 'webhook_config' then (select public.is_admin())
    when 'project_drawings' then (select public.can_write_module('drawings'))
    when 'manpower_log' then (select public.can_write_module('reports'))
    when 'procurement_packages' then (select public.can_write_module('procurement'))
    when 'document_drive_links' then (select public.can_write_module('documents'))
    else (select public.is_admin())
  end
);

drop policy if exists "editors update project_app_state" on public.project_app_state;
create policy "editors update project_app_state" on public.project_app_state
for update to authenticated
using (
  case state_key
    when 'project_profile' then (select public.can_write_module('admin'))
    when 'permission_profiles' then (select public.is_admin())
    when 'role_access_config' then (select public.is_admin())
    when 'ai_chat_config' then (select public.is_admin())
    when 'webhook_config' then (select public.is_admin())
    when 'project_drawings' then (select public.can_write_module('drawings'))
    when 'manpower_log' then (select public.can_write_module('reports'))
    when 'procurement_packages' then (select public.can_write_module('procurement'))
    when 'document_drive_links' then (select public.can_write_module('documents'))
    else (select public.is_admin())
  end
)
with check (
  case state_key
    when 'project_profile' then (select public.can_write_module('admin'))
    when 'permission_profiles' then (select public.is_admin())
    when 'role_access_config' then (select public.is_admin())
    when 'ai_chat_config' then (select public.is_admin())
    when 'webhook_config' then (select public.is_admin())
    when 'project_drawings' then (select public.can_write_module('drawings'))
    when 'manpower_log' then (select public.can_write_module('reports'))
    when 'procurement_packages' then (select public.can_write_module('procurement'))
    when 'document_drive_links' then (select public.can_write_module('documents'))
    else (select public.is_admin())
  end
);

drop policy if exists "authenticated read audits" on public.audit_logs;
create policy "authenticated read audits" on public.audit_logs
for select to authenticated
using ((select public.is_admin()) or (select public.can_read_module('reports')));

drop policy if exists "editors read allowed_editors" on public.allowed_editors;
create policy "editors read allowed_editors" on public.allowed_editors
for select to authenticated using ((select public.is_project_member()));

drop policy if exists "admins manage allowed_editors" on public.allowed_editors;
create policy "admins manage allowed_editors" on public.allowed_editors
for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

revoke insert, update, delete on public.audit_logs from anon, authenticated;
revoke delete on
  public.projects,
  public.project_revisions,
  public.phases,
  public.tasks,
  public.documents,
  public.confirmations,
  public.reports,
  public.room_handovers,
  public.project_app_state
from anon, authenticated;
revoke all on
  public.projects,
  public.project_revisions,
  public.phases,
  public.tasks,
  public.documents,
  public.confirmations,
  public.reports,
  public.room_handovers,
  public.project_app_state,
  public.audit_logs,
  public.allowed_editors,
  public.profiles
from anon;
grant select on public.audit_logs to authenticated;
grant select, insert, update, delete on public.allowed_editors to authenticated;
grant select, insert, update on
  public.projects,
  public.project_revisions,
  public.phases,
  public.tasks,
  public.documents,
  public.confirmations,
  public.reports,
  public.room_handovers,
  public.project_app_state
to authenticated;
grant select on public.profiles to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'project-drawings',
  'project-drawings',
  false,
  52428800,
  array['image/webp','image/png','image/jpeg','application/pdf']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 52428800,
  allowed_mime_types = array['image/webp','image/png','image/jpeg','application/pdf'];

drop policy if exists "editors select project drawings" on storage.objects;
create policy "editors select project drawings" on storage.objects
for select to authenticated
using (bucket_id = 'project-drawings' and (select public.can_read_module('drawings')));

drop policy if exists "editors insert project drawings" on storage.objects;
create policy "editors insert project drawings" on storage.objects
for insert to authenticated
with check (bucket_id = 'project-drawings' and (select public.can_write_module('drawings')));

drop policy if exists "editors update project drawings" on storage.objects;
create policy "editors update project drawings" on storage.objects
for update to authenticated
using (bucket_id = 'project-drawings' and (select public.can_write_module('drawings')))
with check (bucket_id = 'project-drawings' and (select public.can_write_module('drawings')));

insert into public.projects(
  id, code, name, location, client, manager, start_date, target_date, template_name
) values (
  '10000000-0000-0000-0000-000000000101',
  'PROJE-001',
  'Örnek Şantiye — Ticari Tesis Projesi',
  'Merkez Kampüs · Örnek İl',
  'Örnek İşveren A.Ş.',
  'Proje Ekibi',
  '2026-08-03',
  '2026-09-15',
  'construction-v1'
)
on conflict (code) do nothing;

insert into public.phases(id, project_id, name, sort_order) values
  ('20000000-0000-0000-0000-000000000101','10000000-0000-0000-0000-000000000101','Tasarım & kararlar',1),
  ('20000000-0000-0000-0000-000000000102','10000000-0000-0000-0000-000000000101','Mekanik & elektrik imalat',2),
  ('20000000-0000-0000-0000-000000000103','10000000-0000-0000-0000-000000000101','Özel ekipman & soğutma',3),
  ('20000000-0000-0000-0000-000000000104','10000000-0000-0000-0000-000000000101','Test & teslim',4)
on conflict (project_id, name) do nothing;

insert into public.tasks(
  project_id, phase_id, task_code, name, description, owner, contractor,
  start_date, end_date, actual_start_date, actual_end_date, progress, status,
  priority, delay_days, dependencies, source_document, document_revision, note, position
) values
  ('10000000-0000-0000-0000-000000000101','20000000-0000-0000-0000-000000000101','PRJ-001','Uygulama projesi ve mahal kapsamı kontrolü','Mimari, statik ve MEP çakışma kontrolleri tamamlandı.','Proje yönetimi','İç ekip','2026-08-03','2026-08-07','2026-08-03','2026-08-07',100,'Tamamlandı','Yüksek',0,'[]'::jsonb,'DOC-MIM-01','Rev.01',null,1),
  ('10000000-0000-0000-0000-000000000101','20000000-0000-0000-0000-000000000101','PRJ-002','Ekipman yerleşimi ve altyapı bağlantı teyitleri','Bağlantı kararları için açık koordinasyon kayıtları tutuluyor.','Koordinasyon','İşveren / proje ekibi','2026-08-05','2026-08-14','2026-08-05',null,70,'Teyit Bekliyor','Yüksek',2,'["PRJ-001"]'::jsonb,'DOC-MEK-01','Rev.01','Nihai kapasite ve yerleşim yazılı teyit bekliyor.',2),
  ('10000000-0000-0000-0000-000000000101','20000000-0000-0000-0000-000000000102','PRJ-003','Mekanik tesisat ve şaft koordinasyon imalatları','Mekanik şaft, temiz su ve pis su bağlantılarını kapsar.','Mekanik ekip','Mekanik taşeron','2026-08-10','2026-09-04','2026-08-10',null,45,'Devam Ediyor','Yüksek',1,'["PRJ-002"]'::jsonb,'DOC-MEK-01','Rev.02','Şaft geçişleri güncel kesit ile birlikte izlenecek.',3),
  ('10000000-0000-0000-0000-000000000101','20000000-0000-0000-0000-000000000103','PRJ-004','Özel ekipman, soğutma panel ve kapı paketi kontrolü','Kapı/açılım çizelgesi ile ihale paketi eşleştirilir.','Proje yönetimi','Ekipman tedarikçisi','2026-08-18','2026-08-28','2026-08-18',null,70,'Devam Ediyor','Yüksek',2,'["PRJ-003"]'::jsonb,'DOC-EKP-01','Rev.01','Montaj öncesi saha ölçü teyidi alınacak.',4),
  ('10000000-0000-0000-0000-000000000101','20000000-0000-0000-0000-000000000104','PRJ-005','Test, devreye alma ve teslim dosyasının hazırlanması','Kontrol listeleri, test kayıtları ve kapanış belgeleri.','Proje ekibi','Tüm taşeronlar','2026-09-07','2026-09-15',null,null,0,'Planlandı','Normal',0,'["PRJ-003","PRJ-004"]'::jsonb,'Teslim kontrol listesi',null,null,5)
on conflict (project_id, task_code) do nothing;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'phases'
  ) then
    alter publication supabase_realtime add table public.phases;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tasks'
  ) then
    alter publication supabase_realtime add table public.tasks;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'room_handovers'
  ) then
    alter publication supabase_realtime add table public.room_handovers;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'audit_logs'
  ) then
    alter publication supabase_realtime add table public.audit_logs;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'project_app_state'
  ) then
    alter publication supabase_realtime add table public.project_app_state;
  end if;
end;
$$;

create or replace function public.import_plan_package(payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_project jsonb;
  v_tasks jsonb;
  v_documents jsonb;
  v_confirmations jsonb;
  v_reports jsonb;
  v_project_code text;
  v_project_name text;
  v_project_id uuid;
  v_task_codes text[];
  v_next_revision integer;
begin
  if not public.can_write_module('plan') then
    raise exception 'Canlı plan içe aktarmak için İş Planı düzenleme yetkisi gerekir.'
      using errcode = '42501';
  end if;

  v_project := payload->'project';
  v_tasks := payload->'tasks';
  v_documents := payload->'documents';
  v_confirmations := payload->'confirmations';
  v_reports := payload->'reports';

  v_project_code := nullif(trim(coalesce(v_project->>'code', '')), '');
  v_project_name := nullif(trim(coalesce(v_project->>'name', '')), '');

  if v_project_code is null or v_project_name is null then
    raise exception 'Proje kodu ve adı zorunludur.'
      using errcode = '22023';
  end if;

  if v_tasks is null or jsonb_typeof(v_tasks) <> 'array' or jsonb_array_length(v_tasks) = 0 then
    raise exception 'En az bir görev satırı zorunludur.'
      using errcode = '22023';
  end if;

  insert into public.projects(
    code, name, location, client, manager, start_date, target_date, template_name
  ) values (
    v_project_code,
    v_project_name,
    nullif(trim(coalesce(v_project->>'location', '')), ''),
    nullif(trim(coalesce(v_project->>'client', '')), ''),
    nullif(trim(coalesce(v_project->>'manager', '')), ''),
    nullif(trim(coalesce(v_project->>'startDate', '')), '')::date,
    nullif(trim(coalesce(v_project->>'targetDate', '')), '')::date,
    coalesce(nullif(trim(coalesce(v_project->>'template', '')), ''), 'construction-v1')
  )
  on conflict (code) do update set
    name = excluded.name,
    location = excluded.location,
    client = excluded.client,
    manager = excluded.manager,
    start_date = excluded.start_date,
    target_date = excluded.target_date,
    template_name = excluded.template_name
  returning id into v_project_id;

  insert into public.phases(project_id, name, sort_order)
  select
    v_project_id,
    phase_name,
    min(coalesce(nullif(trim(coalesce(t->>'phaseOrder', '')), '')::integer, (ord - 1)::integer))
  from jsonb_array_elements(v_tasks) with ordinality as elem(t, ord)
  cross join lateral (
    select coalesce(nullif(trim(coalesce(t->>'phase', '')), ''), 'Faz teyit bekliyor') as phase_name
  ) p
  group by phase_name
  on conflict (project_id, name) do update set
    sort_order = excluded.sort_order;

  insert into public.tasks(
    project_id,
    phase_id,
    task_code,
    name,
    description,
    owner,
    contractor,
    start_date,
    end_date,
    actual_start_date,
    actual_end_date,
    progress,
    status,
    priority,
    delay_days,
    dependencies,
    source_document,
    document_revision,
    note,
    position,
    is_archived
  )
  select
    v_project_id,
    ph.id,
    t->>'code',
    t->>'name',
    nullif(coalesce(t->>'description', ''), ''),
    nullif(coalesce(t->>'owner', ''), ''),
    nullif(coalesce(t->>'contractor', ''), ''),
    nullif(trim(coalesce(t->>'startDate', '')), '')::date,
    nullif(trim(coalesce(t->>'endDate', '')), '')::date,
    nullif(trim(coalesce(t->>'actualStartDate', '')), '')::date,
    nullif(trim(coalesce(t->>'actualEndDate', '')), '')::date,
    nullif(trim(coalesce(t->>'progress', '')), '')::integer,
    t->>'status',
    nullif(coalesce(t->>'priority', ''), ''),
    coalesce(nullif(trim(coalesce(t->>'delayDays', '')), '')::integer, 0),
    coalesce(t->'dependencies', '[]'::jsonb),
    nullif(coalesce(t->>'sourceDocument', ''), ''),
    nullif(coalesce(t->>'revision', ''), ''),
    nullif(coalesce(t->>'note', ''), ''),
    (ord - 1)::integer,
    false
  from jsonb_array_elements(v_tasks) with ordinality as elem(t, ord)
  join public.phases ph
    on ph.project_id = v_project_id
   and ph.name = coalesce(nullif(trim(coalesce(t->>'phase', '')), ''), 'Faz teyit bekliyor')
  on conflict (project_id, task_code) do update set
    phase_id = excluded.phase_id,
    name = excluded.name,
    description = excluded.description,
    owner = excluded.owner,
    contractor = excluded.contractor,
    start_date = excluded.start_date,
    end_date = excluded.end_date,
    actual_start_date = excluded.actual_start_date,
    actual_end_date = excluded.actual_end_date,
    progress = excluded.progress,
    status = excluded.status,
    priority = excluded.priority,
    delay_days = excluded.delay_days,
    dependencies = excluded.dependencies,
    source_document = excluded.source_document,
    document_revision = excluded.document_revision,
    note = excluded.note,
    position = excluded.position,
    is_archived = false;

  select coalesce(array_agg(t->>'code'), array[]::text[])
  into v_task_codes
  from jsonb_array_elements(v_tasks) as t;

  update public.tasks
  set is_archived = true
  where project_id = v_project_id
    and is_archived = false
    and not (task_code = any(v_task_codes));

  if public.can_write_module('documents')
     and v_documents is not null
     and jsonb_typeof(v_documents) = 'array'
     and jsonb_array_length(v_documents) > 0 then
    insert into public.documents(
      project_id,
      code,
      name,
      discipline,
      document_revision,
      document_date,
      status,
      related_tasks,
      file_name,
      note
    )
    select
      v_project_id,
      d->>'code',
      d->>'name',
      nullif(coalesce(d->>'discipline', ''), ''),
      nullif(coalesce(d->>'revision', ''), ''),
      nullif(trim(coalesce(d->>'date', '')), '')::date,
      nullif(coalesce(d->>'status', ''), ''),
      coalesce(d->'relatedTasks', '[]'::jsonb),
      nullif(coalesce(d->>'fileName', ''), ''),
      nullif(coalesce(d->>'note', ''), '')
    from jsonb_array_elements(v_documents) as d
    on conflict (project_id, code) do update set
      name = excluded.name,
      discipline = excluded.discipline,
      document_revision = excluded.document_revision,
      document_date = excluded.document_date,
      status = excluded.status,
      related_tasks = excluded.related_tasks,
      file_name = excluded.file_name,
      note = excluded.note;
  end if;

  if public.can_write_module('coordination')
     and v_confirmations is not null
     and jsonb_typeof(v_confirmations) = 'array'
     and jsonb_array_length(v_confirmations) > 0 then
    insert into public.confirmations(
      project_id,
      code,
      subject,
      discipline,
      owner,
      due_date,
      status,
      source,
      decision,
      closing_document
    )
    select
      v_project_id,
      c->>'code',
      c->>'subject',
      nullif(coalesce(c->>'discipline', ''), ''),
      nullif(coalesce(c->>'owner', ''), ''),
      nullif(trim(coalesce(c->>'dueDate', '')), '')::date,
      c->>'status',
      nullif(coalesce(c->>'source', ''), ''),
      nullif(coalesce(c->>'decision', ''), ''),
      nullif(coalesce(c->>'closingDocument', ''), '')
    from jsonb_array_elements(v_confirmations) as c
    on conflict (project_id, code) do update set
      subject = excluded.subject,
      discipline = excluded.discipline,
      owner = excluded.owner,
      due_date = excluded.due_date,
      status = excluded.status,
      source = excluded.source,
      decision = excluded.decision,
      closing_document = excluded.closing_document;
  end if;

  if public.can_write_module('reports')
     and v_reports is not null
     and jsonb_typeof(v_reports) = 'array'
     and jsonb_array_length(v_reports) > 0 then
    insert into public.reports(
      project_id,
      code,
      period_start,
      period_end,
      report_date,
      record_type,
      general_note,
      progress_note,
      team_note,
      safety_quality_note,
      source_document
    )
    select
      v_project_id,
      r->>'code',
      (r->>'periodStart')::date,
      (r->>'periodEnd')::date,
      nullif(trim(coalesce(r->>'reportDate', '')), '')::date,
      nullif(coalesce(r->>'recordType', ''), ''),
      nullif(coalesce(r->>'generalNote', ''), ''),
      nullif(coalesce(r->>'progressNote', ''), ''),
      nullif(coalesce(r->>'teamNote', ''), ''),
      nullif(coalesce(r->>'safetyQualityNote', ''), ''),
      nullif(coalesce(r->>'sourceDocument', ''), '')
    from jsonb_array_elements(v_reports) as r
    on conflict (project_id, code) do update set
      period_start = excluded.period_start,
      period_end = excluded.period_end,
      report_date = excluded.report_date,
      record_type = excluded.record_type,
      general_note = excluded.general_note,
      progress_note = excluded.progress_note,
      team_note = excluded.team_note,
      safety_quality_note = excluded.safety_quality_note,
      source_document = excluded.source_document;
  end if;

  select coalesce(max(revision_number), 0) + 1
  into v_next_revision
  from public.project_revisions
  where project_id = v_project_id;

  insert into public.project_revisions(
    project_id, revision_number, source_file_name, source_format, imported_by
  ) values (
    v_project_id,
    v_next_revision,
    coalesce(nullif(trim(coalesce(payload->>'sourceFileName', '')), ''), 'plan-package'),
    coalesce(nullif(trim(coalesce(payload->>'sourceFormat', '')), ''), 'xlsx'),
    auth.uid()
  );

  return v_project_id;
end;
$$;

revoke all on function public.import_plan_package(jsonb) from public;
grant execute on function public.import_plan_package(jsonb) to authenticated;

-- =====================================================================
-- v1.5.0 · 6 Kanallı Şantiye Sohbeti (Chat) & AI Triage Altyapısı
-- =====================================================================

create table if not exists public.chat_channels (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  slug text not null,
  name text not null,
  description text not null default '',
  icon text not null default 'message-square',
  kind text not null default 'standard'
    check (kind in ('standard', 'broadcast', 'manpower')),
  sort_order int not null default 100,
  read_profile_ids text[] not null default array['admin','editor','subcontractor','viewer']::text[],
  write_profile_ids text[] not null default array['admin','editor','subcontractor']::text[],
  extra_member_emails text[] not null default '{}'::text[],
  ai_triage_enabled boolean not null default true,
  is_sensitive_internal boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(project_id, slug)
);

create table if not exists public.ai_triage_runs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  triggered_by_email text not null default '',
  triggered_by_name text not null default '',
  trigger_mode text not null default 'manual_export'
    check (trigger_mode in ('manual_export', 'on_demand_ai', 'scheduled_evening')),
  channel_ids uuid[] not null default '{}'::uuid[],
  channel_names text[] not null default '{}'::text[],
  window_start timestamptz,
  window_end timestamptz,
  message_count int not null default 0,
  source_message_ids uuid[] not null default '{}'::uuid[],
  provider text not null default 'manual',
  model_name text not null default '',
  status text not null default 'applied'
    check (status in ('draft', 'approved', 'partially_applied', 'applied', 'rejected')),
  applied_summary text not null default '',
  applied_refs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  applied_at timestamptz
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  channel_id uuid not null references public.chat_channels(id) on delete cascade,
  parent_message_id uuid references public.chat_messages(id) on delete set null,
  broadcast_from_message_id uuid references public.chat_messages(id) on delete set null,
  author_email text not null default '',
  author_name text not null default 'Ekip Üyesi',
  author_role text not null default '',
  author_company text not null default '',
  body text not null,
  message_type text not null default 'text'
    check (message_type in ('text', 'broadcast', 'ai_answer', 'system_ai_receipt')),
  attachments jsonb not null default '[]'::jsonb,
  entity_refs jsonb not null default '[]'::jsonb,
  parsed_manpower jsonb,
  ai_status text not null default 'unprocessed'
    check (ai_status in ('unprocessed', 'queued', 'processed', 'ignored')),
  ai_run_id uuid references public.ai_triage_runs(id) on delete set null,
  ai_applied_refs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz
);

create table if not exists public.chat_read_cursors (
  project_id uuid not null references public.projects(id) on delete cascade,
  channel_id uuid not null references public.chat_channels(id) on delete cascade,
  user_email text not null,
  last_read_at timestamptz not null default now(),
  primary key (project_id, channel_id, user_email)
);

create index if not exists chat_channels_project_sort_idx
  on public.chat_channels(project_id, sort_order, created_at);
create index if not exists chat_messages_channel_created_idx
  on public.chat_messages(channel_id, created_at desc);
create index if not exists chat_messages_project_ai_idx
  on public.chat_messages(project_id, ai_status, created_at desc);
create index if not exists ai_triage_runs_project_created_idx
  on public.ai_triage_runs(project_id, created_at desc);

create or replace function public.can_read_chat_channel(p_channel_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text := lower(coalesce(auth.jwt()->>'email', ''));
  v_is_admin boolean;
  v_access_level text;
  v_profile_id text;
  v_read_profiles text[];
  v_extra_emails text[];
  v_archived boolean;
begin
  if v_email = '' or not public.can_read_module('chat') then
    return false;
  end if;
  select ae.is_admin, ae.access_level, ae.permission_profile_id
  into v_is_admin, v_access_level, v_profile_id
  from public.allowed_editors as ae
  where ae.email = v_email
  limit 1;
  if not found then
    return false;
  end if;
  select c.read_profile_ids, c.extra_member_emails, c.is_archived
  into v_read_profiles, v_extra_emails, v_archived
  from public.chat_channels as c
  where c.id = p_channel_id;
  if not found then
    return false;
  end if;
  if coalesce(v_is_admin, false) then
    return true;
  end if;
  if coalesce(v_archived, false) then
    return false;
  end if;
  if v_extra_emails is not null and exists (
    select 1 from unnest(v_extra_emails) as em where lower(trim(em)) = v_email
  ) then
    return true;
  end if;
  return coalesce(v_profile_id, '') = any(coalesce(v_read_profiles, '{}'::text[]))
      or coalesce(v_access_level, 'editor') = any(coalesce(v_read_profiles, '{}'::text[]));
end;
$$;

revoke all on function public.can_read_chat_channel(uuid) from public, anon;
grant execute on function public.can_read_chat_channel(uuid) to authenticated;

create or replace function public.can_write_chat_channel(p_channel_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text := lower(coalesce(auth.jwt()->>'email', ''));
  v_is_admin boolean;
  v_access_level text;
  v_profile_id text;
  v_write_profiles text[];
  v_extra_emails text[];
  v_archived boolean;
begin
  if v_email = '' or not public.can_write_module('chat') then
    return false;
  end if;
  select ae.is_admin, ae.access_level, ae.permission_profile_id
  into v_is_admin, v_access_level, v_profile_id
  from public.allowed_editors as ae
  where ae.email = v_email
  limit 1;
  if not found then
    return false;
  end if;
  if not coalesce(v_is_admin, false) and coalesce(v_access_level, 'editor') = 'viewer' then
    return false;
  end if;
  select c.write_profile_ids, c.extra_member_emails, c.is_archived
  into v_write_profiles, v_extra_emails, v_archived
  from public.chat_channels as c
  where c.id = p_channel_id;
  if not found or coalesce(v_archived, false) then
    return false;
  end if;
  if coalesce(v_is_admin, false) then
    return true;
  end if;
  if v_extra_emails is not null and exists (
    select 1 from unnest(v_extra_emails) as em where lower(trim(em)) = v_email
  ) then
    return true;
  end if;
  return coalesce(v_profile_id, '') = any(coalesce(v_write_profiles, '{}'::text[]))
      or coalesce(v_access_level, 'editor') = any(coalesce(v_write_profiles, '{}'::text[]));
end;
$$;

revoke all on function public.can_write_chat_channel(uuid) from public, anon;
grant execute on function public.can_write_chat_channel(uuid) to authenticated;

create or replace function public.fanout_broadcast_chat_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text;
begin
  if new.message_type <> 'text' or new.broadcast_from_message_id is not null then
    return new;
  end if;
  select c.kind into v_kind from public.chat_channels as c where c.id = new.channel_id;
  if v_kind = 'broadcast' then
    insert into public.chat_messages (
      project_id, channel_id, broadcast_from_message_id,
      author_email, author_name, author_role, author_company,
      body, message_type, attachments, entity_refs, ai_status, created_at
    )
    select
      new.project_id, target.id, new.id,
      new.author_email, new.author_name, new.author_role, new.author_company,
      new.body, 'broadcast', new.attachments, new.entity_refs, 'ignored', new.created_at
    from public.chat_channels as target
    where target.project_id = new.project_id
      and target.id <> new.channel_id
      and target.is_archived = false;
  end if;
  return new;
end;
$$;

drop trigger if exists chat_messages_broadcast_fanout on public.chat_messages;
create trigger chat_messages_broadcast_fanout
after insert on public.chat_messages
for each row execute function public.fanout_broadcast_chat_message();

create or replace function public.seed_default_chat_channels(p_project_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.chat_channels (
    project_id, slug, name, description, icon, kind, sort_order,
    read_profile_ids, write_profile_ids, ai_triage_enabled, is_sensitive_internal
  ) values
    (p_project_id, 'duyurular', 'Genel Duyurular',
     'Buraya yazılan duyurular diğer tüm aktif sohbet gruplarına otomatik olarak iletilir.',
     'megaphone', 'broadcast', 10,
     array['admin','editor','subcontractor','viewer']::text[],
     array['admin','editor']::text[], true, false),
    (p_project_id, 'koordinasyon', 'Saha Koordinasyon',
     'Günlük şantiye akışı, imalat çakışmaları, mahal/Kanban takibi ve saha fotoğrafları.',
     'hard-hat', 'standard', 20,
     array['admin','editor','subcontractor','viewer']::text[],
     array['admin','editor','subcontractor']::text[], true, false),
    (p_project_id, 'proje-mudurleri', 'Proje Müdürleri & Teknik Ofis',
     'Mühendislik kararları, pafta revizyonları ve şantiye şefleri arası teknik koordinasyon.',
     'compass', 'standard', 30,
     array['admin','editor']::text[],
     array['admin','editor']::text[], true, false),
    (p_project_id, 'yonetim', 'Yönetim & İcra',
     'Bütçe, kritik gecikme, işveren kararları ve taşeron değerlendirmeleri (iç gizli kanal).',
     'shield', 'standard', 40,
     array['admin']::text[],
     array['admin']::text[], false, true),
    (p_project_id, 'alt-yuklenici-tedarik', 'Alt Yüklenici & Tedarik',
     'Taşeron firmalar, malzeme sevkiyatı, uzun terminli siparişler ve saha teslimat hattı.',
     'truck', 'standard', 50,
     array['admin','editor','subcontractor','viewer']::text[],
     array['admin','editor','subcontractor']::text[], true, false),
    (p_project_id, 'puantaj', 'Günlük Puantaj',
     'Kopyalanan günlük WhatsApp/Excel puantaj metinlerini otomatik algılar ve tek tıkla puantaj tablosuna işler.',
     'users', 'manpower', 60,
     array['admin','editor','subcontractor','viewer']::text[],
     array['admin','editor','subcontractor']::text[], true, false)
  on conflict (project_id, slug) do nothing;
end;
$$;

create or replace function public.trigger_seed_project_chat_channels()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.seed_default_chat_channels(new.id);
  return new;
end;
$$;

drop trigger if exists projects_seed_chat_channels on public.projects;
create trigger projects_seed_chat_channels
after insert on public.projects
for each row execute function public.trigger_seed_project_chat_channels();

do $$
declare
  v_proj record;
begin
  for v_proj in select id from public.projects loop
    perform public.seed_default_chat_channels(v_proj.id);
  end loop;
end;
$$;

alter table public.chat_channels enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_read_cursors enable row level security;
alter table public.ai_triage_runs enable row level security;

drop policy if exists "members select readable chat_channels" on public.chat_channels;
create policy "members select readable chat_channels" on public.chat_channels
for select to authenticated using ((select public.can_read_chat_channel(id)));

drop policy if exists "admins manage chat_channels" on public.chat_channels;
create policy "admins manage chat_channels" on public.chat_channels
for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "members select readable chat_messages" on public.chat_messages;
create policy "members select readable chat_messages" on public.chat_messages
for select to authenticated using ((select public.can_read_chat_channel(channel_id)));

drop policy if exists "members insert writable chat_messages" on public.chat_messages;
create policy "members insert writable chat_messages" on public.chat_messages
for insert to authenticated with check ((select public.can_write_chat_channel(channel_id)));

drop policy if exists "authors or admins update chat_messages" on public.chat_messages;
create policy "authors or admins update chat_messages" on public.chat_messages
for update to authenticated
using (
  (select public.can_write_chat_channel(channel_id))
  and (
    (select public.is_admin())
    or lower(coalesce(author_email, '')) = lower(coalesce(auth.jwt()->>'email', ''))
    or (select public.can_write_module('coordination'))
  )
)
with check ((select public.can_write_chat_channel(channel_id)));

drop policy if exists "users manage own chat_read_cursors" on public.chat_read_cursors;
create policy "users manage own chat_read_cursors" on public.chat_read_cursors
for all to authenticated
using (
  (select public.is_project_member())
  and lower(user_email) = lower(coalesce(auth.jwt()->>'email', ''))
)
with check (
  (select public.is_project_member())
  and lower(user_email) = lower(coalesce(auth.jwt()->>'email', ''))
);

drop policy if exists "members select ai_triage_runs" on public.ai_triage_runs;
create policy "members select ai_triage_runs" on public.ai_triage_runs
for select to authenticated using ((select public.can_read_module('chat')));

drop policy if exists "editors insert ai_triage_runs" on public.ai_triage_runs;
create policy "editors insert ai_triage_runs" on public.ai_triage_runs
for insert to authenticated
with check ((select public.can_write_module('chat')) and (select public.is_editor()));

drop policy if exists "admins update ai_triage_runs" on public.ai_triage_runs;
create policy "admins update ai_triage_runs" on public.ai_triage_runs
for update to authenticated
using ((select public.is_admin()) or lower(triggered_by_email) = lower(coalesce(auth.jwt()->>'email', '')))
with check ((select public.can_write_module('chat')));

revoke all on
  public.chat_channels,
  public.chat_messages,
  public.chat_read_cursors,
  public.ai_triage_runs
from anon;

revoke delete on
  public.chat_channels,
  public.chat_messages,
  public.ai_triage_runs
from authenticated;

grant select, insert, update on
  public.chat_channels,
  public.chat_messages,
  public.ai_triage_runs
to authenticated;

grant select, insert, update, delete on
  public.chat_read_cursors
to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_channels'
  ) then
    alter publication supabase_realtime add table public.chat_channels;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ai_triage_runs'
  ) then
    alter publication supabase_realtime add table public.ai_triage_runs;
  end if;
end;
$$;

alter table public.chat_channels replica identity full;
alter table public.chat_messages replica identity full;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_email text not null,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  device_label text not null default '',
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(project_id, user_email, endpoint)
);

create index if not exists push_subscriptions_project_email_idx
  on public.push_subscriptions(project_id, user_email);

alter table public.push_subscriptions enable row level security;

drop policy if exists "members manage own push_subscriptions" on public.push_subscriptions;
create policy "members manage own push_subscriptions" on public.push_subscriptions
for all to authenticated
using (
  (select public.is_project_member())
  and lower(user_email) = lower(coalesce(auth.jwt()->>'email', ''))
)
with check (
  (select public.is_project_member())
  and lower(user_email) = lower(coalesce(auth.jwt()->>'email', ''))
);

revoke all on public.push_subscriptions from anon;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- Edge Functions (send-chat-push) run as service_role. Some Supabase projects no longer
-- auto-grant table privileges to service_role, so grant them explicitly.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.push_subscriptions to service_role;
grant select on public.chat_messages, public.chat_channels, public.allowed_editors to service_role;

notify pgrst, 'reload schema';

-- v1.8.0 · Sohbet mesajı düzenleme / silme süre pencereleri
--
-- Kurallar (sunucu tarafında zorlanır; arayüz yalnızca yansıtır):
--   * Mesajı YAZAN kişi: silme ilk 15 sn, düzenleme ilk 60 sn içinde.
--   * Proje yöneticileri (is_admin = true veya discipline_role = 'project_manager'):
--     herkesin mesajını süresiz düzenleyip silebilir.
--   * Silme "soft delete"tir (deleted_at + deleted_by_email); satır veritabanında kalır.
--   * Her düzenlemede önceki metin edit_history içine eklenir (sıfır silme ilkesi).
--   * #duyurular orijinali düzenlenir/silinirse tüm kanal kopyaları da güncellenir.
--   * Ağ gecikmesi için sunucu tarafında 3 sn tolerans uygulanır (18 sn / 63 sn).

alter table public.chat_messages
  add column if not exists edit_history jsonb not null default '[]'::jsonb;
alter table public.chat_messages
  add column if not exists deleted_by_email text;

create or replace function public.is_chat_moderator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.allowed_editors
    where email = lower(coalesce(auth.jwt()->>'email', ''))
      and (is_admin = true or discipline_role = 'project_manager')
  );
$$;

revoke all on function public.is_chat_moderator() from public, anon;
grant execute on function public.is_chat_moderator() to authenticated;

create or replace function public.guard_chat_message_edit_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(coalesce(auth.jwt()->>'email', ''));
  v_age interval := now() - old.created_at;
  v_body_changed boolean := new.body is distinct from old.body;
  v_deleting boolean := old.deleted_at is null and new.deleted_at is not null;
  v_restoring boolean := old.deleted_at is not null and new.deleted_at is null;
  v_is_mod boolean;
  v_is_author boolean;
begin
  -- Kimlik ve zaman damgası alanları hiçbir zaman değiştirilemez
  new.project_id := old.project_id;
  new.channel_id := old.channel_id;
  new.author_email := old.author_email;
  new.created_at := old.created_at;
  new.broadcast_from_message_id := old.broadcast_from_message_id;

  -- Sistem çağrıları (service_role / SQL) ve #duyurular kopya yayılımı serbest
  if v_email = '' or pg_trigger_depth() > 1 then
    return new;
  end if;

  -- Denetim alanları yalnızca bu tetikleyici tarafından yazılır
  new.edit_history := old.edit_history;
  new.deleted_by_email := old.deleted_by_email;
  if not v_deleting and not v_restoring then
    new.deleted_at := old.deleted_at;
  end if;
  if not v_body_changed then
    new.edited_at := old.edited_at;
  end if;

  -- AI durumu vb. içerik dışı güncellemeler etkilenmez
  if not v_body_changed and not v_deleting and not v_restoring then
    return new;
  end if;

  v_is_mod := public.is_chat_moderator();
  v_is_author := lower(coalesce(old.author_email, '')) = v_email;

  if old.deleted_at is not null and v_body_changed then
    raise exception 'Silinmiş mesaj düzenlenemez.' using errcode = '42501';
  end if;

  if v_restoring and not v_is_mod then
    raise exception 'Silinen mesajı yalnızca proje yöneticisi geri alabilir.'
      using errcode = '42501';
  end if;

  if not v_is_mod then
    if not v_is_author then
      raise exception 'Yalnızca kendi mesajınızı düzenleyebilir veya silebilirsiniz.'
        using errcode = '42501';
    end if;
    if old.message_type <> 'text' or old.broadcast_from_message_id is not null then
      raise exception 'Bu mesaj türü düzenlenemez veya silinemez.' using errcode = '42501';
    end if;
    if v_deleting and v_age > interval '18 seconds' then
      raise exception 'Silme süresi doldu (mesaj yalnızca ilk 15 saniye içinde silinebilir).'
        using errcode = '42501';
    end if;
    if v_body_changed and v_age > interval '63 seconds' then
      raise exception 'Düzenleme süresi doldu (mesaj yalnızca ilk 1 dakika içinde düzenlenebilir).'
        using errcode = '42501';
    end if;
  end if;

  if v_body_changed then
    if length(trim(coalesce(new.body, ''))) = 0 then
      raise exception 'Mesaj metni boş olamaz.' using errcode = '22023';
    end if;
    new.edited_at := now();
    new.edit_history := coalesce(old.edit_history, '[]'::jsonb) || jsonb_build_array(
      jsonb_build_object('body', old.body, 'replaced_at', now(), 'edited_by', v_email)
    );
  end if;

  if v_deleting then
    new.deleted_at := now();
    new.deleted_by_email := v_email;
  elsif v_restoring then
    new.deleted_by_email := null;
  end if;

  return new;
end;
$$;

drop trigger if exists chat_messages_guard_edit_delete on public.chat_messages;
create trigger chat_messages_guard_edit_delete
before update on public.chat_messages
for each row execute function public.guard_chat_message_edit_delete();

create or replace function public.propagate_broadcast_chat_message_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.broadcast_from_message_id is not null then
    return new;
  end if;
  if new.body is distinct from old.body or new.deleted_at is distinct from old.deleted_at then
    update public.chat_messages as mirror
    set body = new.body,
        edited_at = new.edited_at,
        deleted_at = new.deleted_at,
        deleted_by_email = new.deleted_by_email
    where mirror.broadcast_from_message_id = new.id
      and mirror.project_id = new.project_id;
  end if;
  return new;
end;
$$;

drop trigger if exists chat_messages_propagate_broadcast_change on public.chat_messages;
create trigger chat_messages_propagate_broadcast_change
after update of body, deleted_at on public.chat_messages
for each row execute function public.propagate_broadcast_chat_message_change();

drop policy if exists "authors or admins update chat_messages" on public.chat_messages;
create policy "authors or admins update chat_messages" on public.chat_messages
for update to authenticated
using (
  (select public.is_chat_moderator())
  or (
    (select public.can_write_chat_channel(channel_id))
    and (
      (select public.is_admin())
      or lower(coalesce(author_email, '')) = lower(coalesce(auth.jwt()->>'email', ''))
      or (select public.can_write_module('coordination'))
    )
  )
)
with check (
  (select public.is_chat_moderator())
  or (select public.can_write_chat_channel(channel_id))
);

notify pgrst, 'reload schema';
