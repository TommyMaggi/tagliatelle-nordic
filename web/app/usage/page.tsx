import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { notFound } from "next/navigation";
import type { Audit } from "../../../shared/types";
import { HoodHead } from "../components/Proof";
import { showUnderTheHood } from "../lib/flags";

// Internal tracker: what this server has actually done with each sponsor. Reads the same files the API writes
// (DATA_DIR, default "data"). Shows no license keys and no page text. Hidden at publish with the other hood pages.
export const dynamic = "force-dynamic";
export const metadata = { title: "Usage tracker · AsItWas", robots: { index: false } };

type Ev = { ts: string; route: string; outcome: string; status: number };

function readAudits(dir: string): Audit[] {
  const d = join(dir, "audits");
  if (!existsSync(d)) return [];
  return readdirSync(d)
    .filter((f) => f.endsWith(".json"))
    .flatMap((f) => {
      try {
        return [JSON.parse(readFileSync(join(d, f), "utf8")) as Audit];
      } catch {
        return [];
      }
    });
}

function readEvents(dir: string): Ev[] {
  const p = join(dir, "audit_events.jsonl");
  if (!existsSync(p)) return [];
  return readFileSync(p, "utf8")
    .split("\n")
    .filter(Boolean)
    .flatMap((l) => {
      try {
        return [JSON.parse(l) as Ev];
      } catch {
        return [];
      }
    });
}

const SPONSOR: Record<string, string> = {
  "POST /api/versions": "Keenable",
  "POST /api/audit": "Keenable + LLM",
  "POST /api/checkout": "CREEM",
  "POST /api/seal": "CREEM",
  "POST /api/verify": "CREEM",
  "POST /api/webhooks/creem": "CREEM",
  "POST /api/agent/buy-audit": "Keenable + LLM + CREEM",
};

export default function UsagePage() {
  if (!showUnderTheHood()) notFound();
  const dir = process.env.DATA_DIR || "data";
  const audits = readAudits(dir).sort((a, b) => (b.bundle?.acquired_at ?? "").localeCompare(a.bundle?.acquired_at ?? ""));
  const events = readEvents(dir);

  const sealed = audits.filter((a) => a.status === "sealed");
  const keenableUsd = sealed.reduce((s, a) => s + Number(a.bundle?.keenable_cost_usd ?? 0), 0);
  const providers = sealed.reduce<Record<string, number>>((m, a) => {
    const k = a.bundle ? `${a.bundle.llm.provider} · ${a.bundle.llm.model}` : "unknown";
    m[k] = (m[k] ?? 0) + 1;
    return m;
  }, {});
  const byRoute = events.reduce<Record<string, { ok: number; err: number }>>((m, e) => {
    const r = (m[e.route] ??= { ok: 0, err: 0 });
    if (e.outcome === "ok" || e.status < 400) r.ok++;
    else r.err++;
    return m;
  }, {});

  const llmMode = process.env.LLM_PROVIDER === "verda" && process.env.VERDA_INFERENCE_API_KEY ? "Verda first, Claude fallback" : "Claude";

  return (
    <div className="page hood">
      <HoodHead
        kicker="Under the hood · internal"
        title={
          <>
            Usage tracker <em>for us</em>
          </>
        }
        lede="What this server has really done with Keenable, CREEM and the LLM, read from its own files. No keys, no page text. Hidden when we publish."
      />

      <section className="kpis">
        <div><span>Dossiers created</span><strong>{audits.length}</strong></div>
        <div><span>Sealed with CREEM</span><strong>{sealed.length}</strong></div>
        <div><span>Keenable spend, sealed</span><strong>${keenableUsd.toFixed(3)}</strong></div>
        <div><span>LLM engine now</span><strong className="small">{llmMode}</strong></div>
      </section>

      <section className="card">
        <h2>LLM used by sealed dossiers</h2>
        {Object.keys(providers).length === 0 ? (
          <p className="muted">No sealed dossier on this server yet.</p>
        ) : (
          <ul className="plain">
            {Object.entries(providers).map(([k, n]) => (
              <li key={k}>
                <code>{k}</code>: {n}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2>API calls by sponsor (tamper-evident log)</h2>
        {events.length === 0 ? (
          <p className="muted">The log is empty on this server.</p>
        ) : (
          <table className="usage-table">
            <thead>
              <tr><th>Route</th><th>Sponsor</th><th>OK</th><th>Errors</th></tr>
            </thead>
            <tbody>
              {Object.entries(byRoute).map(([r, c]) => (
                <tr key={r}>
                  <td><code>{r}</code></td>
                  <td>{SPONSOR[r] ?? "—"}</td>
                  <td>{c.ok}</td>
                  <td>{c.err}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card">
        <h2>Latest dossiers</h2>
        {audits.length === 0 ? (
          <p className="muted">No dossier on this server yet. Run one on the live demo.</p>
        ) : (
          <table className="usage-table">
            <thead>
              <tr><th>Page</th><th>Copy used</th><th>Status</th><th>Keenable</th><th>Request ids</th><th>LLM</th><th>Seal id</th></tr>
            </thead>
            <tbody>
              {audits.slice(0, 25).map((a) => (
                <tr key={a.audit_id}>
                  <td>{a.bundle?.url.replace(/^https?:\/\/(www\.)?/, "") ?? a.audit_id}</td>
                  <td>{a.bundle?.acquired_at.slice(0, 10) ?? "—"}</td>
                  <td><span className={`pill s-${a.status}`}>{a.status}</span></td>
                  <td>{a.bundle ? `$${a.bundle.keenable_cost_usd}` : "—"}</td>
                  <td>{a.bundle?.keenable_request_ids.length ?? "—"}</td>
                  <td>{a.bundle?.llm.provider ?? "—"}</td>
                  <td><code>{a.instance_id ? `${a.instance_id.slice(0, 10)}…` : "—"}</code></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
