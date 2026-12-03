"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api, explain, fmtDate, type Audit } from "../lib/api";

type Result = Awaited<ReturnType<typeof api.verify>>;

const VERDICT: Record<string, string> = {
  valid: "Valid seal",
  tampered: "This copy was changed after sealing",
  unknown_key: "Seal not recognised",
  revoked: "License key revoked or expired",
  not_sealed: "No dossier sealed with this key",
};

export default function VerifyPage() {
  return (
    <Suspense>
      <Verify />
    </Suspense>
  );
}

function Verify() {
  const params = useSearchParams();
  const [key, setKey] = useState(params.get("license_key") ?? "");
  const [instance, setInstance] = useState(params.get("instance_id") ?? "");
  const auditId = params.get("audit_id");
  const [audit, setAudit] = useState<Audit | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [tampered, setTampered] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!auditId) return;
    api
      .getAudit(auditId)
      .then((r) => setAudit(r.audit))
      .catch((e) => setAuditError(`The dossier could not be loaded, so only the key can be checked. ${explain(e)}`));
  }, [auditId]);

  async function check(withTamper: boolean) {
    setBusy(true);
    setError(null);
    setResult(null);
    setTampered(withTamper);
    try {
      let bundle = audit?.bundle ?? undefined;
      if (bundle && withTamper) {
        // Change one word of the past text: the fingerprint must no longer match the sealed one.
        bundle = { ...bundle, past_text: bundle.past_text.replace(/\b(\w{4,})\b/, "$1X") };
      }
      setResult(await api.verify(instance.trim(), bundle, key.trim() || undefined));
    } catch (e) {
      setError(explain(e));
    } finally {
      setBusy(false);
    }
  }

  const green = result?.valid === true;
  const empty = !instance;

  return (
    <div className="page narrow">
      <section className="hero">
        <h1>
          Verify a <em>seal</em>
        </h1>
        <p className="lede">
          Every AsItWas dossier carries a seal id. We ask CREEM whether the license key behind it is real and active,
          and check that the dossier still has the fingerprint it was sealed with. Anyone can do this, no account needed.
        </p>
      </section>

      <section className="card form">
        {empty && (
          <p className="muted">
            Open this page from the <strong>Check this seal</strong> button of a sealed dossier, or paste the seal id
            printed on it. No dossier yet? <Link href="/demo">Try the live demo</Link>.
          </p>
        )}
        <label>
          Seal id
          <input value={instance} onChange={(e) => setInstance(e.target.value)} spellCheck={false} placeholder="lki_…" />
        </label>
        <label>
          License key (optional)
          <input value={key} onChange={(e) => setKey(e.target.value)} spellCheck={false} placeholder="Not needed: we find it from the seal" />
        </label>
        <div className="buy">
          <button className="primary" disabled={!instance.trim() || busy} onClick={() => check(false)}>
            {busy ? "Checking…" : "Verify"}
          </button>
          {audit?.bundle && (
            <button className="ghost" disabled={!instance.trim() || busy} onClick={() => check(true)}>
              Try a tampered copy
            </button>
          )}
        </div>
        {audit?.bundle && (
          <p className="muted">
            “Try a tampered copy” changes one word of the saved page and asks again, to show that any edit breaks the
            seal.
          </p>
        )}
      </section>

      {auditError && <p className="muted card">{auditError}</p>}
      {error && (
        <p className="error card" role="alert">
          {error}
        </p>
      )}

      {result && (
        <section className={`card verdict ${green ? "green" : "red"}`} aria-live="polite">
          <h2>{VERDICT[result.status] ?? (green ? "Valid seal" : "Not valid")}</h2>
          <dl className="receipt">
            <dt>License key at CREEM</dt>
            <dd>{result.license_status ?? "not found"}</dd>
            <dt>Dossier</dt>
            <dd>
              {result.hash_match === null
                ? "No dossier sent: only the key was checked"
                : result.hash_match
                  ? "Fingerprint matches the sealed one"
                  : "Fingerprint differs from the sealed one"}
              {tampered && <span className="muted"> (one word changed on purpose)</span>}
            </dd>
            {result.sealed_hash && (
              <>
                <dt>Sealed fingerprint</dt>
                <dd>
                  <code>{result.sealed_hash}</code>
                </dd>
              </>
            )}
            {result.bundle_hash && result.bundle_hash !== result.sealed_hash && (
              <>
                <dt>This copy</dt>
                <dd>
                  <code>{result.bundle_hash}</code>
                </dd>
              </>
            )}
            {result.sealed_at && (
              <>
                <dt>Sealed on</dt>
                <dd>{fmtDate(result.sealed_at)}</dd>
              </>
            )}
            {audit?.bundle && (
              <>
                <dt>Page and date</dt>
                <dd>
                  {audit.bundle.url}, saved copy of {fmtDate(audit.bundle.acquired_at)}
                </dd>
              </>
            )}
          </dl>
        </section>
      )}
    </div>
  );
}
