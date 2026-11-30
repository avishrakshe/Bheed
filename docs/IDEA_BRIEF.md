# Idea brief: Bheed (भीड़, "crowd")

**One line.** A journey planner for Indian cities that tells you how crowded your train, metro, bus, road and destination will be, compares every way to get there, and gives each person a slightly different time to go, so the advice doesn't create the crowd it warns about.

## The problem

1. **You find out it's packed only when you're in it.** Around 93 lakh people ride Mumbai's suburban trains every day (The Week, March 2026). Beaches, temples, malls and stations have the same rush hours, and nobody can see them coming.
2. **Crowd forecasts break themselves.** When everyone sees the same "it'll be quiet at 5" forecast and acts on it, 5 o'clock becomes the rush. If everyone expects a crowd, everyone stays home and it's empty. This is the El Farol Bar problem (Brian Arthur, 1994). Helbing et al. ("Volatile Decision Dynamics", arXiv cond-mat/0112479) showed that forecasts get invalidated by reactions to them, and that user-specific recommendations reduce overreaction. Krall et al. (2021, arXiv 2105.11790) showed that not sending everyone the same information prevents delay-induced congestion.
3. **Every tool covers one slice.** Google Maps does roads, Where Is My Train / Yatri do train positions, Chalo does buses, crowd apps do places. None combines destination crowd, on-board crowd and traffic into one answer, and all of them show every user the same answer.

## The solution

Ask "Juhu Beach, Saturday 6 PM, from Andheri". Bheed answers in one screen:

- **A verdict.** Good time to go, busy but manageable, or packed (with how much quieter another time is).
- **The destination when you arrive.** Its crowd level and confidence, plus a weekend-paradox badge when a day is busier or quieter than people expect.
- **Every way to get there.** Local train, metro, BEST bus and cab, plus your own car, bike, cycle or walking. Each shows time, crowd on board (or traffic, or how busy the street is) and delay, with reasons such as "office return rush 5:30–8:30" or "rain likely".
- **A personal suggestion.** For example, "Leave 5:30 PM by local: seats likely, ~30% less crowded". It is chosen by weighted sampling, seeded by your anonymous device, never by "everyone gets the best slot". Each suggestion is fed back into the forecast, so the next person is steered elsewhere.
- **A live crowd map.** Heat, transit lines and places, coloured by crowd now and for the next 12 hours. "Play the day" animates the city, busiest and quietest lists show where to go, and "Plan a trip here" jumps straight into the planner.
- **One-tap rider reports.** Got a seat / standing / packed, blended into the forecast for everyone behind you.

No login. Nothing personal is kept; every device record expires within 72 hours. Available in English, हिंदी and मराठी, on the web (installable PWA) and as an Android app.

## Why it can work

- Prabhakar's Bengaluru pilot with Infosys commuters doubled off-peak commuting with modest incentives. Singapore's INSINC found that 20% of commuters make 76% of peak trips. A small, movable group matters.
- The Transit app reports that crowdsourced crowding predictions reach about 88% of hardware-counter accuracy, so rider reports are a usable signal from day one.
- **Our own proof:** a simulation of 150 people who all want Juhu at 6 PM (`pnpm simulate`). A "same answer for everyone" app produces a **96%** peak; Bheed's anti-herd sampling with feedback brings it to **79%**.

## Impact and scale

Daily commuters get seats and their time back. Festival crowds (Ganpati, Durga Puja, Kumbh) are where spreading arrivals becomes a safety issue. The data model is city-agnostic: Mumbai is live in depth; Delhi, Bengaluru, Pune, Chennai and Hyderabad have starter data; more cities are listed as coming soon.

## Built on

Next.js 15 and React 19 (scroll-story site + PWA), Capacitor 8 (Android), a TypeScript forecast/recommender core with 100% test coverage, Vercel Functions in Mumbai (bom1), Upstash Redis with TTLs, Open-Meteo weather, MapLibre with OpenFreeMap tiles. An AWS serverless deployment (API Gateway, Lambda, DynamoDB, EventBridge, Amazon Location) is included as an alternative.

**Live:** <https://bheed-seven.vercel.app> · **App:** <https://bheed-seven.vercel.app/app/> · **Android APK:** <https://github.com/avishrakshe/Bheed/releases/latest/download/bheed.apk> · **Code:** <https://github.com/avishrakshe/Bheed> · **Demo video:** <https://youtu.be/PKUdo_GJIs8>
