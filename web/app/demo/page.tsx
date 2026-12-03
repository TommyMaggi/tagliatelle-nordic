"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Clauses, { NOT_NOW, NOT_THEN, Quote } from "../components/Clauses";
import SealQr from "../components/SealQr";
import { api, ApiError, closestVersion, explain, fmtDate, unitEconomics, type Audit, type Clause, type Version } from "../lib/api";

// Pre-tested on Keenable Time Machine (docs/DEMO.md). A judge can type any other public page.
// Verified demo cases (docs/VERIFIED_DEMO_CASES.md): real saved copies and real changes on Keenable Time Machine.
const SAMPLES = [
  { label: "Notion pricing", url: "https://www.notion.so/pricing" },
  { label: "OpenAI terms", url: "https://openai.com/policies/terms-of-use/" },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const STEPS = [
  { id: "snapshot", label: "Snapshot on that date" },
  { id: "today", label: "Page today" },
  { id: "context", label: "Context before that date" },
  { id: "diff", label: "Clause-by-clause diff" },
];
const SEAL_STEPS = ["Confirming payment with CREEM", "Sealing dossier fingerprint on CREEM", "Loading sealed dossier"];

type Phase = "idle" | "versions" | "auditing" | "preview" | "paying" | "sealing" | "seal-failed" | "sealed" | "error";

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
  const [elapsed, setElapsed] = useState(0);
  const [stepsDone, setStepsDone] = useState<string[]>([]);
  const [auditId, setAuditId] = useState<string | null>(null);
  const [preview, setPreview] = useState<Clause[]>([]);
  const [previewMeta, setPreviewMeta] = useState<{ acquired_at?: string; keenable_cost_usd?: string; clauses_total?: number; seconds: number } | null>(null);
  const [audit, setAudit] = useState<Audit | null>(null);
  const [seal, setSeal] = useState<{ instance_id: string; hash: string; license_key?: string; license_key_hint?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [sealStep, setSealStep] = useState<0 | 1 | 2>(0);
  const [sealElapsed, setSealElapsed] = useState(0);
  const sealAttempt = useRef(0);
  const didMount = useRef(false);
  const timelineRef = useRef<HTMLHeadingElement>(null);
  const auditingRef = useRef<HTMLElement>(null);
  const previewRef = useRef<HTMLHeadingElement>(null);
  const sealingRef = useRef<HTMLHeadingElement>(null);
  const sealFailedRef = useRef<HTMLHeadingElement>(null);
  const sealedRef = useRef<HTMLHeadingElement>(null);

  const asOfIso = `${asOf}T00:00:00Z`;

  const [versionsUrl, setVersionsUrl] = useState<string | null>(null);
  const [plan, setPlan] = useState<"single" | "pack5">("single");

  const fail = (e: unknown, back: Phase = "error") => {
    setPhase(back);
    setError(explain(e));
  };

  // A new page or date invalidates what is on screen, so the audit never mixes two pages.
  function changeUrl(next: string) {
    setUrl(next);
    if (next !== versionsUrl) {
      setVersions(null);
      setPicked(null);
      setPreview([]);
      setPreviewMeta(null);
      setPayError(null);
      if (phase !== "versions") setPhase("idle");
    }
  }
  function changeDate(next: string) {
    setAsOf(next);
    if (versions && next) setPicked(closestVersion(versions, `${next}T00:00:00Z`));
  }
  function pickVersion(v: Version) {
    setPicked(v);
    setAsOf(v.acquired_at.slice(0, 10));
  }
  function reset() {
    sealAttempt.current += 1;
    window.history.replaceState(null, "", "/demo");
    setVersions(null);
    setVersionsUrl(null);
    setPicked(null);
    setPreview([]);
    setPreviewMeta(null);
    setAudit(null);
    setSeal(null);
    setAuditId(null);
    setError(null);
    setPayError(null);
    setPhase("idle");
  }

  // The page may have had another address on that date (openai.com/it-IT/ did not exist in 2024): suggest it.
  const [older, setOlder] = useState<{ url: string; acquired_at: string }[]>([]);
  useEffect(() => {
    setOlder([]);
    if (!versions || picked || !versionsUrl || !asOf) return;
    let stale = false;
    api.olderAddresses(versionsUrl, asOf).then((found) => !stale && setOlder(found), () => {});
    return () => {
      stale = true;
    };
  }, [versions, picked, versionsUrl, asOf]);

  async function loadVersions(target = url) {
    setError(null);
    setVersions(null);
    setPicked(null);
    setPreview([]);
    setAudit(null);
    setSeal(null);
    setPhase("versions");
    try {
      const r = await api.versions(target, "2019-01-01T00:00:00Z");
      setVersions(r.versions);
      setVersionsUrl(target);
      setPicked(closestVersion(r.versions, asOfIso));
      setPhase("idle");
    } catch (e) {
      fail(e);
    }
  }

  async function runAudit() {
    if (!picked || !versionsUrl) return;
    setError(null);
    setPayError(null);
    setPhase("auditing");
    setElapsed(0);
    setStepsDone([]);
    const t0 = Date.now();
    const tick = setInterval(() => setElapsed((Date.now() - t0) / 1000), 200);
    // The circles fill only when the server says a step is finished.
    let running = true;
    const poll = setInterval(
      () => api.progress(versionsUrl, picked.acquired_at).then((d) => running && d.length && setStepsDone(d), () => {}),
      400,
    );
    try {
      const effectiveAsOf = picked.acquired_at.slice(0, 10) > asOf ? `${picked.acquired_at.slice(0, 10)}T00:00:00Z` : asOfIso;
      const r = await api.audit(versionsUrl, effectiveAsOf, picked.acquired_at);
      const seconds = (Date.now() - t0) / 1000;
      running = false;
      setStepsDone(STEPS.map((s) => s.id));
      await new Promise((done) => setTimeout(done, 600)); // let the last circle fill before the result appears
      setAuditId(r.audit_id);
      setPreview(r.preview);
      setPreviewMeta({ acquired_at: r.acquired_at, keenable_cost_usd: r.keenable_cost_usd, clauses_total: r.clauses_total, seconds });
      setPhase("preview");
    } catch (e) {
      fail(e, "idle");
    } finally {
      running = false;
      clearInterval(poll);
      clearInterval(tick);
    }
  }

  async function pay(plan: "single" | "pack5") {
    if (!auditId || !versionsUrl) return;
    setError(null);
    setPayError(null);
    setPlan(plan);
    setPhase("paying");
    try {
      const r = await api.checkout(auditId, versionsUrl, asOfIso, plan);
      window.location.href = r.checkout_url;
    } catch (e) {
      setPhase("preview");
      setPayError(explain(e));
    }
  }

  // Back from the CREEM checkout: wait for the signed webhook, seal, then load the full dossier.
  const finish = useCallback(async (id: string) => {
    const attempt = ++sealAttempt.current;
    setAuditId(id);
    setError(null);
    setPayError(null);
    setSealStep(0);
    setSealElapsed(0);
    setPhase("sealing");
    const t0 = Date.now();
    const tick = setInterval(() => {
      if (attempt === sealAttempt.current) setSealElapsed((Date.now() - t0) / 1000);
    }, 250);
    try {
      for (let i = 0; i < 40; i++) {
        if (attempt !== sealAttempt.current) return;
        const s = await api.paymentStatus(id);
        if (attempt !== sealAttempt.current) return;
        if (s.paid) {
          if (s.plan === "pack5") setPlan("pack5");
          break;
        }
        await new Promise((r) => setTimeout(r, 1500));
        if (i === 39) throw new Error("CREEM has not confirmed the payment yet. Try again in a minute.");
      }
      if (attempt !== sealAttempt.current) return;
      setSealStep(1);
      const sealed = await api.seal(id);
      if (attempt !== sealAttempt.current) return;
      setSeal(sealed);
      setSealStep(2);
      const { audit } = await api.getAudit(id);
      if (attempt !== sealAttempt.current) return;
      if (!audit.bundle) throw new Error("The dossier was sealed but could not be loaded. Try again in a moment.");
      setAudit(audit);
      if (audit.bundle) {
        setUrl(audit.bundle.url);
        setAsOf(audit.bundle.as_of.slice(0, 10));
      }
      setPhase("sealed");
    } catch (e) {
      if (attempt !== sealAttempt.current) return;
      setError(explain(e));
      setPhase("seal-failed");
    } finally {
      clearInterval(tick);
    }
  }, []);

  useEffect(() => {
    const id = params.get("audit_id");
    if (id && params.get("paid")) finish(id);
  }, [params, finish]);

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    const target =
      phase === "auditing"
        ? auditingRef.current
        : phase === "preview"
          ? previewRef.current
          : phase === "sealing"
            ? sealingRef.current
            : phase === "seal-failed"
              ? sealFailedRef.current
              : phase === "sealed"
                ? sealedRef.current
                : phase === "idle" && versions
                  ? timelineRef.current
                  : null;
    if (!target) return;
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    target.focus({ preventScroll: true });
  }, [phase, versions]);

  const years = useMemo(() => {
    const by = new Map<string, Version[]>();
    for (const v of versions ?? []) {
      const y = v.acquired_at.slice(0, 4);
      by.set(y, [v, ...(by.get(y) ?? [])]); // The API lists newest first; a timeline reads left to right.
    }
    return [...by.entries()];
  }, [versions]);

  const earliest = useMemo(
    () => (versions?.length ? versions.reduce((a, b) => (Date.parse(b.acquired_at) < Date.parse(a.acquired_at) ? b : a)) : null),
    [versions],
  );

  const bundle = audit?.bundle ?? null;
  const price = plan === "pack5" ? 99 / 5 : 29;
  const econ = bundle ? unitEconomics(Number(bundle.keenable_cost_usd) || 0, 0, price) : null;
  const verifyHref =
    // The link carries only the seal id: a license key in a URL would let anyone spend a pack's remaining seals.
    seal && `/verify?instance_id=${encodeURIComponent(seal.instance_id)}&audit_id=${encodeURIComponent(auditId ?? "")}`;

  return (
    <div className="page">
      {phase !== "sealed" && (
        <>
          <section className="hero">
            <h1>
              What did this page say <em>on that day?</em>
            </h1>
            <p className="lede">
              Pick a public page and a past date. We retrieve the page as it was saved on that date, compare it clause by
              clause with today, and seal the result so anyone can check later that it was not changed.
            </p>
          </section>

          <section className="card form">
            <label>
              Page URL
              <input value={url} onChange={(e) => changeUrl(e.target.value)} placeholder="https://…" spellCheck={false} />
            </label>
            <label className="date">
              As of
              <input type="date" value={asOf} max={new Date().toISOString().slice(0, 10)} onChange={(e) => changeDate(e.target.value)} />
            </label>
            <button className="primary" onClick={() => loadVersions()} disabled={phase === "versions" || !url}>
              {phase === "versions" ? "Finding saved copies…" : "Find saved copies"}
            </button>
            <div className="samples">
              {SAMPLES.map((s) => (
                <button key={s.url} className="chip" onClick={() => changeUrl(s.url)}>
                  {s.label}
                </button>
              ))}
            </div>
          </section>
        </>
      )}

      {error && (
        <p className="error card" role="alert">
          {error}
        </p>
      )}

      {versions && (
        <section className="card">
          <h2 ref={timelineRef} tabIndex={-1}>
            {versions.length} saved {versions.length === 1 ? "copy" : "copies"} of this page
            <span className="muted"> · Keenable Time Machine</span>
          </h2>
          {versions.length === 0 ? (
            <p className="muted">Keenable has no capture of this page. Try another page.</p>
          ) : (
            <>
              <div className="timeline">
                <div className="year months" aria-hidden="true">
                  <span />
                  <div className="ticks">
                    {MONTHS.map((m) => (
                      <span key={m}>{m}</span>
                    ))}
                  </div>
                </div>
                {years.map(([y, vs]) => (
                  <div key={y} className="year">
                    <span className="year-label">{y}</span>
                    <div className="ticks">
                      {vs.map((v) => (
                        <button
                          key={v.acquired_at}
                          title={fmtDate(v.acquired_at)}
                          aria-label={`Saved copy of ${fmtDate(v.acquired_at)}`}
                          aria-pressed={picked?.acquired_at === v.acquired_at}
                          className={`tick ${picked?.acquired_at === v.acquired_at ? "on" : ""}`}
                          style={{ gridColumn: Number(v.acquired_at.slice(5, 7)) }}
                          onClick={() => pickVersion(v)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="row">
                {picked ? (
                  <p>
                    Saved copy: <strong>{fmtDate(picked.acquired_at)}</strong>
                    <span className="muted">
                      {" "}
                      ({picked.acquired_at.slice(0, 10) === asOf ? "" : `latest copy on or before ${fmtDate(asOfIso)}; `}
                      click another mark to change)
                    </span>
                  </p>
                ) : earliest ? (
                  <p>
                    No saved copy on or before {fmtDate(asOfIso)}. The first one is <strong>{fmtDate(earliest.acquired_at)}</strong>.
                    <span className="muted"> Click a mark on the timeline to compare from that date.</span>
                  </p>
                ) : (
                  <p>Saved copy: <strong>none</strong></p>
                )}
                <button className="primary" onClick={runAudit} disabled={!picked || phase === "auditing"}>
                  Compare with today
                </button>
              </div>
            </>
          )}
          {older.length > 0 && (
            <div className="older">
              <p>
                This site had a copy on or before {fmtDate(asOfIso)} at another address. Check that it is the same document:
              </p>
              {older.map((o) => (
                <button
                  key={o.url}
                  className="chip"
                  onClick={() => {
                    changeUrl(o.url);
                    loadVersions(o.url);
                  }}
                >
                  {o.url.replace(/^https?:\/\/(www\.)?/, "")} · {fmtDate(o.acquired_at)}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {phase === "auditing" && (
        <section ref={auditingRef} tabIndex={-1} className="card" aria-live="polite">
          <ol className="steps">
            {STEPS.map((s, i) => {
              const done = stepsDone.includes(s.id);
              // Working: both reads start together; the context and the diff start when both are in.
              const started = i < 2 || (stepsDone.includes("snapshot") && stepsDone.includes("today"));
              return (
                <li key={s.id} className={done ? "done" : started ? "now" : ""}>
                  {s.label}
                </li>
              );
            })}
          </ol>
          <p className="muted">{elapsed.toFixed(1)} s</p>
        </section>
      )}

      {(phase === "preview" || phase === "paying") && (
        <section className="card">
          <h2 ref={previewRef} tabIndex={-1}>
            {previewMeta?.clauses_total === 0
              ? "No changes to terms, prices or policies"
              : `Free preview: ${preview.length}${previewMeta?.clauses_total != null ? ` of ${previewMeta.clauses_total}` : ""} changes`}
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
                <span className="muted">Demo economics · price before VAT · AI cost not included</span>
              </div>
            );
          })()}
          {previewMeta?.clauses_total === 0 && (
            <p className="muted">
              We compared the version of {fmtDate(previewMeta.acquired_at ?? asOfIso)} with today and found no change that affects a customer. Marketing text and layout are not compared.
            </p>
          )}
          {preview.length > 0 && <Clauses clauses={preview} beforeLabel={fmtDate(previewMeta?.acquired_at ?? picked?.acquired_at ?? asOfIso)} afterLabel="Today" />}
          {previewMeta?.clauses_total !== 0 && (
          <div className="paywall">
            <div>
              <strong>Sealed dossier</strong>
              <p className="muted">
                Every change with exact quotes from both versions, what was published before that date, and a license key
                that seals the dossier's fingerprint so anyone can check it later.
              </p>
              <p className="testmode">
                Test mode: no real charge. Pay with card 4111 1111 1111 1111, any future date, any CVC.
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
            {payError && (
              <p className="error" role="alert">
                {payError}
              </p>
            )}
          </div>
          )}
          <button className="link" onClick={reset}>
            Start over with another page
          </button>
        </section>
      )}

      {phase === "sealing" && (
        <section className="card" aria-live="polite">
          <h2 ref={sealingRef} tabIndex={-1}>
            Payment received
          </h2>
          <ol className="steps">
            {SEAL_STEPS.map((s, i) => (
              <li key={s} className={i < sealStep ? "done" : i === sealStep ? "now" : ""}>
                {s}
              </li>
            ))}
          </ol>
          <p className="muted">
            {sealStep === 0 && sealElapsed >= 15
              ? `Still waiting for CREEM (${sealElapsed.toFixed(0)} s).`
              : `${sealElapsed.toFixed(0)} s`}
          </p>
          {sealElapsed >= 15 && auditId && (
            <div className="buy">
              <button className="ghost" onClick={() => finish(auditId)}>
                Retry now
              </button>
            </div>
          )}
        </section>
      )}

      {phase === "seal-failed" && auditId && (
        <section className="card">
          <h2 ref={sealFailedRef} tabIndex={-1}>
            Sealing did not finish
          </h2>
          <p>Your payment is safe: the dossier is kept on our side and can be sealed again.</p>
          <div className="buy">
            <button className="primary" onClick={() => finish(auditId)}>
              Try sealing again
            </button>
            <button className="ghost" onClick={reset}>
              Start over
            </button>
          </div>
        </section>
      )}

      {phase === "sealed" && bundle && seal && (
        <section className="card finding">
          <span className="stamp" aria-hidden="true">
            Sealed
          </span>
          <p className="eyebrow">{new URL(bundle.url).hostname.replace(/^www\./, "")}</p>
          {bundle.clauses[0] ? (
            <>
              <h1 ref={sealedRef} tabIndex={-1}>{bundle.clauses[0].topic}</h1>
              <p className="lede">{bundle.clauses[0].impact}</p>
              <div className="finding-pair">
                <div className="then">
                  <p className="label">{fmtDate(bundle.acquired_at)}</p>
                  <p>
                    <Quote text={bundle.clauses[0].before} other={bundle.clauses[0].after} missing={NOT_THEN} />
                  </p>
                </div>
                <div className="now">
                  <p className="label">Today</p>
                  <p>
                    <Quote text={bundle.clauses[0].after} other={bundle.clauses[0].before} missing={NOT_NOW} />
                  </p>
                </div>
              </div>
            </>
          ) : (
            <h1 ref={sealedRef} tabIndex={-1}>No changes to terms, prices or policies</h1>
          )}
        </section>
      )}

      {phase === "sealed" && audit && bundle && seal && (
        <section className="card">
          <div className="sealed-head">
            <h2>Sealed dossier</h2>
            <div className="buy">
              <Link className="primary" href={verifyHref!}>
                Check this seal
              </Link>
              <button className="ghost" onClick={reset}>
                Audit another page
              </button>
            </div>
          </div>
          <div className="sealed-body">
            <dl className="receipt">
              <dt>Page</dt>
              <dd>{bundle.url}</dd>
              <dt>Asked about</dt>
              <dd>{fmtDate(bundle.as_of)}</dd>
              <dt>Saved copy used</dt>
              <dd>
                {fmtDate(bundle.acquired_at)} <span className="muted">({bundle.past_source === "internet_archive" ? "Internet Archive via Keenable" : "Keenable Time Machine"})</span>
              </dd>
              <dt>Fingerprint (SHA-256)</dt>
              <dd>
                <code>{seal.hash}</code>
              </dd>
              <dt>Seal id</dt>
              <dd>
                <code>{seal.instance_id}</code>
              </dd>
              <dt>License key</dt>
              <dd>
                {/* After a reload the server may return only the last 4 characters (license_key_hint). */}
                <code>••••{(seal.license_key ?? seal.license_key_hint ?? "").slice(-4)}</code>{" "}
                {seal.license_key && seal.license_key.length > 8 ? (
                  <button className="link" onClick={() => navigator.clipboard.writeText(seal.license_key!)}>
                    Copy key
                  </button>
                ) : (
                  <span className="muted">Your full license key is on the CREEM receipt and in your purchase email.</span>
                )}
                <span className="muted"> Keep it private: with a pack, it buys the remaining seals.</span>
              </dd>
              <dt>Archive session</dt>
              <dd>
                <code>{bundle.keenable_session_id}</code>
              </dd>
            </dl>
            <SealQr path={verifyHref!} />
          </div>
          {econ && (
            <details className="econ">
              <summary>Demo economics</summary>
              <div className="ticker">
                <span>Keenable ${econ.keenable.toFixed(3)}</span>
                <span>CREEM fee ${econ.creem.toFixed(2)}</span>
                <span>Price ${econ.price.toFixed(2)}{plan === "pack5" ? " (pack of 5)" : ""}</span>
                <strong>Gross margin {(econ.margin * 100).toFixed(1)}%</strong>
                <span className="muted">Demo economics · price before VAT · AI cost not included</span>
              </div>
            </details>
          )}
          <p className="muted">Shows this dossier is unchanged since sealing; not legal advice.</p>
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
