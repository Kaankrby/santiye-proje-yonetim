-- Migration: Allow 'project_profile' state key in public.project_app_state
-- Safe to run multiple times (idempotent) on existing Supabase projects.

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
      'project_profile'
    ));
end;
$$;

notify pgrst, 'reload schema';
