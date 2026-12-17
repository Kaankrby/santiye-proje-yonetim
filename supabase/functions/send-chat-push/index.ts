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

type PushSub = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

type DeliveryFailure = {
  host: string;
  statusCode: number | null;
  reason: string;
};

// Sends one payload to many subscriptions, collecting a per-device failure report
// (push service host + HTTP status + short reason) so the admin "Test Push" button
// can show WHY a device did not receive the notification instead of silently failing.
async function deliverToSubscriptions(
  subs: PushSub[],
  payload: string,
): Promise<{ sent: number; staleIds: string[]; failures: DeliveryFailure[] }> {
  let sent = 0;
  const staleIds: string[] = [];
  const failures: DeliveryFailure[] = [];
  for (const s of subs) {
    let host = 'unknown';
    try {
      host = new URL(s.endpoint).host;
    } catch {
      // keep 'unknown'
    }
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        payload,
        { TTL: 60 * 60 * 12, urgency: 'high' },
      );
      sent += 1;
    } catch (err) {
      const e = err as { statusCode?: number; body?: string; message?: string };
      const status = typeof e?.statusCode === 'number' ? e.statusCode : null;
      if (status === 404 || status === 410) {
        staleIds.push(s.id);
      }
      const reason = String(e?.body || e?.message || 'unknown error')
        .replace(/\s+/g, ' ')
        .slice(0, 240);
      console.error('[send-chat-push] delivery failed', host, status, reason);
      failures.push({ host, statusCode: status, reason });
    }
  }
  return { sent, staleIds, failures };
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
      testEmail?: string;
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

    // Mode 1: Test notification straight to the caller's own subscribed devices.
    // (A webhook-authorized caller may pass testEmail for server-side diagnostics.)
    const testEmail =
      callerEmail ||
      (authorizedByWebhook ? String(body.testEmail ?? '').trim().toLowerCase() : '');
    if (body.testOnly && testEmail) {
      const { data: subs, error: subsError } = await adminDb
        .from('push_subscriptions')
        .select('id, endpoint, p256dh, auth')
        .eq('project_id', projectId)
        .eq('user_email', testEmail);
      if (subsError) {
        return jsonResponse(
          {
            error: `push_subscriptions okunamadı (service_role yetkisi?): ${subsError.message}`,
          },
          500,
        );
      }

      const list = (subs ?? []) as PushSub[];
      const { sent, staleIds, failures } = await deliverToSubscriptions(
        list,
        JSON.stringify({
          title: 'Şantiye Sohbet · Test Bildirimi',
          body: 'Kilit ekranı push bildirim bağlantınız başarıyla çalışıyor.',
          channelSlug: 'koordinasyon',
          tag: 'santiye-push-test',
          url: './?view=chat&channel=koordinasyon',
          badgeCount: 1,
        }),
      );
      if (staleIds.length > 0) {
        await adminDb.from('push_subscriptions').delete().in('id', staleIds);
      }
      let message: string;
      if (list.length === 0) {
        message =
          'Kayıtlı cihaz aboneliği bulunamadı. Önce sohbet ekranından "Bildirimleri Aç" düğmesine basın.';
      } else if (sent > 0) {
        message = `${sent}/${list.length} kayıtlı cihazınıza test bildirimi gönderildi.`;
      } else {
        const first = failures[0];
        message = `${list.length} kayıtlı cihaz bulundu ama gönderim başarısız oldu (${first?.host ?? '?'} · ${first?.statusCode ?? 'hata'}: ${first?.reason ?? ''}).`;
      }
      return jsonResponse({
        ok: sent > 0 || list.length === 0,
        sent,
        devices: list.length,
        removedStale: staleIds.length,
        failures,
        message,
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

    const [{ data: editors, error: editorsError }, { data: subs, error: subsError }] =
      await Promise.all([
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
    if (editorsError || subsError) {
      return jsonResponse(
        {
          error: `Push hedefleri okunamadı (service_role yetkisi?): ${(editorsError ?? subsError)?.message}`,
        },
        500,
      );
    }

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

    const targets = ((subs ?? []) as (PushSub & { user_email: string | null })[]).filter(
      (s) => eligibleEmails.has(String(s.user_email ?? '').trim().toLowerCase()),
    );
    const { sent, staleIds, failures } = await deliverToSubscriptions(targets, payloadStr);

    if (staleIds.length > 0) {
      await adminDb.from('push_subscriptions').delete().in('id', staleIds);
    }

    return jsonResponse({ ok: true, sent, targets: targets.length, failures });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected push error.' },
      500,
    );
  }
});
