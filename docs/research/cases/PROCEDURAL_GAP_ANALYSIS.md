# AsItWas — Institutional & Procedural Open-Gap Analysis (N = 98 Verified Cases)

## 1. Executive Thesis: The Open Gap Nobody Covers ("The Missing Middle")

Across **98 fact-checked real disputes** (`47` Europe, `51` Rest of World), corporate legal teams, M&A diligence advisors, compliance auditors, and litigators face a structural procedural gap between two broken extremes:

| Dimension | Extreme A: Ad-Hoc Wayback Screenshots | **OPEN GAP: AsItWas (Keenable × CREEM)** | Extreme B: Formal Forensic Capture |
|---|---|---|---|
| **Cost per URL** | `$0` *(manual paralegal hours uncounted)* | **`$19.80` (`pack5`) – `$29.00` (`single`)** `[OBSERVED]` | `$500 – $5,000+` (*constat d'huissier* / custodian affidavit) `[HYPOTHESIS]` |
| **Turnaround** | Hours of manual search & diffing | **`~7–15 seconds`** `[OBSERVED: M1/M3 live runs]` | Days to weeks |
| **Quote Accuracy** | Manual copy-paste; prone to omission | **Word-for-word verification** against raw capture (`agent/diff.ts`) | Manual exhibit review |
| **Date Integrity** | Silent future-copy trap (e.g. localized `/it-IT/` URLs) | **Refuses incomplete & post-`as_of` copies** (PRs `#31`, `#53`, `#54`) | Verified at capture time |
| **Third-Party Seal** | None (editable PDF/PNG) | **SHA-256 registered on CREEM License Key** (verifiable at `/verify` & QR) | Notary / Bailiff / Custodian signature |
| **Automation** | Human-only | **Headless `buyer-agent`** + HTTP `402` pack exhaustion (`M3` verified) | Human-only |

**Why Keenable × CREEM jointly own this gap:**
1. **Keenable Time Machine** provides *retroactive reach* (no prior monitoring setup needed) with request IDs — solving the exact scenario where a vendor or M&A target changed or scrubbed a page months before anyone thought to watch it.
2. **CREEM License Keys** turn a standard Merchant-of-Record payment into an **independent third-party tamper-evident seal** (`instance_name = sha256:<hash>`) plus **native activation quotas** (`5` seals per `$99` pack, enforcing `HTTP 402` when spent) so an autonomous diligence agent can sweep 25 URLs and stop cleanly on budget.
3. **Honest boundary:** AsItWas sits in the **Triage → Escalation / VDR / Pre-Audit → Exhibit Prep** corridor. In **5 real cases** (`EU-42`, `EU-44`, `W-23`, `W-25`, `W-26`), courts excluded raw Wayback printouts for lack of archive-custodian authentication or incomplete records; therefore, AsItWas explicitly states that the CREEM seal proves *dossier integrity after sealing*, not independent trial authentication without formal archive corroboration.

## 2. Empirical Distribution Across the 4 Institutional Arenas (OBSERVED DATA, N = 98)

Each of the 98 verified cases is mapped deterministically from its canonical page category to its primary institutional arena (note: many cases also carry secondary relevance across Corporate Legal and M&A).

| Institutional Arena | Clearly | Partly | Little | Total Cases | Explicit Archive Cases | Active Quantified Cases | Active Stakes (Indicative EUR*) |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Regulatory & Compliance Audits** | 5 | 27 | 5 | **37** | 0 (`0` used / `0` disp / `0` rej) | 22 | EUR 3,143,696,628 |
| **M&A Due Diligence (Latent Liability)** | 19 | 11 | 3 | **33** | 1 (`1` used / `0` disp / `0` rej) | 17 | EUR 95,224,034 |
| **Courts & Evidentiary Admissibility** | 1 | 11 | 6 | **18** | 16 (`9` used / `2` disp / `5` rej) | 1 | EUR 202,000 |
| **Corporate Legal & Vendor Defense** | 5 | 4 | 1 | **10** | 2 (`2` used / `0` disp / `0` rej) | 1 | EUR 15,640,000 |

\* *Indicative EUR figures use fixed 2025 conversion rates (`USD=0.88`, `GBP=1.17`, `CAD=0.63`, `AUD=0.58`, `NZD=0.52`, `PLN=0.235`, `KRW=0.00063`, `INR=0.0101`, `BRL=0.16`) strictly for cross-currency scale comparison. Excludes `EU-08` (OpenAI EUR 15M, annulled Mar 2026) and excludes Ryanair's annulled EUR 4.2M portion of `EU-22` (annulled May 2026). Includes consumer refunds (`EU-21` >= GBP 32M) and donations (`EU-27` EUR 900k).*

## 3. Procedural Bottlenecks & Where AsItWas Inserts (4 Target Environments)

### Corporate Legal & Vendor Defense

- 1. **Contracting & onboarding:** In-house counsel / procurement reviews a SaaS vendor's public Terms of Service, SLA, or AI-training policy linked from an order form.
- 2. **Silent post-signing update:** Months later, the vendor edits a public clause (e.g., AI training `EU-01`/`W-03`, pricing/runtime fee `W-05`, or cancellation credit) and sometimes deletes its public changelog (`W-05`).
- 3. **Escalation & demand letter:** Counsel needs exact *before vs after* wording as of the signature date to invoke grandfathered rights, contest renewal invoices, or force a policy rollback.
- 4. **Current failure mode:** Counsel relies on broken browser bookmarks or unverified PDFs that the vendor disputes as undated, or spends hours manually comparing 50-page terms.
- **Open Gap:** **Day-0 Triage & Counterparty Escalation:** Nobody gives in-house teams a 15-second, third-party-sealed, quote-verified diff that opposing counsel can verify via `/verify` without creating an account.
- **AsItWas Insertion Point:** Paralegal or automated `buyer-agent` runs `AsItWas` on vendor URLs as of contract signature date, producing a SHA-256-sealed dossier attached directly to the vendor dispute notice.
- **Legal & Technical Boundary:** Covers public Terms/Pricing URLs; signed offline MSAs/DPAs and logged-in enterprise admin notices must still be archived separately.

### M&A Due Diligence (Latent Liability)

- 1. **VDR setup:** Target uploads current policies, financial/ESG disclosures, and seller representations ("no material non-compliance with consumer/advertising law").
- 2. **Pre-deal scrubbing blind spot:** Targets sometimes scrub non-compliant greenwashing or promo pages ahead of new laws or diligence (`W-13`, `EU-09`, `W-40`), leaving today's live website looking clean.
- 3. **Post-closing enforcement:** Regulators audit historical 1–3 year lookback windows (`EU-09` EUR 40M, `W-40` AUD 10.5M, `EU-21` GBP 32M+ refunds), crystallizing latent liability after closing.
- 4. **Current failure mode:** M&A associates rarely inspect 20–30 historical Wayback captures per target manually under tight signing timelines; formal forensic sweeps cost too much for initial screening.
- **Open Gap:** **Scalable Historical Website Diligence ($19.80/URL):** Traditional VDRs only audit static files uploaded by the seller; nobody runs automated, sealed *lookback diffs* on the target's public web footprint before signing.
- **AsItWas Insertion Point:** Buy-side diligence team runs `buyer-agent` across 25 target URLs (pricing, ESG, refunds, privacy) at T-6m / T-12m / T-24m, feeding flagged changes into R&W insurance and indemnity schedules.
- **Legal & Technical Boundary:** Audits public HTML webpages archived by Keenable Time Machine; PDF brochures (`W-39`), private customer emails, and internal database pricing logs require separate VDR review.

### Regulatory & Compliance Audits

- 1. **Statutory lookback window:** Laws such as the EU Omnibus Directive (`EU-10`, `EU-11`, `EU-12`) or consumer refund rules (`W-35`, `W-37`) judge what a public page displayed during a past 30-day or multi-month window.
- 2. **Authority inquiry:** Regulators (DGCCRF, UOKiK, ACM, CMA, ACCC, FTC) issue information requests or fines based on historical pricing, drip fees, or consent disclosures.
- 3. **Internal defense / remediation:** Compliance officers must reconstruct what their own regional storefronts said on specific past dates and verify that live fixes actually removed problematic clauses.
- 4. **Current failure mode:** Internal CMS logs rarely preserve exact rendered public copy across locales; ad-hoc screenshots fail under regulatory scrutiny.
- **Open Gap:** **Pre-Audit Reconstruction & Guarded Verification:** AsItWas reconstructs historical public displays with request IDs, refuses incomplete reads (`page_text_incomplete`) and post-`as_of` snapshots (`snapshot_after_as_of`), and seals the evidence pack for external auditors.
- **AsItWas Insertion Point:** Compliance teams run periodic or pre-inspection sweeps across promo/refund/pricing URLs using `pack5` keys (`$19.80`/dossier) and attach `/verify` links to internal audit memos.
- **Legal & Technical Boundary:** Public webpages only; logged-in checkout dark patterns (`W-08`, `EU-18`) and runtime cookie-deployment behavior (`EU-37`) cannot be captured solely from static public HTML.

### Courts & Evidentiary Admissibility

- 1. **Pleading & early case assessment:** Litigators need to know quickly whether a defendant actually changed or scrubbed a webpage (`W-47`, `W-05`) before committing discovery budgets.
- 2. **Motion / exhibit gate (the trap):** When counsel submits raw Wayback printouts without archive custodian affidavits or protocol documentation, courts exclude them under FRE 901 / hearsay (`W-23`, `W-25`, `W-26`) or reject probative force (`EU-42`, `EU-44`).
- 3. **Formal authentication:** Where courts admit archive evidence (`EU-43` *constat d'huissier* with protocol, `W-27`/`W-46`/`W-47` archive custodian affidavit), counsel incurs $500–$5,000+ and days/weeks per exhibit.
- 4. **Current failure mode:** Counsel either wastes thousands on formal constats for irrelevant URLs, or loses admissibility at summary judgment by tendering unauthenticated screenshots.
- **Open Gap:** **Pre-Constats / Pre-Affidavit Triage + Tamper-Evident Bundle:** AsItWas bridges the gap *before* formal authentication — locating valid pre-`as_of` captures in 15s, verifying quotes word-for-word, and sealing the dossier SHA-256 on CREEM so counsel only commissions costly bailiffs/affidavits on high-value URLs.
- **AsItWas Insertion Point:** Litigation paralegals triage 10–20 candidate dates/URLs at $19.80 each, attach sealed `/verify` dossiers to demand letters/pleadings, and escalate only contested trial exhibits to formal FRE 901 affidavits or *commissaires de justice*.
- **Legal & Technical Boundary:** **Critical honesty boundary:** AsItWas's CREEM seal proves the generated dossier was not altered after sealing; it does **NOT** replace a FRE 901 Internet Archive custodian affidavit, a French *constat d'huissier*, or an eIDAS qualified timestamp.

## 4. Twelve Flagship Real-Case Applications (3 per Arena, OBSERVED DATA)

### Regulatory & Compliance Audits

#### EU-11 — Poland UOKiK Fines Against Zalando SE & Temu (Whaleco Technology Ltd) for Omnibus 30-Day Lowest Price Violations (`clearly` fit · archive: `not reported`)

- **Procedural Stage:** Pre-Inspection 30-Day Omnibus Window Check | **Country / Years:** Poland (2023-2026)
- **Before -> After:** Zalando omitted the 30-day lowest prior price for months after 1 Jan 2023 and later altered the stated "30-day lowest price" day-by-day while selling prices stayed flat; Temu omitted 30-day prices across lists/carts and displayed inconsistent reference prices across variants and desktop/mobile. **->** Temu ceased the questioned practices on October 22, 2025 during proceedings; Zalando did not stop and received a cease order.
- **Verified Outcome & Stake:** Combined UOKiK fines of PLN 36,855,900 (decisions issued 31 Dec 2025, announced 12 Jan 2026): PLN 30,945,000 against Zalando SE (DOZIK-10/2025) and PLN 5,910,900 against Temu / Whaleco Technology Limited (DOZIK-9/2025). Both decisions are non-final and subject to appeal. *(Amount: PLN 36,855,900 — administrative fines (not final))*
- **Open Gap Addressed:** Regulators (e.g., UOKiK, ACM, DGCCRF) audit historical 30-day lowest-price displays long after promo banners rotate.
- **How AsItWas Executes:** Compliance teams batch-seal historical promo page snapshots across audit windows to prepare defensible pre-audit evidence packs or spot exposure early.
- **Boundary:** Captures public listing pages archived by Keenable; granular SKU-level database logs remain necessary for full Omnibus compliance.
- **Sources:** [uokik.gov.pl](https://uokik.gov.pl/en/obnizka-jaka-jest-kazdy-widzi-niekoniecznie-najnizsza-cena-z-30-dni-przed-obnizka-kary-dla-zalando-i-temu) | [uokik.gov.pl](https://uokik.gov.pl/obnizka-jaka-jest-kazdy-widzi-niekoniecznie-najnizsza-cena-z-30-dni-przed-obnizka-kary-dla-zalando-i-temu) | [pap.pl](https://pap.pl/en/news/polands-consumer-watchdog-levies-multi-million-fine-zalando-temu) | [complimus.com](https://complimus.com/country-guides/uokik-kary-zalando-temu-omnibus)

#### EU-21 — UK CMA COVID-19 Taskforce Enforcement on Holiday Letting & Package Travel Refunds (`clearly` fit · archive: `not reported`)

- **Procedural Stage:** Consumer-Protection & Refund Policy Audit | **Country / Years:** United Kingdom (2020-2022)
- **Before -> After:** Holiday-let firms refused full cash refunds for lockdown-cancelled stays (offering credits, rebookings, or partial refunds), and OTAs delayed package holiday refunds past the statutory 14-day window. **->** Following CMA investigations and court threats/action, operators reversed policies via formal undertakings to provide full cash refunds, convert unused vouchers to cash, and clear backlogs.
- **Verified Outcome & Stake:** Formal undertakings across major operators plus High Court declaration (28 Feb 2022) that Truly Travel and Alpha Holidays (Teletext Holidays/Alpharooms) breached Package Travel Regulations (entered liquidation 2 Dec 2021). Verified GBP refunds: Lastminute.com >£7M (>9,000 customers), Loveholidays >£18M (44,000 customers), Teletext >£7M committed before liquidation. *(Amount: GBP 32,000,000 — consumer refunds secured (lower bound) (final))*
- **Open Gap Addressed:** Companies alter online booking/cancellation terms during crises, triggering regulatory enforcement for multi-million consumer redress.
- **How AsItWas Executes:** Retrieve and seal exact pre-crisis vs crisis-period refund policy wording word-for-word to quantify exposure and verify public disclosures.
- **Boundary:** Public T&Cs and refund pages only; individualized customer emails or logged-in booking portals are outside public archive scope.
- **Sources:** [gov.uk](https://www.gov.uk/cma-cases/covid-19-cancellations-package-holidays) | [gov.uk](https://www.gov.uk/government/news/loveholidays-to-refund-over-18-million-for-cancelled-holidays) | [gov.uk](https://www.gov.uk/government/news/teletext-to-pay-back-over-7-million-for-all-outstanding-refunds) | [independent.co.uk](https://independent.co.uk/news/uk/competition-and-markets-authority-high-court-virgin-holidays-loveholidays-b2024961.html)

#### W-35 — ACCC v. Valve Corporation (Steam Subscriber Agreement "No Refunds" Clauses) (`clearly` fit · archive: `not reported`)

- **Procedural Stage:** Cross-Border Terms & Statutory Guarantee Audit | **Country / Years:** Australia (2014-2018)
- **Before -> After:** Public Steam Subscriber Agreement and Steam Refund Policy webpages stated Valve had no obligation to provide refunds under any circumstances and purported to exclude Australian Consumer Law guarantees. **->** Held unlawful under Australian Consumer Law in March 2016 ([2016] FCA 196); the Federal Court ordered a 3-year injunction, 12-month website notice, and compliance program.
- **Verified Outcome & Stake:** AUD 3,000,000 pecuniary penalty ([2016] FCA 1553, Dec 23, 2016), 3-year injunction, and compliance orders; upheld by Full Federal Court (Dec 2017) and High Court (April 2018). *(Amount: AUD 3,000,000 — court penalty (final))*
- **Open Gap Addressed:** Foreign digital platforms publish blanket 'no refunds' clauses contradicting local statutory consumer guarantees across jurisdictions.
- **How AsItWas Executes:** Seal dated captures of localized public refund/subscriber agreements prior to policy updates to document exact historical non-compliance windows.
- **Boundary:** Public storefront terms only; in-client launcher/checkout prompts require local capture.
- **Sources:** [accc.gov.au](https://accc.gov.au/media-release/valve-to-pay-3-million-in-penalties-for-misrepresenting-gamers-consumer-guarantee-rights) | [accc.gov.au](https://accc.gov.au/media-release/full-federal-court-confirms-that-valve-misled-gamers) | [sbs.com.au](https://sbs.com.au/news/valve-loses-appeal-over-3m-accc-fine) | [smh.com.au](https://smh.com.au/business/companies/video-games-website-steam-fined-3-million-for-refusing-refunds-20161223-gthdux.html)

### M&A Due Diligence (Latent Liability)

#### W-13 — Pathways Alliance Website Scrub After Canada Bill C-59 (`clearly` fit · archive: `used`)

- **Procedural Stage:** VDR Pre-Signing Sweep & Scrub Detection | **Country / Years:** Canada (2024)
- **Before -> After:** Public website and social channels featured extensive net-zero by 2050 targets, environmental performance claims, and carbon-capture timelines. **->** On June 19–20, 2024, Pathways Alliance abruptly deleted virtually all website and social content following Senate passage of Bill C-59's Competition Act anti-greenwashing amendments, later relaunching a scaled-back site by August 1, 2024.
- **Verified Outcome & Stake:** Mass deletion of public climate marketing claims ahead of Bill C-59 enforcement, amid an active Competition Bureau investigation (opened May 2023 after a March 2023 complaint by three groups including Greenpeace Canada); no monetary penalty reported. *(Amount: Not quantified)*
- **Open Gap Addressed:** Targets scrub sustainability/compliance pages right before new legislation or deal closing, hiding prior public representations from buyers.
- **How AsItWas Executes:** Run `buyer-agent` 25-URL target sweep comparing pre-scrub `as_of` snapshots against today's live site so buyer counsel documents deleted claims inside the VDR.
- **Boundary:** Flags historic public-claim exposure for R&W insurance and indemnity schedules; does not audit non-public internal data rooms.
- **Sources:** [reuters.com](http://reuters.com/sustainability/canadian-oil-industry-group-pulls-climate-messages-over-anti-greenwashing-rules-2024-06-20) | [thenarwhal.ca](https://thenarwhal.ca/pathways-alliance-scrubs-website) | [cbc.ca](https://cbc.ca/lite/story/1.7281083) | [calgarysun.com](https://calgarysun.com/business/energy/pathways-alliance-revives-website-after-bill-c-59) | [reuters.com](https://reuters.com/world/americas/canadas-competition-bureau-investigates-oil-sands-group-over-advertising-2023-05-11)

#### EU-09 — France DGCCRF Settlement Fine Against Shein (Infinite Style E-Commerce Ltd) for Fake Discounts & 30-Day Prior Price Violations (`clearly` fit · archive: `not reported`)

- **Procedural Stage:** Target Commercial & Pricing Compliance Audit | **Country / Years:** France (2022-2025)
- **Before -> After:** During Oct 1, 2022 – Aug 31, 2023 audits, Shein ignored prior promotions or raised prices before discounting: 57% of checked ads offered no actual price reduction, 19% offered smaller discounts than claimed, and 11% were hidden price increases. **->** Following DGCCRF enforcement, Shein stated it implemented corrective measures to its price-display mechanisms.
- **Verified Outcome & Stake:** EUR 40,000,000 administrative settlement fine (transaction agreed with the Paris public prosecutor, announced 3 July 2025) covering fake discounts and unsubstantiated environmental claims. *(Amount: EUR 40,000,000 — settlement fine (transaction) (final))*
- **Open Gap Addressed:** Historical crossed-out reference prices under EU Omnibus 30-day rules create multi-million regulatory tail liability invisible in today's live storefront.
- **How AsItWas Executes:** Sample historical product/promo URLs across prior months to verify whether crossed-out reference prices actually reflected the 30-day prior lowest price.
- **Boundary:** Public product pages only; dynamic logged-in cart flows and internal ERP pricing tables require separate technical audit.
- **Sources:** [economie.gouv.fr](https://economie.gouv.fr/files/files/directions_services/dgccrf/media-document/cp-dgccrf-SHEIN-sanctionne-amende-40millions.pdf) | [reuters.com](https://reuters.com/sustainability/boards-policy-regulation/france-fines-shein-40-million-euros-deceptive-business-practices-2025-07-03) | [lemonde.fr](https://lemonde.fr/en/france/article/2025/07/03/france-fines-shein-40-million-over-deceptive-commercial-practices_6742986_7.html) | [lefigaro.fr](https://lefigaro.fr/conso/shein-ecope-d-une-amende-de-40-millions-d-euros-par-la-dgccrf-pour-pratiques-commerciales-trompeuses-20250703)

#### W-40 — ASIC v. Active Super (LGSS Pty Limited) (`clearly` fit · archive: `not reported`)

- **Procedural Stage:** ESG / Financial Disclosure Representation Check | **Country / Years:** Australia (2021-2025)
- **Before -> After:** Active Super's website and social channels used unqualified "No Way" and "eliminate" claims saying it excluded coal, oil tar sands, gambling, tobacco, and Russian entities while holding direct/indirect stakes in Whitehaven Coal, Shell, SkyCity, and Gazprom. **->** Amid scrutiny, Active Super revised its website ESG copy; ordered on March 18, 2025 to publish an adverse publicity notice.
- **Verified Outcome & Stake:** AUD 10.5 million civil penalty ordered by the Federal Court on March 18, 2025 ([2025] FCA 205) plus an adverse publicity notice. *(Amount: AUD 10,500,000 — court penalty (final))*
- **Open Gap Addressed:** Target's historical website ESG pledges contradict actual holdings or operational practices, leading to major enforcement penalties post-period.
- **How AsItWas Executes:** Seal timestamped comparisons of public ESG/investment landing pages as of prior reporting periods to corroborate or challenge seller representations.
- **Boundary:** Covers public web pages; PDF PDS/brochure disclosures outside public HTML require separate document review.
- **Sources:** [download.asic.gov.au](https://download.asic.gov.au/media/rj4lqhcj/25-042mr-asic-v-lgss-pty-ltd-no-3-judgment.pdf) | [asic.gov.au](https://asic.gov.au/about-asic/news-centre/find-a-media-release/2025-releases/25-042mr-active-super-ordered-to-pay-105-million-penalty-in-asic-s-third-greenwashing-court-action) | [newcastleherald.com.au](https://newcastleherald.com.au/story/8919616/active-super-fined-105m-for-misleading-green-claims)

### Courts & Evidentiary Admissibility

#### EU-43 — France — Cour d'appel de Paris, 5 July 2019 (RG n° 17/03974, Allopneus) & 4 October 2019 (RG n° 17/10064) — Acceptance of Archive.org Constats (`partly` fit · archive: `used`)

- **Procedural Stage:** Pre-Bailiff Triage Before Constat d'Huissier | **Country / Years:** France (2017-2019)
- **Before -> After:** Historical webpages retrieved from archive.org were recorded in bailiff constats (including Allopneus copyright dating before 11 May 2012 in RG 17/03974 and a separate patent dispute in RG 17/10064). **->** Paris Court of Appeal refused to annul the archive.org constat in RG 17/03974 (5 July 2019) and held in RG 17/10064 (4 Oct 2019) that an archive.org constat is not devoid of probative force absent contrary evidence.
- **Verified Outcome & Stake:** On 5 July 2019 (RG 17/03974) and 4 October 2019 (RG 17/10064), Paris Court of Appeal upheld archive.org constats d'huissier where technical protocols (hardware, IP, cache clearing, navigation) were documented, assessing probative value on the merits. *(Amount: Not quantified)*
- **Open Gap Addressed:** French courts accept archive.org constats when technical protocols are documented, but instructing a commissaire de justice blindly across dozens of URLs is slow and costly.
- **How AsItWas Executes:** Use AsItWas in 15 seconds ($19.80–$29) to pinpoint exact snapshots and verify real clause deltas before paying a bailiff/constat for formal court execution.
- **Boundary:** Supports pre-constat triage and preserves dossier integrity; does NOT replace a commissaire de justice constat under French procedural law.
- **Sources:** [doctrine.fr](https://doctrine.fr/d/CA/Paris/2019/C406978D2BCF4140772F5) | [cabinet-arenaire.com](https://cabinet-arenaire.com/force-probante-des-pages-archivees-par-internet-archive-enfin-une-evolution-de-la-jurisprudence-francaise) | [jpkarsenty.com](https://jpkarsenty.com/reconnaissance-de-la-force-probante-du-constat-dhuissier-sur-archive-org) | [germainmaureau.com](https://germainmaureau.com/noms-de-domaine/2019/08/internet-archive-et-constat-dhuissier)

#### W-25 — Specht v. Google Inc., 747 F.3d 929 (7th Cir. 2014) (`little` fit · archive: `rejected`)

- **Procedural Stage:** FRE 901 Admissibility Gate & Affidavit Prep | **Country / Years:** United States (2010-2014)
- **Before -> After:** Plaintiffs sought to prove continuous trademark use on androiddata.com and former clients' websites (2001–2005) via Wayback Machine screenshots. **->** Operations wound down around 2002; plaintiffs submitted unauthenticated Wayback Machine screenshots without an Internet Archive custodian affidavit, which the district court excluded and the Seventh Circuit affirmed.
- **Verified Outcome & Stake:** Summary judgment for Google (mark held abandoned), affirmed by the Seventh Circuit in April 2014; unauthenticated Wayback Machine screenshots excluded under FRE 901 for lack of an Internet Archive affidavit. *(Amount: Not quantified)*
- **Open Gap Addressed:** Courts exclude raw, unauthenticated Wayback Machine printouts under FRE 901 (Specht v. Google) when counsel skips custodian authentication.
- **How AsItWas Executes:** Surface exact capture timestamps, Keenable request IDs, and verbatim diffs early in pleading/motion prep so litigators know which captures warrant obtaining an archive custodian affidavit.
- **Boundary:** Explicit boundary: AsItWas's CREEM seal proves the dossier was not edited after sealing, NOT archive authenticity — it does NOT replace a FRE 901 custodian affidavit.
- **Sources:** [courtlistener.com](https://courtlistener.com/opinion/2708743/erich-specht-v-google-incorporated) | [courtlistener.com](https://courtlistener.com/opinion/2474546/specht-v-google-inc)

#### W-47 — Sugen, Inc. & Ors. v. K. Vijaya Prakash & Ors. (Delhi High Court Wayback Machine) (`clearly` fit · archive: `used`)

- **Procedural Stage:** Post-Suit Scrubbing & Contempt Motions | **Country / Years:** India (2016-2023)
- **Before -> After:** Defendant's website advertised infringing generic Crizotinib products and corporate links to an associate manufacturer in breach of a January 6, 2016 injunction. **->** After plaintiffs filed initial screenshots, Defendant altered and scrubbed the website; plaintiffs produced Wayback Machine certificates backed by Internet Archive manager Christopher Butler's affidavit.
- **Verified Outcome & Stake:** On April 25, 2023, Delhi High Court (CS(COMM) 4/2016) relied on authenticated Wayback Machine records to hold Defendant No. 1 guilty of wilful civil contempt and listed the matter for sentencing. *(Amount: Not quantified)*
- **Open Gap Addressed:** Defendants scrub offending commercial webpages after an injunction or lawsuit is filed, forcing plaintiffs to prove prior website state.
- **How AsItWas Executes:** Retrieve pre-injunction and post-injunction public snapshots, seal the verbatim diff immediately, and pair with formal archive authentication for contempt proceedings.
- **Boundary:** Creates tamper-evident exhibit prep; court contempt findings still require admissible archive authentication under local evidence rules.
- **Sources:** [indiankanoon.org](https://indiankanoon.org/doc/99743317/) | [business-standard.com](https://business-standard.com/india-news/delhi-hc-relies-on-wayback-machine-evidence-in-patent-infringement-case-123051801126_1.html) | [benchmarklitigation.com](https://benchmarklitigation.com/NewsAndAnalysis/In-a-first-in-India-Patent-infringer-held-in-contempt-on-basis-of-WayBack-certif/Index/9015)

### Corporate Legal & Vendor Defense

#### EU-01 — WeTransfer Terms of Service Section 6.3 ("Machine Learning Models") Update & Reversal (`clearly` fit · archive: `not reported`)

- **Procedural Stage:** Day-0 Vendor / SaaS Policy Triage | **Country / Years:** Netherlands (HQ) / Europe-wide (incl. UK) (2025)
- **Before -> After:** Operational service license without broad commercialization or machine-learning model training language. **->** In July 1, 2025 update notices (effective August 8, 2025), Section 6.3 added a "perpetual, worldwide, non-exclusive, royalty-free, transferable, sub-licensable license" including "to improve performance of machine learning models" enhancing content moderation; on July 15, 2025 after backlash, WeTransfer stripped "perpetual", "commercializing", "sub-licensable", and "machine learning models" back to a royalty-free operational license.
- **Verified Outcome & Stake:** Rapid corporate reversal within two weeks (July 15, 2025): WeTransfer removed the machine-learning, commercialization, and perpetual license language from Section 6.3 and apologized for "poorly phrased" wording. No regulatory fine reported. *(Amount: Not quantified)*
- **Open Gap Addressed:** Rapid unilateral ToS edits (2-week insertion & reversal) leave legal/procurement teams without proof of what applied when content was uploaded.
- **How AsItWas Executes:** Retrieve pre-change ToS snapshot via Keenable Time Machine, run verbatim clause diff highlighting Section 6.3 ML-training language, and seal SHA-256 dossier before vendor rollback.
- **Boundary:** Establishes an immutable third-party-sealed record of the archived public ToS capture; does not constitute legal advice or prove private account notices.
- **Sources:** [wetransfer.com](https://wetransfer.com/blog/story/wetransfer-terms-of-service-changes-july-2025) | [theguardian.com](https://theguardian.com/technology/2025/jul/16/wetransfer-user-content-ai-artificial-intelligence) | [equity.org.uk](https://equity.org.uk/news/2025/wetransfer-data-use-assurances-secured) | [theregister.com](https://theregister.com/off-prem/2025/07/18/wetransfer-tos-adding-machine-learning-caused-freakout/1173506)

#### W-03 — Zoom Terms of Service AI-Training Update & Reversal (Section 10.4) (`clearly` fit · archive: `used`)

- **Procedural Stage:** Enterprise Procurement & AI Governance | **Country / Years:** United States (2023)
- **Before -> After:** Prior terms lacked the March 31, 2023 AI/ML Customer Content license expansion; an August 7, 2023 edit added a consent sentence. **->** March 31, 2023 update granted Zoom a perpetual, worldwide, royalty-free license over Customer Content and Service-Generated Data including for AI/ML training; after backlash, August 11-15, 2023 revision barred using audio, video, chat, or screen-sharing Customer Content to train AI without consent.
- **Verified Outcome & Stake:** Full policy reversal on Customer Content AI training; CEO apology calling it a "process failure"; Section 10.2/10.4 rewritten effective August 11, 2023 (no fine or judgment reported). *(Amount: Not quantified)*
- **Open Gap Addressed:** Retroactive AI-training clauses added to public SaaS terms and revised within days after enterprise backlash.
- **How AsItWas Executes:** Automated or paralegal check on vendor legal URLs (`as_of` contract signature date vs today) producing a shareable `/verify` dossier for vendor security/legal escalation.
- **Boundary:** Captures public ToS text; enterprise MSAs/DPAs signed offline must be reviewed alongside the sealed public-terms dossier.
- **Sources:** [stackdiary.com](https://stackdiary.com/zoom-terms-now-allow-training-ai-on-user-content-with-no-opt-out/) | [zoom.com](https://www.zoom.com/en/trust/terms/) | [cnbc.com](https://cnbc.com/2023/08/07/zoom-ai-tools-trained-using-some-customer-data.html) | [ciodive.com](https://ciodive.com/news/Zoom-AI-policies-generative-model-training/690299) | [business-standard.com](https://business-standard.com/companies/news/zoom-walks-back-on-new-terms-of-service-after-backlash-over-user-data-123081600464_1.html) | [arstechnica.com](https://arstechnica.com/gadgets/2023/08/zoom-updates-terms-of-service-to-clarify-that-it-wont-use-your-calls-to-train-ai)

#### W-05 — Unity Technologies Runtime Fee Retroactive ToS Change & GitHub Repo Deletion (`clearly` fit · archive: `used`)

- **Procedural Stage:** Pre-Litigation / Breach-of-Contract Notice | **Country / Years:** United States (2022-2024)
- **Before -> After:** Legacy Editor Terms allowed developers to stay under the ToS of the Unity version they shipped with, backed by a public Unity-Technologies/TermsOfService GitHub tracker (removed around June/July 2022). **->** On April 3, 2023, Unity silently removed the legacy-version protection clause and in September 2023 announced a per-install Runtime Fee (up to USD 0.20/install, later revised to USD 0.15). After backlash, Unity restored the GitHub repo in September 2023 and canceled the Runtime Fee on September 12, 2024.
- **Verified Outcome & Stake:** Restoration of the public GitHub TermsOfService repository in September 2023 and complete cancellation of the Runtime Fee on September 12, 2024, reverting to seat-based subscriptions. *(Amount: Not quantified)*
- **Open Gap Addressed:** Retroactive pricing/license changes accompanied by deletion of the vendor's public ToS tracking repository.
- **How AsItWas Executes:** Independent retroactive retrieval from Keenable Time Machine even after the vendor deletes its own public changelog or GitHub history, sealed on CREEM.
- **Boundary:** Proves dossier integrity after sealing based on archive snapshots; formal discovery remains required if litigation ensues.
- **Sources:** [arstechnica.com](https://arstechnica.com/gaming/2023/09/wait-is-unity-allowed-to-just-change-its-fee-structure-like-that/) | [unity.com](https://unity.com/blog/unity-is-canceling-the-runtime-fee) | [gamedeveloper.com](https://gamedeveloper.com/business/unity-removed-terms-of-service-from-github-because-quot-views-were-so-low-quot-) | [arstechnica.com](https://arstechnica.com/gaming/2023/09/unity-makes-major-changes-to-controversial-install-fee-program) | [gamechangerslaw.com](https://gamechangerslaw.com/p/unitys-terms-change-debacle)

## 5. Realistic Institutional Workflow Simulations (`MODEL HYPOTHESIS`)

> **Strict Separation Notice:** AsItWas prices (`$29` single / `$99` pack of 5 = `$19.80`/dossier), CREEM fees (`3.9% + $0.40`), Keenable M1 live cost (`$0.012`/dossier), and Claude cost estimate (`~$0.20`/dossier) come from our unit-economics model. Manual paralegal hours and blended legal hourly rates below are **transparent model hypotheses** for ROI sensitivity, not observed billing records.

| Institutional Workflow | Dossiers | AsItWas Spend (`pack5`) | AsItWas Net Margin (US 0% VAT) | Hypothetical Manual Time (`hrs/URL @ rate`) | Hypothetical Manual Cost | Note |
|---|---:|---:|---:|---|---:|---|
| **Corporate Legal — Monthly Vendor ToS Sweep** | 10 | `$198.00` *(2x Pack-of-5 ($99 each))* | `$187.36` (94.6%) | 15.0 hrs (`1.5h @ $250/h`) | `$3,750` | Monthly check across 10 critical SaaS/AI vendor legal URLs (retroactive baseline + change diff). |
| **M&A Due Diligence — Target Public-Claims VDR Sweep** | 25 | `$495.00` *(5x Pack-of-5 ($99 each, buyer-agent))* | `$468.39` (94.6%) | 50.0 hrs (`2.0h @ $350/h`) | `$17,500` | Pre-signing diligence across 25 target pricing, ESG, privacy, and refund URLs across historical dates. |
| **Regulatory Pre-Audit — 30-Day Omnibus / Compliance Window** | 40 | `$792.00` *(8x Pack-of-5 ($99 each, buyer-agent))* | `$749.43` (94.6%) | 50.0 hrs (`1.25h @ $250/h`) | `$12,500` | Sampling 40 promotional/policy URLs across prior 30–90 day windows ahead of inspection. |
| **Litigation Triage — Pre-Bailiff / Pre-Affidavit Case Filter** | 15 | `$297.00` *(3x Pack-of-5 ($99 each))* | `$281.04` (94.6%) | 37.5 hrs (`2.5h @ $400/h`) | `$15,000` | 15 historical captures triaged before paying $500–$5,000+ per formal constat or custodian affidavit. |
