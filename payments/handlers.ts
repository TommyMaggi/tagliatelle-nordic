// Framework-agnostic HTTP handlers (Web Request -> Response). Mount them in Next.js route handlers or in dev-server.ts.
//   POST /api/checkout        {audit_id, url, as_of, plan}            -> {checkout_id, checkout_url}
//   POST /api/webhooks/creem  raw body + creem-signature              -> 200 (records paid audit + license key)
//   GET  /api/payments/status?audit_id=...                            -> {paid, plan, license_key?, sealed?, via?}
//                             no webhook yet? it asks CREEM for the checkout it opened (via: "checkout_poll"),
//                             so the demo works without a public URL or a webhook tunnel
//   POST /api/seal            {audit_id, license_key}                 -> {instance_id, hash, license_key}
//                             seals the bundle stored server-side in data/audits/<audit_id>.json (a bundle in the
//                             request is ignored); 409 bundle_not_ready, 402 not_paid | no_activations_left,
//                             403 if the key belongs to another paid audit
//   POST /api/verify          {instance_id, bundle?, license_key?}    -> VerifyResult
//                             the license key is looked up server-side from the seal: public verify links and QR
//                             codes never carry it (a pack key in a URL would let anyone spend its seals)
//   GET  /api/payments/status never returns the full key either (audit ids appear in URLs): only license_key_hint
import { CreemError, licenseKeysOfCheckout, type CreemClient } from "./creem.ts";
import { isPlan, PLANS } from "./products.ts";
import { sealDossier, verifyDossier } from "./seal.ts";
import type { PaidAudit, PaymentsStore } from "./store.ts";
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
    // CREEM's validation message (e.g. "success_url must be a URL address") is safe to log: no keys in it.
    log?.("creem error", { status: e.status, path: e.path, message: (e.body as any)?.message });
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
      const input = {
        product_id: deps.productIds[plan],
        request_id: b.audit_id,
        success_url: `${deps.appUrl.replace(/\/+$/, "")}/?audit_id=${encodeURIComponent(b.audit_id)}&paid=1`,
        metadata,
      };
      let co;
      try {
        co = await deps.creem.createCheckout(input);
      } catch (e) {
        // A local APP_URL (no public host) can be refused as success_url. Open the checkout anyway: the buyer
        // returns by hand, and status still learns about the payment from CREEM (checkout poll).
        if (!(e instanceof CreemError && e.status === 400 && /url/i.test(JSON.stringify(e.body)))) throw e;
        log("CREEM refused success_url, checkout opened without it", { success_url: input.success_url });
        const { success_url: _drop, ...rest } = input;
        co = await deps.creem.createCheckout(rest);
      }
      await deps.store.savePendingCheckout({ auditId: b.audit_id, plan, checkoutId: co.id, createdAt: new Date().toISOString() });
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
    const existing = await deps.store.getPaidAudit(auditId);
    if (existing) {
      // Already recorded by the checkout poll (and maybe sealed): never overwrite, or the seal would be lost.
      log("webhook for an audit already paid", { auditId, sealed: !!existing.sealed });
      return json(200, { ok: true, already: true });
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

  // Fallback when the signed webhook has not arrived: ask CREEM about the checkout we opened for this audit.
  // Same result as the webhook (paid audit + license key), read from CREEM's API with our secret key.
  const lastPoll = new Map<string, number>();
  async function reconcile(auditId: string, force = false): Promise<PaidAudit | undefined> {
    const pending = await deps.store.getPendingCheckout(auditId);
    if (!pending) return undefined;
    const now = Date.now();
    if (!force && now - (lastPoll.get(auditId) ?? 0) < 1000) return undefined; // the UI polls every 1.5 s
    lastPoll.set(auditId, now);
    try {
      const co = await deps.creem.getCheckout(pending.checkoutId);
      if (!co || typeof co !== "object" || co.status !== "completed") return undefined;
      if (co.request_id && co.request_id !== auditId) return undefined;
      const key = licenseKeysOfCheckout(co)[0];
      if (!key) {
        log("checkout completed without a license key in GET /v1/checkouts", { checkout: pending.checkoutId });
        return undefined;
      }
      const again = await deps.store.getPaidAudit(auditId); // the webhook may have landed meanwhile
      if (again) return again;
      const paid: PaidAudit = { auditId, plan: pending.plan, checkoutId: pending.checkoutId, licenseKey: key, paidAt: new Date().toISOString() };
      await deps.store.savePaidAudit(paid);
      log("audit paid (checkout poll, no webhook)", { auditId, checkout: pending.checkoutId });
      return paid;
    } catch (e) {
      if (e instanceof CreemError) {
        log("checkout poll failed", { status: e.status });
        return undefined;
      }
      throw e;
    }
  }

  async function status(req: Request): Promise<Response> {
    const auditId = new URL(req.url).searchParams.get("audit_id") ?? "";
    if (!AUDIT_ID.test(auditId)) return json(400, { error: "audit_id required" });
    let a = await deps.store.getPaidAudit(auditId);
    let via: string | undefined;
    if (!a) {
      a = await reconcile(auditId);
      if (a) via = "checkout_poll";
    }
    if (!a) return json(200, { paid: false });
    return json(200, { paid: true, plan: a.plan, license_key_hint: `…${a.licenseKey.slice(-4)}`, sealed: a.sealed ?? null, ...(via ? { via } : {}) });
  }

  // One seal at a time per audit: two clicks (or two tabs) must not activate the key twice.
  const sealing = new Map<string, Promise<Response>>();
  async function seal(req: Request): Promise<Response> {
    const b = await readJson(req.clone());
    const id = String(b?.audit_id ?? "");
    const running = sealing.get(id);
    if (running) {
      await running.catch(() => {});
      return sealOnce(req); // sees the finished seal and answers already: true
    }
    const p = sealOnce(req);
    sealing.set(id, p);
    try {
      return await p;
    } finally {
      sealing.delete(id);
    }
  }

  async function sealOnce(req: Request): Promise<Response> {
    const b = await readJson(req);
    if (!b || !AUDIT_ID.test(String(b.audit_id ?? ""))) return json(400, { error: "audit_id required" });
    // The sealed bundle is ALWAYS the one the server built and stored (agent/ writes it), never one sent by the
    // caller: otherwise anyone with a valid key could seal invented text and /verify would show it green.
    const bundle = await deps.store.getBundle(b.audit_id);
    if (bundle === undefined || bundle === null) return json(409, { error: "bundle_not_ready" });
    const givenKey = typeof b.license_key === "string" && b.license_key.length <= 200 ? b.license_key : undefined;
    let a: PaidAudit | undefined = (await deps.store.getPaidAudit(b.audit_id)) ?? (givenKey ? undefined : await reconcile(b.audit_id, true));
    if (a && givenKey && givenKey !== a.licenseKey) return json(403, { error: "license_key does not belong to this audit" });
    // The full key goes back only to a caller who sent it (buyer agent). Anyone else knows just the audit id, which
    // travels in URLs, so they get the hint: a pack key would let them spend the remaining seals.
    const keyOut = (k: string) => (givenKey === k ? { license_key: k } : {});
    if (a?.sealed) return json(200, { instance_id: a.sealed.instanceId, hash: a.sealed.hash, ...keyOut(a.licenseKey), license_key_hint: `…${a.licenseKey.slice(-4)}`, already: true });
    if (!a && givenKey) {
      // A key bought earlier (a pack, or a buyer agent's pack) seals a new audit: CREEM itself enforces the activation limit.
      const owner = await deps.store.findByLicenseKey(givenKey);
      a = {
        auditId: b.audit_id,
        plan: owner?.plan ?? "pack5",
        checkoutId: owner?.checkoutId ?? "",
        licenseKey: givenKey,
        paidAt: owner?.paidAt ?? new Date().toISOString(),
      };
    }
    if (!a) return json(402, { error: "not_paid" });
    try {
      const s = await sealDossier(deps.creem, a.licenseKey, bundle);
      a.sealed = { instanceId: s.instanceId, hash: s.hash, sealedAt: new Date().toISOString() };
      await deps.store.savePaidAudit(a);
      return json(200, {
        instance_id: s.instanceId,
        hash: s.hash,
        ...keyOut(a.licenseKey),
        license_key_hint: `…${a.licenseKey.slice(-4)}`,
        seals_used: s.activation,
        seals_total: s.activationLimit ?? PLANS[a.plan].seals,
      });
    } catch (e) {
      // Seen live: CREEM answers 400 "Activation limit reached" (docs said 403). Both mean the pack is spent.
      if (e instanceof CreemError && (e.status === 403 || (e.status === 400 && /activation limit/i.test(JSON.stringify(e.body))))) {
        return json(402, { error: "no_activations_left" });
      }
      if (e instanceof CreemError && e.status === 404) return json(403, { error: "unknown_license_key" });
      return creemFailure(e, log);
    }
  }

  async function verify(req: Request): Promise<Response> {
    const b = await readJson(req);
    const inst = String(b?.instance_id ?? "");
    if (!inst || inst.length > 200) return json(400, { error: "instance_id required" });
    // A hint ("…ABCD", from a seal response or an old link) is not a key: look the key up from the seal instead.
    let key = typeof b?.license_key === "string" && !b.license_key.startsWith("…") && b.license_key !== "undefined" ? b.license_key : "";
    if (key.length > 200) return json(400, { error: "license_key too long" });
    if (!key) {
      const owner = await deps.store.findBySealInstance(inst);
      if (!owner) return json(200, { status: "unknown_key", valid: false, hash_match: null, sealed_hash: null, bundle_hash: null, license_status: null, sealed_at: null });
      key = owner.licenseKey;
    }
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
