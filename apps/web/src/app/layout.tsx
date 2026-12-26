import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { fontVariables } from './fonts';
import './globals.css';

export const metadata: Metadata = {
  title: 'Bheed: everyone had the same idea',
  description:
    'Bheed tells you how crowded your destination, train, bus and road will be, and gives you a personal suggestion that keeps the crowd spread out.',
  applicationName: 'Bheed',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icons/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/icons/apple-touch-icon.png',
  },
  appleWebApp: { capable: true, title: 'Bheed', statusBarStyle: 'default' },
  openGraph: {
    title: 'Bheed: everyone had the same idea',
    description:
      'Be the one who didn’t. Crowd-aware trips across Gujarat and Maharashtra, with advice that stays true.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#12100e',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body>{children}</body>
    </html>
  );
}
