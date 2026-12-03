# Contracts (lead owns this file)

Every stream builds against these. A change goes through the lead and gets an `@all` post on the board.

## Stack and folders

- Node 20+, TypeScript everywhere (CREEM's SDK is TypeScript only).
- `backend/`: Hono server on port 8787. `backend/src/keenable/` and `backend/src/llm/` are stream 1, `backend/src/creem/` is stream 2, `backend/src/routes/` is shared (one file per route, the owner is the stream named below).
- `frontend/`: Next.js on port 3000, calls the backend at `BACKEND_URL`. Stream 3.
- `agent-demo/`: buyer agent script. Stream 2.
- `shared/types.ts`: the types below, imported by all three. Lead.
- Storage: one SQLite file `backend/data.db` (table `audits`). Deploy: the backend runs on a boat sandbox with `boat host <id> 8787 --public`, which gives the stable public URL CREEM's webhook needs.

## Shared types (`shared/types.ts`)

```ts
export type Version = { acquired_at: string };                 // RFC 3339, from Keenable /versions

export type Clause = {
  topic: string;                                               // "Refunds", "AI training on user data", ...
  before: string | null;                                       // exact quote at as_of, null if absent
  after: string | null;                                        // exact quote today, null if removed
  change: "added" | "removed" | "changed" | "unchanged";
  severity: "critical" | "major" | "minor";
  impact: string;                                              // one sentence, legal or business impact
};

export type Receipt = {
  session_id: string;                                          // shared by every Keenable call of this audit
  keenable_request_ids: string[];                              // X-Request-Id headers, when present
  acquired_at: string;                                         // snapshot actually used
  keenable_cost_usd: string;                                   // sum of usage.total.amount_decimal
  llm: { provider: "verda" | "claude"; model: string };
  sha256: string;                                              // hash of canonical JSON {url, acquired_at, past_text, live_text, clauses, session_id, keenable_request_ids}
};

export type AuditStatus = "preview" | "paid" | "failed";

export type Audit = {
  audit_id: string;                                            // "aud_" + random
  url: string;
  as_of: string;
  status: AuditStatus;
  clauses: Clause[];                                           // preview: first 2 only; paid: all
  context: { title: string; url: string; published_at?: string }[];  // Time Machine search, before as_of
  receipt: Receipt | null;                                     // null until paid
  license_key: string | null;                                  // CREEM key, when bought by checkout
  credit_transaction_id: string | null;                        // CREEM cct_..., when bought with credits
};
```

## API routes

| Method and path | Request | Response | Owner |
|---|---|---|---|
| `POST /api/versions` | `{ url, from?, to?, collapse?: "week" \| "month" }` | `{ url, versions: Version[] }` | 1 |
| `POST /api/audit` | `{ url, acquired_at }` | `{ audit: Audit (status "preview"), checkout_url }` | 1 (audit), 2 (checkout) |
| `GET /api/audit/:audit_id` | none | `{ audit: Audit }`, all clauses once `status` is `paid` | 1 |
| `POST /api/webhooks/creem` | CREEM event, raw body, header `creem-signature` | `200` | 2 |
| `POST /api/verify` | `{ license_key }` | `{ valid: boolean, creem_status, audit_id, url, acquired_at, sha256, keenable_request_ids }` | 2 |
| `POST /api/agent/buy-audit` | `{ url, acquired_at, customer_id }` | `{ audit: Audit (status "paid"), credit_transaction_id, balance_after }` or `402 { error: "insufficient_credits", checkout_url }` | 2 |

Rules behind the routes:
- Every Keenable timestamp is RFC 3339 with a zone. The frontend only offers dates returned by `/api/versions`, and `/api/audit` passes that exact `acquired_at` as `as_of` to Time Machine `fetch`.
- `POST /api/audit` creates the CREEM checkout with `metadata: { audit_id }` and `success_url: APP_URL/audit/<audit_id>`.
- Webhook `checkout.completed`: verify `creem-signature` on the raw body, read `object.metadata.audit_id` and `object.license_keys[0].key`, call `/v1/licenses/activate` with `instance_name: audit_id`, store the returned instance id, compute `sha256`, set `status: "paid"`. Idempotent on the event id.
- `/api/verify` looks up the audit by key and calls CREEM `/v1/licenses/validate` with `{ key, instance_id }` from the server. The CREEM key never reaches the browser.
- Agent path: debit 1 credit with `POST /v1/customer-credits/accounts/{account_id}/debit` (`amount`, `reference: audit_id`, `idempotency_key: audit_id`); on `insufficient_balance` return 402 with a checkout URL for the credits pack.

## Env vars

Names and defaults in `.env.example`. Values live only in `.env.local`. Only `backend/` and `agent-demo/` read keys; `frontend/` reads `BACKEND_URL` only.
