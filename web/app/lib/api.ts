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
  audit: (url: string, as_of: string, acquired_at: string) =>
    call<{ audit_id: string; preview: Clause[]; acquired_at?: string; keenable_cost_usd?: string; clauses_total?: number }>("/api/audit", {
      method: "POST",
      body: JSON.stringify({ url, as_of, acquired_at }),
    }),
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
    call<{ instance_id: string; hash: string; license_key: string; seals_used?: number; seals_total?: number }>(
      "/api/seal",
      { method: "POST", body: JSON.stringify({ audit_id }) },
    ),
  getAudit: (audit_id: string) => call<{ audit: Audit }>(`/api/audit/${encodeURIComponent(audit_id)}`),
  verify: (license_key: string, instance_id: string, bundle?: unknown) =>
    call<{
      status: string;
      valid: boolean;
      licenseStatus?: string;
      sealedHash?: string;
      bundleHash?: string;
      hashMatch?: boolean;
      sealedAt?: string;
    }>("/api/verify", { method: "POST", body: JSON.stringify({ license_key, instance_id, bundle }) }),
  posture: () =>
    call<{
      controls: { id: string; name: string; mapping: string; active: boolean }[];
      audit_log: { events: number; head_hash: string; chain_valid: boolean };
    }>("/api/compliance/posture"),
};

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// The snapshot closest to the date the user asked about, never after it when one exists before.
export function closestVersion(versions: Version[], asOf: string): Version | null {
  if (!versions.length) return null;
  const t = Date.parse(asOf);
  const before = versions.filter((v) => Date.parse(v.acquired_at) <= t);
  const pool = before.length ? before : versions;
  return pool.reduce((a, b) =>
    Math.abs(Date.parse(b.acquired_at) - t) < Math.abs(Date.parse(a.acquired_at) - t) ? b : a,
  );
}

// CREEM fee from its pricing page: 3.9% + $0.40 per successful sale.
export function unitEconomics(keenableUsd: number, llmUsd: number, price = 29) {
  const creem = price * 0.039 + 0.4;
  const cost = keenableUsd + llmUsd + creem;
  return { price, keenable: keenableUsd, llm: llmUsd, creem, margin: (price - cost) / price };
}
