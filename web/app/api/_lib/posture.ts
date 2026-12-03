// GET /api/compliance/posture (issue #13): which controls are on, each one checked live, not hardcoded.
// Wording: SOC 2 and ISO 27001-aligned controls. We are not certified and never say so.
import { verifyChain } from "./auditlog.ts";
import { checkPublicUrl } from "./ssrf.ts";

export type Control = { id: string; name: string; mapping: string; active: boolean; evidence: string };

const noDns = async () => {
  throw new Error("no dns in self-test");
};

export async function posture(env: Record<string, string | undefined> = process.env) {
  const chain = verifyChain();

  // SSRF self-test with literals only (no network): all three must be refused, a public IP accepted.
  const probes = await Promise.all(
    ["http://localhost/", "http://169.254.169.254/latest/meta-data/", "http://10.0.0.1/"].map((u) => checkPublicUrl(u, noDns)),
  );
  const publicProbe = await checkPublicUrl("https://1.1.1.1/", noDns);
  const ssrfOn = probes.every((p) => !p.ok) && publicProbe.ok;

  // Secrets must never be exposed to the browser bundle (Next.js inlines NEXT_PUBLIC_* at build time).
  const leaky = Object.keys(env).filter((k) => k.startsWith("NEXT_PUBLIC_") && /KEY|SECRET|TOKEN/i.test(k));
  const serverKeys = ["KEENABLE_API_KEY", "CREEM_API_KEY", "ANTHROPIC_API_KEY"].filter((k) => !!env[k]);

  const controls: Control[] = [
    {
      id: "webhook_hmac",
      name: "CREEM webhooks accepted only with a valid HMAC-SHA256 signature",
      mapping: "SOC 2 CC6.1",
      active: !!env.CREEM_WEBHOOK_SECRET,
      evidence: env.CREEM_WEBHOOK_SECRET ? "webhook secret configured; unsigned events get 401" : "webhook secret missing",
    },
    {
      id: "secrets_server_side",
      name: "API keys live only in server code, never in the browser",
      mapping: "ISO 27001 A.8.24",
      active: leaky.length === 0 && serverKeys.length > 0,
      evidence: `${serverKeys.length} sponsor keys server-side, ${leaky.length} exposed to the client`,
    },
    {
      id: "input_validation_ssrf",
      name: "URL and timestamp validation; private and local addresses refused",
      mapping: "SOC 2 CC6.6",
      active: ssrfOn,
      evidence: ssrfOn ? "self-test: localhost, 169.254.169.254, 10.0.0.1 refused" : "self-test failed",
    },
    {
      id: "tamper_evident_log",
      name: "Append-only audit log, each event chained to the previous one by SHA-256",
      mapping: "SOC 2 CC7.2 / ISO 27001 A.8.15",
      active: chain.chain_valid,
      evidence: chain.chain_valid
        ? `${chain.events} events, chain recomputed and valid`
        : `chain broken at line ${chain.first_bad_line}`,
    },
    {
      id: "zero_pii_logging",
      name: "Logs hold opaque ids only: no keys, emails, URLs or card data",
      mapping: "ISO 27001 A.8.11",
      active: chain.only_allowed_fields,
      evidence: chain.only_allowed_fields ? "every log line uses only the allowed fields" : "a log line has an unexpected field",
    },
  ];

  return {
    statement: "SOC 2 and ISO 27001-aligned controls (self-assessed, not certified)",
    controls,
    audit_log: { events: chain.events, head_hash: chain.head_hash, chain_valid: chain.chain_valid },
    checked_at: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
  };
}
