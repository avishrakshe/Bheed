import { MobileHome } from '@/components/app/MobileHome';
import { Story } from '@/components/story/Story';

export default function Home() {
  // The Android app opens straight into the planner; the scroll story stays on the website.
  return process.env.NEXT_PUBLIC_BHEED_TARGET === 'mobile' ? <MobileHome /> : <Story />;
}
