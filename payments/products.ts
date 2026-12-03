// AsOfAudit pricing on CREEM (Test Mode). Upserted by external_id, so the setup script can run any number of times.
// single: $29, one License Key with 1 activation  = 1 sealed dossier
// pack5:  $99, one License Key with 5 activations = 5 sealed dossiers (each seal is one activation)
import type { Plan } from "./store.ts";
import { isLocalUrl, type ProductInput } from "./creem.ts";

export const PLANS: Record<Plan, { externalId: string; price: number; seals: number; label: string }> = {
  single: { externalId: "asofaudit-dossier-single", price: 2900, seals: 1, label: "AsOfAudit dossier" },
  pack5: { externalId: "asofaudit-dossier-pack5", price: 9900, seals: 5, label: "AsOfAudit 5-dossier pack" },
};

export function productInputs(successUrl?: string): Record<Plan, ProductInput> {
  const make = (plan: Plan, description: string): ProductInput => {
    const p = PLANS[plan];
    return {
      external_id: p.externalId,
      name: p.label,
      description,
      price: p.price,
      currency: "USD",
      billing_type: "onetime",
      tax_category: "saas",
      ...(successUrl && !isLocalUrl(successUrl) ? { default_success_url: successUrl } : {}),
      features: [
        {
          type: "licenseKey",
          description: `Verification key: seals ${p.seals} dossier${p.seals > 1 ? "s" : ""} with a SHA-256 fingerprint that anyone can check on /verify.`,
          license_key: { activation_limit: p.seals, expiry: null },
        },
      ],
      metadata: { app: "asofaudit", plan },
    };
  };
  return {
    single: make("single", "One verifiable evidence dossier: what a public page said on a past date versus today, clause by clause, with sources."),
    pack5: make("pack5", "Five verifiable evidence dossiers for legal, GRC and due-diligence teams."),
  };
}

export function isPlan(x: unknown): x is Plan {
  return x === "single" || x === "pack5";
}
