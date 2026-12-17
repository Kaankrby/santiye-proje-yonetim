// Supabase Edge Function: ai-chat-triage
// Optional server-side proxy so the entire project team can use @ai and
// "Bugün Konuşulanları İşle" securely without exposing any LLM API key in the browser.
//
// Deploy (1 command):
//   supabase secrets set AI_PROVIDER=gemini AI_MODEL=gemini-2.5-flash AI_API_KEY=...
//   supabase functions deploy ai-chat-triage
//
// Supported AI_PROVIDER values: gemini | openai | openrouter | custom_openai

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

    const provider = (Deno.env.get('AI_PROVIDER') ?? 'gemini').toLowerCase();
    const apiKey = (Deno.env.get('AI_API_KEY') ?? '').trim();
    const model =
      (payload.modelOverride ?? '').trim() ||
      (Deno.env.get('AI_MODEL') ?? '').trim() ||
      (provider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini');
    const customBaseUrl = (Deno.env.get('AI_BASE_URL') ?? '').trim();
    const expectJson = Boolean(payload.expectJson || payload.mode === 'triage');

    if (!apiKey && provider !== 'custom_openai') {
      return jsonResponse(
        { error: 'Server secret AI_API_KEY is not configured.' },
        500,
      );
    }

    if (provider === 'gemini') {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: expectJson ? 0.15 : 0.35,
            ...(expectJson ? { responseMimeType: 'application/json' } : {}),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return jsonResponse(
          { error: data?.error?.message ?? `Gemini HTTP ${res.status}` },
          res.status,
        );
      }
      const text =
        data?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p.text ?? '')
          .join('')
          .trim() ?? '';
      return jsonResponse({ text, provider: 'Gemini (Edge)', model });
    }

    let endpoint = 'https://api.openai.com/v1/chat/completions';
    if (provider === 'openrouter') {
      endpoint = 'https://openrouter.ai/api/v1/chat/completions';
    } else if (provider === 'custom_openai') {
      if (!customBaseUrl) {
        return jsonResponse({ error: 'Server secret AI_BASE_URL is missing.' }, 500);
      }
      const clean = customBaseUrl.replace(/\/+$/, '');
      endpoint = clean.endsWith('/chat/completions')
        ? clean
        : `${clean}/chat/completions`;
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        temperature: expectJson ? 0.15 : 0.35,
        ...(expectJson ? { response_format: { type: 'json_object' } } : {}),
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      return jsonResponse(
        { error: data?.error?.message ?? `LLM HTTP ${res.status}` },
        res.status,
      );
    }
    const text = String(data?.choices?.[0]?.message?.content ?? '').trim();
    return jsonResponse({ text, provider: `${provider} (Edge)`, model });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      500,
    );
  }
});
