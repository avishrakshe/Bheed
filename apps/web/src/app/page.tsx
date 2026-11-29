import { BheedApp } from '@/components/app/BheedApp';
import { Story } from '@/components/story/Story';

export default function Home() {
  // The Android app opens straight into the planner. It must render here rather than redirect to
  // /app/: Capacitor serves the root index.html for every extension-less path.
  return process.env.NEXT_PUBLIC_BHEED_TARGET === 'mobile' ? <BheedApp /> : <Story />;
}
