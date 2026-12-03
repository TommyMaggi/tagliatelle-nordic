// The CREEM License Key as a tamper-evident seal for a dossier.
// seal:   activate the key with instance_name = "sha256:<hash of the canonical bundle>"
// verify: validate the key + instance server-side, then compare the stored hash with the hash of the bundle we were given.
import { bundleHash } from "./canonical.ts";
import { CreemError, instancesOf, type CreemClient } from "./creem.ts";

export const HASH_PREFIX = "sha256:";

export interface SealResult {
  instanceId: string;
  hash: string;
  instanceName: string;
  activation: number;
  activationLimit: number | null;
}

export async function sealDossier(creem: CreemClient, licenseKey: string, bundle: unknown): Promise<SealResult> {
  const hash = bundleHash(bundle);
  const instanceName = HASH_PREFIX + hash;
  const lic = await creem.activateLicense(licenseKey, instanceName);
  const list = instancesOf(lic);
  // The response may list every instance of the key (pack keys have several): take the one we just named.
  const inst = list.find((i) => i.name === instanceName) ?? list[list.length - 1];
  if (!inst?.id) throw new Error("CREEM activate returned no instance id");
  return {
    instanceId: inst.id,
    hash,
    instanceName,
    activation: lic.activation,
    activationLimit: lic.activation_limit,
  };
}

export type VerifyStatus = "valid" | "tampered" | "unknown_key" | "revoked" | "not_sealed";

export interface VerifyResult {
  status: VerifyStatus;
  valid: boolean;
  licenseStatus?: string;
  sealedHash?: string;
  bundleHash?: string;
  hashMatch?: boolean;
  sealedAt?: string;
}

/**
 * valid      key + instance known to CREEM, instance active, and (if a bundle is given) its hash equals the sealed one
 * tampered   CREEM confirms the seal but the bundle we got hashes differently
 */
export async function verifyDossier(
  creem: CreemClient,
  licenseKey: string,
  instanceId: string,
  bundle?: unknown,
): Promise<VerifyResult> {
  let lic;
  try {
    lic = await creem.validateLicense(licenseKey, instanceId);
  } catch (e) {
    if (e instanceof CreemError && (e.status === 404 || e.status === 400)) return { status: "unknown_key", valid: false };
    if (e instanceof CreemError && e.status === 410) return { status: "revoked", valid: false };
    throw e;
  }
  // Only the instance asked for: never fall back to another activation of the same key.
  const inst = instancesOf(lic).find((i) => i.id === instanceId);
  if (!inst) return { status: "not_sealed", valid: false, licenseStatus: lic?.status };
  const name = inst?.name ?? "";
  if (!name.startsWith(HASH_PREFIX)) return { status: "not_sealed", valid: false, licenseStatus: lic.status };
  const sealedHash = name.slice(HASH_PREFIX.length);
  const base = { licenseStatus: lic.status, sealedHash, sealedAt: inst?.created_at };
  const alive = inst?.status !== "deactivated" && lic.status !== "disabled" && lic.status !== "expired";
  if (!alive) return { ...base, status: "revoked", valid: false };
  if (bundle === undefined) return { ...base, status: "valid", valid: true };
  const h = bundleHash(bundle);
  const hashMatch = h === sealedHash;
  return { ...base, bundleHash: h, hashMatch, status: hashMatch ? "valid" : "tampered", valid: hashMatch };
}
