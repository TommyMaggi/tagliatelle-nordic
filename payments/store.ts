// Where payments keeps its state: which audits are paid, with which license key, and which webhook events were seen.
// MemoryStore for tests and demos; JsonFileStore survives a restart. Swap for a DB later behind the same interface.
import { readFileSync, writeFileSync, renameSync, existsSync } from "node:fs";

export type Plan = "single" | "pack5";

export interface PaidAudit {
  auditId: string;
  plan: Plan;
  checkoutId: string;
  licenseKey: string;
  paidAt: string; // ISO
  sealed?: { instanceId: string; hash: string; sealedAt: string };
}

/** A checkout we opened and whose webhook may not have arrived yet (no public URL, tunnel down). */
export interface PendingCheckout {
  auditId: string;
  plan: Plan;
  checkoutId: string;
  createdAt: string;
}

export interface PaymentsStore {
  /** true if the event id was new (and is now recorded), false if already processed. */
  markEventProcessed(eventId: string): Promise<boolean>;
  savePaidAudit(audit: PaidAudit): Promise<void>;
  getPaidAudit(auditId: string): Promise<PaidAudit | undefined>;
  /** Any audit paid with this key (pack keys are shared by up to 5 audits). */
  findByLicenseKey(licenseKey: string): Promise<PaidAudit | undefined>;
  /** The dossier bundle built by the server (agent/), the only thing seal will hash. */
  getBundle(auditId: string): Promise<unknown | undefined>;
  /** The paid audit sealed by this CREEM activation (lets /verify work without the license key in the URL). */
  findBySealInstance(instanceId: string): Promise<PaidAudit | undefined>;
  savePendingCheckout(p: PendingCheckout): Promise<void>;
  getPendingCheckout(auditId: string): Promise<PendingCheckout | undefined>;
}

interface State {
  events: string[];
  audits: Record<string, PaidAudit>;
  pending?: Record<string, PendingCheckout>;
}

export class MemoryStore implements PaymentsStore {
  protected state: State = { events: [], audits: {} };
  protected persist(): void {}
  async markEventProcessed(eventId: string): Promise<boolean> {
    if (this.state.events.includes(eventId)) return false;
    this.state.events.push(eventId);
    this.persist();
    return true;
  }
  async savePaidAudit(audit: PaidAudit): Promise<void> {
    this.state.audits[audit.auditId] = audit;
    this.persist();
  }
  async getPaidAudit(auditId: string): Promise<PaidAudit | undefined> {
    return this.state.audits[auditId];
  }
  async findByLicenseKey(licenseKey: string): Promise<PaidAudit | undefined> {
    return Object.values(this.state.audits).find((a) => a.licenseKey === licenseKey);
  }
  async findBySealInstance(instanceId: string): Promise<PaidAudit | undefined> {
    return Object.values(this.state.audits).find((a) => a.sealed?.instanceId === instanceId);
  }
  async savePendingCheckout(p: PendingCheckout): Promise<void> {
    (this.state.pending ??= {})[p.auditId] = p;
    this.persist();
  }
  async getPendingCheckout(auditId: string): Promise<PendingCheckout | undefined> {
    return this.state.pending?.[auditId];
  }
  bundles = new Map<string, unknown>(); // tests and demos: what agent/ would have stored
  async getBundle(auditId: string): Promise<unknown | undefined> {
    return this.bundles.get(auditId);
  }
}

export class JsonFileStore extends MemoryStore {
  path: string;
  constructor(path: string) {
    super();
    this.path = path;
    if (existsSync(path)) this.state = JSON.parse(readFileSync(path, "utf8"));
  }
  protected persist(): void {
    const tmp = this.path + ".tmp";
    writeFileSync(tmp, JSON.stringify(this.state, null, 2));
    renameSync(tmp, this.path);
  }
}
