import type { Metadata, Viewport } from 'next';
import { BheedApp } from '@/components/app/BheedApp';

export const metadata: Metadata = {
  title: 'Explore Gujarat · Bheed',
  description:
    'Gujarat’s heritage, temples and hidden gems with big photos, and how crowded each will be before you go.',
};

export const viewport: Viewport = {
  themeColor: '#ffffff',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function AppPage() {
  return <BheedApp />;
}
