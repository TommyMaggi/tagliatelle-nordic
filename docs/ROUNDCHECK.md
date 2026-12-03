# Roundcheck and checkpoints

Run every command from the repo root after loading the keys into this shell only (nothing gets exported to your profile):

```bash
set -a; . ./.env.local; set +a
```

## T+30 min: Go/No-Go (one test per person)

**Test 1, Keenable Time Machine (stream 1).** Free call, it returns the real snapshot dates:

```bash
curl -s -D - https://api.keenable.ai/v1/time-machine/versions -H "X-API-Key: $KEENABLE_API_KEY" -H 'content-type: application/json' \
  -d '{"url":"https://stripe.com/pricing","from":"2024-01-01T00:00:00Z","collapse":"month","limit":24}'
```

- 200 with `versions`: Go. Repeat on 5 real terms or pricing pages and keep the 2 with the most snapshots for the demo (write them in `docs/DEMO_SCRIPT.md`).
- 403 `Feature not enabled`: copy `request_id` and the `X-Request-Id` header, ask the Keenable staff at the venue right away (or support@keenable.ai). Meanwhile build against plain `/v1/search` with `query_time` and live `/v1/fetch`.

**Test 2, CREEM (stream 2).** First, in the test-mode dashboard: create the $29 product with Delivery > License key (1 activation) and the $99 product with a license key limited to 5 activations; put both ids in `.env.local` (`PRODUCT_SINGLE_ID`, `PRODUCT_PACK5_ID`). Then:

```bash
curl -s https://test-api.creem.io/v1/checkouts -H "x-api-key: $CREEM_API_KEY" -H 'content-type: application/json' \
  -d "{\"product_id\":\"$PRODUCT_SINGLE_ID\",\"metadata\":{\"audit_id\":\"aud_test\"}}"
```

Open `checkout_url`, pay with `4111 1111 1111 1111`, copy the license key from the confirmation page, then:

```bash
curl -s https://test-api.creem.io/v1/licenses/activate -H "x-api-key: $CREEM_API_KEY" -H 'content-type: application/json' -d '{"key":"<KEY>","instance_name":"aud_test"}'
curl -s https://test-api.creem.io/v1/licenses/validate -H "x-api-key: $CREEM_API_KEY" -H 'content-type: application/json' -d '{"key":"<KEY>","instance_id":"<instance[0].id from activate>"}'
```

Go when validate returns `"status":"active"`. Run `creem listen --forward-to http://localhost:3000/api/webhooks/creem` and check the webhook arrives.

**Test 3, Verda Inference (stream 1 or 4).** Latency under 5 s:

```bash
time curl -s https://inference.verda.com/v1/chat/completions -H "Authorization: Bearer $VERDA_INFERENCE_API_KEY" -H 'content-type: application/json' \
  -d "{\"model\":\"$VERDA_MODEL\",\"max_tokens\":200,\"messages\":[{\"role\":\"user\",\"content\":\"Return JSON {\\\"change\\\":...}: before='Refunds within 30 days.' after='No refunds.'\"}]}"
```

Over 5 s or an error: set `LLM_PROVIDER=claude` and keep going; Verda comes back only if it is fast.

**Test 4, repo and sync (lead).** `web/`, `agent/`, `payments/`, `buyer-agent/` and `shared/types.ts` exist on `main`, each with a hello-world that runs; `bash tools/check-setup.sh` is green for everyone; everyone posted once on the board.

## Checkpoints

| When | Pass when | If not |
|---|---|---|
| T+30 min, Go/No-Go | Tests 1 to 4 pass, or each failure has its fallback chosen | The lead decides the fallback within 10 minutes and posts it with `@all` |
| T+3 h, integration | On `main`: URL -> real timeline -> preview diff in the UI; CREEM checkout -> webhook -> seal -> `status: "sealed"` | Cut context search and the ticker until this works |
| T+6 h, feature freeze | The demo in `docs/DEMO_SCRIPT.md` runs end to end twice in a row on the deployed URL, `/verify` works from a phone, the buyer agent buys with a pack key | Drop the agent moment, then Verda; record the video from what runs |

After T+6 h: no new features, only fixes, the video (by 18:30) and the pitch.
