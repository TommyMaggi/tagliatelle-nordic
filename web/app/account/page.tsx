"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Clauses from "../components/Clauses";
import { fmtDate, type Audit, type Clause } from "../lib/api";

type Bundle = NonNullable<Audit["bundle"]>;

interface PublicUser {
  user_id: string;
  email: string;
  name: string;
  created_at: string;
  saved_count: number;
}

interface SavedReportItem {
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

type StatusFilter = "all" | "sealed" | "paid" | "preview";

export default function AccountPage() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [mode, setMode] = useState<"login" | "register">("login");

  // Auth form fields
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Library state
  const [reports, setReports] = useState<SavedReportItem[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [claimId, setClaimId] = useState("");
  const [claimBusy, setClaimBusy] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const userId = user?.user_id ?? null;

  const loadReports = useCallback(async (q: string, st: StatusFilter) => {
    setLoadingReports(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (q.trim()) qs.set("q", q.trim());
      if (st !== "all") qs.set("status", st);
      const res = await fetch(`/api/account/reports?${qs.toString()}`, { cache: "no-store" });
      if (res.status === 401) {
        setUser(null);
        setReports([]);
        setLoadedOnce(false);
        return;
      }
      const data = (await res.json()) as { user?: PublicUser; reports?: SavedReportItem[]; error?: string };
      if (!res.ok) throw new Error(data.error || "Could not load saved reports");
      if (data.user) {
        const next = data.user;
        setUser((prev) => (prev && prev.user_id === next.user_id && prev.saved_count === next.saved_count ? prev : next));
      }
      setReports(data.reports ?? []);
      setLoadedOnce(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load saved reports");
    } finally {
      setLoadingReports(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { user?: PublicUser | null }) => {
        setUser(d.user ?? null);
      })
      .catch(() => {})
      .finally(() => setCheckingSession(false));
  }, []);

  useEffect(() => {
    if (!userId) return;
    const t = setTimeout(() => {
      void loadReports(query, statusFilter);
    }, 120);
    return () => clearTimeout(t);
  }, [userId, query, statusFilter, loadReports]);

  async function submitAuth(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "register" && !consent) {
      setError("Please confirm consent before creating an account.");
      return;
    }
    setAuthBusy(true);
    setError(null);
    try {
      const path = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload = mode === "register" ? { email, name, password, consent } : { email, password };
      const res = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { user?: PublicUser; error?: string };
      if (!res.ok || !data.user) {
        const msg =
          data.error === "consent_required"
            ? "Please confirm consent before creating an account."
            : data.error === "email_exists"
              ? "An account with this email already exists."
              : data.error === "weak_password"
                ? "Password must be at least 8 characters."
                : data.error === "invalid_email"
                  ? "Enter a valid email address."
                  : data.error === "invalid_credentials"
                    ? "Email or password is incorrect."
                    : data.error || "Authentication failed.";
        throw new Error(msg);
      }
      setUser(data.user);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setAuthBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setReports([]);
    setLoadedOnce(false);
    setExpandedId(null);
  }

  async function claimExistingAudit(e: React.FormEvent) {
    e.preventDefault();
    if (!claimId.trim()) return;
    setClaimBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/account/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ audit_id: claimId.trim() }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(
          data.error === "audit_not_found"
            ? "No audit with that ID exists on this server."
            : data.error === "bad_audit_id"
              ? "Invalid audit ID format."
              : data.error || "Could not save audit",
        );
      }
      setClaimId("");
      await loadReports(query, statusFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save audit");
    } finally {
      setClaimBusy(false);
    }
  }

  async function removeReport(auditId: string) {
    setError(null);
    const res = await fetch(`/api/account/reports?audit_id=${encodeURIComponent(auditId)}`, { method: "DELETE" });
    if (res.ok) {
      if (expandedId === auditId) setExpandedId(null);
      await loadReports(query, statusFilter);
    }
  }

  function downloadBundle(r: SavedReportItem) {
    if (!r.bundle) return;
    const blob = new Blob([JSON.stringify({ audit_id: r.audit_id, sha256: r.sha256, instance_id: r.instance_id, bundle: r.bundle }, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${r.audit_id}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="page">
      <section className="hero">
        <p className="pill">Personal report library · Optional accounts</p>
        <h1>
          Your saved audits, <em>ready anytime.</em>
        </h1>
        <p className="lede">
          Sign in to automatically keep a searchable library of every audit you run or seal on{" "}
          <Link href="/demo">/demo</Link>. Guests can still use <Link href="/demo">Live demo</Link> and{" "}
          <Link href="/verify">/verify</Link> with zero account required.
        </p>
      </section>

      {error && (
        <div className="card error" role="alert">
          <strong>Notice:</strong> {error}
        </div>
      )}

      {checkingSession ? (
        <div className="card">Checking session…</div>
      ) : !user ? (
        <section className="card">
          <div className="acct-tabs">
            <button
              type="button"
              className={`chip ${mode === "login" ? "on" : ""}`}
              onClick={() => {
                setMode("login");
                setError(null);
              }}
            >
              Sign in
            </button>
            <button
              type="button"
              className={`chip ${mode === "register" ? "on" : ""}`}
              onClick={() => {
                setMode("register");
                setError(null);
              }}
            >
              Create account
            </button>
          </div>

          <form className="acct-form" onSubmit={submitAuth}>
            {mode === "register" && (
              <label>
                Name (optional)
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Counsel / Team name"
                  maxLength={80}
                />
              </label>
            )}
            <label>
              Email
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                autoComplete="email"
              />
            </label>
            <label>
              Password {mode === "register" && <span className="muted">(minimum 8 characters)</span>}
              <input
                type="password"
                required
                minLength={8}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "register" ? "new-password" : "current-password"}
              />
            </label>
            {mode === "register" && (
              <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12, lineHeight: 1.45 }}>
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  style={{ width: 16, height: 16, marginTop: 2, flexShrink: 0 }}
                />
                <span>
                  I consent to storing my email and name on this server solely to save my AsItWas audit library (no third-party sharing; test demo storage).
                </span>
              </label>
            )}
            <div>
              <button type="submit" className="primary" disabled={authBusy || (mode === "register" && !consent)}>
                {authBusy ? "Please wait…" : mode === "register" ? "Create account" : "Sign in"}
              </button>
            </div>
          </form>
        </section>
      ) : (
        <>
          {/* Logged-in account header */}
          <section className="card">
            <div className="row" style={{ marginTop: 0 }}>
              <div>
                <h2 style={{ marginBottom: 4 }}>{user.name}</h2>
                <p className="muted">
                  <code>{user.email}</code> · <strong>{user.saved_count}</strong> saved{" "}
                  {user.saved_count === 1 ? "report" : "reports"}
                </p>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Link href="/demo" className="primary">
                  New audit on /demo
                </Link>
                <button type="button" className="ghost" onClick={logout}>
                  Sign out
                </button>
              </div>
            </div>
          </section>

          {/* Search, status filter & claim existing audit_id */}
          <section className="card">
            <div className="acct-bar">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search saved reports by domain, URL, audit ID, or clause topic…"
                aria-label="Search saved reports"
              />
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {(["all", "sealed", "paid", "preview"] as StatusFilter[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`chip ${statusFilter === st ? "on" : ""}`}
                    onClick={() => setStatusFilter(st)}
                  >
                    {st === "all" ? "All" : st.charAt(0).toUpperCase() + st.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <form className="acct-bar" style={{ marginTop: 12 }} onSubmit={claimExistingAudit}>
              <input
                type="text"
                value={claimId}
                onChange={(e) => setClaimId(e.target.value)}
                placeholder="Already ran an audit before signing in? Paste audit_id (e.g. aud_...) to save it"
                aria-label="Import existing audit ID"
              />
              <button type="submit" className="ghost" disabled={claimBusy || !claimId.trim()}>
                {claimBusy ? "Saving…" : "Save existing ID"}
              </button>
            </form>
          </section>

          {/* Saved reports list */}
          {loadingReports && !loadedOnce ? (
            <div className="card">Loading your saved reports…</div>
          ) : reports.length === 0 ? (
            <div className="card">
              No saved reports yet for this filter. <Link href="/demo">Run your first audit on /demo →</Link>
            </div>
          ) : (
            <section className="acct-grid">
              {reports.map((r) => {
                const isExpanded = expandedId === r.audit_id;
                const clausesToShow = r.bundle?.clauses ?? r.preview;
                return (
                  <article key={r.audit_id} className="acct-card">
                    <div className="row" style={{ marginTop: 0 }}>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                        <span
                          className={`badge ${
                            r.status === "sealed"
                              ? "acct-pill-sealed"
                              : r.status === "preview"
                                ? "acct-pill-preview"
                                : ""
                          }`}
                        >
                          {r.status}
                        </span>
                        {r.domain && <span className="badge">{r.domain}</span>}
                        {r.critical_count > 0 && <span className="badge sev-critical">{r.critical_count} critical</span>}
                        {r.major_count > 0 && <span className="badge sev-major">{r.major_count} major</span>}
                      </div>
                      <span className="muted">
                        Saved {fmtDate(r.added_at)} · <code>{r.audit_id}</code>
                      </span>
                    </div>

                    <div>
                      <strong style={{ overflowWrap: "anywhere" }}>{r.url ?? r.audit_id}</strong>
                      <p className="muted" style={{ margin: "4px 0 0" }}>
                        As of {r.as_of ? fmtDate(r.as_of) : "—"} vs {r.acquired_at ? fmtDate(r.acquired_at) : "today"} ·{" "}
                        {r.clauses_total} clause{r.clauses_total === 1 ? "" : "s"}
                        {r.sha256 ? (
                          <>
                            {" "}
                            · SHA-256 <code>{r.sha256.slice(0, 14)}…</code>
                          </>
                        ) : null}
                      </p>
                    </div>

                    {!isExpanded && clausesToShow.length > 0 && (
                      <p className="muted" style={{ margin: 0 }}>
                        First clause: <strong>{clausesToShow[0]?.topic}</strong> — {clausesToShow[0]?.impact}
                      </p>
                    )}

                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                      {r.status === "sealed" && r.bundle ? (
                        <>
                          <button
                            type="button"
                            className="primary"
                            onClick={() => setExpandedId(isExpanded ? null : r.audit_id)}
                          >
                            {isExpanded ? "Hide dossier" : "Open full dossier"}
                          </button>
                          <button type="button" className="ghost" onClick={() => downloadBundle(r)}>
                            Download JSON
                          </button>
                          {r.instance_id && (
                            <Link
                              href={`/verify?instance_id=${encodeURIComponent(r.instance_id)}&audit_id=${encodeURIComponent(r.audit_id)}`}
                              className="ghost"
                            >
                              Verify seal
                            </Link>
                          )}
                        </>
                      ) : r.status === "paid" ? (
                        <Link href={`/demo?audit_id=${encodeURIComponent(r.audit_id)}&paid=1`} className="primary">
                          Seal &amp; unlock on /demo
                        </Link>
                      ) : (
                        <Link href="/demo" className="ghost">
                          Open /demo
                        </Link>
                      )}
                      <button type="button" className="ghost" onClick={() => void removeReport(r.audit_id)}>
                        Remove
                      </button>
                    </div>

                    {isExpanded && r.bundle && (
                      <div className="acct-drawer">
                        <Clauses
                          clauses={r.bundle.clauses}
                          beforeLabel={r.as_of ? fmtDate(r.as_of) : "Past"}
                          afterLabel={r.acquired_at ? fmtDate(r.acquired_at) : "Today"}
                        />
                      </div>
                    )}
                  </article>
                );
              })}
            </section>
          )}
        </>
      )}
    </div>
  );
}
