import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkClauses, comparePassages } from "../diff.ts";
import { assertPublicUrl, createAudit, getAudit, getVersions } from "../index.ts";
import { similarAddress, withoutLocale } from "../older.ts";
import { getProgress } from "../progress.ts";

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
    const answer = answers[path] as any;
    return Response.json(answer, { status: answer?.code ? 403 : 200, headers: { "x-request-id": `req-${calls.length}` } });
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

test("comparePassages ignores formatting and keeps real changes, prices included", () => {
  const starred = (s: string) => s.split("\n").filter((l) => l.startsWith("* "));
  const { past, live } = comparePassages(PAST, LIVE);
  assert.deepEqual(starred(past), ["* You can ask for a refund within 30 days.", "* Fee: 2.9% per sale."]);
  assert.equal(starred(live).length, 3);
  assert.deepEqual(comparePassages(PAST, PAST), { past: "", live: "" });
});

test("a clause that only lost its link text is not reported as removed", () => {
  const old = "You may opt out of arbitration within 30 days by filling out this form(opens in a new window).";
  const now = "You may opt out of arbitration within 30 days by filling out [this form](https://example.com/f).";
  assert.deepEqual(comparePassages(old, now), { past: "", live: "" });
  const claim = { topic: "Arbitration", before: old, after: null, severity: "critical" as const, impact: "Gone." };
  assert.equal(checkClauses([claim], old, now).clauses.length, 0);
  assert.equal(checkClauses([claim], old, now.replace("this form", "our new online form")).clauses.length, 0);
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
  const { audit_id, preview, ...facts } = await createAudit(input, explain);
  assert.equal(preview.length, 1);
  assert.deepEqual(facts, { acquired_at: input.acquired_at, keenable_cost_usd: "0.012", clauses_total: 1 });
  assert.equal(calls.find((c) => c.path === "/v1/time-machine/fetch")!.body.as_of, input.acquired_at);

  const path = join(process.env.DATA_DIR!, "audits", `${audit_id}.json`);
  const saved = JSON.parse(readFileSync(path, "utf8"));
  assert.equal(saved.bundle.keenable_cost_usd, "0.012");
  assert.equal(saved.bundle.keenable_request_ids.length, 3);
  assert.equal((await getAudit(audit_id))!.bundle, null);

  writeFileSync(path, JSON.stringify({ ...saved, status: "sealed", license_key: "AAAAA-BBBBB-12345" }));
  assert.equal((await getAudit(audit_id))!.license_key, "…2345");
  assert.equal((await getAudit(audit_id))!.bundle!.past_text, PAST);
});

test("falls back to the Internet Archive while Time Machine is disabled, and says so", async () => {
  const off = { code: "time_machine_not_enabled" };
  fakeKeenable({
    "/v1/time-machine/fetch": off,
    "/v1/time-machine/search": off,
    "/v1/search": { results: [] },
    "/v1/fetch": {
      results: [{ url: "https://web.archive.org/web/20240502030405/https://www.example.com/terms", content: PAST, usage: {} }],
    },
  });
  const { audit_id } = await createAudit(input, async () => ({ clauses: [], llm: { provider: "claude", model: "fake" } }));
  const { bundle } = JSON.parse(readFileSync(join(process.env.DATA_DIR!, "audits", `${audit_id}.json`), "utf8"));
  assert.equal(bundle.past_source, "internet_archive");
  assert.equal(bundle.acquired_at, "2024-05-02T03:04:05Z");
});

test("a page that cannot be read today gets its own code", async () => {
  fakeKeenable({ "/v1/fetch": { results: [{ url: "x", error: { code: "target_unreachable" } }] } });
  await assert.rejects(createAudit(input, explain), { code: "live_page_unreadable", status: 422 });
});

test("errors carry a code the API can return", async () => {
  fakeKeenable({ "/v1/time-machine/fetch": { results: [{ status: "not_captured" }] } });
  await assert.rejects(createAudit(input, explain), { code: "not_captured", status: 422 });
  await assert.rejects(getVersions({ url: "ftp://x" }), { code: "invalid_url" });
  assert.equal(await getAudit("../secret"), null);
  fakeKeenable();
  const invented = async () => ({ clauses: [{ ...REFUND, before: "Invented." }], llm: { provider: "claude" as const, model: "fake" } });
  await assert.rejects(createAudit(input, invented), { code: "quotes_not_verified" });
});

test("private and local URLs are blocked", async () => {
  for (const url of [
    "http://localhost",
    "http://169.254.169.254/latest/meta-data",
    "http://10.0.0.1",
    "http://2130706433", // 127.0.0.1 as a number
    "http://[::1]/",
    "http://[::ffff:10.0.0.1]/",
    "http://printer.local",
    "http://user:pass@example.com",
  ]) {
    await assert.rejects(assertPublicUrl(url), { code: "url_not_public", status: 400 }, url);
  }
  assert.equal((await assertPublicUrl("https://openai.com/policies/terms-of-use")).hostname, "openai.com");
});

test("retries with Claude when Verda returns only unverified quotes", async () => {
  const prevKey = process.env.ANTHROPIC_API_KEY;
  process.env.ANTHROPIC_API_KEY = "test-key";
  try {
    fakeKeenable();
    const calls: (boolean | undefined)[] = [];
    const retryExplain = async (_i: any, opts?: { forceClaude?: boolean }) => {
      calls.push(opts?.forceClaude);
      if (!opts?.forceClaude) {
        return { clauses: [{ ...REFUND, before: "Invented Verda quote." }], llm: { provider: "verda" as const, model: "deepseek-4-1-flash-1017" } };
      }
      return { clauses: [REFUND], llm: { provider: "claude" as const, model: "claude-opus-5-5" } };
    };
    const { audit_id, clauses_total } = await createAudit(input, retryExplain);
    assert.deepEqual(calls, [undefined, true]);
    assert.equal(clauses_total, 1);
    const saved = JSON.parse(readFileSync(join(process.env.DATA_DIR!, "audits", `${audit_id}.json`), "utf8"));
    assert.equal(saved.bundle.llm.provider, "claude");
  } finally {
    if (prevKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = prevKey;
  }
});

test("skips LLM when past and live passages have no differences", async () => {
  fakeKeenable({
    "/v1/fetch": { results: [{ title: "Terms", content: PAST, stale: false, usage: { cost: { amount_decimal: "0.004" } } }] },
  });
  let called = false;
  const { clauses_total } = await createAudit(input, async () => {
    called = true;
    return { clauses: [REFUND], llm: { provider: "claude" as const, model: "fake" } };
  });
  assert.equal(called, false);
  assert.equal(clauses_total, 0);
});

test("a page that was read incompletely is refused, not certified", async () => {
  const live = (content: string) => ({ "/v1/fetch": { results: [{ content, stale: false, usage: {} }] } });
  const lostBold = "For local files (“”) and cloud files (“”) see “”. Your Local Content is reviewed by us.";
  const calls = fakeKeenable(live(lostBold));
  await assert.rejects(createAudit(input, explain), { code: "page_text_incomplete", status: 422 });
  assert.equal(calls.filter((c) => c.path === "/v1/fetch").length, 4);
  fakeKeenable(live("Terms"));
  await assert.rejects(createAudit(input, explain), { code: "page_text_incomplete" });
});

test("a missing Claude key is reported as such", async () => {
  const saved = { ...process.env };
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.LLM_PROVIDER;
  try {
    fakeKeenable();
    await assert.rejects(createAudit(input), { code: "missing_llm_key", status: 503 });
  } finally {
    Object.assign(process.env, saved);
  }
});

test("a saved copy newer than the asked date is refused", async () => {
  fakeKeenable();
  const ask = (as_of: string, acquired_at: string) => createAudit({ ...input, as_of, acquired_at }, explain);
  await assert.rejects(ask("2024-06-01T00:00:00Z", "2026-02-27T10:00:00Z"), { code: "snapshot_after_as_of", status: 422 });
  // The copy Keenable really returns is checked too: here it is from May, after the April date.
  await assert.rejects(ask("2024-04-01T00:00:00Z", "2024-04-01T00:00:00Z"), { code: "snapshot_after_as_of" });
  // Later on the asked day is fine.
  await ask("2024-05-01T00:00:00Z", "2024-05-01T08:00:00Z");
});

test("an address with no copy on the date gets suggestions, never an automatic pick", async () => {
  assert.equal(withoutLocale("https://openai.com/it-IT/"), "https://openai.com/");
  assert.equal(withoutLocale("https://x.com/en-us/legal/terms"), "https://x.com/legal/terms");
  assert.equal(withoutLocale("https://x.com/legal/terms"), undefined);

  fakeKeenable({ "/v1/time-machine/versions": { versions: [] } });
  const none = await getVersions({ url: "https://example.com/it-IT/", to: "2024-10-01T23:59:59Z" });
  assert.deepEqual(none, { url: "https://example.com/it-IT/", versions: [], alternatives: [] });
  // Without `to` nothing extra is looked up.
  assert.deepEqual(await getVersions({ url: "https://example.com/it-IT/" }), { url: "https://example.com/it-IT/", versions: [] });
});

test("the progress shows only steps that are really finished", async () => {
  fakeKeenable();
  let during: string[] = [];
  await createAudit(input, async () => {
    during = getProgress(input.url, input.acquired_at);
    return explain();
  });
  assert.ok(during.includes("snapshot") && during.includes("today") && !during.includes("diff"), during.join());
  assert.deepEqual(getProgress(input.url, input.acquired_at), []); // cleared at the end
});

test("a renamed page is suggested when it is the same kind of document, never another kind", () => {
  const yes = (from: string, to: string) => assert.ok(similarAddress(from, to) > 0, `${from} -> ${to}`);
  const no = (from: string, to: string) => assert.equal(similarAddress(from, to), 0, `${from} -> ${to}`);
  // Same words at another address (the rule before renames were handled).
  yes("https://zoom.us/terms", "https://explore.zoom.us/en/terms/");
  // Renamed terms pages.
  yes("https://www.anthropic.com/legal/consumer-terms", "https://www.anthropic.com/legal/terms-of-service");
  yes("https://www.anthropic.com/legal/consumer-terms", "https://www.anthropic.com/terms-and-conditions");
  yes("https://www.spotify.com/us/legal/end-user-agreement/", "https://www.spotify.com/legal/terms-and-conditions/");
  yes("https://example.com/tos", "https://example.com/legal/user-agreement");
  // Renamed pricing and privacy pages.
  yes("https://slack.com/pricing", "https://slack.com/plans");
  yes("https://example.com/privacy-notice", "https://example.com/legal/privacy-policy");
  // Another kind of document is another document.
  no("https://www.anthropic.com/legal/consumer-terms", "https://www.anthropic.com/legal/privacy");
  no("https://example.com/terms", "https://example.com/terms-and-privacy");
  no("https://slack.com/pricing", "https://slack.com/terms");
  // A renamed page stays on the same site; the same words on a subdomain still count (Zoom).
  no("https://openai.com/policies/row-terms-of-use/", "https://discuss.openai.com/tos");
  yes("https://openai.com/policies/row-terms-of-use/", "https://openai.com/terms");
  // Generic words alone never match.
  no("https://example.com/legal/consumer-terms", "https://example.com/consumer-products");
  no("https://example.com/user-agreement", "https://example.com/user-guide");
  // An address with no known kind keeps the old rule: every word must be there.
  yes("https://example.com/blog/launch-notes", "https://example.com/news/launch-notes");
  no("https://example.com/blog/launch-notes", "https://example.com/blog/launch");
  // A closer match ranks higher.
  assert.ok(
    similarAddress("https://a.com/consumer-terms", "https://a.com/consumer-terms-2023") >
      similarAddress("https://a.com/consumer-terms", "https://a.com/terms-of-service"),
  );
  assert.ok(
    similarAddress("https://a.com/consumer-terms", "https://a.com/terms-of-service") >
      similarAddress("https://a.com/consumer-terms", "https://a.com/user-agreement"),
  );
});
