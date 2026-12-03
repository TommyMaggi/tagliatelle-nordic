"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, ApiError, fmtDate, type Audit } from "../lib/api";

type Result = Awaited<ReturnType<typeof api.verify>>;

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
  const [result, setResult] = useState<Result | null>(null);
  const [tampered, setTampered] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (auditId) api.getAudit(auditId).then((r) => setAudit(r.audit)).catch(() => {});
  }, [auditId]);

  async function check(withTamper: boolean) {
    setBusy(true);
    setError(null);
    setResult(null);
    setTampered(withTamper);
    try {
      let bundle = audit?.bundle ?? undefined;
      if (bundle && withTamper) {
        // Change one word of the past text: the hash must no longer match the sealed one.
        bundle = { ...bundle, past_text: bundle.past_text.replace(/\b(\w{4,})\b/, "$1X") };
      }
      setResult(await api.verify(key.trim(), instance.trim(), bundle));
    } catch (e) {
      setError(e instanceof ApiError ? `${e.code} (${e.status})` : String(e));
    } finally {
      setBusy(false);
    }
  }

  const green = result?.valid === true;

  return (
    <div className="page narrow">
      <section className="hero">
        <h1>Verify a certificate</h1>
        <p className="lede">
          Paste the license key and instance id from an AsOfAudit dossier. We ask CREEM whether the key is real and
          active, and check that the dossier still hashes to the value sealed in it.
        </p>
      </section>

      <section className="card form">
        <label>
          License key
          <input value={key} onChange={(e) => setKey(e.target.value)} spellCheck={false} />
        </label>
        <label>
          Instance id
          <input value={instance} onChange={(e) => setInstance(e.target.value)} spellCheck={false} />
        </label>
        <div className="buy">
          <button className="primary" disabled={!key || !instance || busy} onClick={() => check(false)}>
            Verify
          </button>
          {audit?.bundle && (
            <button className="ghost" disabled={!key || !instance || busy} onClick={() => check(true)}>
              Verify a tampered copy
            </button>
          )}
        </div>
      </section>

      {error && <p className="error card">{error}</p>}

      {result && (
        <section className={`card verdict ${green ? "green" : "red"}`}>
          <h2>{green ? "Valid certificate" : result.status === "tampered" ? "Tampered dossier" : "Not valid"}</h2>
          <dl className="receipt">
            <dt>CREEM license</dt>
            <dd>{result.licenseStatus ?? result.status}</dd>
            <dt>Dossier integrity</dt>
            <dd>
              {result.hashMatch === undefined
                ? "No dossier sent, key checked only"
                : result.hashMatch
                  ? "Hash matches the sealed value"
                  : "Hash differs from the sealed value"}
              {tampered && <span className="muted"> (one word changed on purpose)</span>}
            </dd>
            {result.sealedHash && (
              <>
                <dt>Sealed SHA-256</dt>
                <dd>
                  <code>{result.sealedHash}</code>
                </dd>
              </>
            )}
            {result.bundleHash && result.bundleHash !== result.sealedHash && (
              <>
                <dt>This copy</dt>
                <dd>
                  <code>{result.bundleHash}</code>
                </dd>
              </>
            )}
            {result.sealedAt && (
              <>
                <dt>Sealed on</dt>
                <dd>{fmtDate(result.sealedAt)}</dd>
              </>
            )}
            {audit?.bundle && (
              <>
                <dt>Page and date</dt>
                <dd>
                  {audit.bundle.url}, snapshot of {fmtDate(audit.bundle.acquired_at)}
                </dd>
              </>
            )}
          </dl>
        </section>
      )}
    </div>
  );
}
