"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api, ApiError } from "../lib/api";

type Posture = Awaited<ReturnType<typeof api.posture>>;

// Shows the live state of the controls from GET /api/compliance/posture (#13).
// When the endpoint is not there yet it says so; it never shows invented values.
export default function ControlsDrawer() {
  const [open, setOpen] = useState(false);
  const [posture, setPosture] = useState<Posture | null>(null);
  const [error, setError] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      openRef.current?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let stop = false;
    const load = () =>
      api
        .posture()
        .then((p) => !stop && (setPosture(p), setError(null)))
        .catch((e) =>
          !stop &&
          setError(e instanceof ApiError && e.status === 404 ? "The live control check is not available on this server." : "Could not load the controls. Retrying every 5 seconds."),
        );
    load();
    const t = setInterval(load, 5000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [open]);

  const allOn = posture?.controls.every((c) => c.active) && posture.audit_log.chain_valid;

  return (
    <>
      <button
        ref={openRef}
        className={`controls-btn ${posture ? (allOn ? "ok" : "warn") : ""}`}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="controls-drawer"
      >
        Security controls
      </button>
      {open &&
        createPortal(
        <>
        <div className="scrim" onClick={() => setOpen(false)} />
        <aside id="controls-drawer" className="drawer" role="dialog" aria-label="Security controls">
          <div className="drawer-head">
            <h2>Security controls</h2>
            <button ref={closeRef} onClick={() => setOpen(false)} aria-label="Close">
              ×
            </button>
          </div>
          <p className="muted">SOC 2 and ISO 27001-aligned controls, checked live. Not a certification.</p>
          {error && <p className="error">{error}</p>}
          {posture && (
            <>
              <ul className="controls">
                {posture.controls.map((c) => (
                  <li key={c.id}>
                    <span className={`dot ${c.active ? "on" : "off"}`} />
                    <div>
                      <strong>{c.name}</strong>
                      <span className="muted">{c.mapping}</span>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="chain">
                <span className={`dot ${posture.audit_log.chain_valid ? "on" : "off"}`} />
                <span>
                  Tamper-evident audit log: {posture.audit_log.events} events, chain{" "}
                  {posture.audit_log.chain_valid ? "intact" : "BROKEN"} <code>{posture.audit_log.head_hash.slice(0, 16)}…</code>
                </span>
              </div>
            </>
          )}
        </aside>
        </>,
          document.body,
        )}
    </>
  );
}
