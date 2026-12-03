// Tamper-evident audit log (issue #13, SOC 2 CC7.2 / ISO 27001 A.8.15).
// data/audit_events.jsonl, append-only, one JSON line per API call:
//   {ts, route, audit_id?, keenable_session_id?, outcome, status, prev_hash, hash}
//   hash = sha256(prev_hash + canonical JSON of the line without "hash")
// Editing, deleting or reordering any line breaks every hash after it, and verifyChain() says where.
// Only opaque ids are logged: no keys, license keys, emails, URLs or card data (ISO 27001 A.8.11).
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const GENESIS = "0".repeat(64);
export const ALLOWED_FIELDS = ["ts", "route", "audit_id", "keenable_session_id", "outcome", "status", "prev_hash", "hash"];
const OPAQUE_ID = /^[A-Za-z0-9_-]{1,64}$/;

export type AuditEvent = {
  ts: string;
  route: string;
  audit_id?: string;
  keenable_session_id?: string;
  outcome: "ok" | "rejected" | "error";
  status: number;
  prev_hash: string;
  hash: string;
};

export const logPath = () => join(process.env.DATA_DIR || "data", "audit_events.jsonl");

function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v);
}

export const hashOf = (e: Omit<AuditEvent, "hash">) =>
  createHash("sha256").update(e.prev_hash + canonical(e)).digest("hex");

function readLines(path: string): string[] {
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8").split("\n").filter((l) => l.trim());
}

let head: { path: string; hash: string } | undefined;
let queue: Promise<unknown> = Promise.resolve();

/** Appends one event. Calls are serialized in-process so the chain never forks. Never throws into the request. */
export function appendEvent(e: {
  route: string;
  status: number;
  audit_id?: unknown;
  keenable_session_id?: unknown;
}): Promise<void> {
  const run = async () => {
    const path = logPath();
    if (head?.path !== path) {
      const last = readLines(path).at(-1);
      head = { path, hash: last ? (JSON.parse(last) as AuditEvent).hash : GENESIS };
    }
    const line: Omit<AuditEvent, "hash"> = {
      ts: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      route: e.route,
      ...(typeof e.audit_id === "string" && OPAQUE_ID.test(e.audit_id) ? { audit_id: e.audit_id } : {}),
      ...(typeof e.keenable_session_id === "string" && OPAQUE_ID.test(e.keenable_session_id)
        ? { keenable_session_id: e.keenable_session_id }
        : {}),
      outcome: e.status < 400 ? "ok" : e.status < 500 ? "rejected" : "error",
      status: e.status,
      prev_hash: head.hash,
    };
    const event: AuditEvent = { ...line, hash: hashOf(line) };
    mkdirSync(dirname(path), { recursive: true });
    appendFileSync(path, JSON.stringify(event) + "\n");
    head.hash = event.hash;
  };
  const p = queue.then(run, run).catch((err) => {
    head = undefined; // re-read the file next time
    console.error("[auditlog] append failed:", err instanceof Error ? err.message : err);
  });
  queue = p;
  return p;
}

export type ChainReport = {
  events: number;
  head_hash: string;
  chain_valid: boolean;
  first_bad_line?: number; // 1-based
  only_allowed_fields: boolean;
};

/** Recomputes the whole chain from the file on disk. */
export function verifyChain(path = logPath()): ChainReport {
  const lines = readLines(path);
  let prev = GENESIS;
  let onlyAllowed = true;
  for (let i = 0; i < lines.length; i++) {
    let ev: AuditEvent;
    try {
      ev = JSON.parse(lines[i]);
    } catch {
      return { events: lines.length, head_hash: prev, chain_valid: false, first_bad_line: i + 1, only_allowed_fields: false };
    }
    if (Object.keys(ev).some((k) => !ALLOWED_FIELDS.includes(k))) onlyAllowed = false;
    const { hash, ...rest } = ev;
    if (ev.prev_hash !== prev || hashOf(rest) !== hash) {
      return { events: lines.length, head_hash: prev, chain_valid: false, first_bad_line: i + 1, only_allowed_fields: onlyAllowed };
    }
    prev = hash;
  }
  return { events: lines.length, head_hash: prev, chain_valid: true, only_allowed_fields: onlyAllowed };
}
