import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-serif/400.css';
import '@fontsource/ibm-plex-serif/400-italic.css';
import '@fontsource/ibm-plex-serif/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'ResearchAtlas', template: '%s | ResearchAtlas' },
  description: 'A research operating system for academic research groups. Early development build with synthetic demo data.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // 'light' or 'dark' when the user chose one; otherwise follow the system.
  const stored = (await cookies()).get('ra_theme')?.value;
  const theme = stored === 'light' || stored === 'dark' ? stored : undefined;
  return (
    <html lang="en" data-theme={theme}>
      <body>{children}</body>
    </html>
  );
}
