'use client';

/* eslint-disable @next/next/no-img-element -- remote Wikimedia photos in a static export */
import { motion, useScroll, useTransform } from 'framer-motion';
import Link from 'next/link';
import { useRef } from 'react';
import { APK_URL, DEMO_URL, REPO_URL } from '@/lib/links';
import { CREDITS, PHOTOS, sized } from '../photos';
import styles from '../site.module.css';

/** The last call to action, then the footer over a dusk photo of the Western Ghats. */
export function Finale() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] });
  const photoY = useTransform(scrollYProgress, [0, 1], ['-18%', '0%']);
  const titleY = useTransform(scrollYProgress, [0.2, 1], [80, 0]);

  return (
    <>
      <section className={`${styles.section} ${styles.dark} ${styles.cta}`} aria-labelledby="cta-title">
        <motion.h2
          id="cta-title"
          className={styles.ctaTitle}
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        >
          Go before the crowd.
        </motion.h2>
        <p className={styles.ctaLede}>
          Pick a place, tell Bheed when you’re free, and get the hour that still has room. Free, on the
          web and on Android.
        </p>
        <div className={styles.ctaButtons}>
          <Link href="/app/" className={`${styles.btn} ${styles.btnRed}`}>
            Open Bheed
          </Link>
          <a href={APK_URL} className={`${styles.btn} ${styles.btnGhost}`} download>
            Get the Android app
          </a>
        </div>
      </section>

      <footer ref={ref} className={styles.footer}>
        <motion.img
          className={styles.footerPhoto}
          src={sized(PHOTOS.ghats.src, 1920)}
          alt=""
          style={{ y: photoY }}
          loading="lazy"
        />
        <div className={styles.footerShade} aria-hidden="true" />
        <div className={styles.footerInner}>
          <motion.p className={styles.footerTitle} style={{ y: titleY }}>
            See you on the quiet side.
          </motion.p>
          <div className={styles.footerButtons}>
            <Link href="/app/" className={`${styles.btn} ${styles.btnRed}`}>
              Plan a trip <span aria-hidden="true">→</span>
            </Link>
            <a href={DEMO_URL} className={`${styles.btn} ${styles.btnGlass}`}>
              Watch the demo
            </a>
          </div>
          <div className={styles.footerBar}>
            <nav aria-label="Footer">
              <Link href="/app/">Open the app</Link>
              <a href={APK_URL} download>
                Android app
              </a>
              <a href={REPO_URL}>Source on GitHub</a>
              <a href={DEMO_URL}>Demo video</a>
            </nav>
            <details className={styles.credits}>
              <summary>Photo credits</summary>
              <ul>
                {CREDITS.map((c) => (
                  <li key={c.page}>
                    <a href={c.page}>{c.alt}</a>, {c.author}, {c.license}
                  </li>
                ))}
              </ul>
            </details>
            <span>© 2026 Bheed. No logins, no personal data.</span>
          </div>
        </div>
      </footer>
    </>
  );
}
