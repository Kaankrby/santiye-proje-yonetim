import type { Metadata, Viewport } from 'next';
import './globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#18352e',
};

export const metadata: Metadata = {
  title: 'Şantiye Proje Yönetim Merkezi',
  description:
    'Şantiye iş planı, Gantt, mahal QA/QC devir-teslim kartları, dijital saha Kanban ve tedarik takibi tek çalışma alanında.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/favicon.svg',
  },
  openGraph: {
    type: 'website',
    locale: 'tr_TR',
    title: 'Şantiye Proje Yönetim Merkezi',
    description:
      'Şantiye iş planı, mahal teslim kartları, dijital saha Kanban ve teknik koordinasyon portalı.',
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
