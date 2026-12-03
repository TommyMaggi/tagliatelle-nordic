# Demo script: 90 seconds live, 2 minutes on video

Every case below was checked on the live Keenable Time Machine API on 3 Dec 2026
(`docs/VERIFIED_DEMO_CASES.md`, rerun with `python3 scripts/find_demo_cases.py`).

- Public URL: https://box-node-0adf20c0cfe4006a-3000.on.boat.dev (boat). Fallback: `npm --prefix web run dev` on the laptop, http://localhost:3000.
- Test card for the CREEM checkout: 4111 1111 1111 1111, any future date, any CVC. Test mode, no real charge.
- Open two tabs before going on stage: tab 1 the home page, tab 2 a dossier already sealed on Notion (the safety net).

## Timing

| Time | What we say | What the screen shows |
|---|---|---|
| 0:00–0:10 | "In June 2024 Adobe changed its terms and its users panicked about AI. Can you prove what the terms said the day you signed?" | Home page |
| 0:10–0:25 | "Keenable Time Machine keeps dated copies of the web. Listing them is free." Click **Notion pricing**, then **Find saved copies**. | Timeline: 19 monthly copies, the 19 May 2024 copy picked for 1 Jun 2024 |
| 0:25–0:45 | Click **Compare with today** and keep talking while it runs (about 15 s): "Claude compares the two versions clause by clause, and our code checks every quote word for word against Keenable's text, so nothing is invented." | Steps ticking, then the free preview |
| 0:45–0:55 | Read the first clause: in 2024 "your account will be credited", today "you will not receive credit". "That is money a finance team can claim, with proof." | Preview, clause 1, critical |
| 0:55–1:10 | Click **Unlock for $29**, pay with the test card. "CREEM takes the payment and issues a license key. We activate it with the SHA-256 of the dossier: the key is the seal." | CREEM checkout, then the sealed dossier with the receipt and the cost ticker |
| 1:10–1:20 | Click **Check this seal**, then **Try a tampered copy**. "Anyone can verify it. Change one word and it turns red." | `/verify` green, then red |
| 1:20–1:30 | "Keenable costs about one cent per dossier, CREEM 3.9% plus 40 cents: about 92 to 95% gross margin after CREEM's fee and VAT. Legal, procurement and M&A teams buy single dossiers at $29 or packs of 5 at $99." | Ticker |

If the payment step is slow: switch to tab 2 (sealed Notion dossier) and go straight to **Check this seal**.

## If a judge names a page

- Paste it and pick a date. It works when the timeline shows saved copies; if it shows none, say so and pick
  **Adobe terms** (lead case: the 2024 copy has no promise on AI training, today it says "We will not use your
  Content to train generative AI models…").
- Avoid pricing pages whose layout changed a lot (stripe.com/pricing, github.com/pricing): a text diff sees prices
  that only moved.
- Fast backup: **OpenAI terms**, about 10 s.

## Video (2 minutes)

Same path as above on Adobe terms, then the 15-second agent moment if the buyer agent is ready
(`node --env-file=.env.local buyer-agent/buy.ts https://www.notion.so/pricing 2024-06-01` with a pack-of-5 key):
an agent buys and verifies a dossier with no human, and gets HTTP 402 when the pack is spent.

## What we never say

- "Certified" for our security: we say "SOC 2 and ISO 27001-aligned controls".
- "Legal advice": a dossier is a record of what a page said and when.
