import { APK_URL, REPO_URL } from '@/lib/links';
import styles from './story.module.css';

const DEMO_URL = process.env.NEXT_PUBLIC_DEMO_URL ?? '';

export function Footer() {
  return (
    <footer className={styles.footer}>
      <p className={styles.footerMark}>
        <span className="deva">भीड़</span> Bheed
      </p>
      <nav aria-label="Project links" className={styles.footerLinks}>
        <a href={REPO_URL}>Source on GitHub</a>
        {DEMO_URL ? <a href={DEMO_URL}>Watch the 3-minute demo</a> : null}
        <a href="/app/">Open the app</a>
        <a href={APK_URL} download>
          Download the Android app (APK)
        </a>
      </nav>
      <p className={styles.footerNote}>
        Made in Mumbai by the Bheed team. No logins, no personal data; everything a device sends
        expires within 72 hours. Crowd levels start from seeded baselines and get better with every
        rider report.
      </p>
    </footer>
  );
}
