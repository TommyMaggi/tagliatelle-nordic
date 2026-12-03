# Demo script: about 100 seconds live, 2 minutes on video

Every case below was checked on the live Keenable Time Machine API on 3 Dec 2026
(`docs/VERIFIED_DEMO_CASES.md`, rerun with `python3 scripts/find_demo_cases.py`).

- Public URL: https://box-node-0adf20c0cfe4006a-3000.on.boat.dev (boat). Fallback: `npm --prefix web run dev` on the laptop, http://localhost:3000.
- Run `node buyer-agent/preflight.ts` (~3 s, no keys or purchase) right before rehearsal and before going on stage; proceed only if all 9 checks pass.
- Test card for the CREEM checkout: 4111 1111 1111 1111, any future date, any CVC. Test mode, no real charge.
- Use a browser profile with NO saved cards: the CREEM checkout shows a Google Pay button with the saved card, last 4 digits visible on the projector. Never click it.
- Before going on stage, run Notion pricing once, click **Unlock for $29**, and fill in the checkout up to the Pay button in its own tab. Timed by hand the full form takes 30+ s.
- Open two tabs before going on stage: tab 1 the home page, tab 2 a dossier already sealed on Notion (the safety net).

## Timing

| Time | What we say | What the screen shows |
|---|---|---|
| 0:00–0:10 | "You're a paralegal. The other side changed its terms after your client signed. Can you prove what they said that day?" Scroll once to the five-step diagram: "Keenable finds it, Keenable reads today, the AI finds the changed clauses, CREEM seals it, anyone verifies." | Landing page `/`: hero, then the step diagram |
| 0:10–0:25 | Click **Try the live demo**. "Keenable Time Machine keeps dated copies of the web. Listing them is free." Click **Notion pricing**, then **Find saved copies**. | Timeline: 25 saved copies, the 19 May 2024 copy picked for 1 Jun 2024 |
| 0:25–0:45 | Click **Compare with today** and keep talking while it runs (about 15 s): "Claude compares the two versions clause by clause, and our code checks every quote word for word against Keenable's text, so no quote is invented." | Steps ticking, then the free preview |
| 0:45–0:55 | Read the first clause: in 2024 "your account will be credited", today "you will not receive credit". "That difference is money, and now you can show what the page said." | Preview, clause 1, critical |
| 0:55–1:20 | Switch to the checkout tab filled in before going on stage (email, name, card) and press **Pay**; about 10 s of processing and redirect. "CREEM takes the payment and issues a license key. We activate it with the SHA-256 of the dossier: the key is the seal." | CREEM checkout, then the sealed dossier |
| 1:20–1:30 | Point at the QR: "Don't trust our screen. Scan this with your phone: green. Now change one word: red." A judge scans and taps **Try a tampered copy**. (Laptop fallback: click **Check this seal** and **Try a tampered copy** yourself.) | Judge's phone, or `/verify` green then red |
| 1:30–1:42 | "Keenable costs about one cent per dossier, CREEM 3.9% plus 40 cents: about 92 to 95% gross margin after CREEM's fee and VAT. Paralegal teams buy single dossiers at $29 or packs of 5 at $99, and an agent can spend the pack on its own until CREEM answers 402." | Landing page, **Pricing** (`/#pricing`): $29 and $99. The margin is said out loud or shown on a slide: the app no longer shows it, because customers see that page too. |

QR code: on the boat URL the sealed dossier shows a QR that opens `/verify` with the seal id. Invite one judge to
scan it and press **Try a tampered copy** on their phone. On the laptop fallback do not offer the scan: phones cannot
reach the laptop on the venue Wi-Fi (Andrea, 3 Dec).

If the payment step is slow: switch to tab 2 (sealed Notion dossier) and go straight to **Check this seal**.

## Why not Adobe live

Keenable's live read of adobe.com/legal/terms.html is unstable today: some reads drop bold words ("is **never**
reviewed" arrived as "is reviewed") or return 3,593 of about 78,000 characters. The agent now refuses an incomplete
read (`page_text_incomplete`, PR #31), but a complete read takes 24 to 42 s. Adobe goes on a slide with the quotes
we checked by hand; Notion and OpenAI run live.

## If a judge names a page

- Paste it and pick a date. It works when the timeline shows saved copies on or before that date; if a page only has copies *after* the requested date, AsItWas refuses to compare a newer copy silently and displays the first available date (PRs #53 and #54). Pick **Notion pricing** if no earlier copy exists.
- Avoid pricing pages whose layout changed a lot (stripe.com/pricing, github.com/pricing): a text diff sees prices
  that only moved.
- Fast backup: **OpenAI terms**, about 10 s.

If asked what the seal proves: "That the dossier was not changed after sealing, checked by anyone through CREEM.
What the page said rests on Keenable's dated copy. A qualified timestamp is our next step." Read the two quotes on
stage, not the one-line impact Claude writes under them.

## Video (2 minutes)

Recorded on 3 Dec 2026 on the boat URL (1:57, screen only; the voice-over is added on top). Same path as the live demo,
on a UK online retailer's terms (saved copy of 19 Jun 2021 against today, 12 changes).
The voice-over says "a company", not the retailer's name. Every change it reads is in the sealed dossier
(`aud_8b3b77e4162b4c0493f7`, seal `lki_1LYRc3cng20LjyhFxa2yPL`): returns cut from 100 to 30 days, free shipping from
£19.90 to £39.00, customers with high returns can be barred for up to 12 months, gift cards capped at £170 and valid
for 5 years, orders placed by bots can be cancelled.

Before publishing the video, blur or cut the checkout frames that show a teammate's e-mail address and the saved-card
Google Pay button.

If there is time, add the 15-second agent clip (Nicola's recording of `buyer-agent/buy.ts` with a pack-of-5 key):
an agent buys and verifies a dossier with no human, and gets HTTP 402 when the pack is spent.

## What we never say

- "Certified" for our security: we say "SOC 2 and ISO 27001-aligned controls".
- "Legal advice": a dossier is a record of what a page said and when.
