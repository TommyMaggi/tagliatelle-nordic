"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Clauses from "./components/Clauses";
import { api, ApiError, closestVersion, fmtDate, unitEconomics, type Audit, type Clause, type Version } from "./lib/api";

// Pre-tested on Keenable Time Machine (docs/DEMO.md). A judge can type any other public page.
const SAMPLES = [
  { label: "OpenAI terms", url: "https://openai.com/policies/terms-of-use" },
  { label: "Stripe pricing", url: "https://stripe.com/pricing" },
  { label: "Dropbox terms", url: "https://www.dropbox.com/terms" },
];

const STEPS = ["Snapshot on that date", "Page today", "Context before that date", "Clause-by-clause diff"];

type Phase = "idle" | "versions" | "auditing" | "preview" | "paying" | "sealing" | "sealed" | "error";

export default function Page() {
  return (
    <Suspense>
      <AuditFlow />
    </Suspense>
  );
}

function AuditFlow() {
  const params = useSearchParams();
  const [url, setUrl] = useState(SAMPLES[0].url);
  const [asOf, setAsOf] = useState("2024-06-01");
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [picked, setPicked] = useState<Version | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [step, setStep] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [auditId, setAuditId] = useState<string | null>(null);
  const [preview, setPreview] = useState<Clause[]>([]);
  const [previewMeta, setPreviewMeta] = useState<{ acquired_at?: string; keenable_cost_usd?: string; clauses_total?: number; seconds: number } | null>(null);
  const [audit, setAudit] = useState<Audit | null>(null);
  const [seal, setSeal] = useState<{ instance_id: string; hash: string; license_key: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const asOfIso = `${asOf}T00:00:00Z`;

  const fail = (e: unknown) => {
    setPhase("error");
    if (e instanceof ApiError) {
      const msg: Record<string, string> = {
        url_not_public: "That URL is not a public web page.",
        versions_failed: "Keenable Time Machine did not answer. Try again in a moment.",
        audit_failed: "The audit failed upstream. Try another snapshot or page.",
      };
      setError(msg[e.code] ?? `${e.code} (${e.status})`);
    } else setError(String(e));
  };

  async function loadVersions() {
    setError(null);
    setVersions(null);
    setPicked(null);
    setPreview([]);
    setAudit(null);
    setSeal(null);
    setPhase("versions");
    try {
      const r = await api.versions(url, "2019-01-01T00:00:00Z");
      setVersions(r.versions);
      setPicked(closestVersion(r.versions, asOfIso));
      setPhase("idle");
    } catch (e) {
      fail(e);
    }
  }

  async function runAudit() {
    if (!picked) return;
    setError(null);
    setPhase("auditing");
    setStep(0);
    const t0 = Date.now();
    const tick = setInterval(() => {
      const s = (Date.now() - t0) / 1000;
      setElapsed(s);
      setStep(Math.min(STEPS.length - 1, Math.floor(s / 3.5)));
    }, 200);
    try {
      const r = await api.audit(url, asOfIso, picked.acquired_at);
      setAuditId(r.audit_id);
      setPreview(r.preview);
      setPreviewMeta({ acquired_at: r.acquired_at, keenable_cost_usd: r.keenable_cost_usd, clauses_total: r.clauses_total, seconds: (Date.now() - t0) / 1000 });
      setPhase("preview");
    } catch (e) {
      fail(e);
    } finally {
      clearInterval(tick);
    }
  }

  async function pay(plan: "single" | "pack5") {
    if (!auditId) return;
    setPhase("paying");
    try {
      sessionStorage.setItem(`asof:${auditId}`, JSON.stringify({ url, asOf }));
      const r = await api.checkout(auditId, url, asOfIso, plan);
      window.location.href = r.checkout_url;
    } catch (e) {
      fail(e);
    }
  }

  // Back from the CREEM checkout: wait for the signed webhook, seal, then load the full dossier.
  const finish = useCallback(async (id: string) => {
    setAuditId(id);
    setPhase("sealing");
    try {
      for (let i = 0; i < 40; i++) {
        const s = await api.paymentStatus(id);
        if (s.paid) break;
        await new Promise((r) => setTimeout(r, 1500));
        if (i === 39) throw new Error("Payment not confirmed by CREEM yet. Refresh in a minute.");
      }
      const sealed = await api.seal(id);
      setSeal(sealed);
      const { audit } = await api.getAudit(id);
      setAudit(audit);
      if (audit.bundle) {
        setUrl(audit.bundle.url);
        setAsOf(audit.bundle.as_of.slice(0, 10));
      }
      setPhase("sealed");
    } catch (e) {
      fail(e);
    }
  }, []);

  useEffect(() => {
    const id = params.get("audit_id");
    if (id && params.get("paid")) finish(id);
  }, [params, finish]);

  const years = useMemo(() => {
    const by = new Map<string, Version[]>();
    for (const v of versions ?? []) {
      const y = v.acquired_at.slice(0, 4);
      by.set(y, [...(by.get(y) ?? []), v]);
    }
    return [...by.entries()];
  }, [versions]);

  const bundle = audit?.bundle ?? null;
  const econ = bundle ? unitEconomics(Number(bundle.keenable_cost_usd) || 0, 0) : null;
  const verifyHref =
    seal && `/verify?license_key=${encodeURIComponent(seal.license_key)}&instance_id=${encodeURIComponent(seal.instance_id)}&audit_id=${encodeURIComponent(auditId ?? "")}`;

  return (
    <div className="page">
      <section className="hero">
        <h1>
          What did this page say <em>on that day?</em>
        </h1>
        <p className="lede">
          Pick a public page and a past date. We rebuild the page as it was, compare it clause by clause with today, and
          seal the result in a certificate anyone can verify.
        </p>
      </section>

      <section className="card form">
        <label>
          Page URL
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" spellCheck={false} />
        </label>
        <label className="date">
          As of
          <input type="date" value={asOf} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setAsOf(e.target.value)} />
        </label>
        <button className="primary" onClick={loadVersions} disabled={phase === "versions" || !url}>
          {phase === "versions" ? "Finding snapshots…" : "Find snapshots"}
        </button>
        <div className="samples">
          {SAMPLES.map((s) => (
            <button key={s.url} className="chip" onClick={() => setUrl(s.url)}>
              {s.label}
            </button>
          ))}
        </div>
      </section>

      {error && <p className="error card">{error}</p>}

      {versions && (
        <section className="card">
          <h2>
            {versions.length} snapshots captured by Keenable Time Machine
          </h2>
          {versions.length === 0 ? (
            <p className="muted">Keenable has no capture of this page. Try another page.</p>
          ) : (
            <>
              <div className="timeline">
                {years.map(([y, vs]) => (
                  <div key={y} className="year">
                    <span className="year-label">{y}</span>
                    <div className="ticks">
                      {vs.map((v) => (
                        <button
                          key={v.acquired_at}
                          title={fmtDate(v.acquired_at)}
                          className={`tick ${picked?.acquired_at === v.acquired_at ? "on" : ""}`}
                          onClick={() => setPicked(v)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="row">
                <p>
                  Snapshot: <strong>{picked ? fmtDate(picked.acquired_at) : "none"}</strong>
                  <span className="muted"> (closest capture to {fmtDate(asOfIso)})</span>
                </p>
                <button className="primary" onClick={runAudit} disabled={!picked || phase === "auditing"}>
                  Audit this snapshot against today
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {phase === "auditing" && (
        <section className="card">
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s} className={i < step ? "done" : i === step ? "now" : ""}>
                {s}
              </li>
            ))}
          </ol>
          <p className="muted">{elapsed.toFixed(1)} s</p>
        </section>
      )}

      {(phase === "preview" || phase === "paying") && (
        <section className="card">
          <h2>
            Free preview: {preview.length}
            {previewMeta?.clauses_total ? ` of ${previewMeta.clauses_total}` : ""} changes
          </h2>
          {previewMeta?.keenable_cost_usd !== undefined && (() => {
            const e = unitEconomics(Number(previewMeta.keenable_cost_usd) || 0, 0);
            return (
              <div className="ticker">
                <span>This audit: {previewMeta.seconds.toFixed(1)} s</span>
                <span>Keenable ${e.keenable.toFixed(3)}</span>
                <span>CREEM fee ${e.creem.toFixed(2)}</span>
                <span>Price ${e.price.toFixed(2)}</span>
                <strong>Gross margin {(e.margin * 100).toFixed(1)}%</strong>
                <span className="muted">LLM cost not included</span>
              </div>
            );
          })()}
          <Clauses clauses={preview} beforeLabel={fmtDate(previewMeta?.acquired_at ?? picked?.acquired_at ?? asOfIso)} afterLabel="Today" />
          <div className="paywall">
            <div>
              <strong>Certified dossier</strong>
              <p className="muted">
                Every clause with exact quotes, the context published before that date, and a CREEM license key that seals
                the dossier's SHA-256.
              </p>
            </div>
            <div className="buy">
              <button className="primary" onClick={() => pay("single")} disabled={phase === "paying"}>
                Unlock for $29
              </button>
              <button className="ghost" onClick={() => pay("pack5")} disabled={phase === "paying"}>
                5 dossiers for $99
              </button>
            </div>
          </div>
        </section>
      )}

      {phase === "sealing" && (
        <section className="card">
          <p>Payment received. Waiting for CREEM's signed webhook, then sealing the dossier…</p>
        </section>
      )}

      {phase === "sealed" && audit && bundle && seal && (
        <section className="card">
          <div className="sealed-head">
            <h2>Certified dossier</h2>
            <Link className="primary" href={verifyHref!}>
              Verify this certificate
            </Link>
          </div>
          <dl className="receipt">
            <dt>Page</dt>
            <dd>{bundle.url}</dd>
            <dt>Asked about</dt>
            <dd>{fmtDate(bundle.as_of)}</dd>
            <dt>Snapshot used</dt>
            <dd>
              {fmtDate(bundle.acquired_at)} <span className="muted">({bundle.past_source === "internet_archive" ? "Internet Archive via Keenable" : "Keenable Time Machine"})</span>
            </dd>
            <dt>SHA-256</dt>
            <dd>
              <code>{seal.hash}</code>
            </dd>
            <dt>License key</dt>
            <dd>
              <code>{seal.license_key}</code>
            </dd>
            <dt>Keenable session</dt>
            <dd>
              <code>{bundle.keenable_session_id}</code>
            </dd>
          </dl>
          {econ && (
            <div className="ticker">
              <span>Keenable ${econ.keenable.toFixed(3)}</span>
              <span>CREEM fee ${econ.creem.toFixed(2)}</span>
              <span>Price ${econ.price.toFixed(2)}</span>
              <strong>Gross margin {(econ.margin * 100).toFixed(1)}%</strong>
              <span className="muted">LLM cost not included</span>
            </div>
          )}
          <Clauses clauses={bundle.clauses} beforeLabel={fmtDate(bundle.acquired_at)} afterLabel="Today" />
          {bundle.context.length > 0 && (
            <>
              <h3>Published before {fmtDate(bundle.as_of)}</h3>
              <ul className="context">
                {bundle.context.map((c) => (
                  <li key={c.url}>
                    <a href={c.url} target="_blank" rel="noreferrer">
                      {c.title}
                    </a>
                    {c.published_at && <span className="muted"> · {fmtDate(c.published_at)}</span>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  );
}
