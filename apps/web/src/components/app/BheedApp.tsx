'use client';

import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'framer-motion';
import {
  ArrowLeft,
  ChevronDown,
  Clapperboard,
  Compass,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  Route,
  type LucideIcon,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Empty, ErrorState, Loading } from '@/components/ui/States';
import { api, apiConfigured, type JourneyResponse } from '@/lib/api';
import { deviceId } from '@/lib/device';
import type { Trip } from '@/lib/handoff';
import { I18nProvider, useI18n, type MessageKey } from '@/lib/i18n';
import { availableModes, STARTING_MODES } from '@/lib/modes';
import { rememberCity, savedCity } from '@/lib/places';
import { useTrackView } from '@/lib/track';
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
/**
 * The app is Gujarat-first, with Mumbai (and Pune) next door in Maharashtra. Other states stay in
 * the data but are not offered here.
 */
const STATES: ReadonlySet<string> = new Set(['Gujarat', 'Maharashtra']);

const TABS: { id: Tab; key: MessageKey; Icon: LucideIcon }[] = [
  { id: 'explore', key: 'nav.explore', Icon: Compass },
  { id: 'plan', key: 'nav.plan', Icon: Route },
  { id: 'map', key: 'nav.map', Icon: MapIcon },
  { id: 'hidden', key: 'nav.hidden', Icon: Clapperboard },
  { id: 'more', key: 'nav.more', Icon: LayoutGrid },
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
    /** The trip the result is for, kept for the Uber, Chalo and Where Is My Train links. */
    trip?: Trip | null;
  }>({ busy: false, result: null, error: null });

  // One view per screen the person sees: a tab, a place page, a journey result or the report form.
  useTrackView(
    detail
      ? `place/${detail}`
      : tab === 'plan' && journey.result
        ? 'plan/result'
        : tab === 'more' && reporting
          ? 'more/report'
          : tab === 'hidden'
            ? 'reels'
            : tab,
  );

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

  const offered = useMemo(
    () =>
      cities.state.status === 'success'
        ? cities.state.data.cities.filter((c) => STATES.has(c.state) && c.status !== 'coming_soon')
        : [],
    [cities.state],
  );
  const city = offered.find((c) => c.id === search.cityId);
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
    const destination = placesData?.places.find((p) => p.id === search.destinationId);
    const trip: Trip | null = destination
      ? {
          cityId: search.cityId,
          // From your current location, Uber picks you up where you are.
          origin:
            search.origin.kind === 'stop'
              ? { name: search.origin.name, ...search.origin.point }
              : null,
          destination: { name: destination.name, lat: destination.lat, lng: destination.lng },
        }
      : null;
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
      setJourney({ busy: false, result, error: null, trip });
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
          trip={journey.trip ?? null}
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
          cities={offered}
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
            <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" /> {t('more.title')}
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
        return <HiddenScreen cityId={search.cityId} cities={offered} onOpen={setDetail} />;
      case 'more':
        return renderMore();
    }
  }

  const logo = (
    <>
      <span className={styles.logoMark} aria-hidden="true">
        ભ
      </span>
      <span className={styles.logoWord}>Bheed</span>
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
          disabled={offered.length === 0}
        >
          <MapPin size={16} strokeWidth={2} aria-hidden="true" />
          <span>{city?.name ?? '…'}</span>
          <ChevronDown size={16} strokeWidth={2} aria-hidden="true" />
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
              <item.Icon size={21} strokeWidth={tab === item.id ? 2.1 : 1.75} aria-hidden="true" />
              <span>{t(item.key)}</span>
            </motion.button>
          ))}
        </LayoutGroup>
      </nav>
      <AnimatePresence>
        {picker ? (
          <CityPicker
            key="picker"
            cities={offered}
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
