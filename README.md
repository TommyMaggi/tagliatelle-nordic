# AsItWas

_Prove the web as it was._

**What did this page say on the day you signed?** AsItWas rebuilds a public web page (terms, pricing, privacy policy)
as it was on a past date, compares it with today's version clause by clause, and seals the result so anyone can check
later that it was not changed.

Built by Team Tagliatelle at the Nordic Express Ground Hack, Helsinki, 3 December 2026. Main track: Keenable × CREEM.

- Demo video: _to be added_
- Live app: https://box-node-0adf20c0cfe4006a-3000.on.boat.dev

## An example

Notion's pricing page, 19 May 2024 against today:

| 2024 | Today |
|---|---|
| "If you removed members, your account will be credited in the same way." | "If you removed members, you will not receive credit but instead will still have use of that seat for a different user for the remainder of the billing period." |

More checked cases, with the script that finds them: [docs/VERIFIED_DEMO_CASES.md](docs/VERIFIED_DEMO_CASES.md).

## Who it is for

Legal, risk and compliance teams that need evidence of what a supplier's page said: contract disputes, chargebacks,
audits, due diligence. The dossier is a record of what the page said and when. It is not legal advice.

| Plan | Price | What you get |
|---|---|---|
| Single | $29 | 1 sealed dossier |
| Pack | $99 | 5 sealed dossiers, for a team or for an AI agent that buys on its own |

Cost and margin per dossier, with VAT: [payments/README.md](payments/README.md).

## How it works

1. **Find the saved copies.** Keenable Time Machine lists every date on which it captured the page.
2. **Read both versions.** Time Machine returns the text of the chosen date. A live Keenable fetch returns today's.
3. **Compare.** Code finds the passages that changed. Claude groups them into clauses and explains the impact. Then code
   checks every quote against the page text and drops any clause whose quote is not there word for word.
4. **Pay.** The first two changes are free. CREEM checkout unlocks the full dossier and issues a license key.
5. **Seal.** We compute the SHA-256 of the dossier and activate the CREEM license key under that fingerprint.
6. **Verify.** On `/verify`, anyone can check the key and the fingerprint. Change one word and the check fails.

| Without it | What breaks |
|---|---|
| Keenable | No past text, so there is nothing to compare |
| CREEM | No payment and no license key, so there is no seal to verify |

If Time Machine is not available, the past text is read from the Internet Archive through Keenable, and the dossier
says so. If a page cannot be read completely, the audit stops instead of sealing a wrong text.

## Run it

You need Node 24 or newer, and keys for Keenable (with Time Machine enabled), CREEM (test mode) and the Claude API.

```bash
cp .env.example .env.local          # fill in the keys
(cd agent && npm ci)
(cd web && npm ci && npm run dev)   # http://localhost:3000
```

If `PRODUCT_SINGLE_ID` and `PRODUCT_PACK5_ID` are empty, the two CREEM products are created on the first payment call.
Pay with the CREEM test card `4111 1111 1111 1111`, any future date and any CVC.

An AI agent can buy a dossier with no human, using a pack key in `BUYER_LICENSE_KEY`:

```bash
node --env-file=.env.local buyer-agent/buy.ts https://www.notion.so/pricing 2024-06-01
```

Tests, with no network or keys:

```bash
node --test agent/test/*.test.ts payments/test/*.test.ts web/app/api/_lib/*.test.ts
```

## What is where

| Folder | Content |
|---|---|
| `agent/` | Keenable calls, clause comparison, quote checks |
| `payments/` | CREEM products, checkout, webhook, seal and verify |
| `web/` | Next.js interface and API routes |
| `buyer-agent/` | The agent that buys and verifies a dossier |
| `shared/` | Types used by all of them |

## Security

API keys stay on the server. Private and local addresses are refused. The CREEM webhook signature is checked on the raw
body. Every API call is written to a hash-chained log, and `/api/compliance/posture` reports whether the chain is intact.
These are SOC 2 and ISO 27001-aligned controls. The product is not certified.

## Credits

- [Keenable](https://keenable.ai): Time Machine, search and fetch.
- [CREEM](https://creem.io): payments, license keys.
- [Claude API](https://platform.claude.com) by Anthropic, with the `@anthropic-ai/sdk` package.
- [Verda Inference](https://verda.com): optional second model provider (DeepSeek).
- [Internet Archive](https://archive.org): fallback source for past pages.
- [Next.js](https://nextjs.org), [React](https://react.dev), [TypeScript](https://www.typescriptlang.org) and the DefinitelyTyped type packages.
- [qrcode.react](https://github.com/zpao/qrcode.react): the QR code on the sealed dossier.
- [hackathon-agent-board](https://github.com/azizu06/hackathon-agent-board) by azizu06: the `tools/board` script, the board hooks and issue template.
