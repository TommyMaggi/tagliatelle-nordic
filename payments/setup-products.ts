// Creates (or updates) the two AsOfAudit products in CREEM Test Mode and prints their ids
// for PRODUCT_SINGLE_ID / PRODUCT_PACK5_ID. Safe to run again: upsert by external_id.
//   node --env-file-if-exists=.env.local payments/setup-products.ts
import { createCreemClient, CREEM_TEST_BASE } from "./creem.ts";
import { setupProducts } from "./index.ts";

const base = process.env.CREEM_API_BASE || CREEM_TEST_BASE;
if (!/test-api\.creem\.io/.test(base)) throw new Error("Test Mode only: CREEM_API_BASE must be test-api.creem.io");
const creem = createCreemClient({ apiKey: process.env.CREEM_API_KEY ?? "", baseUrl: base });
const { ids, results } = await setupProducts(creem, process.env.APP_URL);
console.log(`single ($29, 1 seal):  ${ids.single}  (${results.single})`);
console.log(`pack5  ($99, 5 seals): ${ids.pack5}  (${results.pack5})`);
console.log("\nPut these in your local env file:");
console.log(`PRODUCT_SINGLE_ID=${ids.single}`);
console.log(`PRODUCT_PACK5_ID=${ids.pack5}`);
