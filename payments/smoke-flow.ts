// The demo path through the SAME handlers the Next.js routes mount, against CREEM Test Mode, with NO webhook:
//   agent/ stored a bundle -> POST /api/checkout -> you pay -> GET /api/payments/status (asks CREEM, via
//   checkout_poll) -> POST /api/seal {audit_id} -> POST /api/verify (valid, then tampered).
// Uses a throwaway DATA_DIR so it never touches the real data/. Run from the worktree root:
//   node --env-file-if-exists=../tagliatelle-nordic/.env.local payments/smoke-flow.ts
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AuditFileStore } from "./audit-file-store.ts";
import { paymentsFromEnv } from "./index.ts";

const dir = mkdtempSync(join(tmpdir(), "asof-flow-"));
mkdirSync(join(dir, "audits"), { recursive: true });
const auditId = `flow_${Date.now()}`;
const bundle = { url: "https://example.com/terms", as_of: "2025-03-01T00:00:00Z", flow: new Date().toISOString(), clauses: [{ id: "7.2", before: "30 days", after: "14 days" }] };
writeFileSync(join(dir, "audits", `${auditId}.json`), JSON.stringify({ audit_id: auditId, status: "preview", preview: [], bundle }));

const { handlers: h, productIds } = await paymentsFromEnv(process.env, new AuditFileStore(dir));
const call = async (method: string, path: string, body?: unknown) => {
  const req = new Request("http://local" + path, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const name = path.startsWith("/api/checkout") ? "checkout" : path.startsWith("/api/payments/status") ? "status" : path.startsWith("/api/seal") ? "seal" : "verify";
  const res = await h[name](req);
  return { status: res.status, body: (await res.json()) as any };
};

console.log(`products: single=${productIds.single} pack5=${productIds.pack5}`);
const seal0 = await call("POST", "/api/seal", { audit_id: auditId });
console.log(`seal before paying -> ${seal0.status} ${seal0.body.error}   (expected 402 not_paid)`);

const co = await call("POST", "/api/checkout", { audit_id: auditId, url: bundle.url, as_of: bundle.as_of, plan: "single" });
if (co.status !== 200) throw new Error(`checkout failed: ${co.status} ${JSON.stringify(co.body)}`);
console.log(`\nOpen and pay with card 4111 1111 1111 1111 (NOT Google Pay):\n  ${co.body.checkout_url}\n\nPolling /api/payments/status like the UI does (no webhook)...`);

let st: any;
for (let i = 0; i < 400; i++) {
  st = (await call("GET", `/api/payments/status?audit_id=${auditId}`)).body;
  if (st.paid) break;
  await new Promise((r) => setTimeout(r, 1500));
}
if (!st?.paid) throw new Error("timed out waiting for payment");
console.log(`status -> paid, plan ${st.plan}, via ${st.via ?? "webhook"}, key …${String(st.license_key).slice(-4)}`);

const forged = await call("POST", "/api/seal", { audit_id: auditId, bundle: { ...bundle, clauses: [] } });
console.log(`seal (with a forged bundle in the request, ignored) -> ${forged.status}, hash ${String(forged.body.hash).slice(0, 16)}…, seals ${forged.body.seals_used}/${forged.body.seals_total}`);

const good = await call("POST", "/api/verify", { license_key: st.license_key, instance_id: forged.body.instance_id, bundle });
const bad = await call("POST", "/api/verify", { license_key: st.license_key, instance_id: forged.body.instance_id, bundle: { ...bundle, clauses: [{ id: "7.2", before: "30 days", after: "15 days" }] } });
console.log(`verify stored bundle -> ${good.body.status}   verify tampered -> ${bad.body.status}`);

const ok = seal0.status === 402 && forged.status === 200 && good.body.status === "valid" && bad.body.status === "tampered";
console.log(ok ? "\nOK: demo payment path works without a webhook." : "\nFAILED: see the lines above.");
process.exit(ok ? 0 : 1);
