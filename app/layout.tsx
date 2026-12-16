import type { Metadata, Viewport } from 'next';
import { readEnv } from '@/lib/app-config';
import { resolveWhiteLabelMetadata } from '@/lib/white-label-meta';
import './globals.css';

const whiteLabelMeta = resolveWhiteLabelMetadata({
  VITE_APP_NAME: readEnv('VITE_APP_NAME'),
  VITE_APP_SHORT_NAME: readEnv('VITE_APP_SHORT_NAME'),
  VITE_PROJECT_NAME: readEnv('VITE_PROJECT_NAME'),
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#18352e',
};

export const metadata: Metadata = {
  title: whiteLabelMeta.appName,
  description: whiteLabelMeta.description,
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/favicon.svg',
  },
  appleWebApp: {
    capable: true,
    title: whiteLabelMeta.appShortName,
  },
  openGraph: {
    type: 'website',
    locale: 'tr_TR',
    title: whiteLabelMeta.appName,
    description: whiteLabelMeta.ogDescription,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body className="antialiased">{children}</body>
    </html>
  );
}
