'use client';

import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'framer-motion';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Empty, ErrorState, Loading } from '@/components/ui/States';
import { api, apiConfigured, type JourneyResponse } from '@/lib/api';
import { deviceId } from '@/lib/device';
import { I18nProvider, useI18n, type MessageKey } from '@/lib/i18n';
import { availableModes, STARTING_MODES } from '@/lib/modes';
import { rememberCity, savedCity } from '@/lib/places';
import { useAsync } from '@/lib/useAsync';
import { defaultTime, desiredSlot } from '@/lib/when';
import styles from './app.module.css';
import { CityPicker } from './CityPicker';
import { ExploreScreen } from './ExploreScreen';
import { HiddenScreen } from './HiddenScreen';
import { JourneyResult } from './JourneyResult';
import { MoreScreen } from './MoreScreen';
import { screenVariants, spring } from './motion';
import { needsOnboarding, Onboarding } from './Onboarding';
import { PlaceDetail } from './PlaceDetail';
import { ReportPanel } from './ReportPanel';
import { SearchForm } from './SearchForm';
import type { SearchState } from './types';

type Tab = 'explore' | 'plan' | 'map' | 'hidden' | 'more';

/** MapLibre needs a browser, and only the Map tab needs it: load it on demand. */
const CrowdMap = dynamic(() => import('./CrowdMap').then((m) => m.CrowdMap), { ssr: false });

/** Built into the Android app (Capacitor) rather than served by the website. */
const IS_MOBILE = process.env.NEXT_PUBLIC_BHEED_TARGET === 'mobile';
const DEFAULT_CITY = 'vadodara';
/** The app is Gujarat-first: other states stay in the data but are not offered here. */
const STATE = 'Gujarat';

const ICON = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

const TABS: { id: Tab; key: MessageKey; icon: React.ReactNode }[] = [
  {
    id: 'explore',
    key: 'nav.explore',
    icon: (
      <>
        <circle cx="12" cy="12" r="9" {...ICON} />
        <path d="M15.5 8.5 L13.5 13.5 L8.5 15.5 L10.5 10.5 Z" {...ICON} />
      </>
    ),
  },
  {
    id: 'plan',
    key: 'nav.plan',
    icon: (
      <>
        <circle cx="6" cy="18" r="2.5" {...ICON} />
        <circle cx="18" cy="6" r="2.5" {...ICON} />
        <path d="M8.5 18 H15 a3 3 0 0 0 0 -6 H9 a3 3 0 0 1 0 -6 H15.5" {...ICON} />
      </>
    ),
  },
  {
    id: 'map',
    key: 'nav.map',
    icon: <path d="M3 6 L9 4 L15 6 L21 4 V18 L15 20 L9 18 L3 20 Z M9 4 V18 M15 6 V20" {...ICON} />,
  },
  {
    id: 'hidden',
    key: 'nav.hidden',
    icon: (
      <>
        {/* A reel of film. */}
        <circle cx="12" cy="12" r="9" {...ICON} />
        <circle cx="12" cy="12" r="1.6" {...ICON} />
        <circle cx="12" cy="6.8" r="2" {...ICON} />
        <circle cx="12" cy="17.2" r="2" {...ICON} />
        <circle cx="6.8" cy="12" r="2" {...ICON} />
        <circle cx="17.2" cy="12" r="2" {...ICON} />
      </>
    ),
  },
  {
    id: 'more',
    key: 'nav.more',
    icon: (
      <>
        <circle cx="5" cy="12" r="1.6" fill="currentColor" />
        <circle cx="12" cy="12" r="1.6" fill="currentColor" />
        <circle cx="19" cy="12" r="1.6" fill="currentColor" />
      </>
    ),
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

function useScrolled(): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return scrolled;
}

function AppShell() {
  const { t } = useI18n();
  const online = useOnline();
  const scrolled = useScrolled();
  const [tab, setTab] = useState<Tab>('explore');
  const [direction, setDirection] = useState(1);
  const [detail, setDetail] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [search, setSearch] = useState<SearchState>({
    cityId: DEFAULT_CITY,
    origin: { kind: 'current', point: null },
    destinationId: '',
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
  }>({ busy: false, result: null, error: null });

  useEffect(() => {
    setSearch((s) => ({ ...s, time: defaultTime(), cityId: savedCity(DEFAULT_CITY) }));
    setIntro(needsOnboarding());
    // The Android app ships its files inside the APK, so it needs no service worker.
    if (!IS_MOBILE && process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }, []);

  function go(next: Tab) {
    if (next === tab) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const order = TABS.map((x) => x.id);
    setDirection(order.indexOf(next) > order.indexOf(tab) ? 1 : -1);
    setReporting(false);
    setTab(next);
    window.scrollTo({ top: 0 });
  }

  // Android back button: close what is on top first, then go back to Explore, then leave.
  const backState = useRef({ hasResult: false, tab, detail, picker, reporting });
  useEffect(() => {
    backState.current = { hasResult: journey.result !== null, tab, detail, picker, reporting };
  }, [journey.result, tab, detail, picker, reporting]);
  useEffect(() => {
    if (!IS_MOBILE) return;
    let remove: (() => void) | undefined;
    let cancelled = false;
    void import('@capacitor/app').then(async ({ App }) => {
      const handle = await App.addListener('backButton', () => {
        const s = backState.current;
        if (s.detail) setDetail(null);
        else if (s.picker) setPicker(false);
        else if (s.reporting) setReporting(false);
        else if (s.hasResult) setJourney({ busy: false, result: null, error: null });
        else if (s.tab !== 'explore') {
          setDirection(-1);
          setTab('explore');
        } else void App.exitApp();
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
  const now = useAsync(() => api.map(search.cityId, 1), [search.cityId]);

  const gujarat = useMemo(
    () =>
      cities.state.status === 'success'
        ? cities.state.data.cities.filter((c) => c.state === STATE && c.status !== 'coming_soon')
        : [],
    [cities.state],
  );
  const city = gujarat.find((c) => c.id === search.cityId);
  const placesData = places.state.status === 'success' ? places.state.data : null;

  function pickCity(cityId: string) {
    rememberCity(cityId);
    setSearch((s) => ({
      ...s,
      cityId,
      destinationId: '',
      origin: { kind: 'current', point: null },
    }));
    setJourney({ busy: false, result: null, error: null });
    setPicker(false);
  }

  async function findJourney() {
    if (search.origin.point === null) return;
    setJourney({ busy: true, result: null, error: null });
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

  /** "Plan a trip here" from a place page or the map. */
  function planTo(placeId: string) {
    setSearch((s) => ({ ...s, destinationId: placeId }));
    setJourney({ busy: false, result: null, error: null });
    setDetail(null);
    setDirection(1);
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
    if (cities.state.status !== 'success' || !placesData)
      return <Loading label={t('state.loading')} lines={5} />;
    if (placesData.places.length === 0) return <Empty message={t('state.noPlaces')} />;
    return (
      <>
        <SearchForm
          cities={gujarat}
          places={placesData}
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

  function renderMore() {
    if (reporting) {
      if (places.state.status === 'error')
        return (
          <ErrorState
            message={places.state.error.message}
            retryLabel={t('state.retry')}
            onRetry={places.retry}
          />
        );
      if (!placesData) return <Loading label={t('state.loading')} />;
      return (
        <div className={styles.screen}>
          <button
            type="button"
            className={`btn btn-quiet ${styles.back}`}
            onClick={() => setReporting(false)}
          >
            ← {t('more.title')}
          </button>
          <ReportPanel places={placesData} preferredId={journey.result?.suggestion?.corridorId} />
        </div>
      );
    }
    return (
      <MoreScreen
        places={placesData}
        onOpen={setDetail}
        onReport={() => setReporting(true)}
        onShowIntro={() => setIntro(true)}
      />
    );
  }

  function renderTab() {
    switch (tab) {
      case 'explore':
        if (places.state.status === 'error')
          return (
            <ErrorState
              message={places.state.error.message}
              retryLabel={t('state.retry')}
              onRetry={places.retry}
            />
          );
        return (
          <ExploreScreen
            cityName={city?.name ?? ''}
            places={placesData}
            map={now.state.status === 'success' ? now.state.data : null}
            onOpen={setDetail}
          />
        );
      case 'plan':
        return renderPlan();
      case 'map':
        return <CrowdMap cityId={search.cityId} onPlan={planTo} onOpen={setDetail} />;
      case 'hidden':
        return <HiddenScreen cityId={search.cityId} cities={gujarat} onOpen={setDetail} />;
      case 'more':
        return renderMore();
    }
  }

  const logo = (
    <>
      <span className={styles.logoMark} aria-hidden="true">
        ભ
      </span>
      <span className={styles.logoWord}>
        Bheed
        <small>est. Gujarat</small>
      </span>
    </>
  );

  return (
    <div className={`${styles.shell} app-theme`}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className={`${styles.header} ${scrolled ? styles.headerScrolled : ''}`}>
        {IS_MOBILE ? (
          <span className={styles.logo}>{logo}</span>
        ) : (
          <Link href="/" className={styles.logo} aria-label="Bheed home">
            {logo}
          </Link>
        )}
        <button
          type="button"
          className={styles.cityButton}
          onClick={() => setPicker(true)}
          aria-label={t('explore.changeCity')}
          disabled={gujarat.length === 0}
        >
          <i aria-hidden="true" />
          <span>{city?.name ?? '…'}</span>
          <b aria-hidden="true">▾</b>
        </button>
      </header>
      {!online ? <p className={styles.offline}>{t('state.offline')}</p> : null}
      {!apiConfigured ? <p className={styles.offline}>{t('state.notConfigured')}</p> : null}
      <main id="main" className={styles.main}>
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div
            key={tab}
            className={styles.screen}
            custom={direction}
            variants={screenVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {renderTab()}
          </motion.div>
        </AnimatePresence>
      </main>
      <nav className={styles.tabs} aria-label="App">
        <LayoutGroup id="tabs">
          {TABS.map((item) => (
            <motion.button
              key={item.id}
              type="button"
              whileTap={{ scale: 0.92 }}
              className={tab === item.id ? styles.tabOn : undefined}
              aria-current={tab === item.id ? 'page' : undefined}
              onClick={() => go(item.id)}
            >
              {tab === item.id ? (
                <motion.span layoutId="tab-pill" className={styles.tabPill} transition={spring} />
              ) : null}
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                {item.icon}
              </svg>
              <span>{t(item.key)}</span>
            </motion.button>
          ))}
        </LayoutGroup>
      </nav>
      <AnimatePresence>
        {picker ? (
          <CityPicker
            key="picker"
            cities={gujarat}
            value={search.cityId}
            onPick={pickCity}
            onClose={() => setPicker(false)}
          />
        ) : null}
      </AnimatePresence>
      <AnimatePresence>
        {detail ? (
          <PlaceDetail key={detail} id={detail} onClose={() => setDetail(null)} onPlan={planTo} />
        ) : null}
      </AnimatePresence>
      <AnimatePresence>
        {intro ? <Onboarding key="intro" onDone={() => setIntro(false)} /> : null}
      </AnimatePresence>
    </div>
  );
}

export function BheedApp() {
  return (
    <I18nProvider>
      <MotionConfig reducedMotion="user">
        <AppShell />
      </MotionConfig>
    </I18nProvider>
  );
}
