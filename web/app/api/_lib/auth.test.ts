import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  attachAuditToUser,
  authenticateUser,
  AuthError,
  listUserReports,
  registerUser,
  removeAuditFromUser,
  signSessionToken,
  verifySessionToken,
} from "./auth.ts";

test("register, duplicate email guard, login and session token verification", () => {
  const dir = mkdtempSync(join(tmpdir(), "asitwas-auth-"));
  try {
    const pass = "correct-horse-99";
    assert.throws(
      () => registerUser(dir, { email: "bad@example.com", password: pass, consent: false }),
      (e: unknown) => e instanceof AuthError && e.status === 400 && e.code === "consent_required",
    );
    assert.throws(
      () => registerUser(dir, { email: "bad@example.com", password: "short", consent: true }),
      (e: unknown) => e instanceof AuthError && e.status === 400 && e.code === "weak_password",
    );

    const created = registerUser(dir, { email: "Counsel@Firm.eu ", password: pass, name: "Legal Desk", consent: true });
    assert.equal(created.email, "counsel@firm.eu");
    assert.equal(created.name, "Legal Desk");
    assert.match(created.user_id, /^usr_/);

    assert.throws(
      () => registerUser(dir, { email: "counsel@firm.eu", password: pass, consent: true }),
      (e: unknown) => e instanceof AuthError && e.status === 409 && e.code === "email_exists",
    );

    const ok = authenticateUser(dir, { email: "counsel@firm.eu", password: pass });
    assert.equal(ok?.user_id, created.user_id);

    const wrong = authenticateUser(dir, { email: "counsel@firm.eu", password: "wrong-password-1" });
    assert.equal(wrong, null);

    const token = signSessionToken(created.user_id, dir, 1000);
    assert.equal(verifySessionToken(token, dir, 1005), created.user_id);
    assert.equal(verifySessionToken(`${token}0`, dir, 1005), null);
    assert.equal(verifySessionToken(token, dir, 9999999999), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("personal report library exposes sealed bundles without license_key and filters properly", () => {
  const dir = mkdtempSync(join(tmpdir(), "asitwas-lib-"));
  try {
    mkdirSync(join(dir, "audits"), { recursive: true });
    const pass = "archive-pass-88";
    const user = registerUser(dir, { email: "auditor@firm.eu", password: pass, consent: true });

    // 1. Sealed audit with sensitive license_key on disk (must NEVER leak via listUserReports)
    writeFileSync(
      join(dir, "audits", "aud_sealed_1.json"),
      JSON.stringify({
        audit_id: "aud_sealed_1",
        status: "sealed",
        license_key: "key_never_expose",
        instance_id: "inst_abc_1",
        sha256: "abc123def456",
        preview: [
          {
            topic: "Arbitration venue",
            before: "Geneva",
            after: "Delaware",
            change: "changed",
            severity: "critical",
            impact: "Forum changed.",
          },
        ],
        bundle: {
          url: "https://example.org/terms",
          as_of: "2024-06-01T00:00:00Z",
          acquired_at: "2024-06-02T00:00:00Z",
          past_source: "keenable_time_machine",
          keenable_session_id: "sess_1",
          keenable_request_ids: [],
          past_text: "old",
          live_text: "new",
          clauses: [
            {
              topic: "Arbitration venue",
              before: "Geneva",
              after: "Delaware",
              change: "changed",
              severity: "critical",
              impact: "Forum changed.",
            },
            {
              topic: "Notice window",
              before: "30 days",
              after: "7 days",
              change: "changed",
              severity: "major",
              impact: "Shorter notice.",
            },
          ],
          context: [],
          keenable_cost_usd: "0.012",
          llm: { provider: "claude", model: "claude-opus-5-5" },
        },
      }),
    );

    // 2. Unpaid preview audit (must return bundle: null)
    writeFileSync(
      join(dir, "audits", "aud_prev_2.json"),
      JSON.stringify({
        audit_id: "aud_prev_2",
        status: "preview",
        preview: [
          {
            topic: "Seat tier",
            before: "$10",
            after: "$15",
            change: "changed",
            severity: "major",
            impact: "Price increase.",
          },
        ],
        bundle: {
          url: "https://vendor.example/pricing",
          as_of: "2024-01-01T00:00:00Z",
          acquired_at: "2024-01-03T00:00:00Z",
          past_source: "keenable_time_machine",
          keenable_session_id: "sess_2",
          keenable_request_ids: [],
          past_text: "old",
          live_text: "new",
          clauses: [
            {
              topic: "Seat tier",
              before: "$10",
              after: "$15",
              change: "changed",
              severity: "major",
              impact: "Price increase.",
            },
            {
              topic: "Overage",
              before: "None",
              after: "$5/GB",
              change: "added",
              severity: "critical",
              impact: "New overage fee.",
            },
          ],
          context: [],
          keenable_cost_usd: "0.010",
          llm: { provider: "claude", model: "claude-opus-5-5" },
        },
      }),
    );

    attachAuditToUser(dir, user.user_id, "aud_prev_2");
    attachAuditToUser(dir, user.user_id, "aud_sealed_1");

    const all = listUserReports(dir, user.user_id);
    assert.equal(all.length, 2);
    assert.equal(all[0]?.audit_id, "aud_sealed_1");
    assert.equal(all[0]?.bundle?.clauses.length, 2);
    assert.equal(JSON.stringify(all).includes("key_never_expose"), false);
    assert.equal(all[1]?.audit_id, "aud_prev_2");
    assert.equal(all[1]?.bundle, null);
    assert.equal(all[1]?.clauses_total, 1);
    assert.equal(all[1]?.critical_count, 0);
    assert.equal(all[1]?.preview.length, 1);

    const sealedOnly = listUserReports(dir, user.user_id, { status: "sealed" });
    assert.equal(sealedOnly.length, 1);
    assert.equal(sealedOnly[0]?.audit_id, "aud_sealed_1");

    const searched = listUserReports(dir, user.user_id, { q: "vendor.example" });
    assert.equal(searched.length, 1);
    assert.equal(searched[0]?.audit_id, "aud_prev_2");

    assert.equal(removeAuditFromUser(dir, user.user_id, "aud_prev_2"), true);
    assert.equal(listUserReports(dir, user.user_id).length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
