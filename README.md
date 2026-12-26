<div align="center">

# भीड़ Bheed

### Everyone had the same idea. Be the one who didn't.

**Crowd-aware journey planning for Indian cities, with advice that doesn't create the crowd it warns about.**

[![Live](https://img.shields.io/badge/live-bheed--seven.vercel.app-c8281e)](https://bheed-seven.vercel.app)
[![Android](https://img.shields.io/github/v/release/avishrakshe/Bheed?label=android&color=3e7b5a)](https://github.com/avishrakshe/Bheed/releases/latest)
[![CI](https://github.com/avishrakshe/Bheed/actions/workflows/ci.yml/badge.svg)](https://github.com/avishrakshe/Bheed/actions/workflows/ci.yml)
[![Demo video](https://img.shields.io/badge/demo-YouTube-red?logo=youtube)](https://youtu.be/PKUdo_GJIs8)
[![License: MIT](https://img.shields.io/badge/license-MIT-1c1b18)](LICENSE)

[**Open the app**](https://bheed-seven.vercel.app/app/) · [Story site](https://bheed-seven.vercel.app) · [Android APK](https://github.com/avishrakshe/Bheed/releases/latest/download/bheed.apk) · [Demo video](https://youtu.be/PKUdo_GJIs8) · [Docs](#documentation)

[![Watch the 2:55 demo on YouTube](docs/images/demo-thumbnail.jpg)](https://youtu.be/PKUdo_GJIs8)

</div>

---

## The problem

- **You find out it's packed only when you're in it.** About 93 lakh people ride Mumbai's suburban trains every day. Beaches, temples, malls and stations share the same rush hours, and nobody sees them coming.
- **Crowd forecasts break themselves.** If everyone is told "5 PM will be quiet", 5 PM becomes the rush. This is the El Farol Bar problem (Arthur, 1994). Research on traffic and decision dynamics (Helbing et al.; Krall et al., 2021) shows that giving everyone the same information causes the congestion it predicts, and that personalised advice reduces it.
- **Every tool covers one slice.** Maps cover roads, train apps cover trains, bus apps cover buses, and crowd apps cover places. None combines them into one answer, and all of them give every user the same answer.

## What Bheed does

Ask _"Juhu Beach, today at 6 PM, from Andheri"_ and Bheed answers in one screen:

| Feature                             | What you get                                                                                                                                                                                                                                                                                                                        |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Verdict**                         | Good time to go, busy but manageable, or packed, with how much quieter another time is.                                                                                                                                                                                                                                             |
| **Destination on arrival**          | Crowd level and confidence, plus a _weekend-paradox_ badge when a day is busier or quieter than people expect.                                                                                                                                                                                                                      |
| **Every way to get there**          | Local train, metro, BEST bus and cab, plus your own car, bike, cycle or walking: crowd on board (or traffic, or street crowd), delay, door-to-door time, and the reasons (e.g. _office return rush 5:30–8:30_, _rain likely_).                                                                                                      |
| **A personal suggestion**           | e.g. _Leave 7:00 PM by cycle, reach 7:20_. Someone else asking the same question may be told 5:30, **on purpose**.                                                                                                                                                                                                                  |
| **Live crowd map**                  | The city coloured by crowd, now and for the next 12 hours, with _Play the day_, busiest and quietest places, and _Plan a trip here_.                                                                                                                                                                                                |
| **One-tap reports**                 | _Got a seat / standing / packed_ feeds the forecast for everyone behind you.                                                                                                                                                                                                                                                        |
| **Explore Gujarat and Maharashtra** | 39 areas in Gujarat, from Vadodara and Ahmedabad to Kutch, Somnath and Saputara, and 40 in Maharashtra, from Mumbai and Pune to Gadchiroli, together covering every district of both states: heritage sites, forts, palaces, temples, lakes and museums with big photos, history, opening hours, and how crowded each is right now. |
| **Near you**                        | The app asks for your location once, then opens on your nearest city: one place to go now, hidden gems and reels nearest first, quiet places, and crowds and roads to avoid. Your position is matched on your device.                                                                                                               |
| **Live roads**                      | With a free TomTom key, road speeds measured now colour the map and correct road times. Without one, roads show the usual traffic for the hour, and the app says so.                                                                                                                                                                |
| **Hidden gems**                     | Instagram reels posted under the chosen city's hidden-gem hashtags (_#hiddengemsofmumbai_, _#hiddengemsofvadodara_), one per screen, credited to their creator, with directions. A checked list ships with the app; new posts are added live once an Instagram Business account is connected.                                       |

No login, and nothing personal is kept. It works in **English, ગુજરાતી, हिंदी and मराठी**, on the web (installable PWA) and as an **Android app**.

Place data comes from Wikidata and Wikipedia, and every photo is a freely licensed Wikimedia Commons file (up to 3840 px), shown with its author and licence. `node scripts/gujarat/fetch.mjs`, `node scripts/mumbai/fetch.mjs` and `node scripts/maharashtra/fetch.mjs` rebuild them.

**What is live and what is estimated.** Road speeds (with a TomTom key), rain and people's reports are live. How full a place is, is a forecast: a typical curve for its kind, day and hour, corrected by rain, holidays, plans and reports. No free service publishes live crowd counts for places in India.

<p align="center"><img src="docs/images/app-screens.png" alt="Bheed on Android: planning a trip, the journey answer, the live crowd map, and the app in Hindi" width="100%"></p>

## How it works

<p align="center"><img src="docs/images/how-it-works.png" alt="How Bheed works: signals feed a forecast; every mode and departure is scored; a pool of near-best, not-packed options is formed; an anti-herd weighted draw picks your suggestion, which is fed back into the forecast" width="100%"></p>

1. **Forecast.** Every place and transport corridor has a modelled crowd curve for each half hour of a weekday and a weekend. Weather and holidays adjust it (rain fills trains and empties beaches). Rider reports are blended in with weight _n/(n+3)_, and plans, handed-out suggestions and views add demand.
2. **Score.** Every _(mode × departure time)_ option gets a score: `0.5 × crowd on board + 0.3 × traffic delay + 0.2 × crowd on arrival`, plus effort and rain penalties for walking and cycling.
3. **Pick, never argmax.** Options close to the best (within 0.15) that aren't packed on board form a pool. One is drawn with probability ∝ _room² × closeness_, seeded by an anonymous device id. The same person keeps the same advice; different people are spread out.
4. **Feed back.** Each fresh suggestion is counted as demand, so the next person is steered towards the room that's left.

### Does it work?

`pnpm simulate` sends 150 people to Juhu Beach for 6 PM on a Saturday:

| Scenario                                    | Peak crowd |
| ------------------------------------------- | ---------- |
| A "same answer for everyone" app            | **96%**    |
| Bheed (anti-herd suggestions with feedback) | **79%**    |

No new trains or roads are needed; it's just better timing.

## Architecture

<p align="center"><img src="docs/images/architecture.png" alt="Architecture: web app, story site and Android app call one API route handler on Vercel in Mumbai, which runs the @bheed/core forecast and recommender over @bheed/data, with Upstash Redis for storage and Open-Meteo for weather" width="100%"></p>

One TypeScript core serves every surface. The API is a single router that runs as a Next.js route handler on Vercel, as AWS Lambda, or locally. The Android app ships the planner as a static export and calls the same API.

| Layer                    | Technology                                                                                            |
| ------------------------ | ----------------------------------------------------------------------------------------------------- |
| Web app, PWA, story site | Next.js 15, React 19, CSS Modules, Framer Motion, GSAP + Lenis, React Three Fiber                     |
| Android                  | Capacitor 8 (static export of the planner), signed release APKs                                       |
| Map                      | MapLibre GL with OpenFreeMap vector tiles (OpenStreetMap data)                                        |
| API                      | TypeScript router, zod, structured JSON logs; Vercel Functions in Mumbai                              |
| Data                     | Upstash Redis (reports, plans, counters with TTLs); in-memory and DynamoDB stores share one interface |
| Context                  | Open-Meteo rain forecasts; Indian public holidays                                                     |
| Quality                  | Vitest (144 tests, 100% coverage on the core), strict TypeScript, ESLint, Prettier, GitHub Actions CI |

## Repository layout

```
apps/web/              Next.js app: story site (/), planner PWA (/app), API route (/api)
apps/web/android/      Capacitor Android project
packages/core/         Forecast, journey composer, anti-herd recommender (pure TS, 100% covered)
packages/data/         Cities, places, transport corridors, seeded crowd curves, holidays
services/api/          API router, stores (Redis / DynamoDB / memory), traffic, Lambda handlers
scripts/simulate.ts    Herd vs anti-herd simulation (feeds the site's proof chapter)
infra/template.yaml    AWS SAM stack (alternative deployment)
docs/                  Idea brief, build summary, architecture, product overview, Android, demo script
```

## Getting started

**Requirements:** Node.js 22+ and pnpm 11.

```bash
git clone https://github.com/avishrakshe/Bheed.git
cd Bheed
pnpm install
cp apps/web/.env.example apps/web/.env.local
pnpm dev
```

- Story site: <http://localhost:3000>
- Planner: <http://localhost:3000/app/>
- API: <http://localhost:8787>, an in-memory store with the same TTL behaviour, and real Open-Meteo rain forecasts

| Variable                                       | Purpose                                                                                                                                                         |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL`                          | API base URL for local development (`http://localhost:8787`). Leave unset on Vercel, where the site calls its own `/api`.                                       |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN`         | Upstash Redis credentials (server only). Without them the API uses an in-memory store.                                                                          |
| `NEXT_PUBLIC_REPO_URL`, `NEXT_PUBLIC_DEMO_URL` | Links shown in the site footer.                                                                                                                                 |
| `IG_ACCESS_TOKEN`, `IG_USER_ID`                | Instagram Graph API token and Business/Creator account id for live hashtag reels (server only). Without them the Hidden tab links to Instagram instead.         |
| `TOMTOM_KEY`                                   | [TomTom](https://developer.tomtom.com) key for measured road speeds (server only). The free plan needs no card; the API stays under its 20,000 lookups a month. |
| `TOMTOM_TILES_KEY`                             | A second TomTom key for the live traffic layer on the map (200,000 free tiles a month). Browsers see this one, so keep it separate from `TOMTOM_KEY`.           |

## Testing and quality

```bash
pnpm test             # unit + end-to-end API tests (Vitest)
pnpm test:coverage    # enforces 100% coverage on packages/core
pnpm typecheck        # strict TypeScript across the workspace
pnpm lint             # ESLint (typescript-eslint strict, React Hooks, jsx-a11y)
pnpm format:check     # Prettier
pnpm simulate         # herd vs anti-herd peaks; writes apps/web/src/data/simulation.json
```

CI runs all of these, plus both builds, on every push.

## Deployment

**Web and API (Vercel).** One project (`bheed`, root directory `apps/web`) serves the pages and the API. Functions are pinned to Mumbai (`bom1`). Connect Upstash Redis from the Vercel Marketplace to provide the `KV_REST_API_*` variables.

```bash
vercel deploy --prod
```

**Android.** This needs JDK 21 and the Android SDK; see [docs/ANDROID.md](docs/ANDROID.md) for signing, wireless debugging and troubleshooting.

```bash
cd apps/web
pnpm mobile:apk   # static export + cap sync + debug & release APKs into <repo>/release
pnpm mobile:run   # build and install the debug APK on connected devices
```

> Don't deploy to Vercel while a mobile build is running: the static export temporarily moves the API route aside.

<details>
<summary><b>AWS (alternative deployment)</b></summary>

The backend also deploys to `ap-south-1` with the AWS SAM CLI (API Gateway, Lambda, DynamoDB with TTL, EventBridge Scheduler, CloudWatch, Budgets):

```bash
pnpm --filter @bheed/api build
cd infra
sam deploy --guided --region ap-south-1 \
  --parameter-overrides AlertEmail=you@example.com AllowedOrigins=https://main.<appid>.amplifyapp.com,http://localhost:3000
```

Connect the repository in AWS Amplify (`amplify.yml` is included) and set `NEXT_PUBLIC_API_URL` to the stack's `ApiUrl`. To use traffic-aware road times from Amazon Location Service, redeploy with `TrafficProvider=amazon`. For live roads, pass `--tomtom-key` and `--tomtom-tiles-key` to `scripts/aws.mjs`.

</details>

## Privacy

- **No accounts and no personal data.** The browser keeps a random device UUID, never linked to a person.
- **Everything expires.** Every record stored against a device (reports, plans, suggestion markers) expires within **72 hours**. Aggregate counters expire a day after their time slot.
- **Location is used, not kept.** What is near you is worked out on your device. Your starting point is sent with a journey request to plan the route, and isn't stored. The optional live-traffic mode caches routes by a coarse ~1 km grid cell only.

## Documentation

| Document                                     | Contents                                                            |
| -------------------------------------------- | ------------------------------------------------------------------- |
| [Idea brief](docs/IDEA_BRIEF.md)             | The problem, the solution, why it can work, impact                  |
| [Build summary](docs/BUILD_SUMMARY.md)       | How it was built, phase by phase, and the real-phone debugging pass |
| [Product overview](docs/PRODUCT_OVERVIEW.md) | Who it's for, what's different, research behind it, honest limits   |
| [Architecture](docs/ARCHITECTURE.md)         | Forecast model, recommender, API and data in depth                  |
| [Android](docs/ANDROID.md)                   | Building, signing, installing and debugging the app                 |
| [Demo script](docs/DEMO_SCRIPT.md)           | The demo video, scene by scene                                      |
| [Submission](docs/SUBMISSION.md)             | Deliverables at a glance                                            |

## Roadmap

- Pilot with a group of daily riders to seed real reports on key lines
- Live train positions where open data allows
- Festival modes (e.g. Ganpati visarjan routes) built with organisers
- Deeper coverage for Delhi, Bengaluru, Chennai and Hyderabad, then the cities marked _coming soon_

## License

[MIT](LICENSE). Fonts are self-hosted under their own licences; see [apps/web/src/fonts/README.md](apps/web/src/fonts/README.md).

<div align="center"><sub><b>Because everyone is the crowd.</b></sub></div>
