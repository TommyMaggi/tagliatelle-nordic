// node --test payments/test/
import assert from "node:assert/strict";
import { test } from "node:test";
import { bundleHash, canonicalJson } from "../canonical.ts";
import { createCreemClient, type LicenseEntity } from "../creem.ts";
import { createPaymentsHandlers } from "../handlers.ts";
import { productInputs } from "../products.ts";
import { MemoryStore } from "../store.ts";
import { signBody, verifySignature } from "../webhook.ts";

const SECRET = "whsec_test_only";

// --- fake CREEM (only what payments uses) ---
function fakeCreem() {
  const licenses = new Map<string, { limit: number; instances: { id: string; name: string; status: string; created_at: string }[] }>();
  const calls: string[] = [];
  const checkouts = new Map<string, Record<string, unknown>>(); // checkout id -> what GET /v1/checkouts returns
  let n = 0;
  const lic = (key: string): LicenseEntity => {
    const l = licenses.get(key)!;
    return { id: "lk_" + key, key, status: l.instances.length ? "active" : "inactive", activation: l.instances.length, activation_limit: l.limit, expires_at: null, instance: l.instances };
  };
  const fetchImpl = (async (url: string | URL, init?: RequestInit) => {
    const path = new URL(String(url)).pathname;
    calls.push(path);
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    const ok = (b: unknown) => new Response(JSON.stringify(b), { status: 200 });
    const err = (s: number) => new Response(JSON.stringify({ error: s }), { status: s });
    if (path === "/v1/checkouts" && init?.method === "GET") {
      const co = checkouts.get(new URL(String(url)).searchParams.get("checkout_id") ?? "");
      return co ? ok(co) : err(404);
    }
    if (path === "/v1/checkouts" && /127\.0\.0\.1/.test(String(body.success_url ?? ""))) {
      return new Response(JSON.stringify({ status: 400, message: ["URL must be valid, e.g., http://localhost or http://example.com"] }), { status: 400 });
    }
    if (path === "/v1/checkouts") {
      const id = "ch_" + ++n;
      const co = { id, checkout_url: "https://checkout.test/" + id, status: "pending", request_id: body.request_id };
      checkouts.set(id, co);
      return ok(co);
    }
    if (path === "/v1/products") return ok({ id: "prod_" + body.external_id, name: body.name, price: body.price, write_result: { result: "created" } });
    if (path === "/v1/licenses/activate") {
      const l = licenses.get(body.key);
      if (!l) return err(404);
      if (l.instances.length >= l.limit) return new Response(JSON.stringify({ status: 400, message: ["Activation limit reached"] }), { status: 400 }); // live shape
      l.instances.push({ id: "ins_" + ++n, name: body.instance_name, status: "active", created_at: "2026-12-03T10:00:00Z" });
      return ok(lic(body.key));
    }
    if (path === "/v1/licenses/validate") {
      const l = licenses.get(body.key);
      const inst = l?.instances.find((i) => i.id === body.instance_id);
      if (!l || !inst) return err(404);
      return ok({ ...lic(body.key), instance: inst }); // schema shape: single object
    }
    return err(404);
  }) as typeof fetch;
  return { creem: createCreemClient({ apiKey: "test", fetchImpl }), licenses, calls, checkouts };
}

function setup() {
  const f = fakeCreem();
  const store = new MemoryStore();
  const h = createPaymentsHandlers({ creem: f.creem, store, webhookSecret: SECRET, productIds: { single: "prod_s", pack5: "prod_p" }, appUrl: "http://localhost:3000" });
  return { ...f, store, h };
}

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://x" + path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });

function completedEvent(id: string, auditId: string, key: string, plan = "single") {
  return JSON.stringify({
    id,
    eventType: "checkout.completed",
    created_at: 1764756000000,
    object: { id: "ch_1", object: "checkout", request_id: auditId, status: "completed", metadata: { audit_id: auditId, plan }, order: { id: "ord_1" }, product: { id: "prod_s" }, license_keys: [{ id: "lk_1", object: "license", key, status: "inactive", activation_limit: plan === "pack5" ? 5 : 1 }] },
  });
}

const BUNDLE = { url: "https://example.com/terms", as_of: "2025-03-01T00:00:00Z", diff: [{ clause: "7.2", before: "30 days", after: "14 days" }], keenable_request_ids: ["r1", "r2"] };

test("canonical JSON ignores key order", () => {
  assert.equal(canonicalJson({ b: 1, a: [2, { d: 1, c: null }] }), '{"a":[2,{"c":null,"d":1}],"b":1}');
  assert.equal(bundleHash({ x: 1, y: 2 }), bundleHash({ y: 2, x: 1 }));
  assert.notEqual(bundleHash({ x: 1 }), bundleHash({ x: 2 }));
});

test("webhook signature: valid, wrong secret, altered body, garbage", () => {
  const raw = '{"id":"evt_1"}';
  const sig = signBody(raw, SECRET);
  assert.equal(verifySignature(raw, sig, SECRET), true);
  assert.equal(verifySignature(raw, sig.toUpperCase(), SECRET), true);
  assert.equal(verifySignature(raw, signBody(raw, "other"), SECRET), false);
  assert.equal(verifySignature(raw + " ", sig, SECRET), false);
  assert.equal(verifySignature(raw, "abc", SECRET), false);
  assert.equal(verifySignature(raw, null, SECRET), false);
});

test("products: a local APP_URL is never sent as default_success_url (CREEM refuses it)", () => {
  assert.equal(productInputs("http://localhost:3000").single.default_success_url, undefined);
  assert.equal(productInputs("https://asof.example.com").single.default_success_url, "https://asof.example.com");
});

test("products: single = 1 seal at $29, pack5 = 5 seals at $99, one-time, license key feature", () => {
  const p = productInputs("http://localhost:3000");
  assert.equal(p.single.price, 2900);
  assert.equal(p.pack5.price, 9900);
  assert.equal((p.single.features![0] as any).license_key.activation_limit, 1);
  assert.equal((p.pack5.features![0] as any).license_key.activation_limit, 5);
  assert.equal((p.pack5.features![0] as any).license_key.expiry, null);
  assert.equal(p.single.billing_type, "onetime");
});

test("checkout passes audit id as request_id and metadata", async () => {
  const { h } = setup();
  const r = await h.checkout(post("/api/checkout", { audit_id: "aud_1", url: "https://example.com", as_of: "2025-03-01T00:00:00Z", plan: "single" }));
  assert.equal(r.status, 200);
  assert.match((await r.json()).checkout_url, /^https:\/\/checkout\.test\/ch_\d+$/);
  assert.equal((await h.checkout(post("/api/checkout", { audit_id: "bad id!" }))).status, 400);
  assert.equal((await h.checkout(post("/api/checkout", { audit_id: "a", plan: "gold" }))).status, 400);
});

test("webhook: rejects bad signature, records paid audit once, ignores duplicates", async () => {
  const { h, store } = setup();
  const raw = completedEvent("evt_1", "aud_1", "KEY-1");
  assert.equal((await h.webhook(post("/api/webhooks/creem", raw, { "creem-signature": "0".repeat(64) }))).status, 401);
  assert.equal(await store.getPaidAudit("aud_1"), undefined);
  const ok = await h.webhook(post("/api/webhooks/creem", raw, { "creem-signature": signBody(raw, SECRET) }));
  assert.equal(ok.status, 200);
  assert.equal((await store.getPaidAudit("aud_1"))?.licenseKey, "KEY-1");
  const dup = await h.webhook(post("/api/webhooks/creem", raw, { "creem-signature": signBody(raw, SECRET) }));
  assert.equal((await dup.json()).duplicate, true);
});

test("seal then verify: green on the original bundle, red when one character changes", async () => {
  const { h, licenses, store } = setup();
  licenses.set("KEY-1", { limit: 1, instances: [] });
  store.bundles.set("aud_1", BUNDLE);
  const raw = completedEvent("evt_1", "aud_1", "KEY-1");
  await h.webhook(post("/api/webhooks/creem", raw, { "creem-signature": signBody(raw, SECRET) }));

  store.bundles.set("nope", BUNDLE);
  assert.equal((await h.seal(post("/api/seal", { audit_id: "nope" }))).status, 402);
  assert.equal((await h.seal(post("/api/seal", { audit_id: "no_bundle_yet", license_key: "KEY-1" }))).status, 409);
  // a bundle sent by the caller is ignored: the server seals what agent/ stored
  const forged = { ...BUNDLE, diff: [{ clause: "7.2", before: "30 days", after: "90 days" }] };
  const sealed = await (await h.seal(post("/api/seal", { audit_id: "aud_1", license_key: "KEY-1", bundle: forged }))).json();
  assert.equal(sealed.hash, bundleHash(BUNDLE));
  assert.ok(sealed.instance_id);

  // sealing twice returns the same seal, no second activation
  const again = await (await h.seal(post("/api/seal", { audit_id: "aud_1" }))).json();
  assert.equal(again.already, true);
  assert.equal(licenses.get("KEY-1")!.instances.length, 1);

  const good = await (await h.verify(post("/api/verify", { license_key: "KEY-1", instance_id: sealed.instance_id, bundle: { ...BUNDLE } }))).json();
  assert.equal(good.status, "valid");
  assert.equal(good.hash_match, true);
  assert.equal(good.sealed_hash, sealed.hash);

  const tampered = structuredClone(BUNDLE);
  tampered.diff[0].after = "15 days";
  const bad = await (await h.verify(post("/api/verify", { license_key: "KEY-1", instance_id: sealed.instance_id, bundle: tampered }))).json();
  assert.equal(bad.status, "tampered");
  assert.equal(bad.valid, false);

  const unknown = await (await h.verify(post("/api/verify", { license_key: "NOPE", instance_id: "ins_x" }))).json();
  assert.equal(unknown.status, "unknown_key");
});

test("pack5 key seals up to 5 different audits, then refuses", async () => {
  const { h, licenses, store } = setup();
  licenses.set("PACK", { limit: 5, instances: [] });
  for (let i = 0; i < 6; i++) store.bundles.set(`aud_p${i}`, { ...BUNDLE, n: i });
  for (const id of ["aud_s", "aud_other", "aud_x", "aud_y"]) store.bundles.set(id, BUNDLE);
  const raw = completedEvent("evt_p", "aud_p0", "PACK", "pack5");
  await h.webhook(post("/api/webhooks/creem", raw, { "creem-signature": signBody(raw, SECRET) }));
  for (let i = 0; i < 5; i++) {
    const r = await h.seal(post("/api/seal", { audit_id: `aud_p${i}`, license_key: "PACK" }));
    assert.equal(r.status, 200, `seal ${i}`);
  }
  const sixth = await h.seal(post("/api/seal", { audit_id: "aud_p5", license_key: "PACK" }));
  assert.equal(sixth.status, 402);
  assert.equal((await sixth.json()).error, "no_activations_left");
  // a single key used up on its audit cannot seal another one (CREEM refuses the 2nd activation)
  licenses.set("ONE", { limit: 1, instances: [] });
  const raw2 = completedEvent("evt_s", "aud_s", "ONE", "single");
  await h.webhook(post("/api/webhooks/creem", raw2, { "creem-signature": signBody(raw2, SECRET) }));
  assert.equal((await h.seal(post("/api/seal", { audit_id: "aud_s", license_key: "ONE" }))).status, 200);
  assert.equal((await h.seal(post("/api/seal", { audit_id: "aud_other", license_key: "ONE" }))).status, 402);
  // a key that belongs to another paid audit is refused, and an unknown key too
  assert.equal((await h.seal(post("/api/seal", { audit_id: "aud_s", license_key: "PACK" }))).status, 403);
  assert.equal((await h.seal(post("/api/seal", { audit_id: "aud_x", license_key: "NOPE" }))).status, 403);
  assert.equal((await h.seal(post("/api/seal", { audit_id: "aud_y" }))).status, 402);
});

test("AuditFileStore mirrors paid/sealed into the shared audit file and keeps agent fields", async () => {
  const { mkdtempSync, writeFileSync, readFileSync, mkdirSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { AuditFileStore } = await import("../audit-file-store.ts");
  const dir = mkdtempSync(join(tmpdir(), "pay-"));
  mkdirSync(join(dir, "audits"), { recursive: true });
  writeFileSync(join(dir, "audits", "aud_1.json"), JSON.stringify({ audit_id: "aud_1", status: "preview", preview: [{ topic: "Refunds" }], bundle: null }));
  const s = new AuditFileStore(dir);
  assert.equal(await s.markEventProcessed("evt_1"), true);
  assert.equal(await s.markEventProcessed("evt_1"), false);
  await s.savePaidAudit({ auditId: "aud_1", plan: "single", checkoutId: "ch_1", licenseKey: "K", paidAt: "t" });
  let audit = JSON.parse(readFileSync(join(dir, "audits", "aud_1.json"), "utf8"));
  assert.equal(audit.status, "paid");
  assert.equal(audit.license_key, "K");
  assert.equal(audit.preview[0].topic, "Refunds");
  await s.savePaidAudit({ auditId: "aud_1", plan: "single", checkoutId: "ch_1", licenseKey: "K", paidAt: "t", sealed: { instanceId: "ins_1", hash: "abc", sealedAt: "t2" } });
  audit = JSON.parse(readFileSync(join(dir, "audits", "aud_1.json"), "utf8"));
  assert.deepEqual([audit.status, audit.instance_id, audit.sha256], ["sealed", "ins_1", "abc"]);
  assert.equal((await s.findByLicenseKey("K"))?.auditId, "aud_1");
  assert.equal(await s.getPaidAudit("../etc"), undefined);
  assert.equal(await s.getBundle("aud_1"), undefined); // agent/ has not written the bundle yet
  writeFileSync(join(dir, "audits", "aud_2.json"), JSON.stringify({ audit_id: "aud_2", bundle: { url: "u" } }));
  assert.deepEqual(await s.getBundle("aud_2"), { url: "u" });
  assert.equal(await s.getBundle("../x"), undefined);
});

test("no webhook: status asks CREEM for the checkout, then seal works (demo without a public URL)", async () => {
  const { h, licenses, store, checkouts } = setup();
  store.bundles.set("aud_nw", BUNDLE);
  const co = await (await h.checkout(post("/api/checkout", { audit_id: "aud_nw", plan: "single" }))).json();
  const get = () => new Request("http://x/api/payments/status?audit_id=aud_nw");
  assert.equal((await (await h.status(get())).json()).paid, false); // still pending at CREEM

  licenses.set("KEY-NW", { limit: 1, instances: [] });
  Object.assign(checkouts.get(co.checkout_id)!, { status: "completed", order: { id: "ord_9", license_keys: [{ key: "KEY-NW" }] } });
  await new Promise((r) => setTimeout(r, 1050)); // status throttles CREEM polls to one a second per audit
  const st = await (await h.status(get())).json();
  assert.deepEqual([st.paid, st.license_key, st.license_key_hint, st.via], [true, undefined, "…Y-NW", "checkout_poll"]);

  const sealed = await (await h.seal(post("/api/seal", { audit_id: "aud_nw" }))).json();
  assert.equal(sealed.hash, bundleHash(BUNDLE));
  // a checkout completed for another audit id is never accepted
  const co2 = await (await h.checkout(post("/api/checkout", { audit_id: "aud_other2", plan: "single" }))).json();
  Object.assign(checkouts.get(co2.checkout_id)!, { status: "completed", request_id: "someone_else", license_keys: [{ key: "KEY-NW" }] });
  assert.equal((await (await h.status(new Request("http://x/api/payments/status?audit_id=aud_other2"))).json()).paid, false);
});

test("checkout still opens when CREEM refuses a local success_url", async () => {
  const f = fakeCreem();
  const logs: string[] = [];
  const h = createPaymentsHandlers({ creem: f.creem, store: new MemoryStore(), webhookSecret: SECRET, productIds: { single: "prod_s", pack5: "prod_p" }, appUrl: "http://127.0.0.1:3000", log: (m) => logs.push(m) });
  const r = await h.checkout(post("/api/checkout", { audit_id: "aud_loc", plan: "single" }));
  assert.equal(r.status, 200);
  assert.ok(logs.some((l) => l.includes("without it")));
});

test("verify works from the seal id alone: public links and QR codes never carry the license key", async () => {
  const { h, licenses, store } = setup();
  licenses.set("PACK-SECRET", { limit: 5, instances: [] });
  store.bundles.set("aud_q", BUNDLE);
  const sealed = await (await h.seal(post("/api/seal", { audit_id: "aud_q", license_key: "PACK-SECRET" }))).json();
  const v = await (await h.verify(post("/api/verify", { instance_id: sealed.instance_id, bundle: BUNDLE }))).json();
  assert.equal(v.status, "valid");
  const t = await (await h.verify(post("/api/verify", { instance_id: sealed.instance_id, bundle: { ...BUNDLE, url: "x" } }))).json();
  assert.equal(t.status, "tampered");
  const u = await (await h.verify(post("/api/verify", { instance_id: "ins_nope" }))).json();
  assert.equal(u.status, "unknown_key");
  assert.equal((await h.verify(post("/api/verify", {}))).status, 400);
  const st = await (await h.status(new Request("http://x/api/payments/status?audit_id=aud_q"))).json();
  assert.equal(JSON.stringify(st).includes("PACK-SECRET"), false);
});

test("seal never returns the full key to a caller who only knows the audit id", async () => {
  const { h, licenses, store } = setup();
  licenses.set("KEY-LEAK", { limit: 1, instances: [] });
  store.bundles.set("aud_l", BUNDLE);
  const raw = completedEvent("evt_l", "aud_l", "KEY-LEAK");
  await h.webhook(post("/api/webhooks/creem", raw, { "creem-signature": signBody(raw, SECRET) }));
  const first = await (await h.seal(post("/api/seal", { audit_id: "aud_l" }))).json();
  const again = await (await h.seal(post("/api/seal", { audit_id: "aud_l" }))).json();
  for (const r of [first, again]) {
    assert.equal(JSON.stringify(r).includes("KEY-LEAK"), false);
    assert.deepEqual([r.license_key, r.license_key_hint], [undefined, "…LEAK"]);
  }
  const owner = await (await h.seal(post("/api/seal", { audit_id: "aud_l", license_key: "KEY-LEAK" }))).json();
  assert.equal(owner.license_key, "KEY-LEAK");
  // the UI builds its verify link from what seal returned: the hint must still verify
  const v = await (await h.verify(post("/api/verify", { license_key: first.license_key_hint, instance_id: first.instance_id, bundle: BUNDLE }))).json();
  assert.equal(v.status, "valid");
});

test("review fixes: late webhook keeps the seal, double click seals once, wrong instance is not valid", async () => {
  const { h, licenses, store, checkouts } = setup();
  licenses.set("PK", { limit: 5, instances: [] });
  store.bundles.set("aud_r", BUNDLE);
  const co = await (await h.checkout(post("/api/checkout", { audit_id: "aud_r", plan: "pack5" }))).json();
  Object.assign(checkouts.get(co.checkout_id)!, { status: "completed", license_keys: [{ key: "PK" }] });
  // two seals at once (double click): only one CREEM activation
  const [s1, s2] = await Promise.all([h.seal(post("/api/seal", { audit_id: "aud_r" })), h.seal(post("/api/seal", { audit_id: "aud_r" }))]);
  const [j1, j2] = [await s1.json(), await s2.json()];
  assert.equal(licenses.get("PK")!.instances.length, 1);
  assert.equal(j1.instance_id, j2.instance_id);
  // the signed webhook arrives late: the seal must survive
  const raw = completedEvent("evt_late", "aud_r", "PK", "pack5");
  await h.webhook(post("/api/webhooks/creem", raw, { "creem-signature": signBody(raw, SECRET) }));
  assert.equal((await store.getPaidAudit("aud_r"))?.sealed?.instanceId, j1.instance_id);
  // a second activation of the same key must not make a random instance id look valid
  store.bundles.set("aud_r2", BUNDLE);
  await h.seal(post("/api/seal", { audit_id: "aud_r2", license_key: "PK" }));
  const v = await (await h.verify(post("/api/verify", { license_key: "PK", instance_id: "ins_does_not_exist", bundle: BUNDLE }))).json();
  assert.equal(v.valid, false);
});
