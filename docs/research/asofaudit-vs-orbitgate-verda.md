# AsOfAudit vs OrbitGate, and whether to use Verda

Research note written at kickoff (3 December 2026) to pick between the two shortlisted ideas. English summary of
the original comparison; the decision it led to is in `docs/BRIEF.md`.

## Verdict

- **Build AsOfAudit**, on one condition checked in the first 30 minutes: Keenable enables Time Machine for our
  organization (it is early access and answers `403` until then).
- It makes both sponsors load-bearing: Keenable Time Machine (plus live fetch and Page Monitors) reads the past and
  the present of a page; a CREEM License Key becomes a tamper-evident seal, next to one-time checkout and credits.
- It has no third-party data source that can break the live demo, and the unit of value (one verifiable dossier
  for $29) is easy for a judge to understand and buy.
- **OrbitGate** (orbital compliance: satellites vs their filings) is more original and visual, but carries three
  concrete risks: Keenable SELECT has no REST endpoint with an API key (MCP or x402 only), live SELECT queries take
  seconds to minutes, and CelesTrak rate-limits and blocks repeated requests on a shared Wi-Fi IP.

## Head to head

| | AsOfAudit | OrbitGate |
|---|---|---|
| Edge | Historical proof (`as_of`) plus a third-party-verifiable seal (License Key bound to a SHA-256) | Strong story in a capital-intensive sector with real, checkable discrepancies |
| Risk 1 | Time Machine disabled by default (`403`): needs Keenable staff | SELECT has no REST API with a key |
| Risk 2 | Some URLs have no snapshot for a period; `/versions` is free and shows the real dates first | Live SELECT is slow; must be pre-warmed through a Result Set |
| Risk 3 | None beyond Keenable, CREEM and the LLM | CelesTrak limits: download the catalog once and cache it |
| Keenable depth | Time Machine (`versions`, `fetch`), live fetch, Monitors | SELECT, Search/Fetch, Monitors |
| CREEM depth | One-time checkout, License Keys as a seal, credits, meters, agent checkout | Subscription, credits, meters, License Key as an attestation |
| Sellable this weekend | High: self-serve $29 / $99 for legal, GRC, SaaS and e-commerce teams | Medium: consultative sale |

## Technical findings from the sponsor docs

1. **`query_time` on `/v1/search` is not a fallback for Time Machine.** It filters the ordinary index and never
   returns an older copy of a page that has since changed. Only `/v1/time-machine/*` reads archived snapshots.
2. **Time Machine has no SDK, CLI or MCP tool yet**: call it over plain HTTP POST. Timestamps must be RFC 3339 with
   a zone. `fetch` takes 1 to 10 URLs and no prompt or schema, so clause extraction runs in our LLM layer. Call
   `/versions` first (free) to avoid paying for `not_captured` fetches.
3. **Seal with a License Key**: activate the key with `instance_name = "sha256:<hash of the canonical bundle>"`,
   keep `key` + `instance_id`, and verify server-side with `/v1/licenses/validate`, comparing the stored name with
   a recomputed hash. No blockchain needed.
4. **Session tagging**: send the CREEM order or checkout id as `X-Keenable-Session-Id` on every Keenable call of a
   dossier, so each sale maps to its exact Keenable cost.

## Unit economics (sponsor list prices)

- Single dossier, $29: CREEM fee $1.53 (3.9% + $0.40), Keenable about $0.02 (free `versions`, two Time Machine
  fetches, one live fetch, two searches), LLM about $0.20. Net margin about $27.25 (94%).
- Pack of 5, $99: CREEM $4.26, API and LLM $1.10. Net margin about $93.64 (94.6%).

## Verda

- **Yes, time-boxed to 20 minutes**: Verda Inference speaks the Anthropic Messages API (base URL
  `https://inference.verda.com`), runs in EU data centers on renewable energy, and has event credits. Keep Claude
  as the primary model and fallback; drop Verda at the first sign of friction (credits, rate limits, quality).
- **No** to GPU instances, clusters and serverless containers: hours of work, no points on the main track.

## First 30 minutes (as planned at kickoff)

1. Test Time Machine `versions` on a known page; on `403`, take the request id to the Keenable staff.
2. Create the CREEM test products ($29 single, $99 pack of 5, License Keys) and receive webhooks locally with
   `creem listen`.
3. Time-box the Verda Inference check.

## Main sources

- Keenable: Time Machine guide (`docs.keenable.ai/guides/historical-research`), API reference, Monitors, SELECT, pricing.
- CREEM: License Keys, usage-based billing, webhooks, agentic marketplace, CLI (`docs.creem.io`).
- Verda: Inference, Anthropic compatibility, rate limits (`docs.verda.com`).
- CelesTrak usage policy (OrbitGate only).
