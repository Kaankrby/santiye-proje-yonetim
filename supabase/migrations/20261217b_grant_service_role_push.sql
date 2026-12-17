-- v1.6.1: allow the send-chat-push Edge Function (service_role) to read push targets.
-- Edge Functions (send-chat-push) run as service_role. Some Supabase projects no longer
-- auto-grant table privileges to service_role, so grant them explicitly.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.push_subscriptions to service_role;
grant select on public.chat_messages, public.chat_channels, public.allowed_editors to service_role;
