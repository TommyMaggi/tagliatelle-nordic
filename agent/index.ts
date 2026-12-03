// What web/app/api/ mounts. Functions throw AgentError { status, code, message }.
import { randomUUID } from "node:crypto";
import type { Audit, Bundle, Clause, Version } from "../shared/types.ts";
import { changedPassages, checkClauses } from "./diff.ts";
import { AgentError } from "./errors.ts";
import { KeenableSession } from "./keenable.ts";
import { explainChanges } from "./llm.ts";
import { loadAudit, saveAudit } from "./store.ts";

export { AgentError } from "./errors.ts";

const newId = (prefix: string) => prefix + randomUUID().replaceAll("-", "").slice(0, 20);

function checkUrl(url: unknown): URL {
  try {
    const u = new URL(String(url));
    if (u.protocol === "https:" || u.protocol === "http:") return u;
  } catch {}
  throw new AgentError(400, "invalid_url", "Send a full http(s) URL");
}

/** POST /api/versions */
export async function getVersions(q: {
  url: string;
  from?: string;
  to?: string;
  collapse?: "week" | "month";
}): Promise<{ url: string; versions: Version[] }> {
  checkUrl(q.url);
  return { url: q.url, versions: await new KeenableSession(newId("ver_")).versions(q) };
}

/** POST /api/audit. `acquired_at` must come from getVersions. */
export async function createAudit(
  q: { url: string; as_of: string; acquired_at: string },
  explain: typeof explainChanges = explainChanges,
): Promise<{ audit_id: string; preview: Clause[] }> {
  const { hostname } = checkUrl(q.url);
  const audit_id = newId("aud_");
  const keenable = new KeenableSession(audit_id);

  const [past, live] = await Promise.all([keenable.fetchPast(q.url, q.acquired_at), keenable.fetchLive(q.url)]);

  const context = keenable
    .searchPast(`${past.title ?? hostname} changes announcement`, hostname.replace(/^www\./, ""), past.acquired_at)
    .catch((e) => {
      console.warn("[agent] context search failed:", e.message);
      return [];
    });
  const [found, related] = await Promise.all([
    explain({
      url: q.url,
      acquired_at: past.acquired_at,
      past: changedPassages(past.text, live.text),
      live: changedPassages(live.text, past.text),
    }),
    context,
  ]);

  const { clauses, rejected } = checkClauses(found.clauses, past.text, live.text);
  if (rejected) console.warn(`[agent] ${audit_id}: dropped ${rejected} clauses whose quotes did not check out`);
  if (rejected && !clauses.length) {
    throw new AgentError(502, "quotes_not_verified", "No clause could be verified against the page text. Try again.");
  }

  const bundle: Bundle = {
    url: q.url,
    as_of: q.as_of,
    acquired_at: past.acquired_at,
    keenable_session_id: keenable.id,
    keenable_request_ids: keenable.requestIds,
    past_text: past.text,
    live_text: live.text,
    clauses,
    context: related,
    keenable_cost_usd: keenable.costUsd,
    llm: found.llm,
  };
  const preview = clauses.slice(0, 2);
  saveAudit({ audit_id, status: "preview", preview, bundle, license_key: null, instance_id: null, sha256: null });
  return { audit_id, preview };
}

/** GET /api/audit/:audit_id. The full dossier stays on the server until the audit is sealed. */
export async function getAudit(auditId: string): Promise<{ audit: Audit }> {
  const audit = loadAudit(auditId);
  if (!audit) throw new AgentError(404, "audit_not_found", "No audit with this id");
  return { audit: audit.status === "sealed" ? audit : { ...audit, bundle: null } };
}

/** Server only: the saved dossier, for sealing. Never return it to a browser before the audit is sealed. */
export async function getBundle(auditId: string): Promise<Bundle> {
  const bundle = loadAudit(auditId)?.bundle;
  if (!bundle) throw new AgentError(404, "audit_not_found", "No dossier with this id");
  return bundle;
}
