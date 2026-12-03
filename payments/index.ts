// Wire payments from environment variables (names from .env.example, values only in the local gitignored env file):
//   CREEM_API_KEY, CREEM_WEBHOOK_SECRET        secrets
//   CREEM_API_BASE      default https://test-api.creem.io (Test Mode); live is refused
//   PRODUCT_SINGLE_ID, PRODUCT_PACK5_ID        CREEM product ids; if empty they are upserted at startup by external_id
//   APP_URL             default http://localhost:3000 (where the browser returns after paying)
//   DATA_DIR            default "data" (shared audit files, see docs/CONTRACTS.md)
//
// In Next.js route handlers:
//   import { getPayments } from "../../../../payments/index.ts";
//   export const POST = async (req: Request) => (await getPayments()).handlers.checkout(req);
import { AuditFileStore } from "./audit-file-store.ts";
import { createCreemClient, CREEM_TEST_BASE, type CreemClient } from "./creem.ts";
import { createPaymentsHandlers, type PaymentsHandlers } from "./handlers.ts";
import { productInputs } from "./products.ts";
import type { PaymentsStore } from "./store.ts";

export { createPaymentsHandlers } from "./handlers.ts";
export { sealDossier, verifyDossier } from "./seal.ts";
export { bundleHash, canonicalJson } from "./canonical.ts";
export { PLANS } from "./products.ts";
export { AuditFileStore } from "./audit-file-store.ts";

/** Creates or updates both products (idempotent) and returns their ids. */
export async function setupProducts(creem: CreemClient, appUrl?: string) {
  const inputs = productInputs(appUrl);
  const single = await creem.upsertProduct(inputs.single);
  const pack5 = await creem.upsertProduct(inputs.pack5);
  return {
    ids: { single: single.id, pack5: pack5.id },
    results: { single: single.write_result?.result, pack5: pack5.write_result?.result },
  };
}

export interface Payments {
  creem: CreemClient;
  handlers: PaymentsHandlers;
  productIds: { single: string; pack5: string };
}

export async function paymentsFromEnv(
  env: Record<string, string | undefined> = process.env,
  store?: PaymentsStore,
): Promise<Payments> {
  const base = env.CREEM_API_BASE || CREEM_TEST_BASE;
  if (!/test-api\.creem\.io/.test(base) && env.CREEM_ALLOW_LIVE !== "1") {
    throw new Error("Refusing to start: CREEM_API_BASE is not Test Mode");
  }
  const creem = createCreemClient({ apiKey: env.CREEM_API_KEY ?? "", baseUrl: base });
  const appUrl = env.APP_URL || "http://localhost:3000";
  const productIds =
    env.PRODUCT_SINGLE_ID && env.PRODUCT_PACK5_ID
      ? { single: env.PRODUCT_SINGLE_ID, pack5: env.PRODUCT_PACK5_ID }
      : (await setupProducts(creem, appUrl)).ids;
  const handlers = createPaymentsHandlers({
    creem,
    store: store ?? new AuditFileStore(env.DATA_DIR || "data"),
    webhookSecret: env.CREEM_WEBHOOK_SECRET ?? "",
    productIds,
    appUrl,
    log: (m, x) => console.log(`[payments] ${m}`, x ?? ""),
  });
  return { creem, handlers, productIds };
}

let cached: Promise<Payments> | undefined;
/** One shared instance per server process (Next.js route handlers call this on every request). */
export function getPayments(): Promise<Payments> {
  cached ??= paymentsFromEnv().catch((e) => {
    cached = undefined;
    throw e;
  });
  return cached;
}
