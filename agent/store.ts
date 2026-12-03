// data/audits/<audit_id>.json, shared with payments/. agent/ writes the file once, at creation;
// payments/ then updates status, license_key, instance_id and sha256.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Audit } from "../shared/types.ts";

const dir = () => join(process.env.DATA_DIR || "data", "audits");

export function saveAudit(audit: Audit): void {
  mkdirSync(dir(), { recursive: true });
  const path = join(dir(), `${audit.audit_id}.json`);
  writeFileSync(`${path}.tmp`, JSON.stringify(audit, null, 2));
  renameSync(`${path}.tmp`, path);
}

export function loadAudit(auditId: string): Audit | undefined {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(auditId)) return undefined;
  const path = join(dir(), `${auditId}.json`);
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as Audit) : undefined;
}
