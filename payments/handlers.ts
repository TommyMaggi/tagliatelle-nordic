// Framework-agnostic HTTP handlers (Web Request -> Response). Mount them in Next.js route handlers or in dev-server.ts.
//   POST /api/checkout        {audit_id, url, as_of, plan}            -> {checkout_id, checkout_url}
//   POST /api/webhooks/creem  raw body + creem-signature              -> 200 (records paid audit + license key)
//   GET  /api/payments/status?audit_id=...                            -> {paid, plan, license_key?, sealed?}
//   POST /api/seal            {audit_id, bundle, license_key?}        -> {instance_id, hash, license_key}
//                             (license_key only to reuse a pack5 key bought for another audit)
//   POST /api/verify          {license_key, instance_id, bundle?}     -> VerifyResult
import { CreemError, type CreemClient } from "./creem.ts";
import { isPlan, PLANS } from "./products.ts";
import { sealDossier, verifyDossier } from "./seal.ts";
import type { PaymentsStore } from "./store.ts";
import { parseEvent, readCheckoutCompleted, verifySignature } from "./webhook.ts";

export interface PaymentsDeps {
  creem: CreemClient;
  store: PaymentsStore;
  webhookSecret: string;
  productIds: Record<"single" | "pack5", string>; // CREEM product ids (from setup-products)
  appUrl: string; // where the browser returns after paying
  log?: (msg: string, extra?: Record<string, unknown>) => void;
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const AUDIT_ID = /^[A-Za-z0-9_-]{1,64}$/;

async function readJson(req: Request): Promise<any> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

function creemFailure(e: unknown, log: PaymentsDeps["log"]) {
  if (e instanceof CreemError) {
    log?.("creem error", { status: e.status });
    return json(502, { error: "creem_error", status: e.status });
  }
  throw e;
}

export function createPaymentsHandlers(deps: PaymentsDeps) {
  const log = deps.log ?? (() => {});

  async function checkout(req: Request): Promise<Response> {
    const b = await readJson(req);
    if (!b || !AUDIT_ID.test(String(b.audit_id ?? ""))) return json(400, { error: "audit_id required" });
    const plan = b.plan ?? "single";
    if (!isPlan(plan)) return json(400, { error: "plan must be single or pack5" });
    const metadata: Record<string, string> = { audit_id: b.audit_id, plan };
    if (typeof b.url === "string") metadata.url = b.url.slice(0, 500);
    if (typeof b.as_of === "string") metadata.as_of = b.as_of.slice(0, 40);
    try {
      const co = await deps.creem.createCheckout({
        product_id: deps.productIds[plan],
        request_id: b.audit_id,
        success_url: `${deps.appUrl.replace(/\/+$/, "")}/?audit_id=${encodeURIComponent(b.audit_id)}&paid=1`,
        metadata,
      });
      return json(200, { checkout_id: co.id, checkout_url: co.checkout_url });
    } catch (e) {
      return creemFailure(e, log);
    }
  }

  async function webhook(req: Request): Promise<Response> {
    const raw = await req.text();
    if (!verifySignature(raw, req.headers.get("creem-signature"), deps.webhookSecret)) {
      return json(401, { error: "bad signature" });
    }
    let ev;
    try {
      ev = parseEvent(raw);
    } catch {
      return json(400, { error: "bad payload" });
    }
    if (!(await deps.store.markEventProcessed(ev.id))) return json(200, { ok: true, duplicate: true });
    if (ev.eventType !== "checkout.completed") return json(200, { ok: true, ignored: ev.eventType });

    const c = readCheckoutCompleted(ev);
    const auditId = String(c.metadata.audit_id ?? c.requestId ?? "");
    const plan = isPlan(c.metadata.plan) ? c.metadata.plan : "single";
    const key = c.licenseKeys[0]?.key;
    if (!auditId || !key) {
      log("checkout.completed without audit_id or license key", { checkout: c.checkoutId });
      return json(200, { ok: true, warning: "missing audit_id or license key" });
    }
    await deps.store.savePaidAudit({
      auditId,
      plan,
      checkoutId: c.checkoutId,
      licenseKey: key,
      paidAt: new Date().toISOString(),
    });
    log("audit paid", { auditId, plan, checkout: c.checkoutId });
    return json(200, { ok: true });
  }

  async function status(req: Request): Promise<Response> {
    const auditId = new URL(req.url).searchParams.get("audit_id") ?? "";
    if (!AUDIT_ID.test(auditId)) return json(400, { error: "audit_id required" });
    const a = await deps.store.getPaidAudit(auditId);
    if (!a) return json(200, { paid: false });
    return json(200, { paid: true, plan: a.plan, license_key: a.licenseKey, sealed: a.sealed ?? null });
  }

  async function seal(req: Request): Promise<Response> {
    const b = await readJson(req);
    if (!b || !AUDIT_ID.test(String(b.audit_id ?? "")) || b.bundle === undefined) {
      return json(400, { error: "audit_id and bundle required" });
    }
    let a = await deps.store.getPaidAudit(b.audit_id);
    if (!a && typeof b.license_key === "string") {
      // A pack key bought for another audit can seal this one too (one activation per dossier).
      const owner = await deps.store.findByLicenseKey(b.license_key);
      if (owner?.plan === "pack5") {
        a = { auditId: b.audit_id, plan: "pack5", checkoutId: owner.checkoutId, licenseKey: owner.licenseKey, paidAt: owner.paidAt };
      }
    }
    if (!a) return json(402, { error: "not paid" });
    if (a.sealed) return json(200, { instance_id: a.sealed.instanceId, hash: a.sealed.hash, license_key: a.licenseKey, already: true });
    try {
      const s = await sealDossier(deps.creem, a.licenseKey, b.bundle);
      a.sealed = { instanceId: s.instanceId, hash: s.hash, sealedAt: new Date().toISOString() };
      await deps.store.savePaidAudit(a);
      return json(200, {
        instance_id: s.instanceId,
        hash: s.hash,
        license_key: a.licenseKey,
        seals_used: s.activation,
        seals_total: s.activationLimit ?? PLANS[a.plan].seals,
      });
    } catch (e) {
      if (e instanceof CreemError && e.status === 403) return json(409, { error: "no seals left on this key" });
      return creemFailure(e, log);
    }
  }

  async function verify(req: Request): Promise<Response> {
    const b = await readJson(req);
    const key = String(b?.license_key ?? "");
    const inst = String(b?.instance_id ?? "");
    if (!key || key.length > 200 || !inst || inst.length > 200) return json(400, { error: "license_key and instance_id required" });
    try {
      const r = await verifyDossier(deps.creem, key, inst, b.bundle);
      return json(200, {
        status: r.status, // valid | tampered | unknown_key | revoked | not_sealed
        valid: r.valid,
        hash_match: r.hashMatch ?? null,
        sealed_hash: r.sealedHash ?? null,
        bundle_hash: r.bundleHash ?? null,
        license_status: r.licenseStatus ?? null,
        sealed_at: r.sealedAt ?? null,
      });
    } catch (e) {
      return creemFailure(e, log);
    }
  }

  return { checkout, webhook, status, seal, verify };
}

export type PaymentsHandlers = ReturnType<typeof createPaymentsHandlers>;
