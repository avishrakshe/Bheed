import Link from 'next/link';
import { SplitFlap } from '@/components/ui/SplitFlap';
import { APK_URL, DEMO_URL } from '@/lib/links';
import styles from '../story.module.css';

export function Hero() {
  return (
    <section
      className={`${styles.chapter} ${styles.hero}`}
      data-scene="street"
      aria-labelledby="hero-title"
    >
      <div className={styles.heroText}>
        <p className={styles.wordmark}>
          <span className="deva">भीड़</span>
          <span className={styles.slash}>/</span>
          <span>Bheed</span>
        </p>
        <h1 id="hero-title" className={styles.heroTitle}>
          Everyone had the <em className="accent">same idea.</em>
        </h1>
        <p className={styles.lede}>
          Be the one who didn’t. Bheed tells you how crowded your train, your bus, your road and the
          place you’re going will be, then gives <em className="accent">you</em> a time to leave
          that keeps the crowd spread out.
        </p>
        <div className={styles.ctaRow}>
          <Link href="/app/" className="btn btn-red">
            Plan a trip
          </Link>
          <a href={APK_URL} className="btn" download>
            ⬇ Android app
          </a>
          <a href="#rush" className="btn">
            See the story ↓
          </a>
        </div>
        <p className={styles.apkNote}>
          Free APK for Android 7+ · no login · 5 MB ·{' '}
          <a href={DEMO_URL} className={styles.demoLink}>
            ▶ Watch the 3-min demo
          </a>
        </p>
      </div>
      <div className={styles.boardCard}>
        <p className={styles.boardLabel}>Western Express Highway · Andheri</p>
        <SplitFlap text="5:30 PM" size="lg" />
      </div>
    </section>
  );
}
