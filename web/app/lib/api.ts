// Browser-side calls to our own /api routes (docs/CONTRACTS.md). No keys here.
import type { Audit, Clause, Version } from "../../../shared/types.ts";

export type { Audit, Clause, Version };

export class ApiError extends Error {
  constructor(public status: number, public code: string, public body: unknown) {
    super(`${status} ${code}`);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (body as { error?: string }).error ?? "error", body);
  return body as T;
}

export const api = {
  versions: (url: string, from: string) =>
    call<{ url: string; versions: Version[] }>("/api/versions", {
      method: "POST",
      body: JSON.stringify({ url, from, collapse: "month" }),
    }),
  /** Addresses on the same site that had a saved copy on or before `day`. Suggestions only: the visitor decides. */
  olderAddresses: (url: string, day: string) => {
    const to = new Date(Math.min(Date.parse(`${day}T23:59:59Z`), Date.now())).toISOString();
    return call<{ alternatives?: { url: string; acquired_at: string }[] }>("/api/versions", {
      method: "POST",
      body: JSON.stringify({ url, to, collapse: "month" }),
    }).then((r) => r.alternatives ?? []);
  },
  audit: (url: string, as_of: string, acquired_at: string) =>
    call<{ audit_id: string; preview: Clause[]; acquired_at?: string; keenable_cost_usd?: string; clauses_total?: number }>("/api/audit", {
      method: "POST",
      body: JSON.stringify({ url, as_of, acquired_at }),
    }),
  /** Steps the server has really finished for the audit that is running. */
  progress: (url: string, acquired_at: string) =>
    call<{ done: string[] }>("/api/audit/progress", { method: "POST", body: JSON.stringify({ url, acquired_at }) }).then((r) => r.done),
  checkout: (audit_id: string, url: string, as_of: string, plan: "single" | "pack5") =>
    call<{ checkout_url: string }>("/api/checkout", {
      method: "POST",
      body: JSON.stringify({ audit_id, url, as_of, plan }),
    }),
  paymentStatus: (audit_id: string) =>
    call<{ paid: boolean; plan?: string; license_key?: string; sealed?: unknown }>(
      `/api/payments/status?audit_id=${encodeURIComponent(audit_id)}`,
    ),
  seal: (audit_id: string) =>
    call<{ instance_id: string; hash: string; license_key?: string; license_key_hint?: string; seals_used?: number; seals_total?: number }>(
      "/api/seal",
      { method: "POST", body: JSON.stringify({ audit_id }) },
    ),
  getAudit: (audit_id: string) => call<{ audit: Audit }>(`/api/audit/${encodeURIComponent(audit_id)}`),
  verify: (instance_id: string, bundle?: unknown, license_key?: string) =>
    call<{
      status: "valid" | "tampered" | "unknown_key" | "revoked" | "not_sealed" | string;
      valid: boolean;
      license_status: string | null;
      sealed_hash: string | null;
      bundle_hash: string | null;
      hash_match: boolean | null;
      sealed_at: string | null;
    }>("/api/verify", {
      method: "POST",
      body: JSON.stringify({ instance_id, bundle, ...(license_key ? { license_key } : {}) }),
    }),
  posture: () =>
    call<{
      controls: { id: string; name: string; mapping: string; active: boolean }[];
      audit_log: { events: number; head_hash: string; chain_valid: boolean };
    }>("/api/compliance/posture"),
};

// Plain-language messages for every error code the API can return.
const MESSAGES: Record<string, string> = {
  url_invalid: "That does not look like a web address. Paste the full link, starting with https://.",
  invalid_url: "That does not look like a web address. Paste the full link, starting with https://.",
  url_not_public: "That address is not a public web page.",
  missing_keenable_key: "The archive service is not configured on this server.",
  keenable_unreachable: "The archive service did not answer. Try again in a moment.",
  versions_failed: "We could not list the saved copies of this page. Try again in a moment.",
  not_captured: "There is no saved copy of the page on that date. Pick another date on the timeline.",
  no_content: "The saved copy on that date is empty. Pick another date on the timeline.",
  live_page_unreadable: "We found the saved copy, but this site does not let us read its page today, so there is nothing to compare with. Try the site's terms, privacy or pricing page.",
  page_text_incomplete: "The archive returned only part of this page, so we stopped instead of comparing half a page. Try again, or pick another date.",
  page_too_long: "This page is too long to compare in one pass. Try a more specific page, such as the terms or pricing page.",
  archive_unavailable: "The backup archive did not answer. Try again in a moment.",
  quotes_not_verified: "We could not confirm the quotes word for word, so we did not show them. Try another date.",
  snapshot_after_as_of: "The saved copy is newer than the date you asked about. Pick a date on or after the first saved copy.",
  missing_llm_key: "The AI comparison is not configured on this server: an API key is missing. This is a setup problem, not something to retry.",
  llm_failed: "The comparison step failed. Try again in a moment.",
  audit_failed: "The comparison failed. Try another date or page.",
  creem_error: "The payment service did not answer. Try again in a moment.",
  checkout_failed: "We could not open the checkout. Try again in a moment.",
  not_paid: "The payment is not confirmed yet.",
  bundle_not_ready: "The dossier is still being prepared. Try again in a few seconds.",
  no_activations_left: "This license key has no seals left. Buy a new pack to seal more dossiers.",
  unknown_license_key: "This license key is not recognised.",
  unknown_key: "This license key and seal id are not recognised.",
  revoked: "This license key has been revoked or has expired.",
  not_sealed: "This license key exists, but no dossier was sealed with it.",
};

export function explain(e: unknown): string {
  if (e instanceof ApiError) return MESSAGES[e.code] ?? "Something went wrong. Try again in a moment.";
  return e instanceof Error ? e.message : "Something went wrong. Try again in a moment.";
}

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// The snapshot closest to the asked date, on or before that day (UTC). Never falls back to a later copy.
export function closestVersion(versions: Version[], asOf: string): Version | null {
  if (!versions.length) return null;
  const t = Date.parse(asOf);
  if (Number.isNaN(t)) return null;
  const endOfDay = Math.floor(t / 86_400_000 + 1) * 86_400_000;
  const before = versions.filter((v) => Date.parse(v.acquired_at) < endOfDay);
  if (!before.length) return null;
  return before.reduce((a, b) =>
    Math.abs(Date.parse(b.acquired_at) - t) < Math.abs(Date.parse(a.acquired_at) - t) ? b : a,
  );
}

// CREEM fee from its pricing page: 3.9% + $0.40 per successful sale.
export function unitEconomics(keenableUsd: number, llmUsd: number, price = 29) {
  const creem = price * 0.039 + 0.4;
  const cost = keenableUsd + llmUsd + creem;
  return { price, keenable: keenableUsd, llm: llmUsd, creem, margin: (price - cost) / price };
}
