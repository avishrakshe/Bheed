'use client';

import Lenis from 'lenis';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { APK_URL } from '@/lib/links';
import { useTrackView } from '@/lib/track';
import { DownloadSection } from './sections/DownloadSection';
import { Facts } from './sections/Facts';
import { Features } from './sections/Features';
import { Finale } from './sections/Finale';
import { Fly } from './sections/Fly';
import { Loader } from './sections/Loader';
import { PlanPreview } from './sections/PlanPreview';
import { Planner } from './sections/Planner';
import { Postcards } from './sections/Postcards';
import { RideApps } from './sections/RideApps';
import { Route } from './sections/Route';
import { Stack } from './sections/Stack';
import styles from './site.module.css';

/** Inertia scrolling, like a native app. Off when the visitor asks for less motion. */
function useSmoothScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ lerp: 0.1 });
    let frame = requestAnimationFrame(function raf(time) {
      lenis.raf(time);
      frame = requestAnimationFrame(raf);
    });
    return () => {
      cancelAnimationFrame(frame);
      lenis.destroy();
    };
  }, []);
}

function Nav() {
  return (
    <header className={styles.nav}>
      <Link href="/" className={styles.brand} aria-label="Bheed, home">
        {/* eslint-disable-next-line @next/next/no-img-element -- the app icon, a local SVG */}
        <img className={styles.brandMark} src="/icons/icon.svg" alt="" width={38} height={38} />
        Bheed
      </Link>
      <nav className={styles.navLinks} aria-label="Sections">
        <a href="#places">Places</a>
        <a href="#how">How it works</a>
        <a href="#try">Try it</a>
        <a href="#rides">Rides</a>
        <a href={APK_URL} className={styles.navCta} download>
          Download Bheed <span aria-hidden="true">↓</span>
        </a>
      </nav>
    </header>
  );
}

export function Site() {
  const [ready, setReady] = useState(false);
  useSmoothScroll();
  useTrackView('home');

  return (
    <div className={styles.site}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      {!ready ? <Loader onDone={() => setReady(true)} /> : null}
      <Nav />
      <main id="main">
        <Fly />
        <PlanPreview />
        <Stack />
        <Route />
        <Features />
        <Postcards />
        <Planner />
        <RideApps />
        <Facts />
        <DownloadSection />
        <Finale />
      </main>
    </div>
  );
}
