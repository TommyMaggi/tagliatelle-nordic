# Verification of cases.json (3 Dec 2026)

- Raw research: Antigravity (cases_eu.json 47 cases, cases_world.json 51 cases).
- Checked: ALL 98 cases (not a sample). 12 read-only verifier subagents opened the sources with Keenable (fetch/search); the coordinator independently re-checked key figures (Adobe USD 150M, Qantas AUD 100M / 86,597, Amazon USD 2.5B / 35M, Microsoft AU 2.7M): all matched.
- Result: 60 confirmed, 38 corrected, 0 removed (no case was false or unverifiable).
- All original source URLs were vertexaisearch redirect links (not openable): replaced with direct sources opened by the verifiers (`sources` field).
- EUR conversions made by Antigravity were removed. Amounts are now in `amount` (original currency, kind, status). `eur_estimate` is an indicative conversion at approximate 2025 rates (USD 0.88, CAD 0.63, AUD 0.58, NZD 0.52, GBP 1.17, PLN 0.235, KRW 0.00063, INR 0.0101, BRL 0.16), for chart scaling only: an ESTIMATE, not from sources.
- Removed figures not found in any source (e.g. W-10 "26M purchases", W-12 "90-120M accounts", EU-02 "300,000" -> 200,000, W-39 "~1,000 investors", EU-21 "~2,600 / GBP 7.2-7.8M", EU-38 "8 patterns"), counts that were not affected people (W-24 botnet machines, W-38 products, W-49 Facebook users, EU-30 garments), and threatened but not imposed fines (W-49).
- Amount statuses added: e.g. EU-08 EUR 15M annulled, EU-22 partly annulled, EU-11 not final, W-08 proposed order.
- Archive evidence claims corrected: W-01, W-02, W-04, W-48, EU-25, EU-47 -> not reported; W-27, EU-39 -> disputed; W-13 -> used.
- Fit ratings: 19 changed in review to avoid forced conclusions (see `fit_changed_in_review`). Final: 30 clearly, 53 partly, 15 little.
- Text fields rewritten by Antigravity from the verifiers' corrections (58 cases had unverified details removed); structured fields re-imposed by verify/build_cases.py.
- Details per case: verify/result_*.json and the `verification` field.
