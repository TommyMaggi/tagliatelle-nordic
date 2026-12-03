# AsOfAudit — Forensic Certification of the Web "As It Was on Date X"

> Original idea as written before the build. The product was later renamed **AsItWas**. What we actually built and its contracts are in docs/BRIEF.md and docs/CONTRACTS.md.

> **One-sentence pitch:** An AI auditor that reconstructs and certifies what a company website, price list or policy stated on an exact past date, and issues a dossier that anyone can verify with a license key.

---

## The Problem & Real Cases
When a contract dispute, a B2B chargeback or a regulatory audit breaks out (now made stricter by the **EU AI Act 2026**), proving what a vendor's pricing page, privacy policy or Terms of Service said months earlier takes weeks of manual expert work.

* **Real cases:** from Adobe's **$150M settlement** over online subscription terms, to silent changes of AI clauses in SaaS ToS (e.g. Zoom/Adobe), to small and medium businesses that lose **$50k–$250k** lawsuits because, after overwriting their site, they cannot prove in court which version was live when the contract was signed.
* **Who pays:** Legal, IP and Risk/GRC teams at software, fintech and B2B e-commerce companies, for single certified dossiers (*"Time-Locked Evidence Bundle"*), pre-acquisition checks (M&A) and compliance audits.

---

## Revenue Model (CREEM)
* **Pay-per-Audit:** **$29** one-time for a single certified dossier.
* **Prepaid Packs (Customer Credits):** **$99 for 5 audits** (ideal for legal/GRC teams and for programmatic/agent use).
* **Certificate Verifiable via License Key:** every dossier automatically issues a **CREEM License Key** that anyone can validate publicly through a server-side proxy endpoint (`validate-license`), without ever exposing the CREEM API key to the client.

---

## Getting the Most Out of Keenable and CREEM

### Keenable: power-user moves
* **Free Timeline That Prevents `not_captured`:** `/v1/time-machine/versions` costs **$0** (`fetch.time_machine_versions`) and returns only the `acquired_at` timestamps, without downloading any text. Used with `collapse: "month"` (or `"week"`), we draw an interactive timeline of the snapshots that *really exist* before the judge even clicks: this removes the risk of `not_captured` in the demo, and we pass exactly the chosen `acquired_at` to `/fetch`.
* **Live Unit Economics Ticker:** every Time Machine call returns a `usage` object with the exact cost in dollars (`total.amount_decimal`). We show in the UI, in real time, the real numbers of the call that just ran: *Keenable cost: $0.008 (2 pages) → CREEM price: $29.00 → Real gross margin: 99.97%*.
* **Chain of Custody (`session_id` + `X-Request-Id`):** we group all the calls of a single audit under the same `session_id` (header `X-Keenable-Session-Id`) and store the `X-Request-Id` values returned by Keenable inside the final certificate. It is not an AI summary, it is evidence traceable back to the capture infrastructure.
* **Zero-Leakage Context (`/time-machine/search`):** besides the diff of the single page, we run a historical search with `as_of` and `include_domains` (1 domain per call) to pull out blog posts, announcements or changelogs published *before* the chosen date, guaranteeing zero contamination from the future.

### CREEM: from a simple paywall to a core part of the product
* **License Key = Public Cryptographic Certificate:** on the `checkout.completed` webhook, we generate the dossier, compute the `SHA-256` hash of the whole bundle (`as_of` text, live text, diff, `acquired_at` and Keenable `X-Request-Id`) and bind it to the issued **CREEM License Key**. On the public `/verify` page anyone (a lawyer or a judge in the room) pastes the key: the backend runs `validate-license` server-side and shows the green badge with the verified hash.
* **Agent-to-Agent Commerce (HTTP 402 / "Agent Mode"):** we expose an API/MCP endpoint built for agents. In 20 seconds of the demo we show a second AI agent (e.g. an *M&A Due Diligence Agent*) that requests an audit, hits the CREEM paywall, pays on its own by spending prepaid **Customer Credits**, receives the valid License Key and takes the certified JSON into its reasoning.

### Infrastructure Boost (Optional): Verda Inference API
* The clause-by-clause diff analysis runs on **Verda Inference API** (a sovereign European AI cloud in Helsinki with open-weight models), with Claude as an instant fallback through an env var (`LLM_PROVIDER=verda|claude`): a real selling point on data sovereignty for the EU AI Act, plus automatic eligibility for the Verda bounty with 15 minutes of setup.

---

## Removal Test
* **Without Keenable Time Machine:** an LLM cannot prove that a text existed before a certain date, nor remove data leakage from the future.
* **Without CREEM:** we lose both the global tax-compliant payment collection and the credits for agent purchases, and also the infrastructure of verifiable License Keys that turns a PDF into a forensic certificate that third parties can verify.

---

## Demo Wow Moment (90 seconds)
1. A judge proposes a well-known domain live (e.g. a pricing page or Terms of Service) and a past date in 2024 or 2025.
2. The app queries `/v1/time-machine/versions` ($0) and shows the **real timeline of snapshots**.
3. It generates the **clause-by-clause diff** between that date and today (with exact citations, context from `/time-machine/search` and the **Live Unit Economics Ticker**).
4. It unlocks the dossier through **CREEM**, issues the **License Key** bound to the `SHA-256` hash + `X-Request-Id`, and verifies it instantly on the public `/verify` page.
5. **Final showstopper (20 sec):** a second AI agent buys and validates a dossier on its own via API, spending CREEM Customer Credits.

---

## 8-Hour MVP Plan (4 Developers)

| Stream | Responsibility | Main Deliverables |
| :--- | :--- | :--- |
| **1. Backend Core & Keenable/LLM** | Historical pipeline and AI analysis | REST wrapper over `time-machine/versions`, `time-machine/fetch`, live `fetch` and `time-machine/search` (with `session_id` and `X-Request-Id`); clause-by-clause diff via Verda Inference API (+ Claude fallback); `SHA-256` calculation and reading `usage.total.amount_decimal`. |
| **2. CREEM & Agentic Flow** | Monetization, keys and Agent Mode | One-time product setup ($29 + License Key) and Customer Credits pack ($99/5) on `test-api.creem.io`; `checkout.completed` webhook; `/api/verify` proxy endpoint (`validate-license`); Buyer Agent endpoint/script for autonomous purchase. |
| **3. Frontend UI/UX** | Audit and verification interface | URL input + interactive `/versions` timeline + `as_of` date picker; two-column diff view with critical-clause badges; **Live Unit Economics Ticker**; public `/verify` page with key verification and chain of custody. |
| **4. Integration, Demo & Pitch** | Reliability and storytelling | Fallback on `query_time` of `/v1/search`; 2 pre-tested real cases (e.g. SaaS ToS/Pricing); end-to-end tests; 2-minute backup video and summary post on Discord for Verda. |

---

## Riskiest Assumption & Test in the First 30 Minutes (Go/No-Go)
* **Risk:** Time Machine is disabled by default (`403 Feature not enabled`).
* **Immediate action (T+0 → T+30 min):** immediately fire a `POST /v1/time-machine/versions` call to get the `X-Request-Id`, and ask the Keenable staff present at Startup Sauna to enable the organization. As soon as it is active, test `/versions` on 5 real high-impact domains (ToS/Pricing) to confirm the snapshot density.

---

## Positioning & Competition
* **Estimated competition:** **Low (<10%)** — most teams will stick to standard Search/Fetch, ignoring Time Machine and using CREEM only as a basic checkout, without cryptographic License Keys or Agent-to-Agent purchases.
* **Sources and references:** Keenable Time Machine API, CREEM Licenses & Customer Credits, EU AI Act 2026 regulatory context.
