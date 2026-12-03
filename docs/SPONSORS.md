# Sponsor APIs: what to know before you call them

Checked against the official docs on 3 December 2026. If the docs disagree with this page, the docs win:
Keenable https://docs.keenable.ai/llms.txt, CREEM https://docs.creem.io/llms.txt (add `.md` to any docs URL for raw markdown),
boat https://docs.boat.dev/llms.txt, Verda https://docs.verda.com.

Keys live in `.env.local` only, and every sponsor call runs in server code (AGENTS.md section 4).

## How the main track fits together

Keenable is what the product knows: fresh web data with sources. Claude reasons over it. CREEM is how the product earns.
The judges check that both sponsors are load-bearing: take one out and the product stops working.

## Keenable: web search built for agents

- Base URL `https://api.keenable.ai`, header `X-API-Key: keen_...`. SDKs: `npm install keenable`, `pip install keenable`. Both read `KEENABLE_API_KEY`.
- `POST /v1/search`: `query`, `max_results` (1 to 50), `mode` (`pro` or `realtime`), `site`, `exclude_domains`, date filters.
  Each result has `title`, `url`, `snippet`, `published_at`.
- `POST /v1/fetch`: up to 20 `urls`. Each page comes back as clean text in `content`, or with an `error` if it could not be read.
- Always send the key. Keyless calls exist (`/v1/search/public` with header `X-Keenable-Title`), but their limit of
  1,000 requests an hour counts per IP, and the whole venue shares one Wi-Fi IP. A key gives 100,000 free requests a month, then $4 per 1,000.
- **SELECT** turns a slice of the web into a table: one read-only SQL `SELECT` (DuckDB dialect), and every row cites its source URL.
  $0.10 per query. It runs over MCP (`https://select.keenable.ai/mcp`) or as pay-per-query over x402 (`POST /v1/x402/select`).
  It has no plain REST endpoint with an API key, so plan the integration around MCP or x402.
- **Time Machine** searches the web as it was at a past moment: `POST /v1/time-machine/search`, `/fetch` and `/versions`,
  with `as_of` in RFC 3339 (for example `2025-06-01T00:00:00Z`). It is early access and enabled per organization.
  A `403 Feature not enabled` means the lead must request it: email support@keenable.ai with the `request_id` from that response.
- On `402 insufficient_credits`, stop. On `429`, wait for `Retry-After`.
- Keenable logs queries, fetched URLs and results. Send it public questions only: no keys, no personal data.

## CREEM: payments as Merchant of Record

CREEM is the legal seller. It handles VAT and sales tax, refunds, chargebacks and invoices.
It costs 3.9% + $0.40 per successful sale, with no monthly fee. Put that in the pitch when you defend the price.

- Test mode only. Base URL `https://test-api.creem.io/v1`; production is `https://api.creem.io/v1`, and keys work in one environment only.
  Header `x-api-key`. Test keys: in the dashboard, flip "Test Mode" at the bottom of the sidebar, then open Developers.
- Amounts are integers in cents, currency `EUR` or `USD`. A paid price is at least 100.
- `POST /v1/products`: `name`, `description`, `price`, `currency`, `billing_type` (`onetime` or `recurring`),
  `billing_period` (for example `every-month`). With `external_id` the call becomes an upsert, so a setup script can run twice safely.
- `POST /v1/checkouts`: `product_id` (required), `success_url`, `customer`, `metadata`, `units`. Send the user to the returned `checkout_url`.
- Pay per use: `usage_prices` with meters (recurring products only), and customer credits, with the events `credits.granted`,
  `credits.consumed` and `customer_credits.exhausted`. This is the base for "agents pay per request".
- Webhooks: the header `creem-signature` is the HMAC-SHA256 hex of the raw body, keyed with `CREEM_WEBHOOK_SECRET`.
  Verify it on the raw body, then parse. Grant access on `checkout.completed` and `subscription.paid`.
  CREEM retries a delivery up to 5 times over 24 hours, so the handler must be idempotent: store the event id.
- Local webhooks without a deploy: `creem listen --forward-to http://localhost:3000/api/webhooks`.
  The CLI installs with `npm install -g @creem_io/cli` or `brew install creem` and needs Node 22+.
  For the demo, register the deployed URL in the dashboard.
- Test cards, with any future expiry and any CVC: `4111 1111 1111 1111` pays, `4507 9900 0000 0028` is declined.
- SDKs: `creem` for TypeScript (`new Creem({ apiKey, server: "test" })`) and `@creem_io/nextjs` (checkout and webhook helpers).
  The docs list no Python SDK: from Python, call the REST API.
- Agent sandbox: `POST https://test-api.creem.io/v1/sandboxes` with no key returns a `creem_test_` key and a store that live for 7 days.
  Send a `User-Agent` header. Use it when the product creates stores for its own users (the "Pricing Lab" idea).
  For our own store, use the team's test account.

## boat: Ubuntu VMs for agents (side challenge, does not count for the top 40)

- Full Ubuntu VMs, ready in seconds, up to 16 vCPU and 32 GB, no GPU. Fork one into many, snapshot, stop, resume.
  Billed per second, plans from $20 a month, 7-day trial with a card. Hackathon credits come from Kirill (boat's CTO) at the event.
- CLI: `curl -fsSL https://boat.dev/install | sh`, then `boat new`, `boat fork <id>`, `boat exec <id> -- <cmd>`, `boat stop <id>`.
  SDKs: `boat-sdk` (pip), `@boatdev/sdk` (npm).
- Public URL for a port: `boat host <id> <port> --public` gives `https://<sandbox>-<port>.on.boat.dev`, the same URL after stop and resume.
  The app must listen on `0.0.0.0`. A webhook sender such as CREEM needs the `--public` URL.
- The challenge: boat has to be part of how the project works, every "faster" or "more" comes with a baseline and a script anyone can rerun,
  and only technical depth and the explanation are judged, on Thursday before 19:30.

## Verda: European GPU cloud (bounty, does not count for the top 40)

Helsinki company, formerly DataCrunch, with data centers in Finland and Germany (SOC 2 Type II, ISO 27001, GDPR).
The bounty's requirements come out at kickoff.

- Inference API, in preview: `https://inference.verda.com/v1`, header `Authorization: Bearer <key>`
  (Console, Inference, Models, Enable). It speaks the OpenAI format (`/v1/chat/completions`, `/v1/responses`)
  and the Anthropic Messages format (`/v1/messages`). Models: `deepseek-4-1-flash-1017`, `glm-5-4`, `kimi-k3-1-pro`. Needs a $20 top-up.
- The inference API serves text models only: embeddings, images and audio return 404. For those, run your own model in a
  serverless container (for example the `vllm/vllm-openai` image) or on a GPU instance (an H100 costs about $5.50 an hour, billed in 10-minute blocks).
- It fits when we need an open model we run ourselves, a GPU job Claude does not do, or EU data residency as a selling point.
  Then add it to the main project and tick the Verda box at submission.

## Optional: sponsor MCP servers in Claude Code

They let your Claude Code session search the web and run SELECT while you build. `--scope user` installs a server in the profile
you run the command in: plain `claude` is the subscription; prefix `CLAUDE_CONFIG_DIR="$HOME/.claude-api"` for the credits profile.

```
claude mcp add --transport http --scope user keenable https://api.keenable.ai/mcp --header "X-API-Key: <your Keenable key>"
claude mcp add --transport http --scope user keenable-select https://select.keenable.ai/mcp
claude mcp add --transport http --scope user creem https://mcp.creem.io/mcp
```

Keenable SELECT and CREEM sign in with OAuth: run `/mcp` in Claude Code and choose Authenticate.
CREEM asks for test or live mode at sign-in: choose test.

## Ask at kickoff (lead)

- Keenable: do the Hackiterate keys carry credit for SELECT? Can they turn on Time Machine for our organization? Their own track ideas.
- CREEM: anything special about test accounts for the event.
- Verda: what the bounty requires, and whether there are credits.
- boat: credits from Kirill, only if we use it.
