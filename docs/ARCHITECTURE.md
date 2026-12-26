# Bheed architecture

![Architecture](images/architecture.png)

Production runs on **Vercel** with **Upstash Redis**, in **Mumbai (bom1)**, close to the users. It costs close to nothing when idle. The same API router also runs as AWS Lambda (an alternative deployment, kept working; see below) and as a local dev server.

## Production (Vercel)

| Component                                                 | Role                                                                                          | Why                                                                                                                                                                                                                                            |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Vercel** (project `bheed`, root `apps/web`)             | Serves the story site (`/`), the planner PWA (`/app`) and the API (`/api`)                    | One deployment for pages and API, a global CDN with HTTPS, and functions pinned to Mumbai so API calls stay close to riders.                                                                                                                   |
| **Vercel Functions** (Node.js, `bom1`)                    | All API routes, through one Next.js route handler (`apps/web/src/app/api/[...path]/route.ts`) | Pay per use suits spiky traffic: quiet at 3 AM, heavy at 6 PM, very heavy on festival days. Fluid compute reuses warm instances.                                                                                                               |
| **Upstash Redis** (Vercel Marketplace, Mumbai, free plan) | Counters, per-device markers, rate limits, route cache, weather, stats                        | Atomic `HINCRBY` counters make concurrent reports safe without locks. `SET NX` gives "one report per device per slot". **Every user-generated key has an absolute expiry (`EXPIREAT`)**, which is how the 72-hour privacy promise is enforced. |
| **Open-Meteo**                                            | Hourly rain forecast per city                                                                 | Free, no key. It is refreshed in the background at most every 30 minutes, triggered by traffic, with a Redis lock so only one instance refreshes, so requests never wait on it.                                                                |
| **MapLibre GL + OpenFreeMap**                             | The live crowd map                                                                            | Open-source vector map with free tiles and no API key. MapLibre is served as static files so its web worker loads the same way on the web and in the Android WebView.                                                                          |
| **Capacitor 8**                                           | The Android app                                                                               | Ships the planner as a static export inside the APK; it calls the production API.                                                                                                                                                              |
| **GitHub Actions**                                        | CI                                                                                            | Typecheck, lint, format, tests with coverage, the simulation, and both builds on every push.                                                                                                                                                   |

Without Redis credentials the API falls back to an in-memory store with the same semantics, which is what local development and the tests use.

## Storage keys (Redis)

Keys are `:`-joined under an app prefix (omitted below).

| Key                                                             | Value                                                            | Expiry                                                          |
| --------------------------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------- |
| `P:<placeOrCorridorId>:<YYYY-MM-DDTHH:mm>`                      | hash: `seat`, `standing`, `packed`, `plans`, `views`, `assigned` | a day after the slot, never more than 72 h after the last write |
| `SLOT:<slot>`                                                   | set of ids with counters in that slot (index)                    | as above                                                        |
| `D:<deviceId>:R#<id>#<slot>` / `P#…` / `A#<destination>#<slot>` | the report level, the plan, or the suggestion handed out         | 48 h                                                            |
| `D:<deviceId>:RL#<minute>`                                      | request count (rate limit)                                       | 2 min                                                           |
| `ROUTE:<cell>>dest>road:<slot>`                                 | cached road estimate (live-traffic mode only)                    | 10 min                                                          |
| `WEATHER:<cityId>`                                              | `rainByHour`, `holidays`, `updatedAt`                            | 3 days                                                          |
| `STATS`                                                         | hash: `reports`, `plans`, `journeys`                             | none (aggregate only)                                           |

The DynamoDB store (AWS deployment) uses the same layout as partition and sort keys with a `ttl` attribute.

## API

| Method | Path                    | Notes                                                                                          |
| ------ | ----------------------- | ---------------------------------------------------------------------------------------------- |
| GET    | `/cities`               | Cities with state, status (live / starter / coming soon) and transit modes                     |
| GET    | `/places?cityId=`       | Destinations and corridors with stops                                                          |
| GET    | `/forecast?id=&date=`   | 48 slots: occupancy, level, confidence, reports, plans, weekend-paradox badge                  |
| GET    | `/map?cityId=&hours=`   | Every place and line for the crowd map, half-hourly for the next hours, plus rain              |
| POST   | `/journey`              | Per-mode options, ranked options, the personal suggestion, destination crowd on arrival, badge |
| POST   | `/report`               | Current slot only, one per device per place per slot                                           |
| POST   | `/plan`                 | Within the next 72 hours, one per device per place per slot                                    |
| GET    | `/stats`                | Totals for the live counter on the site                                                        |
| POST   | `/view`                 | One page view: `web` or `app`, page name, anonymous device; counted per platform per IST day   |
| GET    | `/analytics?key=&days=` | Website and app page views, kept apart: daily views and visitors, top pages (key required)     |

Inputs are validated with zod. Errors come back as `{ error: { code, message, details } }` with 4xx statuses. POST routes are rate-limited per device per minute. CORS is a wildcard: the API is public, anonymous and uses no cookies, and the Android WebView calls it from `https://localhost`. GET responses carry `Cache-Control` so the CDN can serve them.

## Key engineering decisions

- **Pure core.** `packages/core` has no I/O. Slot maths, forecast, recommender and journey composer are plain functions with 100% test coverage, reused by Vercel, Lambda, the local dev server and the simulation.
- **IST slots as strings.** A slot is `"2026-11-28T18:00"` in India Standard Time. All arithmetic goes through UTC instants, so it is correct across midnight and month ends whatever the server's time zone.
- **Weighted sampling, never argmax.** Argmax is what creates herds. Options within 0.15 of the best score that aren't packed on board form a pool; one is drawn with probability ∝ room² × closeness. A deterministic hash of `deviceId | desired slot` makes the draw stable for one person and spread across people.
- **Stable advice, with a safety valve.** The first suggestion a device gets for a query is stored for 48 h, and asking again returns it, unless it has since dropped out of the pool (for example, it became packed). Then the person gets a fresh pick.
- **Smoothing only what's noisy.** Live rider reports are averaged over two slots to damp overreaction. Baselines and committed plans are not smoothed.
- **Seeded baselines, labelled.** Curves are Gaussian peaks on known rhythms (`packages/data/src/curves.ts`). They are presented as seeded baselines everywhere, and reports correct them.
- **One codebase, two app targets.** The website is a normal Next.js deployment. The Android build sets `NEXT_PUBLIC_BHEED_TARGET=mobile`, exports the planner statically (moving the API route aside for the export) and wraps it with Capacitor.
- **Heavy things load late.** The story's 3D scene (three.js via React Three Fiber) loads after first paint and pauses off-screen; MapLibre loads only when the Map tab opens.

## Monthly cost estimate

| Item                                  | Pricing                                                                                                                                                                                    |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Vercel (functions, bandwidth, builds) | free Hobby plan for a pilot; usage-based on Pro                                                                                                                                            |
| Upstash Redis                         | free up to 500K commands a month, then $0.20 per 100K commands. A journey pipelines its forecast reads, but still costs tens of commands, so this is the first line item to grow with use. |
| Open-Meteo, OpenFreeMap tiles         | free                                                                                                                                                                                       |

At pilot scale the whole stack runs on free plans. At city scale the cost grows with Redis commands, not with servers.

## Alternative: AWS (ap-south-1)

The original serverless stack in `infra/template.yaml` still deploys with the SAM CLI (see the README):

| Service                                   | Role                                                                                        |
| ----------------------------------------- | ------------------------------------------------------------------------------------------- |
| AWS Amplify Hosting                       | Static Next.js export (story + PWA), CI from GitHub                                         |
| API Gateway (HTTP API)                    | Public JSON API, CORS, throttling (burst 50, 25 req/s)                                      |
| AWS Lambda (`bheed-api`, Node 22, arm64)  | All API routes                                                                              |
| Amazon DynamoDB (`BheedTable`, on-demand) | Counters and markers, with TTL enforcing the 72-hour promise                                |
| Amazon EventBridge Scheduler              | Runs `bheed-refresh` (weather) every 30 minutes                                             |
| Amazon Location Service                   | Optional traffic-aware road times (`TrafficProvider=amazon`), cached 10 min per origin cell |
| Amazon CloudWatch, AWS Budgets            | JSON logs, dashboard, 5xx alarm; a $1 monthly budget alert                                  |

## Roadmap

1. Real calibration: replace seeded baselines with curves learned from rider reports per corridor and weekday.
2. Festival mode: dedicated profiles and crowd caps for Ganpati, Durga Puja and Kumbh-scale events, with authority dashboards.
3. Multi-leg journeys (train + bus) and more Mumbai Metro lines (Line 7 next).
4. Incentives in the Prabhakar mould: small rewards for taking the suggested off-peak slot.
5. More cities from the "coming soon" list, and Bengali, Tamil and Telugu.
