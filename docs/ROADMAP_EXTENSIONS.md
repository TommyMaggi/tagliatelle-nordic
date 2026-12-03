# Roadmap: extensions after the core demo

The demo runs only on stable, native features: Keenable Time Machine (`/versions`, `/fetch`, live `/fetch`),
Claude for the clause diff, and CREEM checkout, license keys and license validation. Everything below is either
built but kept out of the main demo path, or planned. We touch it only when the main demo is already solid.

## Built, outside the main demo path

### Buyer agent (pack of 5)
- `buyer-agent/buy.ts` buys and verifies a dossier through our public API with a pack-of-5 license key, with no human
  and no keys of ours. When the pack is spent the API answers HTTP 402 `no_activations_left`.
- Status: code on `main`; needs a pack-of-5 key bought in CREEM test mode to run. Shown in the video only.

### European inference on Verda
- `agent/llm.ts` can run the clause diff on Verda Inference (`LLM_PROVIDER=verda`, model `deepseek-4-1-flash-1017`,
  Helsinki), with an automatic fallback to Claude when a Verda quote fails the word-for-word check.
- Andrea's benchmark on the demo pages: 2 to 4 times faster than Claude, all quotes verified.
- Status: built and tested; the demo stays on Claude by team decision. Next step after the demo is final.

### Signed CREEM webhook
- `checkout.completed` with HMAC-SHA256 signature check is built and tested. Payments are confirmed by asking CREEM
  for the checkout (`checkout_poll`), so the demo does not depend on the webhook; on boat it is a second path.

## Planned

### Agents paying per request with CREEM customer credits
- CREEM documents customer credits with the events `credits.granted`, `credits.consumed` and
  `customer_credits.exhausted`. An agent would hold credits instead of a pack-of-5 key and pay one credit per dossier.
- A direct listing on a CREEM agentic marketplace (an event such as `marketplace.grant.requested`) is an idea we have
  not found in CREEM's public docs yet: to confirm with CREEM before any work.

### Context from before the date
- Keenable `/v1/time-machine/search` with `as_of` and one domain finds blog posts and changelogs published before
  the date, with no leak from the future. The agent has the call; the UI shows it when present.

### Monitoring
- Watch a page every month (`/versions` is free) and alert the buyer when a clause changes, sold as a CREEM subscription.

### Stronger evidence: qualified timestamp
- Today the seal proves that the dossier has not changed since it was sealed, with CREEM's activation time. It does
  not prove that the archived page itself is true: that rests on Keenable's capture (`acquired_at`, request ids).
- Next: add an RFC 3161 timestamp of the same SHA-256 from a qualified trust service provider. Under eIDAS a
  qualified electronic timestamp carries a presumption of accurate date and integrity in EU courts; ours today is
  ordinary electronic evidence, admissible but weighed by the judge.

### Evidence export
- A PDF of the dossier with the seal, the Keenable request ids and the verify link, for a court bundle or a data room.
