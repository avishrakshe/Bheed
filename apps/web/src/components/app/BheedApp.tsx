'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ErrorState, Loading, Empty } from '@/components/ui/States';
import { api, apiConfigured, type JourneyResponse } from '@/lib/api';
import { deviceId } from '@/lib/device';
import { I18nProvider, useI18n, type MessageKey } from '@/lib/i18n';
import { availableModes, STARTING_MODES } from '@/lib/modes';
import { useAsync } from '@/lib/useAsync';
import { defaultTime, desiredSlot } from '@/lib/when';
import styles from './app.module.css';
import { JourneyResult } from './JourneyResult';
import { needsOnboarding, Onboarding } from './Onboarding';
import { ReportPanel } from './ReportPanel';
import { SearchForm } from './SearchForm';
import { SettingsPanel } from './SettingsPanel';
import type { SearchState } from './types';

type Tab = 'plan' | 'map' | 'report' | 'settings';

/** MapLibre needs a browser, and only the Map tab needs it: load it on demand. */
const CrowdMap = dynamic(() => import('./CrowdMap').then((m) => m.CrowdMap), { ssr: false });

/** Built into the Android app (Capacitor) rather than served by the website. */
const IS_MOBILE = process.env.NEXT_PUBLIC_BHEED_TARGET === 'mobile';
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/+$/, '');

const TABS: { id: Tab; key: MessageKey; icon: string }[] = [
  { id: 'plan', key: 'nav.plan', icon: 'M4 18 L12 4 L20 18 Z' },
  {
    id: 'map',
    key: 'nav.map',
    icon: 'M3 6 L9 4 L15 6 L21 4 V18 L15 20 L9 18 L3 20 Z M9 4 V18 M15 6 V20',
  },
  { id: 'report', key: 'nav.report', icon: 'M5 5 H19 V15 H11 L7 19 V15 H5 Z' },
  {
    id: 'settings',
    key: 'nav.settings',
    icon: 'M12 8 A4 4 0 1 0 12.01 8 M12 2 V5 M12 19 V22 M2 12 H5 M19 12 H22',
  },
];

function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

function AppShell() {
  const { t } = useI18n();
  const online = useOnline();
  const [tab, setTab] = useState<Tab>('plan');
  const [search, setSearch] = useState<SearchState>({
    cityId: 'mumbai',
    origin: { kind: 'current', point: null },
    destinationId: 'juhu-beach',
    when: 'today',
    time: '18:00',
    flexMins: 60,
    modes: STARTING_MODES,
  });
  const [intro, setIntro] = useState(false);
  const [journey, setJourney] = useState<{
    busy: boolean;
    result: JourneyResponse | null;
    error: string | null;
  }>({
    busy: false,
    result: null,
    error: null,
  });

  useEffect(() => {
    setSearch((s) => ({ ...s, time: defaultTime() }));
    setIntro(needsOnboarding());
    // The Android app ships its files inside the APK, so it needs no service worker.
    if (!IS_MOBILE && process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }, []);

  // A new tab opens at its top, not at the scroll position of the last one.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  // Android back button: close the result, then return to the Plan tab, then leave the app.
  const backState = useRef({ hasResult: false, tab });
  useEffect(() => {
    backState.current = { hasResult: journey.result !== null, tab };
  }, [journey.result, tab]);
  useEffect(() => {
    if (!IS_MOBILE) return;
    let remove: (() => void) | undefined;
    let cancelled = false;
    void import('@capacitor/app').then(async ({ App }) => {
      const handle = await App.addListener('backButton', () => {
        const { hasResult, tab: current } = backState.current;
        if (hasResult) setJourney({ busy: false, result: null, error: null });
        else if (current !== 'plan') setTab('plan');
        else void App.exitApp();
      });
      if (cancelled) void handle.remove();
      else remove = () => void handle.remove();
    });
    return () => {
      cancelled = true;
      remove?.();
    };
  }, []);

  const cities = useAsync(() => api.cities(), []);
  const places = useAsync(() => api.places(search.cityId), [search.cityId]);

  async function findJourney() {
    if (search.origin.point === null) return;
    setJourney({ busy: true, result: null, error: null });
    const city =
      cities.state.status === 'success'
        ? cities.state.data.cities.find((c) => c.id === search.cityId)
        : undefined;
    try {
      const result = await api.journey({
        deviceId: deviceId(),
        cityId: search.cityId,
        origin: search.origin.point,
        destinationId: search.destinationId,
        desired: desiredSlot(search.when, search.time),
        flexMins: search.flexMins,
        modes: availableModes(search.modes, city?.modes ?? []),
      });
      setJourney({ busy: false, result, error: null });
      window.scrollTo({ top: 0 });
    } catch (error) {
      setJourney({
        busy: false,
        result: null,
        error: error instanceof Error ? error.message : t('state.error'),
      });
    }
  }

  /** "Plan a trip here" on the map: open the planner with that destination chosen. */
  function planFromMap(placeId: string) {
    setSearch((s) => ({ ...s, destinationId: placeId }));
    setJourney({ busy: false, result: null, error: null });
    setTab('plan');
    window.scrollTo({ top: 0 });
  }

  function renderPlan() {
    if (journey.result) {
      return (
        <JourneyResult
          result={journey.result}
          onBack={() => setJourney({ busy: false, result: null, error: null })}
        />
      );
    }
    if (cities.state.status === 'error')
      return (
        <ErrorState
          message={cities.state.error.message}
          retryLabel={t('state.retry')}
          onRetry={cities.retry}
        />
      );
    if (places.state.status === 'error')
      return (
        <ErrorState
          message={places.state.error.message}
          retryLabel={t('state.retry')}
          onRetry={places.retry}
        />
      );
    if (cities.state.status !== 'success' || places.state.status !== 'success')
      return <Loading label={t('state.loading')} lines={5} />;
    if (places.state.data.places.length === 0) return <Empty message={t('state.noPlaces')} />;
    return (
      <>
        <SearchForm
          cities={cities.state.data.cities}
          places={places.state.data}
          value={search}
          onChange={setSearch}
          onSubmit={findJourney}
          busy={journey.busy}
        />
        {journey.error ? (
          <ErrorState message={journey.error} retryLabel={t('state.retry')} onRetry={findJourney} />
        ) : null}
      </>
    );
  }

  function renderReport() {
    if (places.state.status === 'error')
      return (
        <ErrorState
          message={places.state.error.message}
          retryLabel={t('state.retry')}
          onRetry={places.retry}
        />
      );
    if (places.state.status !== 'success') return <Loading label={t('state.loading')} />;
    return (
      <ReportPanel
        places={places.state.data}
        preferredId={journey.result?.suggestion?.corridorId}
      />
    );
  }

  return (
    <div className={styles.shell}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className={styles.header}>
        {IS_MOBILE ? (
          <span className={styles.logo}>
            <span className="deva">भीड़</span>
            <span>Bheed</span>
          </span>
        ) : (
          <Link href="/" className={styles.logo} aria-label="Bheed home">
            <span className="deva">भीड़</span>
            <span>Bheed</span>
          </Link>
        )}
        {IS_MOBILE ? (
          SITE_URL ? (
            <a href={`${SITE_URL}/`} className={styles.storyLink} target="_blank" rel="noreferrer">
              {t('nav.home')}
            </a>
          ) : null
        ) : (
          <Link href="/" className={styles.storyLink}>
            {t('nav.home')}
          </Link>
        )}
      </header>
      {!online ? <p className={styles.offline}>{t('state.offline')}</p> : null}
      {!apiConfigured ? <p className={styles.offline}>{t('state.notConfigured')}</p> : null}
      <main id="main" className={styles.main}>
        {tab === 'plan' ? renderPlan() : null}
        {tab === 'map' ? <CrowdMap cityId={search.cityId} onPlan={planFromMap} /> : null}
        {tab === 'report' ? renderReport() : null}
        {tab === 'settings' ? <SettingsPanel onShowIntro={() => setIntro(true)} /> : null}
      </main>
      <nav className={styles.tabs} aria-label="App">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={tab === item.id ? styles.tabOn : undefined}
            aria-current={tab === item.id ? 'page' : undefined}
            onClick={() => setTab(item.id)}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path
                d={item.icon}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
            {t(item.key)}
          </button>
        ))}
      </nav>
      {intro ? <Onboarding onDone={() => setIntro(false)} /> : null}
    </div>
  );
}

export function BheedApp() {
  return (
    <I18nProvider>
      <AppShell />
    </I18nProvider>
  );
}
