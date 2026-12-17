-- v1.4.0 · Rol & İzin Profilleri (Yönetici / Düzenleyici / Alt Yüklenici / İzleyici + Modül Bazlı RLS)
-- Mevcut canlı Supabase veritabanlarında SQL Editor üzerinden tek sefer çalıştırılır.
-- Güvenli & tekrar çalıştırılabilir (idempotent): mevcut hiçbir veriyi silmez, mevcut admin/editörleri korur.

-- 1. allowed_editors yeni sütunları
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

-- 2. project_app_state içine permission_profiles anahtarını ekle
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
      'permission_profiles'
    ));
end;
$$;

-- 3. Modül bazlı RBAC yardımcı fonksiyonları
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
    if p_module in ('rooms', 'coordination') then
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

-- 4. Son yönetici koruma ve tutarlılık tetikleyicisi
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

-- 5. Tüm tablo ve depolama RLS politikalarını modül bazlı RBAC'a geçir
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

-- 6. import_plan_package fonksiyonunu modül bazlı yetkiyle güncelle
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
      project_id, code, name, discipline, document_revision, document_date,
      status, related_tasks, file_name, note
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
      project_id, code, subject, discipline, owner, due_date,
      status, source, decision, closing_document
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
      project_id, code, period_start, period_end, report_date, record_type,
      general_note, progress_note, team_note, safety_quality_note, source_document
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

notify pgrst, 'reload schema';

-- Doğrulama özeti (salt okunur)
select
  email,
  coalesce(label, '') as ad_soyad,
  is_admin,
  access_level,
  permission_profile_id,
  coalesce(company_name, '') as firma,
  role_title
from public.allowed_editors
order by is_admin desc, created_at asc;
