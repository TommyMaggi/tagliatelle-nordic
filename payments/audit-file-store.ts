// PaymentsStore on the shared files of docs/CONTRACTS.md:
//   data/audits/<audit_id>.json   the shared Audit (written by agent/). Payments only merges in
//                                 status ("paid" | "sealed"), license_key, instance_id, sha256.
//   data/payments/<audit_id>.json payments' own record (plan, checkout id, seal time).
//   data/payments/_events.json    webhook event ids already processed (CREEM retries).
//   data/payments/_pending/<audit_id>.json  checkouts opened, so status can ask CREEM if no webhook arrives.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { PaidAudit, PaymentsStore, PendingCheckout } from "./store.ts";

const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

function readJson<T>(path: string): T | undefined {
  if (!existsSync(path)) return undefined;
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function writeJsonAtomic(path: string, value: unknown) {
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(value, null, 2));
  renameSync(tmp, path);
}

export class AuditFileStore implements PaymentsStore {
  auditsDir: string;
  paymentsDir: string;
  pendingDir: string;
  constructor(dataDir = "data") {
    this.auditsDir = join(dataDir, "audits");
    this.paymentsDir = join(dataDir, "payments");
    mkdirSync(this.auditsDir, { recursive: true });
    mkdirSync(this.paymentsDir, { recursive: true });
    this.pendingDir = join(this.paymentsDir, "_pending");
    mkdirSync(this.pendingDir, { recursive: true });
  }

  async savePendingCheckout(p: PendingCheckout): Promise<void> {
    if (!SAFE_ID.test(p.auditId)) throw new Error("bad audit id");
    writeJsonAtomic(join(this.pendingDir, `${p.auditId}.json`), p);
  }

  async getPendingCheckout(auditId: string): Promise<PendingCheckout | undefined> {
    if (!SAFE_ID.test(auditId)) return undefined;
    return readJson<PendingCheckout>(join(this.pendingDir, `${auditId}.json`));
  }

  async markEventProcessed(eventId: string): Promise<boolean> {
    const path = join(this.paymentsDir, "_events.json");
    const seen = readJson<string[]>(path) ?? [];
    if (seen.includes(eventId)) return false;
    seen.push(eventId);
    writeJsonAtomic(path, seen.slice(-5000));
    return true;
  }

  async savePaidAudit(a: PaidAudit): Promise<void> {
    if (!SAFE_ID.test(a.auditId)) throw new Error("bad audit id");
    writeJsonAtomic(join(this.paymentsDir, `${a.auditId}.json`), a);
    // Mirror the contract fields into the shared Audit file, keeping everything agent/ wrote.
    const auditPath = join(this.auditsDir, `${a.auditId}.json`);
    const audit = readJson<Record<string, unknown>>(auditPath) ?? {
      audit_id: a.auditId,
      preview: [],
      bundle: null,
    };
    audit.status = a.sealed ? "sealed" : "paid";
    audit.license_key = a.licenseKey;
    audit.instance_id = a.sealed?.instanceId ?? null;
    audit.sha256 = a.sealed?.hash ?? null;
    writeJsonAtomic(auditPath, audit);
  }

  async getPaidAudit(auditId: string): Promise<PaidAudit | undefined> {
    if (!SAFE_ID.test(auditId)) return undefined;
    return readJson<PaidAudit>(join(this.paymentsDir, `${auditId}.json`));
  }

  async getBundle(auditId: string): Promise<unknown | undefined> {
    if (!SAFE_ID.test(auditId)) return undefined;
    const audit = readJson<{ bundle?: unknown }>(join(this.auditsDir, `${auditId}.json`));
    return audit?.bundle ?? undefined;
  }

  async findByLicenseKey(licenseKey: string): Promise<PaidAudit | undefined> {
    return this.find((a) => a.licenseKey === licenseKey);
  }

  async findBySealInstance(instanceId: string): Promise<PaidAudit | undefined> {
    return this.find((a) => a.sealed?.instanceId === instanceId);
  }

  private find(match: (a: PaidAudit) => boolean): PaidAudit | undefined {
    for (const f of readdirSync(this.paymentsDir)) {
      if (!f.endsWith(".json") || f.startsWith("_")) continue;
      const a = readJson<PaidAudit>(join(this.paymentsDir, f));
      if (a && match(a)) return a;
    }
    return undefined;
  }
}
