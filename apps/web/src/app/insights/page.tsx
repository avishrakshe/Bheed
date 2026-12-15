import type { Metadata } from 'next';
import { Insights } from '@/components/insights/Insights';

export const metadata: Metadata = {
  title: 'Insights · Bheed',
  description: 'Page views for the Bheed website and Android app.',
  robots: { index: false, follow: false },
};

export default function InsightsPage() {
  return <Insights />;
}
