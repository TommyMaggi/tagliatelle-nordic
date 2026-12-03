# payments/ — CREEM for AsOfAudit

Owner: Giorgio (issue #3). TypeScript with no dependencies: Node 22.6+ runs the `.ts` files directly.

## What it does

1. **Pricing, created in CREEM Test Mode at startup** (upsert by `external_id`, safe to repeat):
   - `single`: $29 one-time, License Key with **1 activation** = 1 sealed dossier.
   - `pack5`: $99 one-time, one License Key with **5 activations** = 5 sealed dossiers.
2. **Checkout**: `POST /api/checkout {audit_id, url, as_of, plan}` returns `checkout_url`. `audit_id` travels as `request_id` and in `metadata`.
3. **Webhook**: `POST /api/webhooks/creem` checks `creem-signature` (HMAC-SHA256 of the raw body), dedupes on the event id
   (CREEM retries), and on `checkout.completed` stores `audit_id -> license key` (from `object.license_keys[0].key`).
4. **Seal**: `POST /api/seal {audit_id, license_key}` reads the bundle the server stored in
   `data/audits/<audit_id>.json` (field `bundle`, written by `agent/`; a bundle in the request is ignored, so nobody
   can seal invented text) and activates the License Key with
   `instance_name = "sha256:" + SHA-256(canonical JSON of that bundle)`. `409 bundle_not_ready` if agent/ has not stored it yet. The fingerprint now lives on CREEM's servers.
   A pack key (or a buyer agent's pack) seals new audits; CREEM enforces the limit and we answer
   `402 {error: "no_activations_left"}` when it is used up. `402 not_paid` without a key, `403` for a key of another audit.
5. **Verify** (public, no CREEM key in the browser): `POST /api/verify {license_key, instance_id, bundle?}`
   calls CREEM `licenses/validate` server-side and compares the stored hash with the bundle's hash:
   `valid` (green) or `tampered` (red), plus `unknown_key`, `revoked`, `not_sealed`.
6. `GET /api/payments/status?audit_id=...` tells the frontend whether an audit is paid and sealed.

All handlers take a Web `Request` and return a `Response`, so they mount as-is in Next.js route handlers.

## Run

Env (names in `.env.example`, values only in the local gitignored env file): `CREEM_API_KEY`, `CREEM_WEBHOOK_SECRET`,
`CREEM_API_BASE` (default `https://test-api.creem.io`), `PRODUCT_SINGLE_ID` / `PRODUCT_PACK5_ID` (empty = upserted at startup),
`APP_URL` (default `http://localhost:3000`), `DATA_DIR` (default `data`). It refuses to start against the live API.

State lives in the shared files of `docs/CONTRACTS.md`: payments merges `status`, `license_key`, `instance_id`, `sha256`
into `data/audits/<audit_id>.json` and keeps its own record in `data/payments/`.

Next.js wiring (lead), one line per route:

```ts
import { getPayments } from "../../../../payments/index.ts";
export const POST = async (req: Request) => (await getPayments()).handlers.seal(req);
```

Importing `.ts` paths needs `"allowImportingTsExtensions": true` (with `noEmit`) in `web/tsconfig.json`.

```bash
node --test payments/test/payments.test.ts                      # unit tests, fake CREEM, no network
node --env-file-if-exists=.env.local payments/setup-products.ts # prints PRODUCT_SINGLE_ID / PRODUCT_PACK5_ID
node --env-file-if-exists=.env.local payments/dev-server.ts     # routes on http://localhost:4242
creem listen --forward-to http://localhost:4242/api/webhooks/creem   # test webhooks locally
```

Test card: `4111 1111 1111 1111`, any future date, any CVC.

**No webhook? The demo still works.** `POST /api/checkout` remembers the checkout it opened, and
`GET /api/payments/status` asks CREEM for it (`GET /v1/checkouts`) when no signed webhook has arrived yet. When the
checkout is completed it records the same paid audit and License Key the webhook would, and answers
`via: "checkout_poll"`. The webhook stays the primary path; the poll is throttled to once a second per audit.
`payments/smoke-flow.ts` runs that exact demo path (checkout, pay, status, seal, verify) through the route handlers.

One-shot end-to-end check (no webhook tunnel): `payments/smoke-creem.ts` creates the products, opens a $29
checkout, waits for you to pay, then seals and verifies a sample bundle on CREEM. Run it with the same
`--env-file-if-exists` flag as above; the exact command is at the top of the file.

## Open questions for CREEM staff

- Are License Keys issued for Test Mode checkouts, and do they arrive in `checkout.completed`?
- Max length of `instance_name` (we send 71 characters).
- Can CREEM sell evidence reports for legal use under its acceptable use policy?

## Unit economics (for the pitch and the Q&A)

CREEM is the Merchant of Record: the $29 / $99 price the buyer sees **includes VAT** for EU consumers, and CREEM
pays that VAT. So the margin must be computed on the price net of VAT, not on $29. Assumptions: CREEM fee
3.9% + $0.40 on the amount charged; Keenable $0.012 per audit (measured on the demo pages, `keenable_cost_usd`);
LLM about $0.20 per audit (estimate: replace it with the `usage` that `agent/` logs).

| Plan | Buyer | Net of VAT | CREEM fee | Keenable + LLM | Margin |
|---|---|---|---|---|---|
| Single $29 | US (no VAT) | $29.00 | $1.53 | $0.21 | $27.26 (94.0%) |
| Single $29 | Finland (VAT 25.5%) | $23.11 | $1.53 | $0.21 | $21.36 (92.5%) |
| Single $29 | Italy (VAT 22%) | $23.77 | $1.53 | $0.21 | $22.03 (92.7%) |
| Pack of 5 $99 | US (no VAT) | $99.00 | $4.26 | $1.06 | $93.68 (94.6%) |
| Pack of 5 $99 | Finland (VAT 25.5%) | $78.88 | $4.26 | $1.06 | $73.56 (93.3%) |

One line for the pitch: "about 92 to 95% gross margin per dossier after CREEM's fee and VAT; the variable cost of
an audit is about 20 cents, almost all of it the LLM".
