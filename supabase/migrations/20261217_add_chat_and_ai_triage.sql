-- v1.5.0 · 6 Kanallı Şantiye Sohbeti (Chat), #Duyurular Otomatik Yayını,
-- #Puantaj Ayrıştırma, Kanal Bazlı RLS/Realtime ve AI İşlem (Triage) Altyapısı
--
-- Mevcut canlı Supabase veritabanlarında SQL Editor üzerinden tek sefer çalıştırılır.
-- Güvenli & tekrar çalıştırılabilir (idempotent): mevcut hiçbir veriyi silmez,
-- mevcut tüm admin/editör/izleyici kayıtlarını ve projeleri korur.

-- 1. project_app_state içine ai_chat_config anahtarını ekle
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

-- 2. RBAC yardımcı fonksiyonlarına 'chat' modülünü ekle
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

-- 3. project_app_state RLS politikalarına ai_chat_config ekle (API anahtarı barındırmaz)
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

-- 4. Sohbet & AI Triage tabloları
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

-- 5. Kanal bazlı RBAC/RLS yardımcı fonksiyonları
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
  if v_email = '' then
    return false;
  end if;
  if not public.can_read_module('chat') then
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
  if v_email = '' then
    return false;
  end if;
  if not public.can_write_module('chat') then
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

  -- İzleyiciler hiçbir sohbet kanalına yazamaz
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

-- 6. #Duyurular (kind = 'broadcast') otomatik tüm gruplara yayın tetikleyicisi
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

  select c.kind
  into v_kind
  from public.chat_channels as c
  where c.id = new.channel_id;

  if v_kind = 'broadcast' then
    insert into public.chat_messages (
      project_id,
      channel_id,
      broadcast_from_message_id,
      author_email,
      author_name,
      author_role,
      author_company,
      body,
      message_type,
      attachments,
      entity_refs,
      ai_status,
      created_at
    )
    select
      new.project_id,
      target.id,
      new.id,
      new.author_email,
      new.author_name,
      new.author_role,
      new.author_company,
      new.body,
      'broadcast',
      new.attachments,
      new.entity_refs,
      'ignored',
      new.created_at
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

-- 7. Varsayılan 6 kanalı her proje için idempotent oluştur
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
    (
      p_project_id, 'duyurular', 'Genel Duyurular',
      'Buraya yazılan duyurular diğer tüm aktif sohbet gruplarına otomatik olarak iletilir.',
      'megaphone', 'broadcast', 10,
      array['admin','editor','subcontractor','viewer']::text[],
      array['admin','editor']::text[],
      true, false
    ),
    (
      p_project_id, 'koordinasyon', 'Saha Koordinasyon',
      'Günlük şantiye akışı, imalat çakışmaları, mahal/Kanban takibi ve saha fotoğrafları.',
      'hard-hat', 'standard', 20,
      array['admin','editor','subcontractor','viewer']::text[],
      array['admin','editor','subcontractor']::text[],
      true, false
    ),
    (
      p_project_id, 'proje-mudurleri', 'Proje Müdürleri & Teknik Ofis',
      'Mühendislik kararları, pafta revizyonları ve şantiye şefleri arası teknik koordinasyon.',
      'compass', 'standard', 30,
      array['admin','editor']::text[],
      array['admin','editor']::text[],
      true, false
    ),
    (
      p_project_id, 'yonetim', 'Yönetim & İcra',
      'Bütçe, kritik gecikme, işveren kararları ve taşeron değerlendirmeleri (iç gizli kanal).',
      'shield', 'standard', 40,
      array['admin']::text[],
      array['admin']::text[],
      false, true
    ),
    (
      p_project_id, 'alt-yuklenici-tedarik', 'Alt Yüklenici & Tedarik',
      'Taşeron firmalar, malzeme sevkiyatı, uzun terminli siparişler ve saha teslimat hattı.',
      'truck', 'standard', 50,
      array['admin','editor','subcontractor','viewer']::text[],
      array['admin','editor','subcontractor']::text[],
      true, false
    ),
    (
      p_project_id, 'puantaj', 'Günlük Puantaj',
      'Kopyalanan günlük WhatsApp/Excel puantaj metinlerini otomatik algılar ve tek tıkla puantaj tablosuna işler.',
      'users', 'manpower', 60,
      array['admin','editor','subcontractor','viewer']::text[],
      array['admin','editor','subcontractor']::text[],
      true, false
    )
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

-- 8. RLS etkinleştir ve politikaları kur
alter table public.chat_channels enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_read_cursors enable row level security;
alter table public.ai_triage_runs enable row level security;

drop policy if exists "members select readable chat_channels" on public.chat_channels;
create policy "members select readable chat_channels" on public.chat_channels
for select to authenticated
using ((select public.can_read_chat_channel(id)));

drop policy if exists "admins manage chat_channels" on public.chat_channels;
create policy "admins manage chat_channels" on public.chat_channels
for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "members select readable chat_messages" on public.chat_messages;
create policy "members select readable chat_messages" on public.chat_messages
for select to authenticated
using ((select public.can_read_chat_channel(channel_id)));

drop policy if exists "members insert writable chat_messages" on public.chat_messages;
create policy "members insert writable chat_messages" on public.chat_messages
for insert to authenticated
with check ((select public.can_write_chat_channel(channel_id)));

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
for select to authenticated
using ((select public.can_read_module('chat')));

drop policy if exists "editors insert ai_triage_runs" on public.ai_triage_runs;
create policy "editors insert ai_triage_runs" on public.ai_triage_runs
for insert to authenticated
with check ((select public.can_write_module('chat')) and (select public.is_editor()));

drop policy if exists "admins update ai_triage_runs" on public.ai_triage_runs;
create policy "admins update ai_triage_runs" on public.ai_triage_runs
for update to authenticated
using ((select public.is_admin()) or lower(triggered_by_email) = lower(coalesce(auth.jwt()->>'email', '')))
with check ((select public.can_write_module('chat')));

-- 9. Yetkiler (anon kapalı, authenticated kontrollü)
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

-- 10. Supabase Realtime yayınına sohbet tablolarını ekle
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

notify pgrst, 'reload schema';

-- Doğrulama özeti (salt okunur)
select
  p.code as proje,
  c.sort_order as sira,
  c.slug,
  c.name as kanal_adi,
  c.kind as tur,
  c.is_sensitive_internal as ic_gizli,
  c.ai_triage_enabled as ai_tarama,
  c.read_profile_ids as okuma_profilleri,
  c.write_profile_ids as yazma_profilleri
from public.chat_channels as c
join public.projects as p on p.id = c.project_id
order by p.code, c.sort_order;
