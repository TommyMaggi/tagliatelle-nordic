# AsItWas — Pitch Numbers, Adobe Backup Slide & Judge Q&A

Concise cheat sheet for the 2-minute pitch and Q&A. Every figure below comes either from our verified 98-case evidence base (`docs/research/cases/`) or from live sponsor runs (`CHECKLIST.md`, `docs/VERIFIED_DEMO_CASES.md`).

- Interactive visual report (live on boat): `/research/simulation.html`
- Repo files: `docs/research/cases/PROCEDURAL_GAP_ANALYSIS.md`, `docs/research/cases/simulation.html`, `docs/research/cases/cases.md`, `docs/research/cases/VERIFICATION.md`

---

## 0. The Open Gap ("The Missing Middle" Nobody Covers Today)

Corporate legal teams, M&A diligence advisors, compliance auditors, and litigators currently face two broken extremes:
1. **Free ad-hoc Wayback screenshots (`$0`, manual hours):** No third-party seal, silent future-snapshot mistakes, and **excluded in 5 real court cases** in our dataset (`EU-42`, `EU-44`, `W-23`, `W-25`, `W-26`) for lack of archive authentication or completeness.
2. **Formal forensic capture (`$500–$5,000+`, days/weeks):** Bailiff *constats d'huissier* (`EU-43`) or FRE 901 custodian affidavits (`W-27`/`W-47`) — essential for trial exhibits, but impossible to scale across a 25-URL M&A pre-signing sweep or Day-0 SaaS vendor dispute.

**Where AsItWas inserts (`$19.80–$29` · `~15 s` · Keenable × CREEM):** Between those two extremes sits the *triage → counterparty escalation / M&A VDR / pre-audit → formal exhibit prep* corridor. Keenable Time Machine supplies retroactive historical reach with request IDs (refusing incomplete or post-`as_of` reads); our diff verifies every quote word-for-word; and a CREEM License Key (`sha256:<hash>` + `pack5` `402` quotas) supplies an independent third-party seal verifiable at `/verify` without an account. Full procedural breakdown across all 98 cases: `docs/research/cases/PROCEDURAL_GAP_ANALYSIS.md`.

---

## 1. Empirical Evidence Base (98 Verified Real Cases)

- **Scope:** **98 real, source-checked disputes** (`47` Europe, `51` Rest of World: `28` North America, `20` Asia-Pacific, `3` Latin America). All 98 cases were checked against direct primary/reputable sources (`60` confirmed unchanged, `38` corrected, `0` invented).
- **Honest AsItWas fit:** `30` **clearly** helpful (public webpage before/after was central), `53` **partly** helpful (supporting evidence, or checkout/PDF/in-app limits), `15` **little** (runtime/logged-in/other issue).
- **Archive evidence in proceedings:** `19` cases explicitly cited web archives (`12` used, `2` disputed, `5` rejected under authentication or completeness rules such as *Specht v. Google* and *Weinhoffer*).
- **Strict honesty on monetary figures:** Annulled fines (e.g. `EU-08` OpenAI Italy EUR 15M, annulled Mar 2026) and consumer refunds/voluntary donations (`EU-21`, `EU-27`) are kept separate from active penalty sums.

### Four anchor cases to cite out loud

1. **WeTransfer (`EU-01`, 2025):** Inserted a perpetual, commercial, ML-training license into public Terms of Service (Section 6.3) and stripped it back two weeks later after backlash — a textbook public before/after change.
2. **Shein France (`EU-09`, 2025):** **EUR 40M** final settlement fine over misleading crossed-out reference prices on public product pages.
3. **Amazon Prime (`W-09`, 2025):** **USD 2.5B** final FTC settlement (USD 1B civil penalty + USD 1.5B consumer redress) over Prime enrollment and cancellation terms.
4. **Air Canada (`W-11`, 2024):** **CAD 812.02** small-claims tribunal award — proves even single-consumer policy-page disputes carry direct financial consequences alongside multi-million regulatory enforcement.

---

## 2. Unit Economics (Defensible Pricing)

| SKU | List Price | CREEM Fee (`3.9% + $0.40`) | Keenable (M1 observed) | Claude LLM (estimate) | Net Margin (US / EU B2B, 0% VAT) | Net Margin (Finland B2C, 25.5% VAT incl.) |
|---|---:|---:|---:|---:|---:|---:|
| **Single dossier** | `$29.00` | `$1.531` | `$0.012` | `~$0.20` | **`$27.26` (`94.0%`)** | **`$21.36` (`92.5%` of `$23.11` ex-VAT)** |
| **Pack of 5** (`$19.80`/ea) | `$99.00` | `$4.261` | `$0.060` | `~$1.00` | **`$93.68` (`94.6%`)** | **`$73.56` (`93.3%` of `$78.88` ex-VAT)** |

- **One-liner for the jury:** *"About one cent for Keenable, ~20 cents for Claude, CREEM handles checkout, VAT as Merchant of Record, and the seal — leaving ~92.5% to 94.6% gross margin. One disputed contract pays for years of dossiers."*

---

## 3. Adobe Backup Slide (Verified Verbatim Quotes — Not Run Live)

Why Adobe is on a slide instead of live on stage: Keenable's live read of `https://www.adobe.com/legal/terms.html` intermittently drops bold words or truncates the ~78k-char page; our agent refuses incomplete reads (`page_text_incomplete`, PR #31) rather than hallucinate.

All quotes below were checked word-for-word against Keenable Time Machine (`as_of = 1 Jun 2024`, `acquired_at = 2024-03-01T09:03:11Z`, 15 copies since 2023). On stage, frame it fairly: *Adobe added an explicit promise not to train generative AI on customer content* — do not claim why they changed it. (Also on live Notion pricing runs, Claude returns 7–9 clauses in ~13–14 s, always leading with *Member removal credit*, so avoid stating a fixed clause count on stage.)

- **March 2024 copy:** *"Our automated systems may analyze your Content [...] using techniques such as machine learning in order to improve our Services and Software and the user experience."* (never mentions generative AI).
- **Today's page (added):**
  - *"We will not use your Content to train generative AI models except for Content you chose to submit to the Adobe Stock marketplace…"*
  - *"This license does not give us permission to train generative AI models with your or your customers’ content."*
  - *"You have the right to opt out of us performing Content Analytics using your Content…"*
- **Dispute resolution addition:** Added *"…and also its Mass Arbitration Procedures and Guidelines…"* to the arbitration clause.

---

## 4. Tough Judge Q&A

**Q1. "Why not just take a screenshot of the Wayback Machine?"**
> Unauthenticated web-archive screenshots were rejected as hearsay or unauthenticated in **5 real cases** in our dataset (including *Specht v. Google* and *Weinhoffer v. Davie Shoring*). AsItWas pairs a named commercial archive API (with Keenable request IDs), word-for-word quote verification against the raw captures, and a third-party SHA-256 seal on CREEM.

**Q2. "What does the seal legally prove — is it admissible in court?"**
> It proves the dossier has not been modified since sealing, and records when it was sealed on CREEM's servers. It does **not** independently prove the underlying webpage beyond Keenable's capture, and it is **not legal advice**. It is ordinary electronic evidence weighed like any other; adding an eIDAS / RFC 3161 qualified timestamp is the next step on our roadmap.

**Q3. "What if the archive has no snapshot before the date I care about?"**
> We refuse to fabricate a comparison with a newer snapshot. If no copy exists on or before the requested day, the UI disables Compare and shows the first available date, and the server enforces HTTP 422 `snapshot_after_as_of` (PRs #53 and #54).

**Q4. "Why use CREEM License Keys instead of Stripe + your own database?"**
> If we only stored the hash in our own database, we could rewrite both the dossier and the hash. CREEM acts as an independent third-party record (`instance_name = sha256:<hash>`), natively enforces the 5-seal activation cap for packs (returning HTTP 402 so an autonomous buyer agent knows to re-buy), and handles global VAT as Merchant of Record.

**Q5. "Can an AI agent buy and verify dossiers on its own?"**
> Yes. Tested live on our hosted build in CREEM test mode: `buyer-agent/buy.ts` used a `$99` pack-of-5 key to audit, seal, and verify 4 dossiers (~7 s each, zero human input) and hit HTTP 402 with a fresh checkout link on the 6th seal.

**Q6. "Are you SOC 2 or ISO 27001 certified?"**
> No — we never claim certification. We implement **SOC 2 and ISO 27001-aligned controls**, exposed live via `/api/compliance/posture` alongside a SHA-256 hash-chained audit log verified by our preflight check.
