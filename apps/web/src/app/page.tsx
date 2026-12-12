import { BheedApp } from '@/components/app/BheedApp';
import { Site } from '@/components/site/Site';

export default function Home() {
  // The Android app opens straight into the planner. It must render here rather than redirect to
  // /app/: Capacitor serves the root index.html for every extension-less path.
  return process.env.NEXT_PUBLIC_BHEED_TARGET === 'mobile' ? <BheedApp /> : <Site />;
}
