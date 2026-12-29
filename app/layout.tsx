import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { GoogleTagManager } from '@next/third-parties/google';
import { GtmClickTracker } from '@/components/GtmClickTracker';
import Providers from './providers';

const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID || 'GTM-MSFPSGKZ';

export const metadata: Metadata = {
  title: {
    default: 'Medixa — Premium Medical Scrubs in Pakistan',
    template: '%s | Medixa',
  },
  description:
    'Medixa — premium medical scrub suits for doctors, nurses, and healthcare professionals in Pakistan. Shop male, female, and unisex scrubs with nationwide delivery.',
  // Keep canonical/OpenGraph URLs on whatever origin this deployment serves.
  metadataBase: new URL(process.env.SITE_URL ?? 'https://medixa.pk'),
  icons: {
    icon: [
      { url: '/favicon.ico' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  interactiveWidget: 'resizes-content',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <GoogleTagManager gtmId={GTM_ID} />
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-icon.png" />
        <link rel="shortcut icon" href="/favicon.ico" />
      </head>
      <body data-spy="scroll" data-target="#scroll-menu" data-offset="100">
        <GtmClickTracker />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
