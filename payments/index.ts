// One call to wire payments from environment variables:
//   CREEM_API_KEY, CREEM_WEBHOOK_SECRET   (secrets: only in the local gitignored env file)
//   CREEM_API_BASE   default https://test-api.creem.io (Test Mode)
//   APP_URL          default http://localhost:3000
//   PAYMENTS_STORE   JSON file for paid audits, default payments/.data/store.json (gitignored)
// Products are upserted by external_id at startup, so ids never need to be copied around.
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createCreemClient, CREEM_TEST_BASE } from "./creem.ts";
import { createPaymentsHandlers } from "./handlers.ts";
import { productInputs } from "./products.ts";
import { JsonFileStore, type PaymentsStore } from "./store.ts";

export { createPaymentsHandlers } from "./handlers.ts";
export { sealDossier, verifyDossier } from "./seal.ts";
export { bundleHash, canonicalJson } from "./canonical.ts";
export { PLANS } from "./products.ts";

export async function setupProducts(creem: ReturnType<typeof createCreemClient>, appUrl?: string) {
  const inputs = productInputs(appUrl);
  const single = await creem.upsertProduct(inputs.single);
  const pack5 = await creem.upsertProduct(inputs.pack5);
  return {
    ids: { single: single.id, pack5: pack5.id },
    results: { single: single.write_result?.result, pack5: pack5.write_result?.result },
  };
}

export async function paymentsFromEnv(env: Record<string, string | undefined> = process.env, store?: PaymentsStore) {
  const base = env.CREEM_API_BASE || CREEM_TEST_BASE;
  if (!/test-api\.creem\.io/.test(base) && env.CREEM_ALLOW_LIVE !== "1") {
    throw new Error("Refusing to start: CREEM_API_BASE is not Test Mode (set CREEM_ALLOW_LIVE=1 only after the hackathon)");
  }
  const creem = createCreemClient({ apiKey: env.CREEM_API_KEY ?? "", baseUrl: base });
  const appUrl = env.APP_URL || "http://localhost:3000";
  const { ids } = await setupProducts(creem, appUrl);
  const storePath = env.PAYMENTS_STORE || "payments/.data/store.json";
  if (!store) mkdirSync(dirname(storePath), { recursive: true });
  const handlers = createPaymentsHandlers({
    creem,
    store: store ?? new JsonFileStore(storePath),
    webhookSecret: env.CREEM_WEBHOOK_SECRET ?? "",
    productIds: ids,
    appUrl,
    log: (m, x) => console.log(`[payments] ${m}`, x ?? ""),
  });
  return { creem, handlers, productIds: ids };
}
