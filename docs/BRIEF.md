# Product brief: AsItWas, formerly AsOfAudit (lead owns this file)

Full idea with reasoning: `docs/IDEA.md`. API facts: `docs/SPONSORS.md`. Contracts: `docs/CONTRACTS.md`.

- One line: an AI auditor that rebuilds what a web page (terms, pricing, privacy policy) said on a past date, diffs it clause by clause against today, and issues a certificate anyone can verify.
- Who pays: legal, risk and compliance teams of software, fintech and B2B e-commerce companies, for evidence in disputes, chargebacks, audits and due diligence.
- Pricing in CREEM (test mode): $29 per certified dossier (license key, 1 activation); $99 for 5 dossiers (one license key, 5 activations), which is also what a buyer agent spends.
- Keenable is load-bearing: Time Machine `versions` (free timeline of real snapshots), `fetch` with `as_of` (the past text), live `fetch` (today), Time Machine `search` (context published before the date).
- CREEM is load-bearing: checkout, the license key seals the dossier (activation named after its SHA-256) and `/verify` checks it publicly; a buyer agent spends activations of a pack key.
- LLM: Verda Inference (open model, EU) for the clause diff, Claude as fallback behind `LLM_PROVIDER`.
- Out of scope today: user accounts, PDFs, more than one page per audit, live-mode payments.
- Golden rule: no hidden mocks in the demo, and no number in the pitch without the command that reproduces it.
