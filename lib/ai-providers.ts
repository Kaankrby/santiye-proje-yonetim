/**
 * Frontier LLM provider catalog (model IDs verified against official vendor docs, Dec 2026).
 *
 * Each provider declares:
 *  - authScheme: exactly how the API key is sent (Bearer, x-api-key, x-goog-api-key, Azure api-key)
 *  - wireFormat: which request/response shape the vendor speaks
 *  - browserCors: whether direct browser (BYOK) calls are known to work, or a server proxy
 *    (Supabase Edge Function `ai-chat-triage`) is recommended
 *
 * Model lists are suggestions only — any model ID can be typed manually in the admin panel,
 * so new releases work without a code update.
 */

export type AiProviderId =
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'xai'
  | 'deepseek'
  | 'mistral'
  | 'qwen'
  | 'moonshot'
  | 'zai'
  | 'azure_openai'
  | 'openrouter'
  | 'custom_openai';

export type AiAuthScheme =
  | 'bearer'
  | 'x_api_key'
  | 'goog_api_key'
  | 'azure_api_key'
  | 'optional_bearer';

export type AiWireFormat = 'openai_chat' | 'anthropic_messages' | 'gemini_generate';

export type AiModelOption = {
  id: string;
  label: string;
  tier: 'flagship' | 'balanced' | 'fast';
};

export type AiProviderMeta = {
  label: string;
  vendor: string;
  group: 'frontier' | 'gateway';
  defaultModel: string;
  models: readonly AiModelOption[];
  /** Back-compat: plain list of model IDs for datalists. */
  modelSuggestions: readonly string[];
  keyPlaceholder: string;
  keyUrl: string;
  docsHint: string;
  authScheme: AiAuthScheme;
  /** Human readable auth recipe shown in the admin panel. */
  authLabel: string;
  wireFormat: AiWireFormat;
  /** Default API base URL (empty when the user must supply one). */
  defaultBaseUrl: string;
  requiresBaseUrl: boolean;
  baseUrlHint: string;
  browserCors: 'ok' | 'proxy_recommended';
  /** Newer reasoning models reject custom temperature; only send it where safe. */
  supportsTemperature: boolean;
  /** Server-side secret name used by the ai-chat-triage Edge Function. */
  edgeProviderValue: string;
};

function meta(
  m: Omit<AiProviderMeta, 'modelSuggestions'>,
): AiProviderMeta {
  return { ...m, modelSuggestions: m.models.map((x) => x.id) };
}

export const AI_PROVIDER_ORDER: readonly AiProviderId[] = [
  'openai',
  'anthropic',
  'gemini',
  'xai',
  'deepseek',
  'mistral',
  'qwen',
  'moonshot',
  'zai',
  'azure_openai',
  'openrouter',
  'custom_openai',
];

export const AI_PROVIDER_META: Record<AiProviderId, AiProviderMeta> = {
  openai: meta({
    label: 'OpenAI (GPT-6)',
    vendor: 'OpenAI',
    group: 'frontier',
    defaultModel: 'gpt-6.2-sol',
    models: [
      { id: 'gpt-6.3-astra', label: 'GPT-6.3 Astra · amiral gemisi', tier: 'flagship' },
      { id: 'gpt-6.2-sol', label: 'GPT-6.2 Sol · dengeli', tier: 'balanced' },
      { id: 'gpt-6.1-terra', label: 'GPT-6.1 Terra · hızlı', tier: 'fast' },
      { id: 'gpt-6-luna', label: 'GPT-6 Luna · ekonomik', tier: 'fast' },
    ],
    keyPlaceholder: 'sk-proj-...',
    keyUrl: 'https://platform.openai.com/api-keys',
    docsHint: 'platform.openai.com → API keys. Proje anahtarı (sk-proj-) önerilir.',
    authScheme: 'bearer',
    authLabel: 'Authorization: Bearer <API anahtarı>',
    wireFormat: 'openai_chat',
    defaultBaseUrl: 'https://api.openai.com/v1',
    requiresBaseUrl: false,
    baseUrlHint: 'Varsayılan: https://api.openai.com/v1 (veri yerleşimi için bölgesel uç nokta girilebilir).',
    browserCors: 'ok',
    supportsTemperature: false,
    edgeProviderValue: 'openai',
  }),
  anthropic: meta({
    label: 'Anthropic (Claude 5.5)',
    vendor: 'Anthropic',
    group: 'frontier',
    defaultModel: 'claude-sonnet-5-5',
    models: [
      { id: 'claude-fable-5-2', label: 'Claude Fable 5.2 · en derin akıl yürütme', tier: 'flagship' },
      { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 · amiral gemisi', tier: 'flagship' },
      { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 · dengeli', tier: 'balanced' },
      { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 · hızlı', tier: 'fast' },
    ],
    keyPlaceholder: 'sk-ant-api03-...',
    keyUrl: 'https://platform.claude.com/settings/keys',
    docsHint: 'Claude Console → API Keys. Tarayıcıdan doğrudan erişim başlığı otomatik eklenir.',
    authScheme: 'x_api_key',
    authLabel: 'x-api-key: <API anahtarı> + anthropic-version: 2023-06-01',
    wireFormat: 'anthropic_messages',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    requiresBaseUrl: false,
    baseUrlHint: 'Varsayılan: https://api.anthropic.com/v1',
    browserCors: 'ok',
    supportsTemperature: false,
    edgeProviderValue: 'anthropic',
  }),
  gemini: meta({
    label: 'Google Gemini 4 (AI Studio)',
    vendor: 'Google',
    group: 'frontier',
    defaultModel: 'gemini-4-hydrogen',
    models: [
      { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon · en güçlü akıl yürütme', tier: 'flagship' },
      { id: 'gemini-4-neon', label: 'Gemini 4 Neon · gelişmiş', tier: 'flagship' },
      { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen · hızlı ve dengeli', tier: 'balanced' },
      { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash · önceki nesil', tier: 'fast' },
      { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite · en ekonomik', tier: 'fast' },
    ],
    keyPlaceholder: 'AIzaSy...',
    keyUrl: 'https://aistudio.google.com/apikey',
    docsHint: 'aistudio.google.com → Get API key. Ücretsiz katman mevcuttur.',
    authScheme: 'goog_api_key',
    authLabel: 'x-goog-api-key: <API anahtarı>',
    wireFormat: 'gemini_generate',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    requiresBaseUrl: false,
    baseUrlHint: 'Varsayılan: https://generativelanguage.googleapis.com/v1beta',
    browserCors: 'ok',
    supportsTemperature: true,
    edgeProviderValue: 'gemini',
  }),
  xai: meta({
    label: 'xAI (Grok 4.7)',
    vendor: 'xAI',
    group: 'frontier',
    defaultModel: 'grok-4.7',
    models: [{ id: 'grok-4.7', label: 'Grok 4.7 · amiral gemisi', tier: 'flagship' }],
    keyPlaceholder: 'xai-...',
    keyUrl: 'https://console.x.ai',
    docsHint: 'console.x.ai → API Keys. OpenAI uyumlu uç nokta.',
    authScheme: 'bearer',
    authLabel: 'Authorization: Bearer <API anahtarı>',
    wireFormat: 'openai_chat',
    defaultBaseUrl: 'https://api.x.ai/v1',
    requiresBaseUrl: false,
    baseUrlHint: 'Varsayılan: https://api.x.ai/v1 (ABD bölgesi: https://us.api.x.ai/v1).',
    browserCors: 'ok',
    supportsTemperature: true,
    edgeProviderValue: 'xai',
  }),
  deepseek: meta({
    label: 'DeepSeek (V4.1)',
    vendor: 'DeepSeek',
    group: 'frontier',
    defaultModel: 'deepseek-flash',
    models: [
      { id: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro · amiral gemisi', tier: 'flagship' },
      { id: 'deepseek-flash', label: 'DeepSeek V4.1 Flash (1214) · hızlı', tier: 'fast' },
    ],
    keyPlaceholder: 'sk-...',
    keyUrl: 'https://platform.deepseek.com/api_keys',
    docsHint: 'platform.deepseek.com → API Keys. Ön ödemeli bakiye gerekir.',
    authScheme: 'bearer',
    authLabel: 'Authorization: Bearer <API anahtarı>',
    wireFormat: 'openai_chat',
    defaultBaseUrl: 'https://api.deepseek.com',
    requiresBaseUrl: false,
    baseUrlHint: 'Varsayılan: https://api.deepseek.com',
    browserCors: 'proxy_recommended',
    supportsTemperature: true,
    edgeProviderValue: 'deepseek',
  }),
  mistral: meta({
    label: 'Mistral AI (Large 4)',
    vendor: 'Mistral AI',
    group: 'frontier',
    defaultModel: 'mistral-large-4-0',
    models: [
      { id: 'mistral-large-4-0', label: 'Mistral Large 4 · amiral gemisi', tier: 'flagship' },
      { id: 'mistral-large-latest', label: 'Mistral Large (latest takma adı)', tier: 'flagship' },
      { id: 'mistral-small-latest', label: 'Mistral Small 4 · hızlı', tier: 'fast' },
    ],
    keyPlaceholder: 'Mistral API anahtarı',
    keyUrl: 'https://console.mistral.ai/api-keys',
    docsHint: 'console.mistral.ai → API Keys. AB (Fransa) veri merkezi.',
    authScheme: 'bearer',
    authLabel: 'Authorization: Bearer <API anahtarı>',
    wireFormat: 'openai_chat',
    defaultBaseUrl: 'https://api.mistral.ai/v1',
    requiresBaseUrl: false,
    baseUrlHint: 'Varsayılan: https://api.mistral.ai/v1',
    browserCors: 'proxy_recommended',
    supportsTemperature: true,
    edgeProviderValue: 'mistral',
  }),
  qwen: meta({
    label: 'Alibaba Qwen 4 (Model Studio)',
    vendor: 'Alibaba Cloud',
    group: 'frontier',
    defaultModel: 'qwen4-max',
    models: [
      { id: 'qwen4-max', label: 'Qwen4-Max · amiral gemisi', tier: 'flagship' },
      { id: 'qwen3.8-max', label: 'Qwen3.8-Max · önceki nesil', tier: 'balanced' },
      { id: 'qwen4-35b-a3b', label: 'Qwen4-35B-A3B · açık ağırlık, hızlı', tier: 'fast' },
    ],
    keyPlaceholder: 'sk-...',
    keyUrl: 'https://modelstudio.alibabacloud.com/',
    docsHint: 'Model Studio → API Key. Bölgeye göre Base URL değişir (Frankfurt/Singapur/Virginia).',
    authScheme: 'bearer',
    authLabel: 'Authorization: Bearer <DashScope API anahtarı>',
    wireFormat: 'openai_chat',
    defaultBaseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
    requiresBaseUrl: false,
    baseUrlHint: 'Varsayılan Singapur. Çalışma alanı (workspace) alan adınız varsa onu girin: https://<alan-adı>/compatible-mode/v1',
    browserCors: 'proxy_recommended',
    supportsTemperature: true,
    edgeProviderValue: 'qwen',
  }),
  moonshot: meta({
    label: 'Moonshot Kimi (K3.1 Pro)',
    vendor: 'Moonshot AI',
    group: 'frontier',
    defaultModel: 'kimi-k3.1-pro',
    models: [
      { id: 'kimi-k3.1-pro', label: 'Kimi K3.1 Pro · amiral gemisi', tier: 'flagship' },
      { id: 'kimi-k3.1-pro-highspeed', label: 'Kimi K3.1 Pro Highspeed · 2-3× hızlı', tier: 'balanced' },
      { id: 'kimi-k3', label: 'Kimi K3 · önceki nesil', tier: 'balanced' },
    ],
    keyPlaceholder: 'sk-...',
    keyUrl: 'https://platform.kimi.ai/console/api-keys',
    docsHint: 'platform.kimi.ai → API Keys. 1M token bağlam penceresi.',
    authScheme: 'bearer',
    authLabel: 'Authorization: Bearer <API anahtarı>',
    wireFormat: 'openai_chat',
    defaultBaseUrl: 'https://api.moonshot.ai/v1',
    requiresBaseUrl: false,
    baseUrlHint: 'Varsayılan: https://api.moonshot.ai/v1',
    browserCors: 'proxy_recommended',
    supportsTemperature: true,
    edgeProviderValue: 'moonshot',
  }),
  zai: meta({
    label: 'Z.ai GLM (GLM-5.4)',
    vendor: 'Z.ai (Zhipu)',
    group: 'frontier',
    defaultModel: 'glm-5.4',
    models: [
      { id: 'glm-5.4', label: 'GLM-5.4 · amiral gemisi (görsel destekli)', tier: 'flagship' },
      { id: 'glm-5.3', label: 'GLM-5.3 · dengeli', tier: 'balanced' },
      { id: 'glm-5.3-flash', label: 'GLM-5.3 Flash · hızlı', tier: 'fast' },
    ],
    keyPlaceholder: 'Z.ai API anahtarı',
    keyUrl: 'https://z.ai/manage-apikey/apikey-list',
    docsHint: 'z.ai → API Keys. OpenAI uyumlu uç nokta.',
    authScheme: 'bearer',
    authLabel: 'Authorization: Bearer <API anahtarı>',
    wireFormat: 'openai_chat',
    defaultBaseUrl: 'https://api.z.ai/api/paas/v4',
    requiresBaseUrl: false,
    baseUrlHint: 'Varsayılan: https://api.z.ai/api/paas/v4',
    browserCors: 'proxy_recommended',
    supportsTemperature: true,
    edgeProviderValue: 'zai',
  }),
  azure_openai: meta({
    label: 'Microsoft Azure OpenAI / Foundry',
    vendor: 'Microsoft',
    group: 'frontier',
    defaultModel: 'gpt-6.2-sol',
    models: [
      { id: 'gpt-6.3-astra', label: 'GPT-6.3 Astra (dağıtım adı)', tier: 'flagship' },
      { id: 'gpt-6.2-sol', label: 'GPT-6.2 Sol (dağıtım adı)', tier: 'balanced' },
      { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (Foundry)', tier: 'flagship' },
    ],
    keyPlaceholder: 'Azure kaynak anahtarı (KEY 1)',
    keyUrl: 'https://ai.azure.com/',
    docsHint: 'Kurumsal Azure aboneliği. Model alanına DAĞITIM (deployment) adını yazın.',
    authScheme: 'azure_api_key',
    authLabel: 'api-key: <Azure kaynak anahtarı>',
    wireFormat: 'openai_chat',
    defaultBaseUrl: '',
    requiresBaseUrl: true,
    baseUrlHint: 'Örn: https://<kaynak-adı>.openai.azure.com/openai/v1',
    browserCors: 'proxy_recommended',
    supportsTemperature: false,
    edgeProviderValue: 'azure_openai',
  }),
  openrouter: meta({
    label: 'OpenRouter (Tek Anahtarla Tüm Modeller)',
    vendor: 'OpenRouter',
    group: 'gateway',
    defaultModel: 'anthropic/claude-sonnet-5-5',
    models: [
      { id: 'openai/gpt-6.3-astra', label: 'OpenAI GPT-6.3 Astra', tier: 'flagship' },
      { id: 'anthropic/claude-sonnet-5-5', label: 'Claude Sonnet 5.5', tier: 'balanced' },
      { id: 'google/gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', tier: 'balanced' },
      { id: 'deepseek/deepseek-v4.1-flash-1214', label: 'DeepSeek V4.1 Flash', tier: 'fast' },
      { id: 'moonshotai/kimi-k3.1-pro', label: 'Kimi K3.1 Pro', tier: 'flagship' },
      { id: 'z-ai/glm-5.4', label: 'GLM-5.4', tier: 'flagship' },
    ],
    keyPlaceholder: 'sk-or-v1-...',
    keyUrl: 'https://openrouter.ai/keys',
    docsHint: 'Tek anahtarla OpenAI, Claude, Gemini, DeepSeek, Kimi, GLM modellerine erişim.',
    authScheme: 'bearer',
    authLabel: 'Authorization: Bearer <API anahtarı>',
    wireFormat: 'openai_chat',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    requiresBaseUrl: false,
    baseUrlHint: 'Varsayılan: https://openrouter.ai/api/v1',
    browserCors: 'ok',
    supportsTemperature: true,
    edgeProviderValue: 'openrouter',
  }),
  custom_openai: meta({
    label: 'Özel OpenAI-Uyumlu Uç Nokta',
    vendor: 'Özel',
    group: 'gateway',
    defaultModel: 'gpt-6.2-sol',
    models: [
      { id: 'gpt-6.2-sol', label: 'gpt-6.2-sol', tier: 'balanced' },
      { id: 'qwen4-35b-a3b', label: 'qwen4-35b-a3b (yerel vLLM)', tier: 'fast' },
    ],
    keyPlaceholder: 'Bearer anahtarı (opsiyonel)',
    keyUrl: '',
    docsHint: 'Kurumsal LLM gateway, LiteLLM, vLLM, Ollama veya yerel proxy uç noktası.',
    authScheme: 'optional_bearer',
    authLabel: 'Authorization: Bearer <anahtar> (opsiyonel)',
    wireFormat: 'openai_chat',
    defaultBaseUrl: '',
    requiresBaseUrl: true,
    baseUrlHint: 'Örn: https://llm-gateway.ornek.com/v1',
    browserCors: 'ok',
    supportsTemperature: true,
    edgeProviderValue: 'custom_openai',
  }),
};

export function isAiProviderId(value: unknown): value is AiProviderId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(AI_PROVIDER_META, value)
  );
}

export function resolveAiBaseUrl(provider: AiProviderId, override: string): string {
  const clean = override.trim().replace(/\/+$/, '');
  return clean || AI_PROVIDER_META[provider].defaultBaseUrl;
}

export function buildAiAuthHeaders(
  provider: AiProviderId,
  apiKey: string,
): Record<string, string> {
  const key = apiKey.trim();
  const m = AI_PROVIDER_META[provider];
  switch (m.authScheme) {
    case 'x_api_key':
      return {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      };
    case 'goog_api_key':
      return { 'x-goog-api-key': key };
    case 'azure_api_key':
      return { 'api-key': key };
    case 'optional_bearer':
      return key ? { Authorization: `Bearer ${key}` } : {};
    default:
      return { Authorization: `Bearer ${key}` };
  }
}

export type AiProviderRequest = {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
};

/**
 * Pure request builder — no network. Used by the browser BYOK client and covered by tests.
 */
export function buildAiProviderRequest(input: {
  provider: AiProviderId;
  model: string;
  apiKey: string;
  baseUrlOverride?: string;
  systemPrompt: string;
  userPrompt: string;
  expectJson?: boolean;
  appOrigin?: string;
}): AiProviderRequest {
  const m = AI_PROVIDER_META[input.provider];
  const model = input.model.trim() || m.defaultModel;
  const base = resolveAiBaseUrl(input.provider, input.baseUrlOverride ?? '');
  if (!base) {
    throw new Error(`${m.label} için Base URL / uç nokta adresi girilmemiş.`);
  }
  if (!input.apiKey.trim() && m.authScheme !== 'optional_bearer') {
    throw new Error(`${m.label} API anahtarı girilmemiş.`);
  }
  const temperature = input.expectJson ? 0.15 : 0.35;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...buildAiAuthHeaders(input.provider, input.apiKey),
  };

  if (m.wireFormat === 'gemini_generate') {
    return {
      url: `${base}/models/${encodeURIComponent(model)}:generateContent`,
      headers,
      body: {
        systemInstruction: { parts: [{ text: input.systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: input.userPrompt }] }],
        generationConfig: {
          temperature,
          ...(input.expectJson ? { responseMimeType: 'application/json' } : {}),
        },
      },
    };
  }

  if (m.wireFormat === 'anthropic_messages') {
    const system = input.expectJson
      ? `${input.systemPrompt}\n\nYanıtı YALNIZCA geçerli JSON olarak ver; açıklama veya kod bloğu ekleme.`
      : input.systemPrompt;
    return {
      url: base.endsWith('/messages') ? base : `${base}/messages`,
      headers,
      body: {
        model,
        max_tokens: 4096,
        system,
        messages: [{ role: 'user', content: input.userPrompt }],
      },
    };
  }

  if (input.provider === 'openrouter') {
    headers['HTTP-Referer'] = input.appOrigin || 'https://localhost';
    headers['X-Title'] = 'Santiye Proje Yonetim';
  }
  return {
    url: base.endsWith('/chat/completions') ? base : `${base}/chat/completions`,
    headers,
    body: {
      model,
      ...(m.supportsTemperature ? { temperature } : {}),
      ...(input.expectJson ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: input.systemPrompt },
        { role: 'user', content: input.userPrompt },
      ],
    },
  };
}

/** Extracts assistant text from any supported wire format response. */
export function extractAiProviderText(
  provider: AiProviderId,
  json: unknown,
): string {
  const data = (json ?? {}) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    content?: Array<{ type?: string; text?: string }>;
    choices?: Array<{ message?: { content?: string } }>;
  };
  const format = AI_PROVIDER_META[provider].wireFormat;
  if (format === 'gemini_generate') {
    return (
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('')
        .trim() ?? ''
    );
  }
  if (format === 'anthropic_messages') {
    return (
      data.content
        ?.filter((b) => b.type === 'text')
        .map((b) => b.text ?? '')
        .join('')
        .trim() ?? ''
    );
  }
  return String(data.choices?.[0]?.message?.content ?? '').trim();
}

export function extractAiProviderError(json: unknown, status: number): string {
  const data = (json ?? {}) as {
    error?: { message?: string } | string;
    message?: string;
  };
  if (typeof data.error === 'string') return data.error;
  return data.error?.message || data.message || `AI API hatası (HTTP ${status})`;
}
