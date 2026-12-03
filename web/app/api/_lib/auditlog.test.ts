// node --test web/app/api/_lib/auditlog.test.ts
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "auditlog-"));
const { appendEvent, logPath, verifyChain } = await import("./auditlog.ts");
const { posture } = await import("./posture.ts");

test("chain valid after calls, broken when a line is edited (issue #13)", async () => {
  await Promise.all([
    appendEvent({ route: "POST /api/versions", status: 200 }),
    appendEvent({ route: "POST /api/audit", status: 200, audit_id: "aud_abc", keenable_session_id: "aud_abc" }),
    appendEvent({ route: "POST /api/seal", status: 402, audit_id: "aud_abc" }),
    appendEvent({ route: "POST /api/verify", status: 200 }),
  ]);
  const ok = verifyChain();
  assert.equal(ok.events, 4);
  assert.equal(ok.chain_valid, true);
  assert.equal(ok.only_allowed_fields, true);

  const p = await posture({ CREEM_WEBHOOK_SECRET: "x", KEENABLE_API_KEY: "x" });
  assert.equal(p.audit_log.chain_valid, true);
  assert.ok(p.controls.every((c) => c.active), JSON.stringify(p.controls));

  // Tamper: turn the refused seal into a success.
  const lines = readFileSync(logPath(), "utf8").trim().split("\n");
  lines[2] = lines[2].replace('"status":402', '"status":200').replace('"outcome":"rejected"', '"outcome":"ok"');
  writeFileSync(logPath(), lines.join("\n") + "\n");
  const bad = verifyChain();
  assert.equal(bad.chain_valid, false);
  assert.equal(bad.first_bad_line, 3);
  const p2 = await posture({ CREEM_WEBHOOK_SECRET: "x", KEENABLE_API_KEY: "x" });
  assert.equal(p2.audit_log.chain_valid, false);
  assert.equal(p2.controls.find((c) => c.id === "tamper_evident_log")?.active, false);
});

test("never logs non-opaque values", async () => {
  await appendEvent({ route: "POST /api/seal", status: 200, audit_id: "someone@example.com" });
  const last = readFileSync(logPath(), "utf8").trim().split("\n").at(-1)!;
  assert.ok(!last.includes("@"), last);
});

test("posture flags secrets exposed to the browser", async () => {
  const p = await posture({ NEXT_PUBLIC_CREEM_API_KEY: "x", KEENABLE_API_KEY: "x" });
  assert.equal(p.controls.find((c) => c.id === "secrets_server_side")?.active, false);
  assert.match(p.statement, /not certified/);
});
