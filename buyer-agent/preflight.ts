// Pre-stage check of the deployed demo: one command, about 10 seconds, no keys, no purchase.
//
//   node buyer-agent/preflight.ts [APP_URL] [audit_id of a sealed dossier]
//
// Defaults: the boat URL and the sealed Notion dossier from the M2 run. Exit code 0 only if every check passes.
// Like the buyer agent, it only calls our public routes. It runs no audit, so it spends no Claude or CREEM money
// (the versions check is one Keenable Time Machine call, $0.004).
export {}; // an ES module, so top-level await works under plain `node`
const base = (process.argv[2] || process.env.APP_URL || "https://box-node-0adf20c0cfe4006a-3000.on.boat.dev").replace(/\/+$/, "");
const auditId = process.argv[3] || "aud_e3fac2915bc54f0696a9";

type Check = { name: string; run: () => Promise<string> };
const get = async (path: string) => {
  const res = await fetch(base + path, { redirect: "manual" });
  return { res, text: await res.text() };
};
const post = async (path: string, body: unknown) => {
  const res = await fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { res, data: (await res.json().catch(() => ({}))) as Record<string, any> };
};
const expect = (ok: unknown, msg: string) => {
  if (!ok) throw new Error(msg);
};

let sealed: { instance_id: string; bundle: unknown } | null = null;
const checks: Check[] = [
  ...["/", "/demo", "/verify"].map((p) => ({
    name: `page ${p}`,
    run: async () => {
      const { res } = await get(p);
      expect(res.status === 200, `HTTP ${res.status}`);
      return "200";
    },
  })),
  {
    name: "CREEM return URL",
    run: async () => {
      const { res } = await get(`/?audit_id=${auditId}&paid=1`);
      const to = res.headers.get("location") ?? "";
      expect(res.status >= 300 && res.status < 400 && to.startsWith("/demo"), `HTTP ${res.status} -> ${to || "no redirect"}`);
      return `${res.status} -> /demo`;
    },
  },
  {
    name: "Keenable versions",
    run: async () => {
      const { res, data } = await post("/api/versions", { url: "https://openai.com/policies/terms-of-use" });
      expect(res.ok, `HTTP ${res.status} ${data.error ?? ""}`);
      expect(data.versions?.length > 0, "no saved copies");
      return `${data.versions.length} saved copies of the OpenAI terms`;
    },
  },
  {
    name: "sealed dossier",
    run: async () => {
      const { res, text } = await get(`/api/audit/${auditId}`);
      expect(res.ok, `HTTP ${res.status}`);
      const a = JSON.parse(text).audit;
      expect(a.status === "sealed" && a.instance_id && a.bundle, `status ${a.status}`);
      expect(!a.license_key || String(a.license_key).length <= 5, "full license key exposed");
      sealed = { instance_id: a.instance_id, bundle: a.bundle };
      return `${auditId} sealed, key masked`;
    },
  },
  {
    name: "seal verifies",
    run: async () => {
      expect(sealed, "no sealed dossier to verify");
      const { data } = await post("/api/verify", sealed);
      expect(data.status === "valid", `status ${data.status ?? data.error}`);
      return "valid";
    },
  },
  {
    name: "tampered copy",
    run: async () => {
      expect(sealed, "no sealed dossier to verify");
      const bundle = structuredClone(sealed!.bundle) as { clauses: { after?: string | null }[] };
      bundle.clauses[0].after = (bundle.clauses[0].after ?? "") + " (edited)";
      const { data } = await post("/api/verify", { instance_id: sealed!.instance_id, bundle });
      expect(data.status === "tampered", `status ${data.status ?? data.error}`);
      return "tampered (red)";
    },
  },
  {
    name: "security posture",
    run: async () => {
      const { res, text } = await get("/api/compliance/posture");
      expect(res.ok, `HTTP ${res.status}`);
      const p = JSON.parse(text);
      const off = p.controls.filter((c: { active: boolean }) => !c.active).map((c: { id: string }) => c.id);
      expect(off.length === 0, `inactive: ${off.join(", ")}`);
      expect(p.audit_log?.chain_valid, "audit log chain broken");
      return `${p.controls.length}/${p.controls.length} controls active, chain valid (${p.audit_log.events} events)`;
    },
  },
];

console.log(`[preflight] ${base}`);
let failed = 0;
const t0 = Date.now();
for (const c of checks) {
  try {
    console.log(`[preflight] ok    ${c.name.padEnd(18)} ${await c.run()}`);
  } catch (e) {
    failed++;
    console.log(`[preflight] FAIL  ${c.name.padEnd(18)} ${(e as Error).message}`);
  }
}
console.log(`[preflight] ${failed ? `${failed} check(s) FAILED` : "all checks passed"} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exit(failed ? 1 : 0);
