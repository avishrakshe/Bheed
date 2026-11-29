# Build summary

Status of each phase of the build plan, as of 29 November 2026.

## Phase 0: workspace and scaffolding · done

- All caches and temp files on D: (pnpm store `D:\.pnpm-store`, npm cache and temp under `D:\DevCache`), set per session rather than machine-wide.
- pnpm monorepo, strict TypeScript (`noUncheckedIndexedAccess`), ESLint (typescript-eslint strict, Next, React Hooks, jsx-a11y), Prettier, and GitHub Actions CI (typecheck, lint, format, tests with coverage, simulation, builds).

## Phase 1: core and data · done

- `packages/core`: IST slot maths, forecast (context, reports, demand, levels, confidence, report smoothing), weekend-paradox badge, anti-herd recommender, journey composer. **100% statement, branch, function and line coverage**, enforced in CI.
- `packages/data`: Mumbai in full (Western and Central lines in both directions, Metro Line 1, five BEST corridors, six road corridors, 12 destinations); Delhi, Bengaluru and Pune at starter level; eight more cities listed as coming soon; seeded Gaussian baseline curves; fixed-date holidays.
- `scripts/simulate.ts`: 150 people, Juhu, Saturday 6 PM. Peak occupancy **96% (normal app) → 79% (Bheed)**.

## Phase 2: API and infrastructure · code done, not yet deployed

- Lambda API (7 routes, zod validation, structured JSON logs, per-device rate limit, stable per-device advice, feedback into the forecast) and weather-refresh Lambda, with DynamoDB and in-memory stores sharing one interface.
- Amazon Location `CalculateRoutes` adapter written against the installed `@aws-sdk/client-geo-routes` types (`DepartureTime`, `Traffic.Usage`), tested with a mocked client, off by default.
- End-to-end API tests on the in-memory store cover every route, the 72-hour window, deduplication, rate limiting, rain effects and the paradox badge.
- `infra/template.yaml` (SAM): HTTP API with CORS and throttling, both Lambdas, DynamoDB with TTL, EventBridge Scheduler, CloudWatch dashboard and 5xx alarm, SNS email, $1 budget.
- **Pending:** `sam deploy --guided` needs an AWS account with the AWS and SAM CLIs. Whether Amazon Location routes are available on the account's plan also needs checking at deploy time.

## Phase 3: the app · done locally

- `/app/` PWA: journey search (city by state with auto-detect, from current location or a station, Now / Today / Tomorrow / Weekend, ±30 min to ±2 h), journey result (destination card, paradox badge, ticket-style suggestion, mode cards with reasons, other times, "I'm going"), 48-bar day timeline, one-tap reports with haptics, settings with English / हिंदी / मराठी and the privacy note. Manifest, service worker with an offline shell, and icons.
- Verified in desktop Chrome against the local API: a full search-to-result flow, plans and reports, with no console errors.
- **Pending:** a check on a real phone over mobile data once deployed.

## Phase 4: the story · done locally

- Nine chapters: hero diorama, the 6 PM rush (scroll-driven clock, filling bus and train, road turning red), the weekend paradox, the gap tickets, the signal pipes, the anti-herd gates driven by the real simulation output, a live mini app with the `/stats` counter, India pins, and the railway-map architecture with research cards and a CTA.
- 3D with React Three Fiber, built in code (no downloaded models); lazy-loaded after first paint; render loop paused when covered; lighter scene and DPR cap on phones; reduced motion gives a still frame and static chapters.
- **Pending:** frame-rate check on a mid-range Android and Lighthouse runs on the deployed URL.

## Phase 5: deploy · pending

Connect the repo in Amplify (`amplify.yml` included), set `NEXT_PUBLIC_API_URL`, add a custom subdomain if available, and open the CloudWatch dashboard. See the README's Deploy section.

## Phase 6: real data and material · pending

Seed real reports and plans with 15–20 people, take screenshots and record the GIF and demo video (`docs/DEMO_SCRIPT.md`).
