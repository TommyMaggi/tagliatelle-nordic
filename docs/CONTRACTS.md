# Contracts (lead owns this file)

Every stream builds against these. A change goes through the lead and gets an `@all` post on the board.

## Stack and folders

- Node 20+, TypeScript everywhere (CREEM's SDK is TypeScript only).
- One Next.js app in `web/` is the root that runs. Its `web/app/api/**/route.ts` files are thin wiring (Nicola): each one imports a handler from `agent/` or `payments/` and mounts it.
- `agent/`: Keenable Time Machine + live fetch, the clause diff (Verda or Claude), the dossier bundle. Andrea. Exports plain async functions.
- `payments/`: CREEM products, checkout, webhook, seal, verify. Giorgio. Exports Web-standard handlers `(Request) => Promise<Response>`, no dependencies.
- `web/` (except `web/app/api/`): the UI and the public `/verify` page. Tommaso.
- `buyer-agent/`: the script that buys and verifies a dossier with no human. Nicola.
- `shared/types.ts`: the types below, imported by all. Nicola writes it first.
- Storage: one JSON file per audit in `data/audits/<audit_id>.json` (gitignored). Deploy: the app runs on a boat sandbox with `boat host <id> 3000 --public`, which gives the stable public URL CREEM's webhook needs.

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

// The dossier. Its hash is SHA-256 of the canonical JSON (keys sorted, no whitespace).
export type Bundle = {
  url: string;
  as_of: string;                                               // the date the user asked about
  acquired_at: string;                                         // the snapshot actually used
  past_source: "keenable_time_machine" | "internet_archive";  // fallback while Time Machine returns 403
  keenable_session_id: string;                                 // shared by every Keenable call of this audit
  keenable_request_ids: string[];                              // X-Request-Id headers, when present
  past_text: string;
  live_text: string;
  clauses: Clause[];
  context: { title: string; url: string; published_at?: string }[];  // Time Machine search, before as_of
  keenable_cost_usd: string;                                   // sum of usage.total.amount_decimal
  llm: { provider: "verda" | "claude"; model: string };
};

export type Plan = "single" | "pack5";

export type Audit = {
  audit_id: string;                                            // "aud_" + random
  status: "preview" | "paid" | "sealed" | "failed";
  preview: Clause[];                                           // first 2 clauses, free
  bundle: Bundle | null;                                       // full dossier, returned only once sealed
  license_key: string | null;
  instance_id: string | null;                                  // from CREEM activate
  sha256: string | null;
};
```

## API routes

| Method and path | Request | Response | Handler in |
|---|---|---|---|
| `POST /api/versions` | `{ url, from?, to?, collapse?: "week" \| "month" }` | `{ url, versions: Version[] }` | `agent/` |
| `POST /api/audit` | `{ url, as_of, acquired_at }` | `{ audit_id, preview: Clause[], acquired_at, keenable_cost_usd, clauses_total }` | `agent/` |
| `POST /api/checkout` | `{ audit_id, url, as_of, plan: Plan }` | `{ checkout_url }` | `payments/` |
| `POST /api/webhooks/creem` | CREEM event, raw body, header `creem-signature` | `200`; on `checkout.completed` stores `audit_id -> license_key` | `payments/` |
| `POST /api/seal` | `{ audit_id, license_key, bundle: Bundle }` | `{ instance_id, hash }` | `payments/` |
| `GET /api/audit/:audit_id` | none | `{ audit: Audit }`, `bundle` filled once sealed | `agent/` |
| `POST /api/verify` | `{ license_key, instance_id, bundle? }` | `{ valid, hash_match, status }` | `payments/` |
| `POST /api/agent/buy-audit` | `{ url, as_of, acquired_at, license_key }` | `{ audit: Audit }` (sealed), or `402 { error: "no_activations_left", checkout_url }` | wiring (Nicola), calls `agent/` then `payments/` |

Rules behind the routes:
- Past text source: Keenable Time Machine first. While it returns 403, `agent/` reads the Internet Archive copy through Keenable `/v1/fetch` (timeline from the Archive index) behind the same functions, and sets `past_source`. The demo uses only pages tested on that path.
- Every Keenable timestamp is RFC 3339 with a zone. The UI offers only dates returned by `/api/versions`, and `agent/` passes that exact `acquired_at` as `as_of` to Time Machine `fetch`.
- Plans: `single` ($29) is a CREEM license key with 1 activation; `pack5` ($99) is one license key with 5 activations. Each sealed dossier uses one activation, so the pack needs no separate credits system, and a buyer agent spends its pack key directly.
- Seal: `payments/` calls CREEM `/v1/licenses/activate` with `instance_name` = the bundle's SHA-256 and returns the `instance_id`.
- Verify: `payments/` calls `/v1/licenses/validate` with `{ key, instance_id }` from the server, and when `bundle` is sent recomputes its hash and compares it to the instance name. Green if both hold, red if the dossier was altered. The CREEM key never reaches the browser.
- Flow in the UI: versions -> audit (preview) -> checkout -> webhook marks `paid` -> the app builds the bundle and calls seal -> `sealed` -> `/verify`.

## Env vars

Names and defaults in `.env.example`; values only in `.env.local`. Only server code reads keys.
