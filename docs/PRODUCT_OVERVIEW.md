# Bheed: product overview

_भीड़ (bheed) means "crowd" in Hindi._

## The problem

**1. The daily commute.** I want to go to Juhu Beach and I'm leaving at 6 PM, office-leaving hour. The local train is packed, the BEST bus is packed and the road is jammed. I find out only after I'm stuck in it.

**2. The weekend paradox.** On a weekend everyone thinks "it'll be crowded, I'll stay home", so the place is empty and we all missed it. Or everyone thinks "it'll be empty", so everyone goes and it's packed. This is the El Farol Bar problem (W. Brian Arthur, 1994): any prediction that everyone sees and trusts makes itself wrong.

## Who it's for

- **Daily commuters** choosing between the 5:45 and the 6:15, the local and the metro.
- **Weekend outing-goers** heading to sea faces, malls, markets and temples.
- **Students** with flexible hours who can shift a trip by 30 minutes if it's worth it.
- **Families** with children or elders, for whom "packed" is not an option.
- **Tourists** who don't know Mumbai's rhythms yet.

## How it works

1. **Signals.** Riders tap _seat_, _standing_ or _packed_ (one tap, current half hour only). People commit "I'm going" plans. Everyone who asks for a journey counts a little. Rain forecasts (Open-Meteo) and public holidays nudge everything.
2. **Forecast.** Every place and corridor has a seeded baseline for each half hour of a weekday and a weekend. Live signals correct it, and live report spikes are smoothed over two slots so one noisy moment doesn't send everyone running.
3. **Anti-herd suggestion.** Bheed ranks every (mode × departure time) combination, then gives each person _their own_ pick by weighted sampling: slots with more room are more likely, slots near the time you asked for are more likely, but nobody is sent to "the single best slot". Each suggestion is fed back into the forecast the next person sees.

The weekend paradox gets its own signal: if many people are checking a weekend slot but far fewer than usual commit plans, Bheed says **"Quieter than usual: fewer people planning this weekend."** That's how it catches the day everyone stayed home.

## What's different

|                                                    | Destination crowd | Train / bus crowd         | Road traffic | One journey answer | Different advice per person |
| -------------------------------------------------- | ----------------- | ------------------------- | ------------ | ------------------ | --------------------------- |
| Google Maps                                        | Popular times     | Transit crowd predictions | Yes          | Partly             | No                          |
| Yatri (Mumbai local)                               | No                | Live train location only  | No           | No                 | No                          |
| Chalo                                              | No                | BEST buses only           | No           | No                 | No                          |
| Crowd apps (How Busy?, BestTime, student projects) | Yes               | No                        | No           | No                 | No                          |
| **Bheed**                                          | **Yes**           | **Local, metro, BEST**    | **Yes**      | **Yes**            | **Yes**                     |

Every existing app shows every user the same answer. Bheed is the first to combine destination crowd, transit crowd and road traffic into one journey, and to coordinate users so the recommendation stays true.

## Impact

- **Scale.** About 93 lakh people ride Mumbai's suburban trains on a working morning (The Week, March 2026). Moving even a few percent of them by 30 minutes takes real pressure off the peak.
- **Evidence it works.** In our simulation of 150 people who all want Juhu at 6 PM on a Saturday, a "normal app" that shows everyone the quietest slot creates a 96% peak (everyone goes at 5:00). Bheed's anti-herd suggestions keep the peak at 79%. Run it yourself: `pnpm simulate`.
- **Festival safety.** Ganpati visarjan, Durga Puja pandal-hopping and Kumbh-scale gatherings are where crowds become dangerous. Spreading arrivals is a safety feature, not just comfort.
- **Pan-India rollout.** Mumbai ships fully (local, metro, BEST, road, and your own car, bike, cycle or walking). Delhi, Bengaluru, Pune, Hyderabad and Chennai ship at starter level (road traffic, weather, typical patterns). Ahmedabad, Jaipur, Lucknow, Kolkata, Nagpur and Kochi are next. The app is available in English, हिंदी and मराठी, on the web and on Android.

## Research behind it

- **Helbing et al., "Volatile Decision Dynamics"** (arXiv cond-mat/0112479). Forecasts are invalidated by people reacting to them; giving people user-specific recommendations reduces that overreaction.
- **Krall et al., 2021, "Obscuring digital route choice information prevents delay-induced congestion"** (arXiv 2105.11790). Averaging information and not sending everyone the same live information stops collective overreaction.
- **Balaji Prabhakar (Stanford).** An incentive scheme for Infosys commuters in Bengaluru doubled off-peak commuting; Singapore's INSINC programme found that 20% of commuters make 76% of peak trips, so a small, movable group matters a lot.
- **Transit app.** Crowdsourced crowding predictions reach about 88% of the accuracy of hardware passenger counters, so rider reports are a credible signal.

## Honest limits

- Baselines are **modelled**, not measured: Gaussian peaks placed on well-known rhythms (office rush ~9:15 AM inbound and ~6:30 PM outbound, sunset at the sea faces). The UI says so, and rider reports correct them.
- Road times use a **typical-traffic** model (hour × weekday congestion per corridor) unless Amazon Location Service is switched on; the UI labels which one you're seeing.
- Movable festival holidays are added to the calendar once the state gazette is published; only fixed-date holidays are built in.
