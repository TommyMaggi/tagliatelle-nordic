# Verified demo cases

Checked on 3 Dec 2026 against the live Keenable Time Machine API with `python3 scripts/find_demo_cases.py`
(raw output: [demo-cases-scan.md](demo-cases-scan.md)). Every quote below was found word for word in the saved copy
or in today's page. Each case costs $0.008 in Keenable reads (one Time Machine fetch and one live fetch);
listing the saved copies is free.

All 10 pages we tried answer `200` on `/v1/time-machine/versions` with 8 to 25 monthly copies since 2023.

## 1. Adobe General Terms of Use: the AI training promise (slide only, not live)

- Page: `https://www.adobe.com/legal/terms.html`, date **1 Jun 2024**, saved copy `acquired_at` **2024-03-01T09:03:11Z** (15 copies since 2023).
- Why it lands: in June 2024 Adobe's terms update caused a public backlash about access to users' content for AI.
  The March 2024 copy says nothing about generative AI training; today's page promises it in several places.
- Today, not in the 2024 copy:
  - "We will not use your Content to train generative AI models except for Content you chose to submit to the Adobe Stock marketplace…"
  - "This license does not give us permission to train generative AI models with your or your customers’ content."
  - "You have the right to opt out of us performing Content Analytics using your Content…"
- Disputes: the arbitration sentence now adds "…and also its Mass Arbitration Procedures and Guidelines…".
- Not live on stage: Keenable's live read of this page sometimes drops bold words or most of the text (Andrea,
  3 Dec); the agent now refuses incomplete reads, but a complete audit takes 24 to 42 s.
- Plain diff: 42 sentences edited, 31 removed, 153 added. Many edits are renames ("Additional Terms" became
  "Product Specific Terms"); the AI audit must lead with the AI and arbitration clauses.

## 2. Notion pricing: credit for removed members withdrawn (lead case, live)

- Page: `https://www.notion.so/pricing`, date **1 Jun 2024**, saved copy `acquired_at` **2024-05-19T02:55:42Z** (19 copies). Found by Andrea.
- 2024: "If you removed members, your account will be credited in the same way."
- Today: "If you removed members, you will not receive credit but instead will still have use of that seat for a different user for the remainder of the billing period."
- Also changed: "Notion AI Writing Suite" data sharing now goes to "AI subprocessors" instead of "our partners".
- Claude audit on boat (Nicola): 9 clauses in 15 s, Keenable $0.012; the credit clause is the first free-preview clause, critical.

## 3. OpenAI Terms of Use: fast backup

- Page: `https://openai.com/policies/terms-of-use/`, date **1 Jun 2024**, saved copy `acquired_at` **2024-05-24T05:06:48Z** (12 copies).
- The contracting party changed: "OpenAI, L.L.C." became "OpenAI OpCo, LLC".
- 19 sentences edited, 4 removed, 10 added. Claude audit about 6 s: the safe choice if the network is slow.

## Pages to avoid on stage

- `stripe.com/pricing` and `github.com/pricing`: the 2024 copies are laid out differently from today (prices in
  tables), so a text diff reports many "added" or "removed" prices that only moved. Risk of false changes.
- `adobe.com/creativecloud/plans.html`: the saved copies are short (about 3,400 characters), little to show.
- `anthropic.com/legal/consumer-terms`: saved copies only from Feb 2026.
