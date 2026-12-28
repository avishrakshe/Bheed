# Build summary

How Bheed was built, and where each part stands, as of 30 November 2026.

## Process

1. **Start from the failure mode, not the feature list.** The research (El Farol, Helbing, Krall, the Bengaluru and Singapore pilots) said one thing clearly: a crowd forecast that everyone acts on invalidates itself. So the core of Bheed is a recommender that deliberately gives different people different answers. It was designed and proven in simulation before any UI existed.
2. **Pure core, thin shells.** All forecasting, scoring and recommending lives in `packages/core` as pure TypeScript functions with 100% test coverage. The API, the website and the Android app are thin layers over it, so one tested brain serves every surface.
3. **Seeded data, live correction.** Every place and transport corridor gets a modelled half-hourly baseline curve (weekday and weekend), labelled as modelled. Weather, holidays, rider reports and "I'm going" plans then correct it. The app works on day one and improves with use.
4. **Ship, test on a real phone, fix, repeat.** Each feature was checked in desktop Chrome, in phone emulation, and finally on a real Android phone (OnePlus CPH2599, Android 16). The phone build was driven over wireless adb, with WebView DevTools attached for console and network traces.

## Phase 0: workspace · done

pnpm monorepo, strict TypeScript (`noUncheckedIndexedAccess`), ESLint (typescript-eslint strict, Next, React Hooks, jsx-a11y), Prettier, and GitHub Actions CI (typecheck, lint, format, tests with coverage, simulation, builds). Toolchains and caches are kept on D: because C: is nearly full.

## Phase 1: core and data · done

- `packages/core`: IST slot maths; a forecast built from context (weather, holidays), rider reports (weight n/(n+3), smoothed over two slots) and demand from plans and suggestions; crowd levels and confidence; the weekend-paradox badge; the anti-herd recommender (weighted sampling by room² × closeness, seeded per device); and the journey composer. The composer scores every mode × departure option as 0.5 × crowd on board + 0.3 × traffic delay + 0.2 × crowd on arrival, and covers your own car, bike, cycle and walking as well as transit. **100% statement, branch, function and line coverage**, enforced in CI.
- `packages/data`: Mumbai in depth (Western, Central and Harbour lines; Metro Lines 1, 2A and 3; BEST corridors; road corridors; 43 destinations with opening hours). Delhi, Bengaluru, Pune, Chennai and Hyderabad have starter data; six more cities are listed as coming soon.
- `scripts/simulate.ts`: 150 people want Juhu at 6 PM on a Saturday. Peak occupancy is **96% with a "same answer" app → 79% with Bheed**.

## Phase 2: API and hosting · live

- One router with eight routes (`/cities`, `/places`, `/forecast`, `/map`, `/stats`, `POST /journey`, `/report`, `/plan`). It has zod validation, structured JSON logs, per-device rate limits, stable per-device advice, and feedback of suggestions into the forecast.
- It runs as a Next.js route handler on **Vercel Functions in Mumbai (bom1)**, with **Upstash Redis** for reports, plans and counters (TTL: 72 h per device, a day after each slot for aggregates). Weather from Open-Meteo refreshes at most every 30 minutes. Memory and DynamoDB stores share the same interface, and the original AWS SAM stack (API Gateway, Lambda, DynamoDB, EventBridge, Amazon Location, CloudWatch, Budgets) still deploys as an alternative.
- End-to-end API tests on the in-memory store cover every route, the 72-hour window, deduplication, rate limiting, rain effects, the paradox badge and the crowd map.

## Phase 3: the app · live (web + Android)

- **Plan:** city (with auto-detect), from your location or a station, to any destination, travel modes (local, metro, bus, cab, car, bike, cycle, walk), Now / Today / Tomorrow / Weekend, flexibility ±30 min to ±2 h.
- **Result:** verdict, destination card with arrival time and confidence, ticket-style personal suggestion, a card per mode (crowd on board / traffic / street crowd, delay, reasons), other times, "I'm going", and a 48-bar day timeline.
- **Map:** live crowd heat map with lines and places, 12-hour slider, "Play the day", busiest and quietest lists, place cards and "Plan a trip here".
- **Report:** one-tap crowd reports with haptics. **Settings:** English / हिंदी / मराठी, privacy note, and the Android download on the web.
- First-launch tour: each tab lit up in turn, with OK and Skip. PWA manifest, service worker and icons on the web.
- **Android:** Capacitor 8 app (`com.bheed.app`, v1.0.2), with native back-button handling and safe-area insets. Signed release APKs are on GitHub Releases, and the site links to the latest one.

## Phase 4: the story site · live

Nine scroll chapters: the hero diorama, the 6 PM rush, the weekend paradox, the gap, the signal pipes, the anti-herd gates (driven by the real simulation output), a live mini app with the `/stats` counter, India pins, and the architecture railway map. 3D is React Three Fiber built in code, lazy-loaded, with a paused render loop off-screen and a still frame under reduced motion.

## Debugging pass (30 November)

Found by driving the web app and the Android app on a real phone, and fixed:

- The personal suggestion could be "Leave 5:30 PM by BEST bus: packed". Suggestions now come only from options close to the best one, and never from a packed one when something roomier is close. People are still spread across that pool. A device's stored earlier pick is kept only while it is still in the pool.
- The map trapped page scrolling (cooperative gestures added). Picking a place from the lists happened off-screen (the map now scrolls into view).
- Traffic and walking chips said "Seats likely". They now say Light / Moderate / Heavy / Jammed and Quiet / Busy / Crowded, in all three languages.
- The destination card showed the half-hour slot instead of the real arrival time.
- Route names showed "â†’" instead of "→" (a UTF-8 file once saved as Windows-1252). They are fixed, and a test now guards against it.
- Switching tabs kept the old scroll position, hiding the next tab's title. The intro button jumped between steps.
- The API timeout was raised from 10 s to 20 s after measuring slow responses on a congested network.

## Numbers

144 automated tests (Vitest), 100% coverage on the core, zero lint/type errors. The Android APK is 4.7 MB. On a real phone, API calls take 10 ms–2.3 s.

## Next

Seed real reports with a pilot group of riders; add live train positions where open data allows; festival-day modes (Ganpati visarjan routes) with organisers.
