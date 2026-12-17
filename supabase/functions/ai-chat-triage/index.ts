// Supabase Edge Function: ai-chat-triage
// Optional server-side proxy so the entire project team can use @ai and
// "Bugün Konuşulanları İşle" securely without exposing any LLM API key in the browser.
//
// Deploy (1 command):
//   supabase secrets set AI_PROVIDER=anthropic AI_MODEL=claude-sonnet-5-5 AI_API_KEY=...
//   supabase functions deploy ai-chat-triage
//
// Supported AI_PROVIDER values (auth scheme in brackets):
//   openai [Bearer] · anthropic [x-api-key] · gemini [x-goog-api-key] · xai [Bearer]
//   deepseek [Bearer] · mistral [Bearer] · qwen [Bearer] · moonshot [Bearer] · zai [Bearer]
//   azure_openai [api-key, needs AI_BASE_URL] · openrouter [Bearer] · custom_openai [optional Bearer, needs AI_BASE_URL]
// Optional AI_BASE_URL overrides the default endpoint (e.g. Qwen region / workspace host).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

type Wire = 'openai_chat' | 'anthropic_messages' | 'gemini_generate';
type Auth = 'bearer' | 'x_api_key' | 'goog_api_key' | 'azure_api_key' | 'optional_bearer';

// Keep in sync with lib/ai-providers.ts (Edge Functions cannot import app code).
const PROVIDERS: Record<
  string,
  { base: string; wire: Wire; auth: Auth; model: string; temperature: boolean }
> = {
  openai: { base: 'https://api.openai.com/v1', wire: 'openai_chat', auth: 'bearer', model: 'gpt-6.2-sol', temperature: false },
  anthropic: { base: 'https://api.anthropic.com/v1', wire: 'anthropic_messages', auth: 'x_api_key', model: 'claude-sonnet-5-5', temperature: false },
  gemini: { base: 'https://generativelanguage.googleapis.com/v1beta', wire: 'gemini_generate', auth: 'goog_api_key', model: 'gemini-4-hydrogen', temperature: true },
  xai: { base: 'https://api.x.ai/v1', wire: 'openai_chat', auth: 'bearer', model: 'grok-4.7', temperature: true },
  deepseek: { base: 'https://api.deepseek.com', wire: 'openai_chat', auth: 'bearer', model: 'deepseek-flash', temperature: true },
  mistral: { base: 'https://api.mistral.ai/v1', wire: 'openai_chat', auth: 'bearer', model: 'mistral-large-4-0', temperature: true },
  qwen: { base: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1', wire: 'openai_chat', auth: 'bearer', model: 'qwen4-max', temperature: true },
  moonshot: { base: 'https://api.moonshot.ai/v1', wire: 'openai_chat', auth: 'bearer', model: 'kimi-k3.1-pro', temperature: true },
  zai: { base: 'https://api.z.ai/api/paas/v4', wire: 'openai_chat', auth: 'bearer', model: 'glm-5.4', temperature: true },
  azure_openai: { base: '', wire: 'openai_chat', auth: 'azure_api_key', model: 'gpt-6.2-sol', temperature: false },
  openrouter: { base: 'https://openrouter.ai/api/v1', wire: 'openai_chat', auth: 'bearer', model: 'anthropic/claude-sonnet-5-5', temperature: true },
  custom_openai: { base: '', wire: 'openai_chat', auth: 'optional_bearer', model: 'gpt-6.2-sol', temperature: true },
};

function authHeaders(auth: Auth, key: string): Record<string, string> {
  if (auth === 'x_api_key') return { 'x-api-key': key, 'anthropic-version': '2023-06-01' };
  if (auth === 'goog_api_key') return { 'x-goog-api-key': key };
  if (auth === 'azure_api_key') return { 'api-key': key };
  if (auth === 'optional_bearer') return key ? { Authorization: `Bearer ${key}` } : {};
  return { Authorization: `Bearer ${key}` };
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
    const authHeader = req.headers.get('Authorization') ?? '';

    if (!supabaseUrl || !supabaseAnonKey || !authHeader) {
      return jsonResponse({ error: 'Unauthorized: missing Supabase session.' }, 401);
    }

    // Verify caller is an authorized project member using caller's JWT + RLS RPC
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: isMember, error: memberErr } = await supabase.rpc(
      'is_project_member',
    );
    if (memberErr || !isMember) {
      return jsonResponse(
        { error: 'Forbidden: active project membership is required.' },
        403,
      );
    }

    const payload = (await req.json()) as {
      mode?: 'ask' | 'triage';
      systemPrompt?: string;
      userPrompt?: string;
      expectJson?: boolean;
      modelOverride?: string;
    };

    const userPrompt = String(payload.userPrompt ?? '').trim();
    const systemPrompt =
      String(payload.systemPrompt ?? '').trim() ||
      'Sen şantiye proje yönetim asistanısın.';
    if (!userPrompt) {
      return jsonResponse({ error: 'Missing userPrompt.' }, 400);
    }

    const provider = (Deno.env.get('AI_PROVIDER') ?? 'gemini').trim().toLowerCase();
    const spec = PROVIDERS[provider];
    if (!spec) {
      return jsonResponse(
        { error: `Unsupported AI_PROVIDER "${provider}". Use one of: ${Object.keys(PROVIDERS).join(', ')}` },
        500,
      );
    }
    const apiKey = (Deno.env.get('AI_API_KEY') ?? '').trim();
    const model =
      (payload.modelOverride ?? '').trim() ||
      (Deno.env.get('AI_MODEL') ?? '').trim() ||
      spec.model;
    const base = ((Deno.env.get('AI_BASE_URL') ?? '').trim() || spec.base).replace(/\/+$/, '');
    const expectJson = Boolean(payload.expectJson || payload.mode === 'triage');
    const temperature = expectJson ? 0.15 : 0.35;

    if (!apiKey && spec.auth !== 'optional_bearer') {
      return jsonResponse({ error: 'Server secret AI_API_KEY is not configured.' }, 500);
    }
    if (!base) {
      return jsonResponse({ error: 'Server secret AI_BASE_URL is missing.' }, 500);
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...authHeaders(spec.auth, apiKey),
    };
    let url: string;
    let body: Record<string, unknown>;
    if (spec.wire === 'gemini_generate') {
      url = `${base}/models/${encodeURIComponent(model)}:generateContent`;
      body = {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature,
          ...(expectJson ? { responseMimeType: 'application/json' } : {}),
        },
      };
    } else if (spec.wire === 'anthropic_messages') {
      url = base.endsWith('/messages') ? base : `${base}/messages`;
      body = {
        model,
        max_tokens: 4096,
        system: expectJson
          ? `${systemPrompt}\n\nYanıtı YALNIZCA geçerli JSON olarak ver; açıklama veya kod bloğu ekleme.`
          : systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      };
    } else {
      url = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
      body = {
        model,
        ...(spec.temperature ? { temperature } : {}),
        ...(expectJson ? { response_format: { type: 'json_object' } } : {}),
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      };
    }

    const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const message =
        typeof data?.error === 'string'
          ? data.error
          : data?.error?.message ?? data?.message ?? `LLM HTTP ${res.status}`;
      return jsonResponse({ error: `${provider}: ${message}` }, res.status);
    }
    let text = '';
    if (spec.wire === 'gemini_generate') {
      text =
        data?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p.text ?? '')
          .join('')
          .trim() ?? '';
    } else if (spec.wire === 'anthropic_messages') {
      text = (data?.content ?? [])
        .filter((b: { type?: string }) => b.type === 'text')
        .map((b: { text?: string }) => b.text ?? '')
        .join('')
        .trim();
    } else {
      text = String(data?.choices?.[0]?.message?.content ?? '').trim();
    }
    return jsonResponse({ text, provider: `${provider} (Edge)`, model });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      500,
    );
  }
});
