// Account authentication & personal report library (native Node crypto + atomic JSON file storage).
// Keeps guest mode on /demo intact while letting signed-in users save, search and reopen past audits.
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Bundle, Clause } from "../../../../shared/types.ts";

export const SESSION_COOKIE = "asitwas_session";
export const SESSION_TTL_SEC = 60 * 60 * 24 * 14; // 14 days
export const AUDIT_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class AuthError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message?: string) {
    super(message ?? code);
    this.status = status;
    this.code = code;
  }
}

export interface SavedAuditRef {
  audit_id: string;
  added_at: string;
  url?: string;
  as_of?: string;
}

interface StoredUser {
  user_id: string;
  email: string;
  name: string;
  password_salt: string;
  password_hash: string;
  created_at: string;
  consent_at?: string;
  saved_audits: SavedAuditRef[];
}

interface UsersDb {
  users: Record<string, StoredUser>;
}

export interface PublicUser {
  user_id: string;
  email: string;
  name: string;
  created_at: string;
  saved_count: number;
}

export interface SavedReportItem {
  audit_id: string;
  added_at: string;
  status: "preview" | "paid" | "sealed" | "failed" | "missing";
  url: string | null;
  domain: string | null;
  as_of: string | null;
  acquired_at: string | null;
  clauses_total: number;
  critical_count: number;
  major_count: number;
  sha256: string | null;
  instance_id: string | null;
  preview: Clause[];
  bundle: Bundle | null;
}

function writeJsonAtomic(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(value, null, 2));
  renameSync(tmp, path);
}

function usersDbPath(dataDir: string): string {
  return join(dataDir, "users", "_users.json");
}

function readDb(dataDir: string): UsersDb {
  const path = usersDbPath(dataDir);
  if (!existsSync(path)) return { users: {} };
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as Partial<UsersDb>;
    return { users: parsed.users ?? {} };
  } catch {
    return { users: {} };
  }
}

function writeDb(dataDir: string, db: UsersDb): void {
  writeJsonAtomic(usersDbPath(dataDir), db);
}

function toPublic(u: StoredUser): PublicUser {
  return {
    user_id: u.user_id,
    email: u.email,
    name: u.name,
    created_at: u.created_at,
    saved_count: u.saved_audits.length,
  };
}

export function hashPassword(password: string, salt = randomBytes(16).toString("hex")): { salt: string; hash: string } {
  const hash = scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  if (!salt || !expectedHex || !/^[0-9a-f]+$/i.test(expectedHex)) return false;
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function getSessionSecret(dataDir: string): string {
  const envSecret = process.env.SESSION_SECRET;
  if (typeof envSecret === "string" && envSecret.length >= 16) return envSecret;
  const secretPath = join(dataDir, "users", "_session_secret");
  if (existsSync(secretPath)) {
    const stored = readFileSync(secretPath, "utf8").trim();
    if (stored.length >= 32) return stored;
  }
  mkdirSync(dirname(secretPath), { recursive: true });
  const generated = randomBytes(32).toString("hex");
  const tmp = `${secretPath}.${process.pid}.tmp`;
  writeFileSync(tmp, generated, { mode: 0o600 });
  renameSync(tmp, secretPath);
  return generated;
}

export function signSessionToken(userId: string, dataDir: string, nowSec = Math.floor(Date.now() / 1000)): string {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: nowSec + SESSION_TTL_SEC }), "utf8").toString("base64url");
  const sig = createHmac("sha256", getSessionSecret(dataDir)).update(payload, "utf8").digest("hex");
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string,
  dataDir: string,
  nowSec = Math.floor(Date.now() / 1000),
): string | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sigHex] = parts;
  if (!payload || !sigHex || !/^[0-9a-f]{64}$/i.test(sigHex)) return null;
  const expectedHex = createHmac("sha256", getSessionSecret(dataDir)).update(payload, "utf8").digest("hex");
  const a = Buffer.from(sigHex, "hex");
  const b = Buffer.from(expectedHex, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { uid?: unknown; exp?: unknown };
    if (typeof parsed.uid !== "string" || typeof parsed.exp !== "number") return null;
    if (parsed.exp <= nowSec) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

export function readCookie(req: Request, name: string): string | null {
  const raw = req.headers.get("cookie") ?? "";
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

function isHttpsRequest(req: Request): boolean {
  if (req.headers.get("x-forwarded-proto") === "https") return true;
  try {
    return new URL(req.url).protocol === "https:";
  } catch {
    return false;
  }
}

export function sessionCookieHeader(token: string, req: Request): string {
  const secure = isHttpsRequest(req) ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_SEC}${secure}`;
}

export function clearSessionCookieHeader(req: Request): string {
  const secure = isHttpsRequest(req) ? "; Secure" : "";
  return `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`;
}

function normalizeEmail(raw: unknown): string {
  if (typeof raw !== "string") throw new AuthError(400, "invalid_email", "Enter a valid email address.");
  const email = raw.trim().toLowerCase();
  if (!email || email.length > 160 || !EMAIL_RE.test(email)) {
    throw new AuthError(400, "invalid_email", "Enter a valid email address.");
  }
  return email;
}

function validatePassword(raw: unknown): string {
  if (typeof raw !== "string" || raw.length < 8) {
    throw new AuthError(400, "weak_password", "Password must be at least 8 characters.");
  }
  if (raw.length > 128) {
    throw new AuthError(400, "weak_password", "Password is too long (max 128 characters).");
  }
  return raw;
}

export function registerUser(
  dataDir: string,
  input: { email: unknown; password: unknown; name?: unknown; consent?: unknown },
): PublicUser {
  if (input.consent !== true) {
    throw new AuthError(400, "consent_required", "Please confirm consent to store your account details.");
  }
  const email = normalizeEmail(input.email);
  const password = validatePassword(input.password);
  const rawName = typeof input.name === "string" ? input.name.trim().slice(0, 80) : "";
  const name = rawName || email.split("@")[0] || "Account";

  const db = readDb(dataDir);
  if (Object.values(db.users).some((u) => u.email === email)) {
    throw new AuthError(409, "email_exists", "An account with this email already exists.");
  }
  const { salt, hash } = hashPassword(password);
  const now = new Date().toISOString();
  const user: StoredUser = {
    user_id: `usr_${randomBytes(8).toString("hex")}`,
    email,
    name,
    password_salt: salt,
    password_hash: hash,
    created_at: now,
    consent_at: now,
    saved_audits: [],
  };
  db.users[user.user_id] = user;
  writeDb(dataDir, db);
  return toPublic(user);
}

export function authenticateUser(
  dataDir: string,
  input: { email: unknown; password: unknown },
): PublicUser | null {
  const email = normalizeEmail(input.email);
  if (typeof input.password !== "string" || !input.password || input.password.length > 128) return null;
  const db = readDb(dataDir);
  const user = Object.values(db.users).find((u) => u.email === email);
  if (!user) return null;
  if (!verifyPassword(input.password, user.password_salt, user.password_hash)) return null;
  return toPublic(user);
}

export function getUserById(dataDir: string, userId: string): PublicUser | null {
  const db = readDb(dataDir);
  const u = db.users[userId];
  return u ? toPublic(u) : null;
}

export function getSessionUser(req: Request, dataDir: string): PublicUser | null {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return null;
  const uid = verifySessionToken(token, dataDir);
  if (!uid) return null;
  return getUserById(dataDir, uid);
}

export function attachAuditToUser(
  dataDir: string,
  userId: string,
  auditId: string,
  meta?: { url?: string; as_of?: string },
): boolean {
  if (!AUDIT_ID_RE.test(auditId)) return false;
  const db = readDb(dataDir);
  const user = db.users[userId];
  if (!user) return false;
  const prev = user.saved_audits.find((r) => r.audit_id === auditId);
  const nextRef: SavedAuditRef = {
    audit_id: auditId,
    added_at: prev?.added_at ?? new Date().toISOString(),
    ...(meta?.url ?? prev?.url ? { url: meta?.url ?? prev?.url } : {}),
    ...(meta?.as_of ?? prev?.as_of ? { as_of: meta?.as_of ?? prev?.as_of } : {}),
  };
  user.saved_audits = [nextRef, ...user.saved_audits.filter((r) => r.audit_id !== auditId)];
  writeDb(dataDir, db);
  return true;
}

export function removeAuditFromUser(dataDir: string, userId: string, auditId: string): boolean {
  if (!AUDIT_ID_RE.test(auditId)) return false;
  const db = readDb(dataDir);
  const user = db.users[userId];
  if (!user) return false;
  const before = user.saved_audits.length;
  user.saved_audits = user.saved_audits.filter((r) => r.audit_id !== auditId);
  if (user.saved_audits.length === before) return false;
  writeDb(dataDir, db);
  return true;
}

export function auditExists(dataDir: string, auditId: string): { exists: boolean; url?: string; as_of?: string } {
  if (!AUDIT_ID_RE.test(auditId)) return { exists: false };
  const p = join(dataDir, "audits", `${auditId}.json`);
  if (!existsSync(p)) return { exists: false };
  try {
    const raw = JSON.parse(readFileSync(p, "utf8")) as { bundle?: { url?: string; as_of?: string } | null };
    return { exists: true, url: raw.bundle?.url, as_of: raw.bundle?.as_of };
  } catch {
    return { exists: true };
  }
}

function inferDomain(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

interface RawAuditDisk {
  audit_id?: string;
  status?: "preview" | "paid" | "sealed" | "failed";
  preview?: Clause[];
  bundle?: Bundle | null;
  instance_id?: string | null;
  sha256?: string | null;
}

export function listUserReports(
  dataDir: string,
  userId: string,
  filter?: { q?: string; status?: string },
): SavedReportItem[] {
  const db = readDb(dataDir);
  const user = db.users[userId];
  if (!user) return [];

  const q = (filter?.q ?? "").trim().toLowerCase();
  const statusFilter = (filter?.status ?? "all").trim().toLowerCase();

  const items: SavedReportItem[] = user.saved_audits.map((ref) => {
    const path = join(dataDir, "audits", `${ref.audit_id}.json`);
    if (!existsSync(path)) {
      const url = ref.url ?? null;
      return {
        audit_id: ref.audit_id,
        added_at: ref.added_at,
        status: "missing",
        url,
        domain: inferDomain(url),
        as_of: ref.as_of ?? null,
        acquired_at: null,
        clauses_total: 0,
        critical_count: 0,
        major_count: 0,
        sha256: null,
        instance_id: null,
        preview: [],
        bundle: null,
      };
    }

    const raw = JSON.parse(readFileSync(path, "utf8")) as RawAuditDisk;
    const status = raw.status ?? "preview";
    const preview = Array.isArray(raw.preview) ? raw.preview : [];
    const diskBundle = raw.bundle ?? null;
    const url = diskBundle?.url ?? ref.url ?? null;
    const asOf = diskBundle?.as_of ?? ref.as_of ?? null;
    const acquiredAt = diskBundle?.acquired_at ?? null;

    // Never expose full bundle or hidden clause counts behind the paywall before sealing, and never include license_key.
    const safeBundle = status === "sealed" && diskBundle ? diskBundle : null;
    const visibleClauses = safeBundle ? safeBundle.clauses : preview;

    return {
      audit_id: ref.audit_id,
      added_at: ref.added_at,
      status,
      url,
      domain: inferDomain(url),
      as_of: asOf,
      acquired_at: acquiredAt,
      clauses_total: visibleClauses.length,
      critical_count: visibleClauses.filter((c) => c.severity === "critical").length,
      major_count: visibleClauses.filter((c) => c.severity === "major").length,
      sha256: raw.sha256 ?? null,
      instance_id: raw.instance_id ?? null,
      preview,
      bundle: safeBundle,
    };
  });

  return items.filter((item) => {
    if (statusFilter && statusFilter !== "all" && item.status !== statusFilter) return false;
    if (q) {
      const hay = [
        item.audit_id,
        item.url ?? "",
        item.domain ?? "",
        ...(item.bundle?.clauses ?? item.preview).map((c) => `${c.topic} ${c.impact}`),
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
