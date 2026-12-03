// Integration layer (Nicola): the only file in web/app/api that imports agent/ and payments/.
// Route files stay one-liners; folders starting with "_" are not routed by Next.js.
//
// agent/ (Andrea) exports, from agent/index.ts:
//   getVersions(req: VersionsRequest): Promise<VersionsResponse>
//   createAudit(req: AuditRequest): Promise<AuditResponse>   // also stores the full bundle in data/audits/<id>.json
//   getAudit(audit_id: string): Promise<Audit | null>        // bundle only once sealed
//   errors: AgentError { status, code } -> returned as {error: code} with that status
// payments/ (Giorgio) exports getPayments() with Web-standard handlers.
//
// Every call that changes or reveals state is written to the hash-chained audit log (_lib/auditlog.ts).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as agent from "../../../agent/index.ts";
import { getPayments } from "../../../payments/index.ts";
import type {
  AuditRequest,
  BuyAuditRequest,
  NoActivationsLeft,
  VersionsRequest,
} from "../../../shared/types.ts";
import { appendEvent } from "./_lib/auditlog.ts";
import {
  attachAuditToUser,
  auditExists,
  AUDIT_ID_RE,
  authenticateUser,
  AuthError,
  clearSessionCookieHeader,
  getSessionUser,
  getUserById,
  listUserReports,
  registerUser,
  removeAuditFromUser,
  sessionCookieHeader,
  signSessionToken,
} from "./_lib/auth.ts";
import { checkPublicUrl } from "./_lib/ssrf.ts";

export const json = (status: number, body: unknown, extraHeaders?: Record<string, string>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...(extraHeaders ?? {}) },
  });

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

const isTime = (t: unknown): t is string => typeof t === "string" && RFC3339.test(t);

// AgentError keeps its status and code; anything else becomes a 502 with a short code. Details only in the log.
async function guard(name: string, fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    const err = e as { status?: unknown; code?: unknown; message?: unknown };
    console.error(`[api] ${name} failed:`, typeof err?.message === "string" ? err.message : e);
    if (typeof err?.status === "number" && err.status >= 400 && err.status < 600 && typeof err.code === "string") {
      return json(err.status, { error: err.code });
    }
    return json(502, { error: `${name}_failed` });
  }
}

// The Keenable session of an audit, read from the stored bundle (opaque id, safe to log).
function sessionOf(auditId: unknown): string | undefined {
  if (typeof auditId !== "string" || !AUDIT_ID.test(auditId)) return undefined;
  const p = join(process.env.DATA_DIR || "data", "audits", `${auditId}.json`);
  if (!existsSync(p)) return undefined;
  try {
    return (JSON.parse(readFileSync(p, "utf8")) as { bundle?: { keenable_session_id?: string } }).bundle?.keenable_session_id;
  } catch {
    return undefined;
  }
}

async function auditIdFrom(res: Response): Promise<unknown> {
  try {
    const b = (await res.clone().json()) as { audit_id?: unknown; audit?: { audit_id?: unknown } };
    return b.audit_id ?? b.audit?.audit_id;
  } catch {
    return undefined;
  }
}

async function record(route: string, res: Response, auditId?: unknown) {
  await appendEvent({ route, status: res.status, audit_id: auditId, keenable_session_id: sessionOf(auditId) });
  return res;
}

// POST /api/versions {url, from?, to?, collapse?} -> {url, versions}
export async function versions(req: Request): Promise<Response> {
  return record("POST /api/versions", await versionsInner(req));
}
async function versionsInner(req: Request): Promise<Response> {
  const b = await body(req);
  if (!b) return json(400, { error: "url required (http or https)" });
  const u = await checkPublicUrl(b.url);
  if (!u.ok) return json(400, { error: u.error });
  if (b.from !== undefined && !isTime(b.from)) return json(400, { error: "from must be RFC 3339 with a zone" });
  if (b.to !== undefined && !isTime(b.to)) return json(400, { error: "to must be RFC 3339 with a zone" });
  if (b.collapse !== undefined && b.collapse !== "week" && b.collapse !== "month") {
    return json(400, { error: "collapse must be week or month" });
  }
  const input: VersionsRequest = {
    url: b.url as string,
    ...(b.from ? { from: b.from as string } : {}),
    ...(b.to ? { to: b.to as string } : {}),
    ...(b.collapse ? { collapse: b.collapse as "week" | "month" } : {}),
  };
  return guard("versions", async () => json(200, await agent.getVersions(input)));
}

async function auditInput(b: Record<string, unknown> | null): Promise<AuditRequest | Response> {
  if (!b) return json(400, { error: "url required (http or https)" });
  const u = await checkPublicUrl(b.url);
  if (!u.ok) return json(400, { error: u.error });
  if (!isTime(b.as_of)) return json(400, { error: "as_of must be RFC 3339 with a zone" });
  if (!isTime(b.acquired_at)) return json(400, { error: "acquired_at must be RFC 3339 with a zone (from /api/versions)" });
  return { url: b.url as string, as_of: b.as_of, acquired_at: b.acquired_at };
}

// POST /api/audit {url, as_of, acquired_at} -> {audit_id, preview}
export async function createAudit(req: Request): Promise<Response> {
  const input = await auditInput(await body(req));
  const res =
    input instanceof Response ? input : await guard("audit", async () => json(200, await agent.createAudit(input)));
  const id = await auditIdFrom(res);
  if (!(input instanceof Response) && res.ok && typeof id === "string") {
    try {
      const dataDir = process.env.DATA_DIR || "data";
      const user = getSessionUser(req, dataDir);
      if (user) attachAuditToUser(dataDir, user.user_id, id, { url: input.url, as_of: input.as_of });
    } catch {
      /* never fail audit saving on account attach error */
    }
  }
  return record("POST /api/audit", res, id);
}

// GET /api/audit/:audit_id -> {audit}. Read-only polling: not logged.
export async function getAudit(auditId: string): Promise<Response> {
  if (!AUDIT_ID.test(auditId)) return json(400, { error: "bad audit_id" });
  return guard("audit", async () => {
    const audit = await agent.getAudit(auditId);
    return audit ? json(200, { audit }) : json(404, { error: "audit_not_found" });
  });
}

// payments/ handlers, mounted as they are, with the audit_id (never the license key) logged.
type PaymentsHandler = "checkout" | "webhook" | "seal" | "verify" | "status";
const LOGGED: Partial<Record<PaymentsHandler, string>> = {
  checkout: "POST /api/checkout",
  webhook: "POST /api/webhooks/creem",
  seal: "POST /api/seal",
  verify: "POST /api/verify",
};
export const payments = (name: PaymentsHandler) => async (req: Request) => {
  const route = LOGGED[name];
  let auditId: unknown;
  if (route) {
    const b = (await body(req.clone())) as { audit_id?: unknown; object?: { metadata?: { audit_id?: unknown } } } | null;
    auditId = b?.audit_id ?? b?.object?.metadata?.audit_id; // webhook: CREEM event metadata
  }
  const res = await guard(name, async () => (await getPayments()).handlers[name](req));
  if ((name === "checkout" || name === "seal") && res.ok && typeof auditId === "string" && AUDIT_ID_RE.test(auditId)) {
    try {
      const dataDir = process.env.DATA_DIR || "data";
      const user = getSessionUser(req, dataDir);
      if (user) attachAuditToUser(dataDir, user.user_id, auditId);
    } catch {
      /* ignore account attach failures */
    }
  }
  return route ? record(route, res, auditId) : res;
};

// Account auth & personal report library handlers (cookie-signed session, zero PII in audit log).
export async function authRegister(req: Request): Promise<Response> {
  const b = await body(req);
  const res = await guard("auth_register", async () => {
    const dataDir = process.env.DATA_DIR || "data";
    const user = registerUser(dataDir, { email: b?.email, password: b?.password, name: b?.name, consent: b?.consent });
    const token = signSessionToken(user.user_id, dataDir);
    return json(201, { user }, { "set-cookie": sessionCookieHeader(token, req) });
  });
  return record("POST /api/auth/register", res);
}

export async function authLogin(req: Request): Promise<Response> {
  const b = await body(req);
  const res = await guard("auth_login", async () => {
    const dataDir = process.env.DATA_DIR || "data";
    let user;
    try {
      user = authenticateUser(dataDir, { email: b?.email, password: b?.password });
    } catch (e) {
      if (e instanceof AuthError) return json(401, { error: "invalid_credentials" });
      throw e;
    }
    if (!user) return json(401, { error: "invalid_credentials" });
    const token = signSessionToken(user.user_id, dataDir);
    return json(200, { user }, { "set-cookie": sessionCookieHeader(token, req) });
  });
  return record("POST /api/auth/login", res);
}

export async function authLogout(req: Request): Promise<Response> {
  const res = json(200, { ok: true }, { "set-cookie": clearSessionCookieHeader(req) });
  return record("POST /api/auth/logout", res);
}

export async function authMe(req: Request): Promise<Response> {
  const dataDir = process.env.DATA_DIR || "data";
  const user = getSessionUser(req, dataDir);
  return json(200, { user });
}

export async function accountReports(req: Request): Promise<Response> {
  const dataDir = process.env.DATA_DIR || "data";
  const session = getSessionUser(req, dataDir);
  if (!session) return json(401, { error: "unauthorized" });
  const u = new URL(req.url);
  const reports = listUserReports(dataDir, session.user_id, {
    q: u.searchParams.get("q") ?? undefined,
    status: u.searchParams.get("status") ?? undefined,
  });
  const user = getUserById(dataDir, session.user_id) ?? session;
  return json(200, { user, reports });
}

export async function accountClaimReport(req: Request): Promise<Response> {
  const dataDir = process.env.DATA_DIR || "data";
  const session = getSessionUser(req, dataDir);
  if (!session) return json(401, { error: "unauthorized" });
  const b = await body(req);
  const auditId = typeof b?.audit_id === "string" ? b.audit_id.trim() : "";
  if (!AUDIT_ID_RE.test(auditId)) return json(400, { error: "bad_audit_id" });
  const info = auditExists(dataDir, auditId);
  if (!info.exists) return json(404, { error: "audit_not_found" });
  attachAuditToUser(dataDir, session.user_id, auditId, { url: info.url, as_of: info.as_of });
  const res = json(200, { ok: true, audit_id: auditId });
  return record("POST /api/account/reports", res, auditId);
}

export async function accountRemoveReport(req: Request): Promise<Response> {
  const dataDir = process.env.DATA_DIR || "data";
  const session = getSessionUser(req, dataDir);
  if (!session) return json(401, { error: "unauthorized" });
  const auditId = new URL(req.url).searchParams.get("audit_id")?.trim() ?? "";
  if (!AUDIT_ID_RE.test(auditId)) return json(400, { error: "bad_audit_id" });
  removeAuditFromUser(dataDir, session.user_id, auditId);
  const res = json(200, { ok: true });
  return record("DELETE /api/account/reports", res, auditId);
}

// POST /api/agent/buy-audit {url, as_of, acquired_at, license_key}
//   -> {audit} sealed, or 402 {error: "no_activations_left", checkout_url} (a pack5 checkout to buy more).
export async function buyAudit(req: Request): Promise<Response> {
  const b = await body(req);
  const res = await buyAuditInner(b);
  return record("POST /api/agent/buy-audit", res, await auditIdFrom(res));
}
async function buyAuditInner(b: Record<string, unknown> | null): Promise<Response> {
  const input = await auditInput(b);
  if (input instanceof Response) return input;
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
