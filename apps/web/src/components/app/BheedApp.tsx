'use client';

import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'framer-motion';
import {
  ArrowLeft,
  ChevronDown,
  Compass,
  Gem,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  Route,
  type LucideIcon,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { haversineKm } from '@bheed/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Empty, ErrorState, Loading } from '@/components/ui/States';
import { api, apiConfigured, type JourneyResponse } from '@/lib/api';
import { deviceId } from '@/lib/device';
import type { Trip } from '@/lib/handoff';
import { I18nProvider, useI18n, type MessageKey } from '@/lib/i18n';
import { availableModes, STARTING_MODES } from '@/lib/modes';
import { rememberCity, savedCity } from '@/lib/places';
import { DEFAULT_CITY, isOffered } from '@/lib/region';
import { useTrackView } from '@/lib/track';
import { citiesNear, hasMovedTo } from '@/lib/near';
import { mixed } from '@/lib/nudges';
import { useNudges } from '@/lib/useNudges';
import { useAppUpdate } from '@/lib/useAppUpdate';
import { useAsync } from '@/lib/useAsync';
import { useLiveLocation } from '@/lib/useLiveLocation';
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
import { markTour, Tour, tourDue } from './Tour';
import type { SearchState } from './types';
import { UpdateCard } from './UpdateCard';

type Tab = 'explore' | 'plan' | 'map' | 'hidden' | 'more';

/** MapLibre needs a browser, and only the Map tab needs it: load it on demand. */
const CrowdMap = dynamic(() => import('./CrowdMap').then((m) => m.CrowdMap), { ssr: false });

/** Built into the Android app (Capacitor) rather than served by the website. */
const IS_MOBILE = process.env.NEXT_PUBLIC_BHEED_TARGET === 'mobile';
/** How often the "right now" crowd on Explore and Hidden gems is brought up to date. */
const NOW_REFRESH_MS = 5 * 60_000;
/** The API plans trips that start this close to the city. */
const ORIGIN_MAX_KM = 60;

const TABS: { id: Tab; key: MessageKey; Icon: LucideIcon }[] = [
  { id: 'explore', key: 'nav.explore', Icon: Compass },
  { id: 'plan', key: 'nav.plan', Icon: Route },
  { id: 'map', key: 'nav.map', Icon: MapIcon },
  { id: 'hidden', key: 'nav.hidden', Icon: Gem },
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
  const { t, lang } = useI18n();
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
  /** Null until this device has said whether the intro was seen. */
  const [intro, setIntro] = useState<boolean | null>(null);
  /** The first-time tour, right after the intro cards. */
  const [tour, setTour] = useState(false);
  const [journey, setJourney] = useState<{
    busy: boolean;
    result: JourneyResponse | null;
    error: string | null;
    /** The trip the result is for, kept for the Uber, Chalo and Where Is My Train links. */
    trip?: Trip | null;
  }>({ busy: false, result: null, error: null });

  // One view per screen the person sees: a tab, a place page, a journey result or the report form.
  // The tour turns the tabs by itself, which is not someone looking at them.
  useTrackView(
    tour
      ? 'explore'
      : detail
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
    const first = needsOnboarding();
    setIntro(first);
    // Closed half-way through the tour last time: start it again.
    setTour(!first && tourDue());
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
    show(next);
  }

  function show(next: Tab) {
    const order = TABS.map((x) => x.id);
    setDirection(order.indexOf(next) > order.indexOf(tab) ? 1 : -1);
    setReporting(false);
    setTab(next);
    window.scrollTo({ top: 0 });
  }

  function startTour() {
    markTour(true);
    show('explore');
    setTour(true);
  }

  const endTour = useCallback(() => {
    markTour(false);
    setTour(false);
    setDirection(-1);
    setTab('explore');
    window.scrollTo({ top: 0 });
  }, []);

  /** Forget the journey on screen, and ignore the answer to one still being worked out. */
  const journeyRun = useRef(0);
  const clearJourney = useCallback(() => {
    journeyRun.current += 1;
    setJourney({ busy: false, result: null, error: null });
  }, []);

  // Android back button: close what is on top first, then go back to Explore, then leave.
  const backState = useRef({ hasResult: false, tab, detail, picker, reporting, tour });
  useEffect(() => {
    backState.current = {
      hasResult: journey.result !== null,
      tab,
      detail,
      picker,
      reporting,
      tour,
    };
  }, [journey.result, tab, detail, picker, reporting, tour]);
  useEffect(() => {
    if (!IS_MOBILE) return;
    let remove: (() => void) | undefined;
    let cancelled = false;
    void import('@capacitor/app').then(async ({ App }) => {
      const handle = await App.addListener('backButton', () => {
        const s = backState.current;
        if (s.tour) endTour();
        else if (s.detail) setDetail(null);
        else if (s.picker) setPicker(false);
        else if (s.reporting) setReporting(false);
        else if (s.hasResult) clearJourney();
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
  }, [clearJourney, endTour]);

  const update = useAppUpdate();
  const cities = useAsync(() => api.cities(), []);
  const places = useAsync(() => api.places(search.cityId), [search.cityId]);
  const now = useAsync(() => api.map(search.cityId, 1), [search.cityId]);

  const offered = useMemo(
    () => (cities.state.status === 'success' ? cities.state.data.cities.filter(isOffered) : []),
    [cities.state],
  );
  const city = offered.find((c) => c.id === search.cityId);

  // Where the person is: their nearest city, and its neighbour near a border.
  const location = useLiveLocation(intro === false && !tour);
  const { point } = location;
  const [nearest, neighbour] = useMemo(
    () => (point ? citiesNear(offered, point) : []),
    [offered, point],
  );
  const neighbourId = neighbour?.id;
  const nextDoor = useAsync(neighbourId ? () => api.map(neighbourId, 1) : null, [neighbourId]);

  const refreshNow = now.refresh;
  const refreshNextDoor = nextDoor.refresh;
  useEffect(() => {
    const update = () => {
      if (document.visibilityState !== 'visible') return;
      refreshNow();
      refreshNextDoor();
    };
    const timer = window.setInterval(update, NOW_REFRESH_MS);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [refreshNow, refreshNextDoor]);

  // A city remembered from an older version may no longer be offered.
  useEffect(() => {
    if (offered.length > 0 && !city) setSearch((s) => ({ ...s, cityId: DEFAULT_CITY }));
  }, [offered, city]);
  const nowData = now.state.status === 'success' ? now.state.data : null;
  const nextDoorData = nextDoor.state.status === 'success' ? nextDoor.state.data : null;
  const nearMaps = useMemo(
    () => [nowData, nextDoorData].filter((m) => m !== null),
    [nowData, nextDoorData],
  );
  /** The city on screen is the one the person is in, so distances from them make sense. */
  const besideMe =
    point !== null && (search.cityId === nearest?.id || search.cityId === neighbour?.id);
  const placesData = places.state.status === 'success' ? places.state.data : null;

  // Hidden gems for the nudges: of this city and, near a border, of the one next door.
  const besideId = besideMe
    ? search.cityId === nearest?.id
      ? neighbourId
      : nearest?.id
    : undefined;
  const beside = useAsync(besideId ? () => api.places(besideId) : null, [besideId]);
  const besideData = beside.state.status === 'success' ? beside.state.data : null;
  // To about a kilometre: the nudges need not be planned again at every step.
  const nearLat = besideMe && point ? Number(point.lat.toFixed(2)) : null;
  const nearLng = besideMe && point ? Number(point.lng.toFixed(2)) : null;
  const hiddenGems = useMemo(
    () =>
      mixed(
        [...(placesData?.places ?? []), ...(besideData?.places ?? [])].filter(
          (p) => p.hidden && p.photo,
        ),
      ).map((p) => ({
        id: p.id,
        name: lang === 'gu' && p.nameGu ? p.nameGu : p.name,
        ...(nearLat !== null && nearLng !== null
          ? { km: haversineKm({ lat: nearLat, lng: nearLng }, p) }
          : {}),
      })),
    [placesData, besideData, lang, nearLat, nearLng],
  );
  const nudges = useNudges({
    // One phone prompt at a time: location first, and none over the tour.
    ready: intro === false && !tour && location.status !== 'asking' && placesData !== null,
    lang,
    city: city?.name ?? '',
    places: hiddenGems,
    channelName: t('nudges.title'),
    onOpen: setDetail,
  });

  /** A city chosen from the list stays until the app is opened again, wherever the person is. */
  const chosenByHand = useRef(false);
  function chooseCity(cityId: string) {
    chosenByHand.current = cityId !== nearest?.id;
    pickCity(cityId);
  }

  // Follow the person to their nearest city, but never pull it from under a trip being planned.
  const nearestId = nearest?.id;
  const planning = search.destinationId !== '' || journey.busy || journey.result !== null;
  useEffect(() => {
    if (!nearest || !point || planning || chosenByHand.current) return;
    if (nearest.id !== search.cityId && hasMovedTo(nearest, city, point)) pickCity(nearest.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nearestId, point, planning, search.cityId]);

  // "My current location" in the trip form fills itself in while location is on.
  const fromHere = search.origin.kind === 'current';
  useEffect(() => {
    if (!point || !fromHere || !city || haversineKm(point, city) > ORIGIN_MAX_KM) return;
    setSearch((s) =>
      s.origin.kind === 'current' ? { ...s, origin: { kind: 'current', point } } : s,
    );
  }, [point, fromHere, city]);

  function pickCity(cityId: string) {
    setPicker(false);
    if (cityId === search.cityId) return;
    rememberCity(cityId);
    setSearch((s) => ({
      ...s,
      cityId,
      destinationId: '',
      origin: { kind: 'current', point: null },
    }));
    clearJourney();
    window.scrollTo({ top: 0 });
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
    const run = ++journeyRun.current;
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
      if (run !== journeyRun.current) return;
      setJourney({ busy: false, result, error: null, trip });
      window.scrollTo({ top: 0 });
    } catch (error) {
      if (run !== journeyRun.current) return;
      setJourney({
        busy: false,
        result: null,
        error: error instanceof Error ? error.message : t('state.error'),
      });
    }
  }

  /** "Plan a trip here" from a place page or the map; the place may be in a neighbouring city. */
  function planTo(placeId: string, cityId: string | null = null) {
    if (cityId && cityId !== search.cityId) pickCity(cityId);
    setSearch((s) => ({ ...s, destinationId: placeId }));
    clearJourney();
    setDetail(null);
    setDirection(1);
    setTab('plan');
    window.scrollTo({ top: 0 });
  }

  function renderPlan() {
    if (journey.result) {
      return (
        <JourneyResult result={journey.result} trip={journey.trip ?? null} onBack={clearJourney} />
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
        nudges={nudges}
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
            // A new city starts afresh: no search or filter left over from the last one.
            key={search.cityId}
            cityId={search.cityId}
            cityName={city?.name ?? ''}
            places={placesData}
            map={nowData}
            location={location}
            nearMaps={nearMaps}
            nearCity={nearest && !besideMe ? nearest.name : null}
            onNearCity={() => nearest && chooseCity(nearest.id)}
            onOpen={setDetail}
            onReels={() => go('hidden')}
          />
        );
      case 'plan':
        return renderPlan();
      case 'map':
        return (
          <CrowdMap cityId={search.cityId} location={location} onPlan={planTo} onOpen={setDetail} />
        );
      case 'hidden':
        return (
          <HiddenScreen
            // A new city, or knowing where the person is, starts at the first reel.
            key={`${search.cityId}:${besideMe && nowData !== null}`}
            cityId={search.cityId}
            cities={offered}
            point={besideMe && nowData !== null ? point : null}
            nearMaps={nearMaps}
            onOpen={setDetail}
          />
        );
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
          data-tour="city"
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
        {update.version && tab === 'explore' ? (
          <UpdateCard version={update.version} onLater={update.later} />
        ) : null}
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
              data-tour={item.id}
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
            nearestId={nearest?.id ?? null}
            location={location}
            onPick={chooseCity}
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
        {intro ? (
          <Onboarding
            key="intro"
            location={location}
            onDone={() => {
              setIntro(false);
              startTour();
            }}
          />
        ) : null}
      </AnimatePresence>
      <AnimatePresence>
        {tour && !detail ? <Tour key="tour" onTab={show} onDone={endTour} /> : null}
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
