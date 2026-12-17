// Supabase Edge Function: send-chat-push
// Sends RFC 8291 encrypted Web Push notifications (Android Chrome, iOS 16.4+ Home Screen PWA,
// Desktop Chrome/Edge/Firefox) even when the phone is locked or the browser is closed.
//
// Enforces exact per-channel RBAC before dispatching (e.g., #yonetim notifications
// are NEVER delivered to subcontractors or viewers).
//
// One-time setup:
//   npx web-push generate-vapid-keys
//   supabase secrets set VAPID_PUBLIC_KEY="..." VAPID_PRIVATE_KEY="..." VAPID_SUBJECT="mailto:yonetim@example.com"
//   supabase functions deploy send-chat-push

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-push-webhook-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

type EditorRow = {
  email: string;
  is_admin: boolean | null;
  access_level: string | null;
  permission_profile_id: string | null;
  module_permissions: Record<string, string> | null;
};

type ChannelRow = {
  id: string;
  slug: string;
  name: string;
  kind: string;
  read_profile_ids: string[] | null;
  extra_member_emails: string[] | null;
  is_archived: boolean | null;
};

function canEditorReadChannel(editor: EditorRow, channel: ChannelRow): boolean {
  if (channel.is_archived) return false;
  if (editor.is_admin) return true;
  const chatPerm = editor.module_permissions?.chat;
  if (chatPerm === 'none') return false;
  const email = editor.email.trim().toLowerCase();
  const extras = (channel.extra_member_emails ?? []).map((e) =>
    String(e).trim().toLowerCase(),
  );
  if (extras.includes(email)) return true;
  const readIds = new Set(channel.read_profile_ids ?? []);
  const profileId = (editor.permission_profile_id ?? '').trim();
  const accessLevel = (editor.access_level ?? 'editor').trim();
  return readIds.has(profileId) || readIds.has(accessLevel);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Only POST is allowed.' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const vapidPublic = (Deno.env.get('VAPID_PUBLIC_KEY') ?? '').trim();
    const vapidPrivate = (Deno.env.get('VAPID_PRIVATE_KEY') ?? '').trim();
    const vapidSubject =
      (Deno.env.get('VAPID_SUBJECT') ?? '').trim() ||
      'mailto:noreply@santiye-portal.local';

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: 'Supabase environment missing.' }, 500);
    }
    if (!vapidPublic || !vapidPrivate) {
      return jsonResponse(
        {
          error:
            'VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY Supabase Secrets üzerinde tanımlı değil.',
        },
        500,
      );
    }

    webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

    const authHeader = req.headers.get('Authorization') ?? '';
    const webhookSecret = (Deno.env.get('PUSH_WEBHOOK_SECRET') ?? '').trim();
    const incomingSecret = (req.headers.get('x-push-webhook-secret') ?? '').trim();

    let callerEmail = '';
    const authorizedByWebhook = Boolean(
      webhookSecret && incomingSecret && webhookSecret === incomingSecret,
    );

    if (!authorizedByWebhook) {
      if (!authHeader || !supabaseAnonKey) {
        return jsonResponse({ error: 'Unauthorized.' }, 401);
      }
      const userClient = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const [{ data: userData }, { data: isMember }] = await Promise.all([
        userClient.auth.getUser(),
        userClient.rpc('is_project_member'),
      ]);
      if (!isMember || !userData?.user?.email) {
        return jsonResponse({ error: 'Forbidden.' }, 403);
      }
      callerEmail = userData.user.email.trim().toLowerCase();
    }

    const adminDb = createClient(supabaseUrl, serviceRoleKey);
    const body = (await req.json()) as {
      projectId?: string;
      channelId?: string;
      messageId?: string;
      testOnly?: boolean;
      type?: string;
      record?: {
        id?: string;
        project_id?: string;
        channel_id?: string;
      };
    };

    const projectId = body.projectId || body.record?.project_id || '';
    const messageId = body.messageId || body.record?.id || '';

    if (!projectId) {
      return jsonResponse({ error: 'Missing projectId.' }, 400);
    }

    // Mode 1: Caller test notification straight to their own subscribed devices
    if (body.testOnly && callerEmail) {
      const { data: subs } = await adminDb
        .from('push_subscriptions')
        .select('id, endpoint, p256dh, auth')
        .eq('project_id', projectId)
        .eq('user_email', callerEmail);

      const list = subs ?? [];
      let sent = 0;
      const staleIds: string[] = [];
      for (const s of list) {
        try {
          await webpush.sendNotification(
            {
              endpoint: s.endpoint,
              keys: { p256dh: s.p256dh, auth: s.auth },
            },
            JSON.stringify({
              title: 'Şantiye Sohbet · Test Bildirimi',
              body: 'Kilit ekranı push bildirim bağlantınız başarıyla çalışıyor.',
              channelSlug: 'koordinasyon',
              tag: 'santiye-push-test',
              url: './?view=chat&channel=koordinasyon',
              badgeCount: 1,
            }),
          );
          sent += 1;
        } catch (err) {
          const status = (err as { statusCode?: number })?.statusCode;
          if (status === 404 || status === 410) {
            staleIds.push(s.id);
          }
        }
      }
      if (staleIds.length > 0) {
        await adminDb.from('push_subscriptions').delete().in('id', staleIds);
      }
      return jsonResponse({
        ok: true,
        sent,
        message:
          sent > 0
            ? `${sent} kayıtlı cihazınıza test bildirimi gönderildi.`
            : 'Kayıtlı cihaz aboneliği bulunamadı. Önce sohbet ekranından "Bildirimleri Aç" düğmesine basın.',
      });
    }

    if (!messageId) {
      return jsonResponse({ error: 'Missing messageId.' }, 400);
    }

    // Mode 2: Real chat message push dispatch
    const { data: msg } = await adminDb
      .from('chat_messages')
      .select(
        'id, project_id, channel_id, author_email, author_name, body, message_type, broadcast_from_message_id',
      )
      .eq('id', messageId)
      .eq('project_id', projectId)
      .single();

    if (!msg) {
      return jsonResponse({ error: 'Message not found.' }, 404);
    }
    // Never send duplicate pushes for auto-broadcast mirrors (the primary #duyurular message already notifies everyone!)
    if (msg.message_type === 'broadcast' || msg.broadcast_from_message_id) {
      return jsonResponse({ ok: true, sent: 0, skipped: 'broadcast-mirror' });
    }

    const { data: channel } = await adminDb
      .from('chat_channels')
      .select(
        'id, slug, name, kind, read_profile_ids, extra_member_emails, is_archived',
      )
      .eq('id', msg.channel_id)
      .single();

    if (!channel) {
      return jsonResponse({ error: 'Channel not found.' }, 404);
    }

    const [{ data: editors }, { data: subs }] = await Promise.all([
      adminDb
        .from('allowed_editors')
        .select(
          'email, is_admin, access_level, permission_profile_id, module_permissions',
        ),
      adminDb
        .from('push_subscriptions')
        .select('id, user_email, endpoint, p256dh, auth')
        .eq('project_id', projectId),
    ]);

    const authorEmail = String(msg.author_email ?? '').trim().toLowerCase();
    const eligibleEmails = new Set<string>();
    for (const ed of (editors ?? []) as EditorRow[]) {
      const email = ed.email.trim().toLowerCase();
      if (!email || email === authorEmail) continue;
      if (canEditorReadChannel(ed, channel as ChannelRow)) {
        eligibleEmails.add(email);
      }
    }

    const title =
      channel.kind === 'broadcast'
        ? `📢 Genel Duyuru · ${msg.author_name}`
        : `${channel.name} · ${msg.author_name}`;
    const snippet = String(msg.body ?? '').replace(/\s+/g, ' ').trim().slice(0, 160);
    const payloadStr = JSON.stringify({
      title,
      body: snippet || 'Yeni saha fotoğrafı/mesajı paylaşıldı.',
      channelSlug: channel.slug,
      channelId: channel.id,
      messageId: msg.id,
      tag: `santiye-chat-${channel.slug}`,
      url: `./?view=chat&channel=${encodeURIComponent(channel.slug)}`,
      badgeCount: 1,
    });

    let sent = 0;
    const staleIds: string[] = [];
    for (const s of subs ?? []) {
      const targetEmail = String(s.user_email ?? '').trim().toLowerCase();
      if (!eligibleEmails.has(targetEmail)) continue;
      try {
        await webpush.sendNotification(
          {
            endpoint: s.endpoint,
            keys: { p256dh: s.p256dh, auth: s.auth },
          },
          payloadStr,
        );
        sent += 1;
      } catch (err) {
        const status = (err as { statusCode?: number })?.statusCode;
        if (status === 404 || status === 410) {
          staleIds.push(s.id);
        }
      }
    }

    if (staleIds.length > 0) {
      await adminDb.from('push_subscriptions').delete().in('id', staleIds);
    }

    return jsonResponse({ ok: true, sent });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected push error.' },
      500,
    );
  }
});
