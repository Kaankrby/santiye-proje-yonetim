export type WhiteLabelEnvInput = {
  VITE_APP_NAME?: string;
  VITE_APP_SHORT_NAME?: string;
  VITE_PROJECT_NAME?: string;
};

export type WhiteLabelMetadata = {
  appName: string;
  appShortName: string;
  description: string;
  ogDescription: string;
  manifestName: string;
  manifestDescription: string;
};

const DEFAULT_APP_NAME = 'Şantiye Proje Yönetim Merkezi';
const DEFAULT_APP_SHORT_NAME = 'Şantiye Saha';
const DEFAULT_DESCRIPTION =
  'Şantiye iş planı, Gantt, mahal teslim kartları, dijital saha Kanban ve teknik teyit yönetim merkezi.';
const DEFAULT_OG_DESCRIPTION =
  'Şantiye iş planı, mahal teslim kartları, dijital saha Kanban ve saha takip portalı.';
const DEFAULT_MANIFEST_NAME = 'Şantiye Proje Yönetim & Saha Portalı';
const DEFAULT_MANIFEST_DESCRIPTION =
  'Şantiye iş planı, mahal QA/QC kontrol kartları, 4 disiplin onayı, dijital Kanban ve tedarik takip portalı.';

export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function resolveWhiteLabelMetadata(
  env: WhiteLabelEnvInput,
): WhiteLabelMetadata {
  const customAppName = env.VITE_APP_NAME?.trim() ?? '';
  const customShortName = env.VITE_APP_SHORT_NAME?.trim() ?? '';
  const customProjectName = env.VITE_PROJECT_NAME?.trim() ?? '';

  const isCustomAppName = Boolean(
    customAppName && customAppName !== DEFAULT_APP_NAME,
  );
  const appName = customAppName || DEFAULT_APP_NAME;
  const appShortName = customShortName || DEFAULT_APP_SHORT_NAME;

  const subject = isCustomAppName
    ? appName
    : customProjectName &&
        customProjectName !== 'Örnek Şantiye — Ticari Tesis Projesi'
      ? customProjectName
      : '';

  if (!subject) {
    return {
      appName,
      appShortName,
      description: DEFAULT_DESCRIPTION,
      ogDescription: DEFAULT_OG_DESCRIPTION,
      manifestName: isCustomAppName ? appName : DEFAULT_MANIFEST_NAME,
      manifestDescription: DEFAULT_MANIFEST_DESCRIPTION,
    };
  }

  return {
    appName,
    appShortName,
    description: `${subject} — iş planı, Gantt, mahal teslim kartları, dijital saha Kanban ve teknik teyit yönetim merkezi.`,
    ogDescription: `${subject} — iş planı, mahal teslim kartları, dijital saha Kanban ve saha takip portalı.`,
    manifestName: appName,
    manifestDescription: `${subject} — iş planı, mahal QA/QC kontrol kartları, 4 disiplin onayı, dijital Kanban ve tedarik takip portalı.`,
  };
}

export function applyWhiteLabelToHtml(
  html: string,
  meta: WhiteLabelMetadata,
): string {
  const escapedTitle = escapeHtmlAttr(meta.appName);
  const escapedShortName = escapeHtmlAttr(meta.appShortName);
  const escapedDescription = escapeHtmlAttr(meta.description);
  const escapedOgDescription = escapeHtmlAttr(meta.ogDescription);

  return html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapedTitle}</title>`)
    .replace(
      /(<meta\s+name="description"\s+content=")[^"]*(")/i,
      `$1${escapedDescription}$2`,
    )
    .replace(
      /(<meta\s+property="og:title"\s+content=")[^"]*(")/i,
      `$1${escapedTitle}$2`,
    )
    .replace(
      /(<meta\s+property="og:description"\s+content=")[^"]*(")/i,
      `$1${escapedOgDescription}$2`,
    )
    .replace(
      /(<meta\s+name="apple-mobile-web-app-title"\s+content=")[^"]*(")/i,
      `$1${escapedShortName}$2`,
    );
}

export function applyWhiteLabelToManifestJson(
  manifestJson: string,
  meta: WhiteLabelMetadata,
): string {
  const parsed = JSON.parse(manifestJson) as Record<string, unknown>;
  const updated = {
    ...parsed,
    name: meta.manifestName,
    short_name: meta.appShortName,
    description: meta.manifestDescription,
  };
  return `${JSON.stringify(updated, null, 2)}\n`;
}
