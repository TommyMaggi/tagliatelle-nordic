import Link from "next/link";
import { posture } from "../api/_lib/posture";

// Public compliance page. The controls below are checked live on every request by the same code as
// GET /api/compliance/posture, never hardcoded. Wording rule: "aligned", self-assessed, never "certified".
export const dynamic = "force-dynamic";
export const metadata = { title: "Compliance · AsItWas" };

const WHY = [
  ["Evidence has to survive the other side", "A dossier that cannot show how it was made, and that it was not edited, is easy to challenge. Our process is written down and checkable."],
  ["Law firms check their vendors", "Security questionnaires ask where keys live, what is logged and who holds payment data. We answer each one below, with a live check."],
  ["Client confidentiality", "Paralegal teams cannot put client data in a tool that logs it. We work only on public web pages and log opaque ids, nothing else."],
];

const DATA = [
  ["What we read", "Public web pages only: a saved copy from Keenable and today's page. Private and local addresses are refused."],
  ["What we store", "The dossier (both page texts, the changed clauses, Keenable session and request ids) and the seal id."],
  ["What we never store", "Card data (CREEM, as Merchant of Record, takes the payment), passwords, or the full license key in our pages and links."],
  ["Who processes what", "Keenable: archive and live reads. CREEM: payment, VAT, license keys. The AI provider: the changed passages only, to find the clauses."],
];

export default async function CompliancePage() {
  const r = await posture();
  const on = r.controls.filter((c) => c.active).length;
  return (
    <div className="page hood">
      <section className="hero hood-hero">
        <p className="eyebrow">Compliance</p>
        <h1>
          How we know we handle evidence <em>properly</em>
        </h1>
        <p className="lede">
          We are a four-person startup, so we do not claim a certificate. We run SOC 2 and ISO 27001-aligned controls,
          self-assessed, and this page checks each one live instead of asking you to trust us.
        </p>
      </section>

      <section className="card">
        <div className="comp-head">
          <h2>Live controls on this server</h2>
          <span className={`pill ${on === r.controls.length ? "s-sealed" : "s-failed"}`}>
            {on}/{r.controls.length} active
          </span>
        </div>
        <ul className="controls-list">
          {r.controls.map((c) => (
            <li key={c.id} className={c.active ? "ok" : "off"}>
              <span className="mark" aria-hidden="true">{c.active ? "✓" : "!"}</span>
              <div>
                <strong>{c.name}</strong>
                <span className="muted">
                  {c.mapping} · {c.evidence}
                </span>
              </div>
            </li>
          ))}
        </ul>
        <p className="muted">
          Audit log: {r.audit_log.events} events, chain {r.audit_log.chain_valid ? "valid" : "broken"}, head{" "}
          <code>{r.audit_log.head_hash.slice(0, 16)}…</code> · checked {r.checked_at} · raw JSON at{" "}
          <a href="/api/compliance/posture">/api/compliance/posture</a>
        </p>
      </section>

      <section className="card">
        <h2>Why it matters to a legal team</h2>
        <div className="when">
          {WHY.map(([t, d]) => (
            <div key={t}>
              <strong>{t}</strong>
              <p>{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Data: what we touch and what we do not</h2>
        <dl className="receipt">
          {DATA.map(([t, d]) => (
            <div key={t} style={{ display: "contents" }}>
              <dt>{t}</dt>
              <dd>{d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="card limits">
        <h2>Where we stand, honestly</h2>
        <ul>
          <li>
            <strong>Not certified.</strong> Controls are aligned with SOC 2 and ISO 27001 and self-assessed. An external audit
            comes after customers, not before.
          </li>
          <li>
            <strong>GDPR.</strong> We process no personal data in the dossier itself. The buyer&apos;s email and payment stay
            with CREEM, the seller of record.
          </li>
          <li>
            <strong>Evidence value.</strong> A sealed dossier is ordinary electronic evidence: it shows it was not changed
            after sealing, not that the archived page is authentic. A qualified timestamp (eIDAS, RFC 3161) is on our
            roadmap.
          </li>
          <li>
            <strong>Test mode.</strong> This demo runs CREEM in test mode. No real card is charged. This is not legal advice.
          </li>
        </ul>
      </section>

      <p className="muted">
        <Link href="/verify">Verify a seal yourself</Link> · <Link href="/demo">Live demo</Link>
      </p>
    </div>
  );
}
