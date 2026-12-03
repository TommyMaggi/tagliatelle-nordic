import Link from "next/link";
import { notFound } from "next/navigation";
import { FlowAnim } from "../components/Icons";
import { HoodHead, NextList, UseCard, type Use } from "../components/Proof";
import { showUnderTheHood } from "../lib/flags";

export const metadata = { title: "How we use CREEM · AsItWas" };

const USES: Use[] = [
  {
    icon: "seal",
    title: "The license key is the seal",
    short: "We activate the buyer's key with the dossier's SHA-256. The activation id is the seal.",
    what: "After payment the license key is activated with the dossier's SHA-256 as the instance name. That activation id is printed on the dossier and in the QR.",
    api: ["POST /v1/licenses/activate"],
    code: [{ label: "payments/seal.ts", path: "payments/seal.ts" }],
    proof: "Sealed Notion dossier on the demo: valid, and tampered after one changed word.",
  },
  {
    icon: "check",
    title: "Anyone verifies against CREEM",
    short: "Scan the QR. Change one word and it turns red.",
    what: "/verify asks CREEM if the key is real and active, then recomputes the fingerprint and compares it with the activation.",
    api: ["POST /v1/licenses/validate"],
    code: [{ label: "web/app/verify", path: "web/app/verify/page.tsx" }],
    proof: "Public page, no account: valid, tampered, not recognised, revoked.",
  },
  {
    icon: "bot",
    title: "A pack of 5, spent by an agent",
    short: "5 activations per key. An AI agent spends them alone, until CREEM answers 402.",
    what: "The $99 product is one key with 5 activations, so CREEM counts what is left. Our buyer agent seals dossiers with no human and gets HTTP 402 with a checkout link when the pack is spent.",
    api: ["activation_limit: 5", "402 no_activations_left"],
    code: [{ label: "buyer-agent/buy.ts", path: "buyer-agent/buy.ts" }],
    proof: "3 Dec 2026: 4 dossiers at about 7 s each, then 402 \"pack used up\".",
  },
  {
    icon: "receipt",
    title: "Merchant of Record, signed checkout",
    short: "CREEM sells, handles VAT and refunds. We never see a card.",
    what: "Hosted CREEM checkout for $29 or $99. Payments are confirmed with CREEM, and webhooks are accepted only with a valid HMAC-SHA256 signature.",
    api: ["POST /v1/checkouts", "webhook checkout.completed"],
    code: [{ label: "payments/webhook.ts", path: "payments/webhook.ts" }],
    proof: "An unsigned webhook gets 401 (live on the Compliance page).",
  },
];

const NEXT = [
  { title: "Customer credits", line: "agents pay per dossier instead of a fixed pack." },
  { title: "Monitoring subscription", line: "watch a page monthly, seal when terms change." },
  { title: "Metered billing", line: "one bill per firm at month end." },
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
        lede="Payment, license key, activation limit and webhook each do part of the job. Test mode only."
      />
      <FlowAnim
        label="Where CREEM sits in one dossier"
        steps={[
          { icon: "card", label: "Pay" },
          { icon: "key", label: "License key" },
          { icon: "seal", label: "SHA-256 seal" },
          { icon: "check", label: "Anyone verifies" },
          { icon: "stop", label: "Pack spent: 402" },
        ]}
      />
      <section className="use-grid">
        {USES.map((u) => (
          <UseCard key={u.title} u={u} />
        ))}
      </section>
      <NextList title="Next with CREEM" items={NEXT} />
      <p className="muted">
        See it run: <Link href="/demo">live demo</Link> · <Link href="/verify">verify a seal</Link> ·{" "}
        <Link href="/keenable">how we use Keenable</Link>
      </p>
    </div>
  );
}
