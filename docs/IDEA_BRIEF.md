# Idea brief: Bheed

**One line.** A journey planner that tells you how crowded your train, bus, road and destination will be, and gives each person a different time to go so the advice stays true.

**The insight.** Crowd information fails in a specific way: when everyone sees the same forecast and acts on it, the forecast breaks. The quiet slot becomes the packed slot; the "too crowded" Saturday becomes the empty one (the El Farol Bar problem, Brian Arthur, 1994). Helbing et al. ("Volatile Decision Dynamics", arXiv cond-mat/0112479) showed forecasts get invalidated by reactions to them and that user-specific recommendations reduce overreaction; Krall et al. (2021, arXiv 2105.11790) showed that not sending everyone the same information prevents delay-induced congestion.

**The gap.** Google Maps, Yatri, Chalo and crowd apps each cover one slice (road, train location, buses, places) and all show every user the same answer. Nobody combines destination crowd, transit crowd and road traffic into one journey answer, and nobody coordinates users.

**The product.** Search "Juhu Beach, Saturday 6 PM". Get the destination crowd on arrival, every mode with crowd, traffic and time, and a personal suggestion ("Leave 4:15 by local: seats likely, ~30% less crowded"). Tap "I'm going" or report the crowd in one tap. No login; nothing personal is kept, and device records expire in 72 hours.

**Why it can work.** Prabhakar's Bengaluru pilot with Infosys commuters doubled off-peak commuting with modest incentives, and Singapore's INSINC found 20% of commuters make 76% of peak trips: a small, movable group matters. Transit app reports crowdsourced crowding predictions at about 88% of hardware-counter accuracy, so rider reports are a usable signal from day one.

**Proof so far.** A simulation of 150 people who all want Juhu at 6 PM: a "same answer" app gives a 96% peak; Bheed's anti-herd sampling with feedback gives 79%.

**Scale.** ~93 lakh daily Mumbai suburban riders (The Week, March 2026); festival crowds (Ganpati, Durga Puja, Kumbh) where spreading arrivals is a safety issue; a city-by-city rollout across India in English, Hindi and Marathi first.

**Built on.** AWS serverless (Amplify, API Gateway, Lambda, DynamoDB with TTL, EventBridge Scheduler, Amazon Location Service, CloudWatch, Budgets) for near-zero idle cost and festival-day spikes.
