import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ZumpoTracking } from '@zumpo/tracking/next';

export const metadata: Metadata = {
  title: 'Next.js First-Party CAPI Starter - Zumpo',
  description:
    'First-party /zt proxy and deterministic browser + server conversion deduplication for Meta, Google Ads, and TikTok.',
};

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  const siteKey = process.env.NEXT_PUBLIC_ZUMPO_SITE_KEY ?? '';

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
          backgroundColor: '#09090b',
          color: '#fafafa',
        }}
      >
        {children}
        {siteKey ? <ZumpoTracking siteKey={siteKey} proxyPath="/zt" /> : null}
      </body>
    </html>
  );
}
