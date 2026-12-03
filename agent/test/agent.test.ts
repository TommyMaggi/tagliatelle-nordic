import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { changedPassages, checkClauses } from "../diff.ts";
import { createAudit, getAudit, getVersions } from "../index.ts";

const PAST = "# Refunds\nYou can ask for a refund within 30 days. Support is free.\nFee: 2.9% per sale.";
const LIVE = "## Refunds\n\nAll sales are final. Support is **free**.\n\nFee: 3.4% per sale.\n\nWe may train AI on your data.";

process.env.KEENABLE_API_KEY = "test";
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "asof-"));

function fakeKeenable(overrides: Record<string, unknown> = {}) {
  const calls: { path: string; body: any }[] = [];
  const tm = (amount: string) => ({ total: { amount_decimal: amount } });
  const answers: Record<string, unknown> = {
    "/v1/time-machine/versions": { versions: [{ acquired_at: "2024-05-01T00:00:00Z" }], usage: tm("0") },
    "/v1/time-machine/fetch": {
      results: [{ status: "ok", acquired_at: "2024-05-01T00:00:00Z", title: "Terms", content: PAST }],
      usage: tm("0.004"),
    },
    "/v1/fetch": { results: [{ title: "Terms", content: LIVE, stale: false, usage: { cost: { amount_decimal: "0.004" } } }] },
    "/v1/time-machine/search": { results: [{ title: "News", url: "https://example.com/news" }], usage: tm("0.004") },
    ...overrides,
  };
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname;
    calls.push({ path, body: JSON.parse(String(init.body)) });
    return Response.json(answers[path], { headers: { "x-request-id": `req-${calls.length}` } });
  }) as typeof fetch;
  return calls;
}

const REFUND = {
  topic: "Refunds",
  before: "You can ask for a refund within 30 days.",
  after: "All sales are final.",
  severity: "critical" as const,
  impact: "No refunds.",
};
const explain = async () => ({ clauses: [REFUND], llm: { provider: "claude" as const, model: "fake" } });
const input = { url: "https://www.example.com/terms", as_of: "2024-06-01T00:00:00Z", acquired_at: "2024-05-01T00:00:00Z" };

test("changedPassages ignores markdown and keeps real changes, prices included", () => {
  const starred = (s: string) => s.split("\n").filter((l) => l.startsWith("* "));
  assert.deepEqual(starred(changedPassages(PAST, LIVE)), [
    "* You can ask for a refund within 30 days.",
    "* Fee: 2.9% per sale.",
  ]);
  assert.equal(starred(changedPassages(LIVE, PAST)).length, 3);
  assert.equal(changedPassages(PAST, PAST), "");
});

test("checkClauses drops invented quotes and false removals", () => {
  const base = { topic: "t", severity: "minor" as const, impact: "i" };
  const { clauses, rejected } = checkClauses(
    [
      { ...base, before: null, after: "We may train AI on your data." },
      REFUND,
      { ...base, before: "Refunds within 90 days.", after: null },
      { ...base, before: "Support is free.", after: null },
    ],
    PAST,
    LIVE,
  );
  assert.deepEqual(clauses.map((c) => c.change), ["changed", "added"]);
  assert.equal(rejected, 2);
});

test("createAudit saves the full dossier and getAudit hides it until sealed", async () => {
  const calls = fakeKeenable();
  const { audit_id, preview } = await createAudit(input, explain);
  assert.equal(preview.length, 1);
  assert.equal(calls.find((c) => c.path === "/v1/time-machine/fetch")!.body.as_of, input.acquired_at);

  const path = join(process.env.DATA_DIR!, "audits", `${audit_id}.json`);
  const saved = JSON.parse(readFileSync(path, "utf8"));
  assert.equal(saved.bundle.keenable_cost_usd, "0.012");
  assert.equal(saved.bundle.keenable_request_ids.length, 3);
  assert.equal((await getAudit(audit_id)).audit.bundle, null);

  writeFileSync(path, JSON.stringify({ ...saved, status: "sealed" }));
  assert.equal((await getAudit(audit_id)).audit.bundle!.past_text, PAST);
});

test("errors carry a code the API can return", async () => {
  fakeKeenable({ "/v1/time-machine/fetch": { results: [{ status: "not_captured" }] } });
  await assert.rejects(createAudit(input, explain), { code: "not_captured", status: 422 });
  await assert.rejects(getVersions({ url: "ftp://x" }), { code: "invalid_url" });
  await assert.rejects(getAudit("../secret"), { code: "audit_not_found" });
  fakeKeenable();
  const invented = async () => ({ clauses: [{ ...REFUND, before: "Invented." }], llm: { provider: "claude" as const, model: "fake" } });
  await assert.rejects(createAudit(input, invented), { code: "quotes_not_verified" });
});
