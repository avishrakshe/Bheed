# भीड़ Bheed

_Everyone had the same idea. Be the one who didn't._

Bheed is crowd-aware journey planning for Indian cities, starting with Mumbai. Ask for "Juhu Beach, Saturday 6 PM" and you get one journey answer: how crowded the beach will be when you arrive, every way to get there (local train, metro, BEST bus, road) with its crowd, traffic and total time, and **a personal suggestion** such as _"Leave 5:30 by local: seats likely, ~30% less crowded."_ Different people get different suggestions, spread in proportion to the room each time slot has left, so the advice doesn't create the very crowd it warns about. In a simulation of 150 people who all want Juhu at 6 PM, a "same answer for everyone" app produces a **96%** peak; Bheed's anti-herd suggestions bring it down to **79%**.

![Architecture](docs/ARCHITECTURE.png)

## What's in the repo

```
apps/web/            Next.js 15: the scroll story (/), the PWA (/app) and the API route (/api) on Vercel
apps/web/android/    Capacitor Android app (the /app planner as a static export)
services/api/        Lambda handlers: HTTP API + scheduled weather refresh (TypeScript, esbuild)
packages/core/       Pure forecast, anti-herd recommender and journey composer (100% unit-tested)
packages/data/       Cities, places, corridors and seeded baseline curves
infra/template.yaml  AWS SAM: API Gateway, Lambda, DynamoDB, EventBridge Scheduler, CloudWatch, Budgets
scripts/simulate.ts  Herd vs anti-herd simulation (feeds the site's proof chapter)
docs/                Product overview, architecture, idea brief, demo script, build summary
```

## Run it locally

Requires Node 22+ and pnpm 11.

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local   # NEXT_PUBLIC_API_URL=http://localhost:8787
pnpm dev                                       # API on :8787 (in-memory store), site on :3000
```

Open <http://localhost:3000> for the story and <http://localhost:3000/app/> for the app. The local API uses the same router as the Lambda, on an in-memory store with the same TTL semantics as DynamoDB, and pulls real rain forecasts from Open-Meteo at startup.

## Test

```bash
pnpm test            # all unit + API end-to-end tests (Vitest)
pnpm test:coverage   # enforces 100% coverage on packages/core
pnpm typecheck && pnpm lint && pnpm format:check
pnpm simulate        # prints the herd vs anti-herd peaks and writes apps/web/src/data/simulation.json
```

CI (GitHub Actions) runs typecheck, lint, format check, tests with coverage, the simulation and both builds on every push.

## Live

- Website and PWA: <https://bheed-seven.vercel.app> (planner at [/app/](https://bheed-seven.vercel.app/app/))
- API: `https://bheed-seven.vercel.app/api` (`/cities/`, `/places/`, `/forecast/`, `/map/`, `/stats/`, `POST /journey/`, `/report/`, `/plan/`)
- Android app: [download the latest APK](https://github.com/avishrakshe/Bheed/releases/latest/download/bheed.apk) (also linked from the site), or see all [GitHub releases](https://github.com/avishrakshe/Bheed/releases); build and debugging guide in [docs/ANDROID.md](docs/ANDROID.md)
- Demo video (2:55): <https://youtu.be/PKUdo_GJIs8>
- Submission (idea brief, build summary, demo video): [docs/SUBMISSION.md](docs/SUBMISSION.md)

## Deploy (Vercel)

One Vercel project (`bheed`, root directory `apps/web`) serves the pages and the API. The same router as the Lambda runs in a Next.js route handler (`apps/web/src/app/api/[...path]/route.ts`), with functions pinned to Mumbai (`bom1`). Data lives in Upstash Redis (Mumbai, free plan, Vercel Marketplace), which is connected through the `KV_REST_API_URL` / `KV_REST_API_TOKEN` environment variables. Without them the API falls back to an in-memory store. Weather refreshes in the background at most every 30 minutes, triggered by traffic.

```bash
vercel deploy --prod     # from the repo root
```

## Deploy (AWS, alternative)

The original AWS stack still works. The backend runs in `ap-south-1` (Mumbai). You need the AWS CLI and the SAM CLI, with credentials for your account.

```bash
pnpm --filter @bheed/api build                 # bundles dist/api and dist/refresh with esbuild (no Docker)
cd infra
sam deploy --guided --region ap-south-1 \
  --parameter-overrides AlertEmail=you@example.com AllowedOrigins=https://main.<appid>.amplifyapp.com,http://localhost:3000
```

The stack outputs `ApiUrl`. Then in the AWS Amplify console connect this GitHub repository (Amplify picks up `amplify.yml`), set `NEXT_PUBLIC_API_URL` to `ApiUrl`, and deploy. To use traffic-aware road times from Amazon Location Service instead of the typical-traffic model, redeploy with `TrafficProvider=amazon`; the UI labels which one is in use. Confirm the SNS email subscription so the budget and 5xx alarms reach you.

## How it works, in one paragraph

Every place and transport corridor has a seeded baseline crowd curve for each half hour of a weekday and a weekend (modelled, labelled as such). Weather (Open-Meteo) and holidays nudge it: rain fills trains and empties beaches. Live signals correct it: rider reports (seat / standing / packed) are blended in with weight n/(n+3) and smoothed over two slots; "I'm going" plans, suggestions handed out and people checking add demand. The journey composer scores every (mode × departure time) option as 0.5 × crowd on board + 0.3 × traffic delay + 0.2 × crowd on arrival, and the anti-herd recommender then picks one by weighted sampling (room² × closeness), seeded by a hash of your anonymous device id, never by argmax. Each fresh suggestion is fed back into the forecast. Details in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/PRODUCT_OVERVIEW.md](docs/PRODUCT_OVERVIEW.md).

## Privacy

No logins and no personal data. The browser keeps a random device UUID; every record stored against it (report, plan and suggestion markers) expires within 72 hours via DynamoDB TTL, and aggregate counters expire a day after their slot.

## Licence

[MIT](LICENSE). Fonts are self-hosted under their own licences; see [apps/web/src/fonts/README.md](apps/web/src/fonts/README.md).
