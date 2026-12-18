import type { Metadata } from 'next';
import { IBM_Plex_Sans, JetBrains_Mono } from 'next/font/google';
import type { ReactNode } from 'react';
import { ZumpoTracking } from '@zumpo/tracking/next';
import './globals.css';

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-ibm-plex-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Next.js First-Party CAPI Workbench -- Zumpo',
  description:
    'First-party /zt proxy and deterministic browser + server conversion deduplication for Meta CAPI, Google Ads, and TikTok Events API.',
};

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  const siteKey = process.env.NEXT_PUBLIC_ZUMPO_SITE_KEY ?? '';

  return (
    <html lang="en" className={`${ibmPlexSans.variable} ${jetbrainsMono.variable} dark`}>
      <body className="min-h-screen bg-[#070b0e] font-sans text-slate-100 antialiased selection:bg-emerald-400 selection:text-slate-950">
        {children}
        {siteKey ? <ZumpoTracking siteKey={siteKey} proxyPath="/zt" /> : null}
      </body>
    </html>
  );
}
