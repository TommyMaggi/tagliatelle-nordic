// What web/app/api/ mounts. Functions throw AgentError { status, code, message }.
import { randomUUID } from "node:crypto";
import type { Audit, Bundle, Clause, Version } from "../shared/types.ts";
import { checkClauses, comparePassages, looksDamaged } from "./diff.ts";
import { AgentError } from "./errors.ts";
import { KeenableSession } from "./keenable.ts";
import { explainChanges } from "./llm.ts";
import { type OlderAddress, olderAddresses } from "./older.ts";
import { startProgress, type Step } from "./progress.ts";
import { loadAudit, saveAudit } from "./store.ts";
import { assertPublicUrl } from "./url.ts";

export { AgentError } from "./errors.ts";
export { assertPublicUrl } from "./url.ts";

const newId = (prefix: string) => prefix + randomUUID().replaceAll("-", "").slice(0, 20);

/** POST /api/versions. With `to` and no copy before it, also suggests addresses that had one. */
export async function getVersions(q: {
  url: string;
  from?: string;
  to?: string;
  collapse?: "week" | "month";
}): Promise<{ url: string; versions: Version[]; alternatives?: OlderAddress[] }> {
  await assertPublicUrl(q.url);
  const keenable = new KeenableSession(newId("ver_"));
  const versions = await keenable.versions(q);
  if (versions.length || !q.to) return { url: q.url, versions };
  return { url: q.url, versions, alternatives: await olderAddresses(keenable, q.url, q.to) };
}

const incomplete = (which: string) =>
  new AgentError(422, "page_text_incomplete", `The ${which} page could not be read completely, so we did not compare it`);

/** A copy taken after the asked date cannot show what the page said on that date. Copies from the same day are fine. */
function refuseLaterCopy(acquiredAt: string, asOf: string) {
  if (Date.parse(acquiredAt) >= Math.floor(Date.parse(asOf) / 86_400_000 + 1) * 86_400_000) {
    throw new AgentError(422, "snapshot_after_as_of", "The saved copy is newer than the date you asked about");
  }
}

/** Three more reads in parallel; keeps the longest complete one. */
async function readAgain(keenable: KeenableSession, url: string, pastText: string) {
  const reads = await Promise.allSettled([1, 2, 3].map(() => keenable.fetchLive(url)));
  const complete = reads
    .flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))
    .filter((p) => !looksDamaged(p.text, pastText))
    .sort((x, y) => y.text.length - x.text.length);
  if (!complete[0]) throw incomplete("live");
  return complete[0];
}

/** POST /api/audit. `acquired_at` must come from getVersions. */
export async function createAudit(
  q: { url: string; as_of: string; acquired_at: string },
  explain: typeof explainChanges = explainChanges,
): ReturnType<typeof runAudit> {
  const progress = startProgress(q.url, q.acquired_at);
  return runAudit(q, explain, progress.done).finally(progress.end);
}

async function runAudit(
  q: { url: string; as_of: string; acquired_at: string },
  explain: typeof explainChanges,
  done: (step: Step) => void,
): Promise<{
  audit_id: string;
  preview: Clause[];
  acquired_at: string;
  keenable_cost_usd: string;
  clauses_total: number;
}> {
  const { hostname } = await assertPublicUrl(q.url);
  refuseLaterCopy(q.acquired_at, q.as_of);
  const audit_id = newId("aud_");
  const keenable = new KeenableSession(audit_id);

  const [past, firstRead] = await Promise.all([
    keenable.fetchPast(q.url, q.acquired_at).then((p) => (done("snapshot"), p)),
    keenable.fetchLive(q.url),
  ]);
  refuseLaterCopy(past.acquired_at, q.as_of);
  if (looksDamaged(past.text)) throw incomplete("saved");
  const live = looksDamaged(firstRead.text, past.text) ? await readAgain(keenable, q.url, past.text) : firstRead;
  done("today");

  const context = keenable
    .searchPast(`${past.title ?? hostname} changes announcement`, hostname.replace(/^www\./, ""), past.acquired_at)
    .catch((e) => {
      console.warn("[agent] context search failed:", e.message);
      return [];
    });
  void context.then(() => done("context"));
  const diff = comparePassages(past.text, live.text);
  const diffInput = { url: q.url, acquired_at: past.acquired_at, ...diff };
  const unchangedLlm: Bundle["llm"] =
    process.env.LLM_PROVIDER === "verda" && process.env.VERDA_INFERENCE_API_KEY
      ? { provider: "verda", model: process.env.VERDA_MODEL || "deepseek-4-1-flash-1017" }
      : { provider: "claude", model: process.env.CLAUDE_MODEL || "claude-opus-5-5" };

  let [found, related] = await Promise.all([
    !diff.past && !diff.live ? Promise.resolve({ clauses: [], llm: unchangedLlm }) : explain(diffInput),
    context,
  ]);

  let { clauses, rejected } = checkClauses(found.clauses, past.text, live.text);
  if (rejected && !clauses.length && found.llm.provider === "verda" && process.env.ANTHROPIC_API_KEY) {
    console.warn(`[agent] ${audit_id}: Verda quotes did not check out, retrying with Claude`);
    found = await explain(diffInput, { forceClaude: true });
    ({ clauses, rejected } = checkClauses(found.clauses, past.text, live.text));
  }
  if (rejected) console.warn(`[agent] ${audit_id}: dropped ${rejected} clauses whose quotes did not check out`);
  if (rejected && !clauses.length) {
    throw new AgentError(502, "quotes_not_verified", "No clause could be verified against the page text. Try again.");
  }

  done("diff");
  const bundle: Bundle = {
    url: q.url,
    as_of: q.as_of,
    acquired_at: past.acquired_at,
    past_source: keenable.pastSource,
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
  return {
    audit_id,
    preview,
    acquired_at: bundle.acquired_at,
    keenable_cost_usd: bundle.keenable_cost_usd,
    clauses_total: clauses.length,
  };
}

/** GET /api/audit/:audit_id, or null if unknown. The full dossier stays on the server until the audit is sealed. */
export async function getAudit(auditId: string): Promise<Audit | null> {
  const audit = loadAudit(auditId);
  if (!audit) return null;
  return {
    ...audit,
    // Audit ids are in URLs, and a pack key can still buy dossiers: show only its last 4 characters.
    license_key: audit.license_key && `…${audit.license_key.slice(-4)}`,
    bundle: audit.status === "sealed" ? audit.bundle : null,
  };
}

/** Server only: the saved dossier, for sealing. Never return it to a browser before the audit is sealed. */
export async function getBundle(auditId: string): Promise<Bundle> {
  const bundle = loadAudit(auditId)?.bundle;
  if (!bundle) throw new AgentError(404, "audit_not_found", "No dossier with this id");
  return bundle;
}
