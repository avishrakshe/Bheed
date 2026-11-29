# Bheed architecture

![Architecture](ARCHITECTURE.png)

Everything runs serverless in **ap-south-1 (Mumbai)**, close to the users, and costs close to nothing when idle.

## Services and why each was chosen

| Service                                                    | Role                                                  | Why                                                                                                                                                                                                                                                                                                            |
| ---------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AWS Amplify Hosting**                                    | Serves the static Next.js export (story + PWA)        | CloudFront CDN and HTTPS out of the box, and CI from the GitHub repo: every push to `main` rebuilds the site. A static export means no servers to run for the frontend.                                                                                                                                        |
| **API Gateway (HTTP API)**                                 | Public JSON API, CORS, throttling                     | Cheapest API Gateway flavour, with built-in CORS (restricted to the Amplify domain and localhost) and per-route throttling as a first line of rate limiting.                                                                                                                                                   |
| **AWS Lambda** (`bheed-api`, Node 22, arm64, 256 MB)       | All API routes                                        | Pay per request suits spiky traffic: quiet at 3 AM, heavy at 6 PM, and very heavy on festival days, without paying for idle capacity.                                                                                                                                                                          |
| **Amazon DynamoDB** (`BheedTable`, on-demand)              | Counters, dedupe markers, route cache, weather, stats | Atomic `UpdateItem ADD` counters make concurrent reports safe without locks; conditional writes give "one report per device per slot"; **TTL deletes every user-generated record**, which is how the 72-hour privacy promise is enforced. On-demand billing means zero cost when idle.                         |
| **Amazon EventBridge Scheduler**                           | Runs `bheed-refresh` every 30 minutes                 | Keeps rain forecasts (Open-Meteo) and holidays in DynamoDB so API requests never wait on a third-party call.                                                                                                                                                                                                   |
| **Amazon Location Service** (geo-routes `CalculateRoutes`) | Optional traffic-aware road times at a departure time | Real traffic for the road option. Off by default (`TrafficProvider=typical`); when on, two calls per trip (with and without traffic) give the delay ratio, cached for 10 minutes per (origin cell, destination, slot). Any failure falls back to the typical-traffic model, and the UI says which one it used. |
| **Amazon CloudWatch**                                      | JSON logs, dashboard, 5xx alarm                       | Structured one-line JSON logs are queryable in Logs Insights; the `bheed` dashboard shows requests, 4xx/5xx, p50/p95 latency, Lambda errors and DynamoDB capacity; an alarm emails on 5 or more 5xx in 5 minutes.                                                                                              |
| **AWS Budgets**                                            | $1 monthly budget with actual and forecast alerts     | Cost safety: an email arrives before the bill surprises anyone.                                                                                                                                                                                                                                                |

## Data model: one DynamoDB table

| PK                       | SK                                                           | Attributes                                                 | TTL                                                             |
| ------------------------ | ------------------------------------------------------------ | ---------------------------------------------------------- | --------------------------------------------------------------- |
| `P#<placeOrCorridorId>`  | `S#<YYYY-MM-DDTHH:mm>`                                       | `seat`, `standing`, `packed`, `plans`, `views`, `assigned` | a day after the slot, never more than 72 h after the last write |
| `D#<deviceId>`           | `R#<id>#<slot>` / `P#<id>#<slot>` / `A#<destination>#<slot>` | the value (report level, or the suggestion handed out)     | 48 h                                                            |
| `D#<deviceId>`           | `RL#<minute>`                                                | `hits` (rate limit)                                        | 2 min                                                           |
| `ROUTE#<cell>>dest>road` | `S#<slot>`                                                   | cached road estimate                                       | 10 min                                                          |
| `META`                   | `WEATHER#<cityId>`                                           | `rainByHour`, `holidays`                                   | 3 days                                                          |
| `META`                   | `STATS`                                                      | `reports`, `plans`, `journeys`                             | none (aggregate only)                                           |

Reads ignore items whose `ttl` has passed, because DynamoDB's TTL sweep can lag by hours.

## API

| Method | Path                  | Notes                                                                                          |
| ------ | --------------------- | ---------------------------------------------------------------------------------------------- |
| GET    | `/cities`             | Cities with state, status (live / starter / coming soon) and modes                             |
| GET    | `/places?cityId=`     | Destinations and corridors with stops                                                          |
| GET    | `/forecast?id=&date=` | 48 slots: occupancy, level, confidence, reports, plans, weekend-paradox badge                  |
| POST   | `/journey`            | Per-mode options, ranked options, the personal suggestion, destination crowd on arrival, badge |
| POST   | `/report`             | Current slot only, one per device per place per slot                                           |
| POST   | `/plan`               | Within the next 72 hours, one per device per place per slot                                    |
| GET    | `/stats`              | Totals for the live counter on the site                                                        |

Inputs are validated with zod and errors come back as `{ error: { code, message, details } }` with 4xx statuses. POST routes are rate-limited to 30 per device per minute, on top of API Gateway throttling (burst 50, 25 req/s).

## Key engineering decisions

- **Pure core.** `packages/core` has no I/O: slot maths, forecast, recommender and journey composer are plain functions with 100% test coverage. The Lambda, the local dev server and the simulation all reuse them.
- **IST slots as strings.** A slot is `"2026-11-28T18:00"` in India Standard Time. All arithmetic goes through UTC instants, so it is correct across midnight and month ends whatever the server's time zone.
- **Weighted sampling, never argmax.** Argmax is what creates herds. A deterministic hash of `deviceId | desired slot` makes the sample stable for one person and spread across people.
- **Stable advice.** The first suggestion a device gets for a query is stored (48 h); asking again returns the same one even as other people's choices shift the forecast.
- **Smoothing only what's noisy.** Live rider reports are averaged over two slots to damp overreaction. Baselines and committed plans are not smoothed.
- **Seeded baselines, labelled.** Curves are Gaussian peaks on known rhythms (`packages/data/src/curves.ts`). They are presented as seeded baselines everywhere, and reports correct them.
- **Static frontend.** `output: 'export'` means the whole site is files on a CDN; the 3D scene (three.js via React Three Fiber) is lazy-loaded after first paint and paused off-screen.
- **No Docker needed.** Lambdas are bundled with esbuild into `services/api/dist/*`, and SAM deploys those folders directly.

## Monthly cost estimate

Assuming 10,000 journeys, 5,000 reports and 50,000 page views a month:

| Item                                                | Estimate                                          |
| --------------------------------------------------- | ------------------------------------------------- |
| Lambda (≈80k invocations, 256 MB, ~60 ms)           | within free tier, otherwise < $0.05               |
| API Gateway HTTP API (≈80k requests)                | ≈ $0.08                                           |
| DynamoDB on-demand (≈200k writes, 300k reads)       | ≈ $0.35                                           |
| EventBridge Scheduler (1,440 runs) + refresh Lambda | ≈ $0.00                                           |
| CloudWatch (logs ≈ 0.2 GB, 1 dashboard, 1 alarm)    | ≈ $0.10 within free tier allowances               |
| Amplify Hosting (builds + ≈ 5 GB transfer)          | within free tier, otherwise ≈ $0.50               |
| Amazon Location (off by default)                    | $0                                                |
| **Total**                                           | **well under $1**, guarded by the $1 budget alert |

## Roadmap

1. Real calibration: replace seeded baselines with curves learned from rider reports per corridor and weekday.
2. Festival mode: dedicated profiles and crowd caps for Ganpati, Durga Puja and Kumbh-scale events, with authority dashboards.
3. Multi-leg journeys (train + bus), and Mumbai Metro lines 2A and 7.
4. Incentives in the Prabhakar mould: small rewards for taking the suggested off-peak slot.
5. More cities from the "coming soon" list, and Bengali, Tamil and Telugu.
