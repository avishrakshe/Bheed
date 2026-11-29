# Demo script (3 minutes)

Setup: the live site open on a laptop, the app open on two phones (two different browsers count as two devices). Record to `media/` (git-ignored).

## 0:00–0:20 · Hook

Footage or photo of a packed 6 PM Mumbai local. Then the site's hero: the toy-town street, the red BEST bus, the train on the bridge, the clock at 5:30 PM.

> "Everyone had the same idea. Every evening, lakhs of Mumbaikars make the same choice at the same moment, and we all find out together."

## 0:20–0:45 · The two problems and the gap

Scroll chapter 1: the clock runs to 6:30, the road turns red, the bus fills.

> "Problem one: you only find out it's packed when you're in it."

Scroll chapter 2: two Juhu beaches.

> "Problem two, the weekend paradox: if everyone expects a crowd, everyone stays home. If everyone expects it empty, everyone goes. A prediction everyone trusts makes itself wrong."

Scroll chapter 3: four tickets.

> "Maps, Yatri, Chalo, crowd apps: each solves one slice, and all of them show everyone the same answer."

## 0:45–2:00 · Live on a phone

1. Phone A: open `/app/`, pick **From: Andheri**, **To: Juhu Beach**, **Today at 6:00 PM**, flexibility ±60 min, tap **Find my journey**.
2. Show the destination card (crowd on arrival, confidence), the yellow ticket ("Leave 5:30 · Local · Seats likely · ~xx% less crowded") and the mode cards with the "office return rush" reasons.
3. Phone B: same query. **Point out that the suggestion is different**, and say why: "Bheed spreads us out on purpose."
4. Phone A: tap **I'm going ✓**. Open the day timeline and tap the 6:30 bar.
5. Switch to **Report**, pick the Western line, tap **Packed**: "Thanks: you just helped everyone behind you." Pull up the forecast for that line and show it moved.

## 2:00–2:30 · The anti-herd proof

Scroll the site to chapter 5: 150 people walk to the gates. Toggle **Normal app**: everyone piles into the "quiet" 5:00 PM gate, meter 96%. Toggle **Bheed**: they spread across five gates, meter 79%.

> "This is a real simulation, `pnpm simulate`, not an animation we made up. It builds on Helbing's and Krall's work: personal, not identical, recommendations stop the overreaction."

## 2:30–2:50 · Architecture and India

Chapter 8's railway map: Amplify, API Gateway, Lambda, DynamoDB with TTL, EventBridge, Amazon Location, CloudWatch, a $1 budget. Then chapter 7's pins: Mumbai live; Delhi, Bengaluru, Pune starter; more coming; English, हिंदी, मराठी.

## 2:50–3:00 · Close

> "Why should everyone care? Because everyone is the crowd."

End on the bus driving off with **Plan your next trip →**.
