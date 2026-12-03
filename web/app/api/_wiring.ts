// Integration layer (Nicola): the only file in web/app/api that imports agent/ and payments/.
// Route files stay one-liners; this folder starts with "_" so Next.js does not route it.
//
// agent/ (Andrea) is expected to export, from agent/index.ts:
//   getVersions(req: VersionsRequest): Promise<VersionsResponse>
//   createAudit(req: AuditRequest): Promise<AuditResponse>   // also stores the full bundle in data/audits/<id>.json
//   getAudit(audit_id: string): Promise<Audit | null>        // bundle only once sealed
// payments/ (Giorgio) exports getPayments() with Web-standard handlers.
import * as agent from "../../../agent/index.ts";
import { getPayments } from "../../../payments/index.ts";
import type {
  AuditRequest,
  BuyAuditRequest,
  NoActivationsLeft,
  VersionsRequest,
} from "../../../shared/types.ts";

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const RFC3339 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const AUDIT_ID = /^[A-Za-z0-9_-]{1,64}$/;

async function body(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const b = await req.json();
    return b && typeof b === "object" ? (b as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function isHttpUrl(u: unknown): u is string {
  if (typeof u !== "string" || u.length > 2000) return false;
  try {
    const p = new URL(u);
    return p.protocol === "https:" || p.protocol === "http:";
  } catch {
    return false;
  }
}

const isTime = (t: unknown): t is string => typeof t === "string" && RFC3339.test(t);

// Upstream failures become a 502 with a short code; details go to the server log only.
async function guard(name: string, fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    console.error(`[api] ${name} failed:`, e instanceof Error ? e.message : e);
    return json(502, { error: `${name}_failed` });
  }
}

// POST /api/versions {url, from?, to?, collapse?} -> {url, versions}
export async function versions(req: Request): Promise<Response> {
  const b = await body(req);
  if (!b || !isHttpUrl(b.url)) return json(400, { error: "url required (http or https)" });
  if (b.from !== undefined && !isTime(b.from)) return json(400, { error: "from must be RFC 3339 with a zone" });
  if (b.to !== undefined && !isTime(b.to)) return json(400, { error: "to must be RFC 3339 with a zone" });
  if (b.collapse !== undefined && b.collapse !== "week" && b.collapse !== "month") {
    return json(400, { error: "collapse must be week or month" });
  }
  const input: VersionsRequest = {
    url: b.url,
    ...(b.from ? { from: b.from as string } : {}),
    ...(b.to ? { to: b.to as string } : {}),
    ...(b.collapse ? { collapse: b.collapse as "week" | "month" } : {}),
  };
  return guard("versions", async () => json(200, await agent.getVersions(input)));
}

function auditInput(b: Record<string, unknown> | null): AuditRequest | string {
  if (!b || !isHttpUrl(b.url)) return "url required (http or https)";
  if (!isTime(b.as_of)) return "as_of must be RFC 3339 with a zone";
  if (!isTime(b.acquired_at)) return "acquired_at must be RFC 3339 with a zone (from /api/versions)";
  return { url: b.url, as_of: b.as_of, acquired_at: b.acquired_at };
}

// POST /api/audit {url, as_of, acquired_at} -> {audit_id, preview}
export async function createAudit(req: Request): Promise<Response> {
  const input = auditInput(await body(req));
  if (typeof input === "string") return json(400, { error: input });
  return guard("audit", async () => json(200, await agent.createAudit(input)));
}

// GET /api/audit/:audit_id -> {audit}
export async function getAudit(auditId: string): Promise<Response> {
  if (!AUDIT_ID.test(auditId)) return json(400, { error: "bad audit_id" });
  return guard("audit", async () => {
    const audit = await agent.getAudit(auditId);
    return audit ? json(200, { audit }) : json(404, { error: "audit_not_found" });
  });
}

// payments/ handlers, mounted as they are.
type PaymentsHandler = "checkout" | "webhook" | "seal" | "verify" | "status";
export const payments = (name: PaymentsHandler) => async (req: Request) =>
  guard(name, async () => (await getPayments()).handlers[name](req));

// POST /api/agent/buy-audit {url, as_of, acquired_at, license_key}
//   -> {audit} sealed, or 402 {error: "no_activations_left", checkout_url} (a pack5 checkout to buy more).
export async function buyAudit(req: Request): Promise<Response> {
  const b = await body(req);
  const input = auditInput(b);
  if (typeof input === "string") return json(400, { error: input });
  const licenseKey = b?.license_key;
  if (typeof licenseKey !== "string" || !licenseKey || licenseKey.length > 200) {
    return json(400, { error: "license_key required" });
  }
  const buy: BuyAuditRequest = { ...input, license_key: licenseKey };

  return guard("buy_audit", async () => {
    const { audit_id } = await agent.createAudit(buy);
    const p = await getPayments();
    const sealRes = await p.handlers.seal(
      new Request("http://internal/api/seal", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ audit_id, license_key: buy.license_key }),
      }),
    );
    if (sealRes.status === 402) {
      const err = (await sealRes.json().catch(() => ({}))) as { error?: string };
      if (err.error === "no_activations_left") {
        const co = await p.handlers.checkout(
          new Request("http://internal/api/checkout", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ audit_id, url: buy.url, as_of: buy.as_of, plan: "pack5" }),
          }),
        );
        const { checkout_url } = (await co.json()) as { checkout_url: string };
        const out: NoActivationsLeft = { error: "no_activations_left", checkout_url };
        return json(402, out);
      }
      return json(402, err);
    }
    if (!sealRes.ok) return sealRes;
    const audit = await agent.getAudit(audit_id);
    return audit ? json(200, { audit }) : json(500, { error: "audit_missing_after_seal" });
  });
}
