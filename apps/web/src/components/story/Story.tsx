'use client';

import Lenis from 'lenis';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AntiHerd } from './chapters/AntiHerd';
import { Bharat } from './chapters/Bharat';
import { BuiltOn } from './chapters/BuiltOn';
import { Gap } from './chapters/Gap';
import { Hero } from './chapters/Hero';
import { HowItWorks } from './chapters/HowItWorks';
import { Paradox } from './chapters/Paradox';
import { RushHour } from './chapters/RushHour';
import { Storyline } from './chapters/Storyline';
import { TryIt } from './chapters/TryIt';
import { Footer } from './Footer';
import { gsap, ScrollTrigger, useLite, useReducedMotion } from './motion';
import { storyState } from './storyState';
import { StreetPoster } from './StreetPoster';
import styles from './story.module.css';

const Diorama = dynamic(() => import('@/components/three/Diorama'), {
  ssr: false,
  loading: () => <StreetPoster />,
});

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Smooth scroll driven by GSAP's ticker so ScrollTrigger and Lenis agree on every frame. */
function useSmoothScroll(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const lenis = new Lenis({ lerp: 0.12 });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [enabled]);
}

/** Render the 3D loop only while a chapter that shows it is on screen. */
function useSceneVisibility(): boolean {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const sections = [...document.querySelectorAll<HTMLElement>('[data-scene]')];
    const onScreen = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) onScreen.add(entry.target);
        else onScreen.delete(entry.target);
      }
      setVisible(onScreen.size > 0);
    });
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);
  return visible;
}

export function Story() {
  const reduced = useReducedMotion();
  const lite = useLite();
  const visible = useSceneVisibility();
  const [webgl, setWebgl] = useState(false);
  const animate = !reduced;

  useSmoothScroll(animate);

  // Mount the 3D canvas only after first paint and when the browser is idle.
  useEffect(() => {
    const start = () => setWebgl(hasWebGL());
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(start, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(start, 300);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (reduced) {
      storyState.rush = 0.65;
      storyState.scene = 'street';
    }
  }, [reduced]);

  return (
    <div className={styles.story}>
      <a href="#story" className="skip-link">
        Skip to the story
      </a>
      <div className={`${styles.stage} ${visible ? '' : styles.stageHidden}`} aria-hidden="true">
        {webgl ? (
          <Diorama active={visible && animate} lite={lite} still={reduced} />
        ) : (
          <StreetPoster />
        )}
      </div>
      <header className={styles.topbar}>
        <Link href="/" className={styles.topMark} aria-label="Bheed">
          <span className="deva">भीड़</span>
        </Link>
        <Link href="/app/" className="btn btn-yellow">
          Plan a trip
        </Link>
      </header>
      <main id="story" className={styles.chapters}>
        <Hero />
        <Storyline />
        <RushHour animate={animate} />
        <Paradox animate={animate} />
        <Gap animate={animate} />
        <HowItWorks animate={animate} />
        <AntiHerd animate={animate} />
        <TryIt />
        <Bharat animate={animate} />
        <BuiltOn animate={animate} />
      </main>
      <Footer />
    </div>
  );
}
