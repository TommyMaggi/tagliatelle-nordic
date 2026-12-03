// End-to-end check against CREEM Test Mode, no webhook tunnel needed:
//   1. upsert the two products   2. open a $29 checkout and print its URL
//   3. you pay in the browser with the test card 4111 1111 1111 1111 (any future date, any CVC)
//   4. poll the checkout until it is completed and read the License Key
//   5. seal a sample bundle, verify it (green), verify a tampered copy (red)
// Run from the worktree root:
//   node --env-file-if-exists=../tagliatelle-nordic/.env.local payments/smoke-creem.ts
// Already have a test License Key? Skip the checkout: ... payments/smoke-creem.ts <license_key>
import { createCreemClient, CREEM_TEST_BASE, type CheckoutEntity } from "./creem.ts";
import { setupProducts } from "./index.ts";
import { sealDossier, verifyDossier } from "./seal.ts";

const base = process.env.CREEM_API_BASE || CREEM_TEST_BASE;
if (!/test-api\.creem\.io/.test(base)) throw new Error("Test Mode only: CREEM_API_BASE must be test-api.creem.io");
const creem = createCreemClient({ apiKey: process.env.CREEM_API_KEY ?? "", baseUrl: base });
const mask = (k: string) => `…${k.slice(-4)}`;

function licenseKeyOf(co: CheckoutEntity): string | undefined {
  const anyCo = co as any;
  const lists = [anyCo.license_keys, anyCo.order?.license_keys, anyCo.feature?.license_keys, anyCo.license_key && [anyCo.license_key]];
  for (const l of lists) if (Array.isArray(l) && l[0]) return typeof l[0] === "string" ? l[0] : l[0].key;
  return undefined;
}

let key = process.argv[2];
if (!key) {
  const { ids } = await setupProducts(creem, process.env.APP_URL);
  console.log(`products ok: single=${ids.single} pack5=${ids.pack5}`);
  const auditId = `smoke_${Date.now()}`;
  const co = await creem.createCheckout({ product_id: ids.single, request_id: auditId, metadata: { audit_id: auditId, plan: "single" } });
  console.log(`\nOpen and pay with card 4111 1111 1111 1111:\n  ${co.checkout_url}\n\nWaiting for payment (up to 10 min)...`);
  for (let i = 0; i < 200 && !key; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const now = await creem.getCheckout(co.id);
    if (now.status === "completed") {
      key = licenseKeyOf(now);
      if (!key) {
        console.log("Checkout completed but no license key found in it. Fields:", Object.keys(now).join(", "));
        console.log("Copy the key from the CREEM receipt or dashboard and rerun with it as argument.");
        process.exit(1);
      }
    }
  }
  if (!key) throw new Error("timed out waiting for the checkout to complete");
}
console.log(`license key ${mask(key)}`);

const bundle = { url: "https://example.com/terms", as_of: "2025-03-01T00:00:00Z", smoke: new Date().toISOString(), diff: [{ clause: "7.2", before: "30 days", after: "14 days" }] };
const s = await sealDossier(creem, key, bundle);
console.log(`sealed: instance ${s.instanceId}, hash ${s.hash.slice(0, 16)}…, activations ${s.activation}/${s.activationLimit ?? "?"}`);
const good = await verifyDossier(creem, key, s.instanceId, bundle);
const bad = await verifyDossier(creem, key, s.instanceId, { ...bundle, diff: [{ clause: "7.2", before: "30 days", after: "15 days" }] });
console.log(`verify original: ${good.status}   verify tampered: ${bad.status}`);
if (good.status !== "valid" || bad.status !== "tampered") process.exit(1);
console.log("\nOK: CREEM Test Mode seal and verify work end to end.");
