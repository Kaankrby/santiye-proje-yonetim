-- v1.6.0 · Canlı Sohbet Realtime Sertleştirme & Kilit Ekranı Web Push Abonelikleri
-- Mevcut canlı Supabase veritabanlarında SQL Editor üzerinden tek sefer çalıştırılır.
-- Güvenli & tekrar çalıştırılabilir (idempotent): mevcut hiçbir veriyi silmez.

-- 1. Supabase Realtime için tam satır payload garantisi
alter table public.chat_channels replica identity full;
alter table public.chat_messages replica identity full;

-- 2. Kullanıcı cihazları Web Push abonelik tablosu (VAPID)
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

-- Doğrulama özeti (salt okunur)
select
  'push_subscriptions' as tablo,
  count(*) as kayitli_cihaz_sayisi
from public.push_subscriptions;
