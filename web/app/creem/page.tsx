import Link from "next/link";
import { notFound } from "next/navigation";
import { HoodHead, UseCard, type Use } from "../components/Proof";
import { showUnderTheHood } from "../lib/flags";

export const metadata = { title: "How we use CREEM · AsItWas" };

const USES: Use[] = [
  {
    title: "The license key is the seal",
    short: "Pay, and the license key records the dossier's fingerprint inside CREEM.",
    what: "After payment we activate the buyer's license key with the dossier's SHA-256 as the instance name. The activation id CREEM returns is the seal id printed on the dossier and in the QR.",
    api: ["POST /v1/licenses/activate"],
    code: [{ label: "payments/seal.ts", path: "payments/seal.ts" }, { label: "payments/creem.ts", path: "payments/creem.ts" }],
    proof: "Sealed Notion dossier on the public demo: verify answers valid, and one changed word answers tampered (pre-stage check, 9/9 pass).",
  },
  {
    title: "Anyone verifies against CREEM",
    short: "Scan the QR: change one word and the seal turns red.",
    what: "/verify asks CREEM whether the key behind the seal is real and active, then recomputes the dossier's fingerprint and compares it with the one written into the activation.",
    api: ["POST /v1/licenses/validate"],
    code: [{ label: "payments/handlers.ts", path: "payments/handlers.ts" }, { label: "web/app/verify", path: "web/app/verify/page.tsx" }],
    proof: "Public page, no account. Verdicts: valid, tampered, seal not recognised, revoked.",
  },
  {
    title: "Activations are the pack of 5",
    short: "Buy 5, seal 5. CREEM does the counting.",
    what: "The $99 product is one license key with an activation limit of 5. Each seal spends one activation, so CREEM, not our database, counts what the customer has left.",
    api: ["POST /v1/products", "activation_limit: 5"],
    code: [{ label: "payments/products.ts", path: "payments/products.ts" }, { label: "payments/setup-products.ts", path: "payments/setup-products.ts" }],
    proof: "Pack bought in test mode, 5 seals made, the 6th refused by CREEM (PR #45 maps it to HTTP 402).",
  },
  {
    title: "An agent buys on its own",
    short: "An AI agent spends the pack with no human, until CREEM says stop.",
    what: "Our buyer agent holds a pack key and calls our API: it finds the copy, compares, seals and verifies with no human. When the pack is spent it gets HTTP 402 with a CREEM checkout link, and a person tops it up.",
    api: ["402 no_activations_left", "checkout_url"],
    code: [{ label: "buyer-agent/buy.ts", path: "buyer-agent/buy.ts" }],
    proof: "Run on the public demo, 3 Dec 2026: 4 dossiers at about 7 s each, local hash equal to the sealed hash, then 402 \"pack used up\".",
  },
  {
    title: "Checkout, confirmed two ways",
    short: "An unsigned, fake payment notice is rejected.",
    what: "Hosted CREEM checkout for $29 or $99. We confirm the payment by asking CREEM for the checkout, and also accept CREEM's webhook, only with a valid HMAC-SHA256 signature.",
    api: ["POST /v1/checkouts", "GET /v1/checkouts", "webhook checkout.completed"],
    code: [{ label: "payments/webhook.ts", path: "payments/webhook.ts" }, { label: "payments/handlers.ts", path: "payments/handlers.ts" }],
    proof: "Unsigned webhook gets 401 (live control on the Compliance page). Signed webhook answered 200 and sealed in the M2 run.",
  },
  {
    title: "Merchant of Record",
    short: "CREEM is the legal seller and handles VAT, invoices and refunds.",
    what: "CREEM is the legal seller: it collects VAT, issues invoices and handles refunds and chargebacks. We never see card data.",
    api: [],
    code: [],
    proof: "That is why a team of four can sell to EU law firms on day one. Gross margin after CREEM's fee and VAT: about 92 to 95% (docs/PITCH_QA.md).",
  },
];

const PROPOSALS: Use[] = [
  {
    title: "Agents pay per dossier with customer credits",
    short: "Prepaid credits instead of a fixed pack.",
    what: "Instead of a pack key, an agent holds CREEM customer credits and spends one per dossier; CREEM tells us when they run out.",
    api: ["credits.granted", "credits.consumed", "customer_credits.exhausted"],
    code: [],
    proof: "Documented by CREEM (see docs/SPONSORS.md). Removes the fixed pack size for agents.",
    tag: "proposal",
  },
  {
    title: "Monitoring plan as a subscription",
    short: "Watch a page monthly, seal when its terms change.",
    what: "A monthly plan that re-checks a client's watched pages and seals a dossier whenever terms change.",
    api: ["subscription.paid"],
    code: [],
    proof: "Turns one-off disputes into recurring revenue from litigation teams.",
    tag: "proposal",
  },
  {
    title: "Metered billing for firms",
    short: "One bill at month end for the dossiers sealed.",
    what: "Bill a firm at month end for the dossiers it sealed, with usage prices on a recurring product.",
    api: ["usage_prices"],
    code: [],
    proof: "Matches how firms already pass costs on to each client matter.",
    tag: "proposal",
  },
];

export default function CreemPage() {
  if (!showUnderTheHood()) notFound();
  return (
    <div className="page hood">
      <HoodHead
        kicker="Under the hood · CREEM"
        title={
          <>
            CREEM is not our checkout. <em>It is our seal.</em>
          </>
        }
        lede="Payments, license keys, activation limits and webhooks each carry part of the product. Open a card to see the CREEM API it calls, the code, and the proof. Test mode only."
      />
      <div className="hood-flow" aria-label="Where CREEM sits in one dossier">
        <span>Pay</span>
        <i>→</i>
        <span>License key issued</span>
        <i>→</i>
        <span className="on">Activated with SHA-256 = seal</span>
        <i>→</i>
        <span>Validated by anyone</span>
        <i>→</i>
        <span>Pack spent → 402</span>
      </div>
      <section className="use-grid">
        {USES.map((u) => (
          <UseCard key={u.title} u={u} />
        ))}
      </section>
      <h2 className="section-title">What we would build next with CREEM</h2>
      <section className="use-grid">
        {PROPOSALS.map((u) => (
          <UseCard key={u.title} u={u} />
        ))}
      </section>
      <p className="muted">
        See it run: <Link href="/demo">live demo</Link> · <Link href="/verify">verify a seal</Link> ·{" "}
        <Link href="/compliance">live security controls</Link>
      </p>
    </div>
  );
}
