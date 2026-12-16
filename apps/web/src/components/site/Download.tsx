'use client';

/* eslint-disable @next/next/no-img-element -- a local SVG QR code in a static export */
import { useEffect, useState } from 'react';
import { APK_URL, DEMO_URL, REPO_URL } from '@/lib/links';
import styles from './download.module.css';

interface Release {
  version: string;
  size: string;
}

const RELEASE_KEY = 'bheed.release';

/**
 * The newest release's version and APK size, from GitHub's releases API: the real source of the
 * file the button downloads. Nothing is shown if the API cannot be reached or the APK link points
 * somewhere else.
 */
function useRelease(): Release | null {
  const [release, setRelease] = useState<Release | null>(null);
  useEffect(() => {
    const repo = /^https:\/\/github\.com\/([^/]+\/[^/]+?)\/?$/.exec(REPO_URL)?.[1];
    if (!repo || !APK_URL.startsWith(`https://github.com/${repo}/releases/`)) return;
    try {
      const saved = sessionStorage.getItem(RELEASE_KEY);
      if (saved) {
        setRelease(JSON.parse(saved) as Release);
        return;
      }
    } catch {
      // Storage blocked: fetch it each time.
    }
    const controller = new AbortController();
    fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      signal: controller.signal,
      headers: { accept: 'application/vnd.github+json' },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { tag_name?: string; assets?: { name: string; size: number }[] } | null) => {
        const apk = data?.assets?.find((a) => a.name === APK_URL.split('/').pop());
        if (!data?.tag_name || !apk) return;
        const next = {
          version: data.tag_name.replace(/^v/, ''),
          size: `${(apk.size / 1_000_000).toFixed(1)} MB`,
        };
        setRelease(next);
        try {
          sessionStorage.setItem(RELEASE_KEY, JSON.stringify(next));
        } catch {
          // Not saved; harmless.
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  return release;
}

function ReleaseLine({ release }: { release: Release | null }) {
  return (
    <p className={styles.meta}>
      <span>Free</span>
      <span>Android 7.0 or newer</span>
      {release ? (
        <span>
          Version {release.version} · {release.size}
        </span>
      ) : null}
    </p>
  );
}

type Device = 'android' | 'ios' | 'desktop';

/** Which kind of device this is, once the page has loaded; null before that or without JS. */
function useDevice(): Device | null {
  const [device, setDevice] = useState<Device | null>(null);
  useEffect(() => {
    const ua = navigator.userAgent;
    // iPadOS reports itself as a Mac, but with a touch screen.
    const ipad = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
    setDevice(
      /android/i.test(ua) ? 'android' : /iPhone|iPad|iPod/.test(ua) || ipad ? 'ios' : 'desktop',
    );
  }, []);
  return device;
}

function DownloadIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor" />
    </svg>
  );
}

/**
 * Everything someone needs to install Bheed, for each device. Until the device is known (and
 * without JavaScript) the Android and computer versions both show, so the plain APK link is
 * always there.
 */
export function DownloadPanel({ headingLevel = 3 }: { headingLevel?: 2 | 3 }) {
  const release = useRelease();
  const device = useDevice();
  const [started, setStarted] = useState(false);
  const H = headingLevel === 2 ? 'h2' : 'h3';

  return (
    <div className={styles.panel} data-device={device ?? undefined}>
      <div className={styles.android} data-for="android">
        <a href={APK_URL} className={styles.primary} download onClick={() => setStarted(true)}>
          <DownloadIcon />
          Download for Android
        </a>
        <ReleaseLine release={release} />
        <p className={styles.status} role="status">
          {started ? 'Your download has started. When it finishes:' : ''}
        </p>
        <H className={styles.stepsTitle}>Install in three steps</H>
        <ol className={styles.steps}>
          <li>
            <b>Open the file.</b> Tap <i>bheed.apk</i> in your notifications or your Downloads
            folder.
          </li>
          <li>
            <b>Allow installs if Android asks.</b> Let your browser install apps, then go back and
            tap Install.
          </li>
          <li>
            <b>Open Bheed.</b> No account or login, it works straight away.
          </li>
        </ol>
        <p className={styles.note}>
          Bheed is not on the Play Store. The app comes from{' '}
          <a href={`${REPO_URL}/releases`}>Bheed’s releases page on GitHub</a>, which is why Android
          asks you to confirm before installing it.
        </p>
      </div>

      <div className={styles.desktop} data-for="desktop">
        <img
          className={styles.qr}
          src="/qr/download.svg"
          alt="QR code that opens this download section on your phone"
          width={176}
          height={176}
        />
        <div className={styles.desktopText}>
          <H className={styles.stepsTitle}>Scan it with your Android phone</H>
          <p>
            Point your phone’s camera at the code. It opens this page on your phone, where one tap
            downloads the app.
          </p>
          <p>
            Or <a href={APK_URL}>download the APK file</a> here and copy it to your phone.
          </p>
          <ReleaseLine release={release} />
        </div>
      </div>

      <div className={styles.ios} data-for="ios" data-hide-unknown>
        <H className={styles.stepsTitle}>Bheed is on Android only for now</H>
        <p>
          There is no iPhone or iPad version. You can still see how it works in the three-minute
          demo.
        </p>
        <a href={DEMO_URL} className={styles.primary}>
          <PlayIcon />
          Watch the demo
        </a>
        <p className={styles.note}>
          Setting up an Android phone? <a href={APK_URL}>Download the APK file</a>.
        </p>
      </div>

      <p className={styles.note} data-unknown-only>
        On an iPhone or iPad? Bheed is on Android only for now.{' '}
        <a href={DEMO_URL}>Watch the demo</a> to see how it works.
      </p>
    </div>
  );
}
