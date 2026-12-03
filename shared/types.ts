// Shared types for AsOfAudit. Source of truth: docs/CONTRACTS.md (lead).
// Change them only through the lead, with an @all post on the board.

export type Version = { acquired_at: string }; // RFC 3339, from Keenable /versions

export type Clause = {
  topic: string; // "Refunds", "AI training on user data", ...
  before: string | null; // exact quote at as_of, null if absent
  after: string | null; // exact quote today, null if removed
  change: "added" | "removed" | "changed" | "unchanged";
  severity: "critical" | "major" | "minor";
  impact: string; // one sentence, legal or business impact
};

// The dossier. Its hash is SHA-256 of the canonical JSON (keys sorted, no whitespace).
export type Bundle = {
  url: string;
  as_of: string; // the date the user asked about
  acquired_at: string; // the snapshot actually used
  past_source: "keenable_time_machine" | "internet_archive"; // fallback while Time Machine returns 403
  keenable_session_id: string; // shared by every Keenable call of this audit
  keenable_request_ids: string[]; // X-Request-Id headers, when present
  past_text: string;
  live_text: string;
  clauses: Clause[];
  context: { title: string; url: string; published_at?: string }[]; // Time Machine search, before as_of
  keenable_cost_usd: string; // sum of usage.total.amount_decimal
  llm: { provider: "verda" | "claude"; model: string };
};

export type Plan = "single" | "pack5";

export type Audit = {
  audit_id: string; // "aud_" + random
  status: "preview" | "paid" | "sealed" | "failed";
  preview: Clause[]; // first 2 clauses, free
  bundle: Bundle | null; // full dossier, returned only once sealed
  license_key: string | null;
  instance_id: string | null; // from CREEM activate
  sha256: string | null;
};

// Request and response bodies of the API routes (docs/CONTRACTS.md, "API routes").
export type VersionsRequest = { url: string; from?: string; to?: string; collapse?: "week" | "month" };
export type VersionsResponse = { url: string; versions: Version[] };

export type AuditRequest = { url: string; as_of: string; acquired_at: string };
export type AuditResponse = {
  audit_id: string;
  preview: Clause[]; // first 2 clauses, free
  acquired_at: string; // the snapshot actually used (show this, not the date picked in the timeline)
  keenable_cost_usd: string; // Keenable cost of this audit, for the cost ticker
  clauses_total: number; // how many clauses the paid dossier holds
};
export type GetAuditResponse = { audit: Audit };

export type CheckoutRequest = { audit_id: string; url: string; as_of: string; plan: Plan };
export type CheckoutResponse = { checkout_url: string };

export type SealRequest = { audit_id: string; license_key: string; bundle: Bundle };
export type SealResponse = { instance_id: string; hash: string };

export type VerifyRequest = { license_key: string; instance_id: string; bundle?: Bundle };
export type VerifyResponse = { valid: boolean; hash_match: boolean; status: string };

export type BuyAuditRequest = { url: string; as_of: string; acquired_at: string; license_key: string };
export type BuyAuditResponse = { audit: Audit };
export type NoActivationsLeft = { error: "no_activations_left"; checkout_url: string };
