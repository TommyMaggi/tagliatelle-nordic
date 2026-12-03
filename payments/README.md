# payments/ — CREEM for AsOfAudit

Owner: Giorgio (issue #3). TypeScript with no dependencies: Node 22.6+ runs the `.ts` files directly.

## What it does

1. **Pricing, created in CREEM Test Mode at startup** (upsert by `external_id`, safe to repeat):
   - `single`: $29 one-time, License Key with **1 activation** = 1 sealed dossier.
   - `pack5`: $99 one-time, one License Key with **5 activations** = 5 sealed dossiers.
2. **Checkout**: `POST /api/checkout {audit_id, url, as_of, plan}` returns `checkout_url`. `audit_id` travels as `request_id` and in `metadata`.
3. **Webhook**: `POST /api/webhooks/creem` checks `creem-signature` (HMAC-SHA256 of the raw body), dedupes on the event id
   (CREEM retries), and on `checkout.completed` stores `audit_id -> license key` (from `object.license_keys[0].key`).
4. **Seal**: `POST /api/seal {audit_id, bundle}` activates the License Key with
   `instance_name = "sha256:" + SHA-256(canonical JSON of the bundle)`. The fingerprint now lives on CREEM's servers.
   A pack key bought for another audit can seal more dossiers: send `license_key` too.
5. **Verify** (public, no CREEM key in the browser): `POST /api/verify {license_key, instance_id, bundle?}`
   calls CREEM `licenses/validate` server-side and compares the stored hash with the bundle's hash:
   `valid` (green) or `tampered` (red), plus `unknown_key`, `revoked`, `not_sealed`.
6. `GET /api/payments/status?audit_id=...` tells the frontend whether an audit is paid and sealed.

All handlers take a Web `Request` and return a `Response`, so they mount as-is in Next.js route handlers.

## Run

Env (values only in the local gitignored env file): `CREEM_API_KEY`, `CREEM_WEBHOOK_SECRET`,
optional `CREEM_API_BASE` (default `https://test-api.creem.io`), `APP_URL` (default `http://localhost:3000`),
`PAYMENTS_STORE` (default `payments/.data/store.json`). It refuses to start against the live API.

```bash
node --test payments/test/payments.test.ts                      # unit tests, fake CREEM, no network
node --env-file-if-exists=.env.local payments/dev-server.ts     # routes on http://localhost:4242
creem listen --forward-to http://localhost:4242/api/webhooks/creem   # test webhooks locally
```

Test card: `4111 1111 1111 1111`, any future date, any CVC.

## Open questions for CREEM staff

- Are License Keys issued for Test Mode checkouts, and do they arrive in `checkout.completed`?
- Max length of `instance_name` (we send 71 characters).
- Can CREEM sell evidence reports for legal use under its acceptable use policy?
