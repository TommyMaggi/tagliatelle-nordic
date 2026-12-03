// node --test web/app/api/_lib/ssrf.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkPublicUrl, isBlockedIp } from "./ssrf.ts";

const fakeDns = (map: Record<string, string[]>) => async (h: string) => {
  if (!map[h]) throw new Error("ENOTFOUND");
  return map[h];
};

test("blocks local and private targets (issue #14)", async () => {
  for (const u of [
    "http://localhost",
    "http://localhost:3000/api/seal",
    "http://169.254.169.254/latest/meta-data/",
    "http://10.0.0.1",
    "http://127.0.0.1:8080",
    "http://192.168.1.1",
    "http://172.20.0.5",
    "http://[::1]/",
    "http://[fe80::1]/",
    "http://[fd00::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://intranet/",
    "http://printer.local/",
    "http://app.localhost/",
  ]) {
    const r = await checkPublicUrl(u, fakeDns({}));
    assert.deepEqual(r, { ok: false, error: "url_not_public" }, u);
  }
});

test("blocks a public-looking name that resolves to a private IP", async () => {
  const r = await checkPublicUrl("https://evil.example.com/", fakeDns({ "evil.example.com": ["93.184.216.34", "10.1.2.3"] }));
  assert.deepEqual(r, { ok: false, error: "url_not_public" });
});

test("rejects non-http schemes, credentials and garbage", async () => {
  for (const u of ["file:///etc/passwd", "ftp://example.com", "javascript:alert(1)", "not a url", "https://user:pw@example.com", 42]) {
    const r = await checkPublicUrl(u, fakeDns({}));
    assert.deepEqual(r, { ok: false, error: "url_invalid" }, String(u));
  }
});

test("passes real public pages (live DNS)", async () => {
  for (const u of ["https://openai.com/policies/terms-of-use", "https://stripe.com/pricing"]) {
    const r = await checkPublicUrl(u);
    assert.equal(r.ok, true, u);
  }
});

test("isBlockedIp edges", () => {
  assert.equal(isBlockedIp("8.8.8.8"), false);
  assert.equal(isBlockedIp("172.15.255.255"), false);
  assert.equal(isBlockedIp("172.16.0.0"), true);
  assert.equal(isBlockedIp("2606:4700::1111"), false);
  assert.equal(isBlockedIp("not-an-ip"), true);
});
