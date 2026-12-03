# AsItWas

**See what the page used to say.**

A supplier changes its terms, its pricing or its privacy policy after your client signed. AsItWas finds a dated copy
of that public page, compares it with today's version clause by clause, and seals the result with a CREEM license key
so that anyone can check later that the dossier was not changed.

Built by Team Tagliatelle at the Nordic Express Ground Hack, Helsinki, 3 December 2026. Main track: **Keenable × CREEM**.

| | |
|---|---|
| Live app | https://box-node-0adf20c0cfe4006a-3000.on.boat.dev |
| A sealed dossier you can check | [/verify?audit_id=aud_e3fac2915bc54f0696a9](https://box-node-0adf20c0cfe4006a-3000.on.boat.dev/verify?audit_id=aud_e3fac2915bc54f0696a9) |
| Demo video | https://youtu.be/U5OXbs2iP_w |

## Try it in two minutes, no install

The live app runs with our keys, in CREEM **test mode**. No real money moves.

1. Open the [live app](https://box-node-0adf20c0cfe4006a-3000.on.boat.dev) and click **Try the live demo**.
2. Click **Notion pricing** (date 1 June 2024), then **Find saved copies**. The timeline shows every dated copy
   Keenable Time Machine holds; the 19 May 2024 copy is picked.
3. Click **Compare with today**. In about 15 seconds you get the first changed clauses for free.
4. Click **Unlock for $29**. On the CREEM checkout, pay with the test card `4111 1111 1111 1111`, any future date,
   any CVC. Do not use a real card or Google Pay.
5. The dossier comes back sealed, with a QR code. Scan it, or click **Check this seal**: the seal is **valid**.
   Click **Try a tampered copy**: one changed word makes it **tampered**.

Your own page works too: paste any public URL and pick a date. If Time Machine has no copy on or before that date,
AsItWas says so and shows the first date it has. It never compares a newer copy without telling you.

## An example

Notion's pricing page, 19 May 2024 against today:

| 2024 | Today |
|---|---|
| "If you removed members, your account will be credited in the same way." | "If you removed members, you will not receive credit but instead will still have use of that seat for a different user for the remainder of the billing period." |

More checked cases, and the script that finds them: [docs/VERIFIED_DEMO_CASES.md](docs/VERIFIED_DEMO_CASES.md).

## Who it is for

Paralegals and litigation-support teams who need evidence of what a supplier's page said on a given day: contract
disputes, chargebacks, audits, due diligence. The dossier is a record of what the page said and when. It is not legal
advice.

| Plan | Price | What you get |
|---|---|---|
| Single | $29 | 1 sealed dossier |
| Pack | $99 | 5 sealed dossiers, for a team or for an AI agent that buys on its own |

Keenable costs about $0.01 per dossier and the AI comparison $0.02 to $0.14. Cost and margin after CREEM's fee and
VAT: [payments/README.md](payments/README.md).

## How it works

```mermaid
flowchart LR
  A[URL + date] --> B[Keenable Time Machine<br/>list dated copies]
  B --> C[Keenable<br/>read the copy and today's page]
  C --> D[Diff + AI<br/>quotes checked word for word]
  D --> E[CREEM checkout<br/>$29 or pack of 5]
  E --> F[CREEM license key<br/>activated with the dossier's SHA-256]
  F --> G["/verify + QR<br/>anyone checks it"]
```

1. **Find the saved copies.** Keenable Time Machine lists every date on which it captured the page. Listing is free.
2. **Read both versions.** Time Machine returns the text of the chosen copy; a Keenable fetch with no cache returns
   today's page. A broken or truncated read stops the audit instead of sealing a wrong text.
3. **Compare.** Code finds the passages that changed. An LLM (Claude, or DeepSeek on Verda) groups them into clauses
   and explains the impact. Code then checks every quote against the page text and drops any clause whose quote is
   not there word for word.
4. **Pay.** The first changes are free. CREEM checkout unlocks the full dossier and issues a license key.
5. **Seal.** We compute the SHA-256 of the dossier and activate the CREEM license key with that fingerprint as the
   instance name. The activation id is the seal id.
6. **Verify.** `/verify` asks CREEM whether the key is real and active, recomputes the fingerprint and compares it.

| Without | What breaks |
|---|---|
| Keenable | No dated copy, so there is nothing to compare |
| CREEM | No payment and no license key, so there is no seal to verify |

If Time Machine is not available, the past text is read from the Internet Archive through Keenable, and the dossier
says so. Every Keenable call of a dossier shares one session id, and every request id is stored inside the sealed
dossier. Details of each sponsor API we call: [docs/SPONSORS.md](docs/SPONSORS.md).

## Run it on your machine

### What you need

- Node.js 24 or newer (`node -v`), npm, git.
- API keys. Each one switches on part of the app:

| Variable | Where to get it | Without it |
|---|---|---|
| `KEENABLE_API_KEY` | [keenable.ai](https://keenable.ai), with Time Machine enabled | Pages open, but no copy can be found ("The archive service is not configured") |
| `ANTHROPIC_API_KEY` | [platform.claude.com](https://platform.claude.com), the full `sk-ant-…` secret, not the key id | Copies are found, but the comparison stops ("The AI comparison is not configured") |
| `CREEM_API_KEY` | [creem.io](https://creem.io) dashboard, **test mode** key | Comparison works, no checkout and no seal |
| `CREEM_WEBHOOK_SECRET` | CREEM dashboard, webhooks | Optional locally: payment is also confirmed by asking CREEM |
| `VERDA_INFERENCE_API_KEY` | [verda.com](https://verda.com) | Optional: with `LLM_PROVIDER=verda`, DeepSeek runs first and Claude is the fallback |

### Steps

```bash
git clone https://github.com/TommyMaggi/tagliatelle-nordic.git
cd tagliatelle-nordic
cp .env.example .env.local
```

Open `.env.local` and paste your keys after the `=` signs. Leave `PRODUCT_SINGLE_ID` and `PRODUCT_PACK5_ID` empty:
the two CREEM products ($29, and $99 with 5 activations) are created in your test account on the first payment.

```bash
(cd agent && npm ci)
(cd web && npm ci && npm run dev)
```

Open http://localhost:3000 and follow [Try it in two minutes](#try-it-in-two-minutes-no-install).

After payment CREEM sends the browser back to `APP_URL` and the dossier is sealed. CREEM may refuse a `localhost`
return address; then, after paying, open `http://localhost:3000/?audit_id=<id>&paid=1` yourself, where `<id>` is the
newest file name in `web/data/audits/` (without `.json`). The app asks CREEM for the payment and seals.

### Check it

Tests, with no network calls that need keys:

```bash
node --test agent/test/*.test.ts payments/test/*.test.ts web/app/api/_lib/*.test.ts
```

Production build:

```bash
(cd web && npm run build && npm start)
```

Check a running server end to end in about 3 seconds, with no purchase and no AI call:

```bash
node buyer-agent/preflight.ts https://box-node-0adf20c0cfe4006a-3000.on.boat.dev
```

It checks 9 things: the three pages, the CREEM return redirect, Keenable versions, a sealed dossier with the key
masked, its seal (valid), an edited copy (tampered) and the five security controls. The default sealed dossier exists
only on the live app; against your own server, pass one of your sealed audit ids as a second argument.

The live app runs in a [boat](https://boat.dev) sandbox as a systemd service that restarts on its own, also after a
reboot. Deploy and restart steps are in [docs/BOAT.md](docs/BOAT.md).

### An AI agent that buys on its own

With a pack key bought in test mode in `BUYER_LICENSE_KEY`, the buyer agent finds the copy, compares, seals and
verifies with no human. When the pack is spent the API answers 402 with a CREEM checkout link. It calls `APP_URL`
(default `http://localhost:3000`); set it to the live app URL to run it against boat.

```bash
node --env-file=.env.local buyer-agent/buy.ts https://www.notion.so/pricing 2024-06-01
```

### If something does not work

| Symptom | Fix |
|---|---|
| "The comparison step failed" | `ANTHROPIC_API_KEY` is missing or is the key id instead of the secret. Fix it and restart `npm run dev`: `.env.local` is read only at start. |
| "The archive service is not configured" | `KEENABLE_API_KEY` is missing, or Time Machine is not enabled for it. |
| A page answers 404 after `git pull` | Stop and restart `npm run dev`. |
| No saved copy before your date | The page was not captured then. Try a later date, or Notion pricing. |

## What is where

| Folder | Content |
|---|---|
| `agent/` | Keenable calls, Internet Archive fallback, clause comparison, quote checks |
| `payments/` | CREEM products, checkout, webhook, seal and verify |
| `web/` | Next.js pages, and the API routes in `web/app/api/` |
| `buyer-agent/` | The agent that buys and verifies a dossier, and the preflight check |
| `shared/` | Types used by all of them |
| `docs/` | Brief, contracts, sponsor notes, demo script, pitch Q&A |

Audits are stored as JSON files in `web/data/` (set `DATA_DIR` to move them). The folder is not committed.

## Security

- API keys stay on the server; the browser never calls Keenable, CREEM or the LLM.
- Private and local addresses are refused, so the app cannot be used to read an internal network.
- The CREEM webhook is accepted only with a valid HMAC-SHA256 signature on the raw body.
- Every API call is written to a hash-chained log without personal data. `/compliance` shows the five controls live.

These are SOC 2 and ISO 27001-aligned controls. The product is not certified. The seal proves that the dossier has not
changed since it was sealed; it does not prove that the archived copy is authentic.

## Team

Tommaso (lead, product and interface), Andrea (Keenable and the comparison agent), Giorgio (CREEM payments
and seal), Nicola (integration, buyer agent, deploy).

## License

MIT, see [LICENSE](LICENSE). Sponsor APIs are used under their own terms.

## Credits

- [Keenable](https://keenable.ai): Time Machine, search and fetch.
- [CREEM](https://creem.io): payments, license keys.
- [Claude API](https://platform.claude.com) by Anthropic, with the `@anthropic-ai/sdk` package.
- [Verda Inference](https://verda.com): optional second model provider (DeepSeek).
- [boat](https://boat.dev): the sandbox that hosts the live app.
- [Internet Archive](https://archive.org): fallback source for past pages.
- [Next.js](https://nextjs.org), [React](https://react.dev), [TypeScript](https://www.typescriptlang.org) and the DefinitelyTyped type packages.
- [qrcode.react](https://github.com/zpao/qrcode.react): the QR code on the sealed dossier.
- Fonts: Space Grotesk and JetBrains Mono, through `next/font`.
- [hackathon-agent-board](https://github.com/azizu06/hackathon-agent-board) by azizu06: the `tools/board` script, the board hooks and issue template.
