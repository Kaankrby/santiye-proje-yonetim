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
