import type { Metadata } from 'next';
import { BheedApp } from '@/components/app/BheedApp';

export const metadata: Metadata = {
  title: 'Plan a trip · Bheed',
  description:
    'Crowd on arrival, every way to get there, and a personal suggestion that keeps the crowd spread out.',
};

export default function AppPage() {
  return <BheedApp />;
}
