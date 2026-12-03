// Buyer agent: buys and verifies an AsOfAudit dossier with no human, spending one activation of a pack5 license key.
//
//   node --env-file=.env.local buyer-agent/buy.ts <url> [YYYY-MM-DD]
//
// Env: APP_URL (default http://localhost:3000), BUYER_LICENSE_KEY (a pack5 key bought in CREEM test mode).
// It only talks to our public API, like any outside agent would: no keys of ours, no direct sponsor calls.
import { createHash } from "node:crypto";
import type {
  BuyAuditResponse,
  Bundle,
  NoActivationsLeft,
  VerifyResponse,
  VersionsResponse,
} from "../shared/types.ts";

const base = (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
const licenseKey = process.env.BUYER_LICENSE_KEY ?? "";
const [url, day] = process.argv.slice(2);
if (!url) {
  console.error("usage: node --env-file=.env.local buyer-agent/buy.ts <url> [YYYY-MM-DD]");
  process.exit(2);
}
if (!licenseKey) {
  console.error("BUYER_LICENSE_KEY is empty: buy the $99 pack (5 dossiers) in CREEM test mode and put its key in .env.local");
  process.exit(2);
}
const asOf = day ? `${day}T00:00:00Z` : new Date(Date.now() - 365 * 86400_000).toISOString().slice(0, 10) + "T00:00:00Z";

const log = (step: string, msg: string) => console.log(`[buyer-agent] ${step.padEnd(8)} ${msg}`);

async function call<T>(path: string, body: unknown): Promise<{ status: number; data: T }> {
  const res = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, data };
}

// Same rule as payments/: SHA-256 of the canonical JSON (keys sorted, no whitespace).
function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v);
}
const sha256 = (b: Bundle) => createHash("sha256").update(canonical(b)).digest("hex");

const t0 = Date.now();

// 1. Timeline: only dates Keenable really captured.
const v = await call<VersionsResponse>("/api/versions", { url, collapse: "month" });
if (v.status !== 200) throw new Error(`versions: HTTP ${v.status} ${JSON.stringify(v.data)}`);
const versions = v.data.versions;
if (!versions.length) throw new Error(`no snapshots of ${url}`);
const pick = versions.find((x) => x.acquired_at <= asOf) ?? versions.at(-1)!;
log("versions", `${versions.length} snapshots; asked ${asOf}, using ${pick.acquired_at}`);

// 2. Buy: audit + seal with one activation of the pack key.
const buy = await call<BuyAuditResponse | NoActivationsLeft>("/api/agent/buy-audit", {
  url,
  as_of: asOf,
  acquired_at: pick.acquired_at,
  license_key: licenseKey,
});
if (buy.status === 402 && "checkout_url" in buy.data) {
  log("402", `pack used up. A human can buy 5 more dossiers here: ${buy.data.checkout_url}`);
  process.exit(1);
}
if (buy.status === 403) {
  log("403", "this license key is not known to CREEM: check BUYER_LICENSE_KEY (a pack5 key bought in test mode)");
  process.exit(1);
}
if (buy.status !== 200 || !("audit" in buy.data)) {
  log("error", `buy-audit answered HTTP ${buy.status} ${JSON.stringify(buy.data)}`);
  process.exit(1);
}
const audit = buy.data.audit;
if (audit.status !== "sealed" || !audit.bundle || !audit.instance_id) throw new Error(`audit ${audit.audit_id} not sealed`);
const b = audit.bundle;
const critical = b.clauses.filter((c) => c.severity === "critical" && c.change !== "unchanged");
log("bought", `${audit.audit_id}: ${b.clauses.length} clauses, ${critical.length} critical changes, Keenable $${b.keenable_cost_usd}, ${b.llm.provider}/${b.llm.model}`);
for (const c of critical.slice(0, 3)) log("clause", `${c.topic} (${c.change}): ${c.impact}`);

// 3. Verify independently: recompute the hash locally, then ask CREEM (through /api/verify) about the activation.
const localHash = sha256(b);
const ver = await call<VerifyResponse>("/api/verify", { license_key: licenseKey, instance_id: audit.instance_id, bundle: b });
log("verify", `valid=${ver.data.valid} hash_match=${ver.data.hash_match} status=${ver.data.status}`);
log("hash", `local ${localHash} ${localHash === audit.sha256 ? "==" : "!="} sealed ${audit.sha256}`);
log("done", `${((Date.now() - t0) / 1000).toFixed(1)} s, no human involved`);
process.exit(ver.data.valid && ver.data.hash_match && localHash === audit.sha256 ? 0 : 1);
