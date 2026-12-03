import Link from "next/link";
import { showUnderTheHood } from "./lib/flags";

// Landing page for paralegal and litigation-support teams.
// Every claim here must match what the demo at /demo actually does.

const FLOW = [
  {
    n: "01",
    who: "Keenable Time Machine",
    title: "Find the page as it was",
    body: "List every saved copy of the URL, then read the one closest to the date that matters, e.g. the day your client signed.",
    proof: "Request ids kept in the dossier",
  },
  {
    n: "02",
    who: "Keenable",
    title: "Read it as it is today",
    body: "A fresh read of the live page, never from cache, so the comparison is between two dated sources, not a screenshot.",
    proof: "Fresh read, not cached",
  },
  {
    n: "03",
    who: "AI comparison",
    title: "Find the clauses that changed",
    body: "Only clauses that matter: refunds, liability, arbitration, data use, price. Every quote is checked word for word against both texts.",
    proof: "A quote that is not in the source is dropped",
  },
  {
    n: "04",
    who: "CREEM",
    title: "Seal the dossier",
    body: "The dossier's SHA-256 fingerprint is written into the activation of a CREEM license key. The seal is made as soon as payment is confirmed.",
    proof: "Timestamp held by CREEM, not by us",
  },
  {
    n: "05",
    who: "Anyone",
    title: "Verify it, no account needed",
    body: "Opposing counsel, a judge's clerk or an auditor scans the QR. Change one word of the dossier and the check turns red.",
    proof: "Public /verify page",
  },
];

const WHEN = [
  ["Contract dispute", "The counterparty says their terms always allowed it. The archived page says otherwise."],
  ["Refund or chargeback claim", "The refund policy on checkout day was 30 days. Today it says 14."],
  ["Regulatory complaint", "A consumer authority wants the wording a company showed users on a given date."],
  ["Due diligence", "What did the target promise its customers about data use before the deal?"],
];

const CREEM = [
  ["License key = the seal", "Each dossier activates a license key. The activation carries the dossier's fingerprint, so CREEM, a third party, holds the record of what was sealed and when."],
  ["Activations = the pack", "The $99 pack is one key with 5 activations. Each seal spends one. No ledger of our own to trust."],
  ["Agents can buy on their own", "A buyer agent seals dossiers from the pack with no human in the loop. When the pack is spent it gets HTTP 402 and a checkout link, and a person tops it up."],
  ["Signed webhook", "Payment confirmation arrives HMAC-signed. An unsigned call is refused with 401."],
  ["Merchant of Record", "CREEM handles VAT, invoices, refunds and chargebacks for every sale, so a four-person startup can sell this in the EU on day one."],
];

export default function Landing() {
  const hood = showUnderTheHood();
  return (
    <div className="page landing">
      <section className="land-top">
      <div className="hero land-hero">
        <p className="eyebrow">For paralegal and litigation-support teams</p>
        <h1>
          They changed the terms.
          <br />
          <em>Prove what they said</em> the day you signed.
        </h1>
        <p className="lede">
          AsItWas pulls a dated copy of a web page from Keenable&apos;s archive, compares it with today&apos;s page clause by
          clause, and seals the result with a CREEM license key so anyone can check the dossier was not edited after sealing.
          About a minute, not an afternoon.
        </p>
        <div className="buy">
          <Link className="primary" href="/demo">
            Try the live demo
          </Link>
          <Link className="ghost" href="/verify">
            Verify a seal
          </Link>
        </div>
      </div>

      {/* A specimen of what the demo produces, with the real clause from the Notion case (docs/VERIFIED_DEMO_CASES.md). */}
      <figure className="specimen" aria-label="Example dossier from the live demo">
        <div className="spec-head">
          <span>notion.so/pricing</span>
          <span>Clause 1 · critical</span>
        </div>
        <div className="spec-row before">
          <span className="spec-date">Saved copy · 19 May 2024</span>
          <p>&ldquo;If you removed members, your account <mark>will be credited</mark> in the same way.&rdquo;</p>
        </div>
        <div className="spec-row after">
          <span className="spec-date">Live page · today</span>
          <p>&ldquo;If you removed members, you <mark>will not receive credit</mark> but instead will still have use of that seat…&rdquo;</p>
        </div>
        <div className="spec-foot">
          <span className="spec-check">✓ Both quotes found word for word</span>
          <span className="spec-stamp" aria-hidden="true">
            Sealed
            <small>CREEM license key</small>
          </span>
        </div>
        <figcaption>From the live demo. Archive by Keenable, seal by CREEM.</figcaption>
      </figure>
      </section>

      <section className="card">
        <h2>Today, without it</h2>
        <div className="vs">
          <div>
            <p className="label">The usual way</p>
            <ul>
              <li>Screenshots nobody can verify: the other side calls them edited.</li>
              <li>An archive link with no comparison: someone reads two long pages side by side.</li>
              <li>Hours of billable time for one clause.</li>
            </ul>
          </div>
          <div>
            <p className="label">With AsItWas</p>
            <ul>
              <li>A dated copy from a named archive, with request ids.</li>
              <li>Only the clauses that changed, each quote checked against the source.</li>
              <li>A seal anyone can verify in seconds, by link or QR.</li>
            </ul>
          </div>
        </div>
      </section>

      <section>
        <h2 className="section-title">What happens, step by step</h2>
        <ol className="flow" aria-label="How a dossier is made">
          {FLOW.map((s) => (
            <li key={s.n} className={`flow-step who-${s.who === "CREEM" ? "creem" : s.who.startsWith("Keenable") ? "keenable" : "other"}`}>
              <span className="flow-n">{s.n}</span>
              <span className="flow-who">{s.who}</span>
              <strong>{s.title}</strong>
              <p>{s.body}</p>
              <span className="flow-proof">{s.proof}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="card">
        <h2>When you need it</h2>
        <div className="when">
          {WHEN.map(([t, d]) => (
            <div key={t}>
              <strong>{t}</strong>
              <p>{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card limits">
        <h2>What the seal proves, and what it does not</h2>
        <ul>
          <li>
            <strong>It proves</strong> the dossier has not changed since it was sealed, and when it was sealed, on a
            record kept by CREEM.
          </li>
          <li>
            <strong>It does not prove</strong> the archived page is authentic: that rests on Keenable&apos;s capture,
            which the dossier names with its request ids.
          </li>
          <li>
            It is ordinary electronic evidence, weighed like any other. A qualified timestamp (eIDAS, RFC 3161) is on
            our roadmap. This is not legal advice.
          </li>
        </ul>
      </section>

      <section className="card">
        <h2>What CREEM does here, beyond taking the payment</h2>
        <div className="creem-grid">
          {CREEM.map(([t, d]) => (
            <div key={t}>
              <strong>{t}</strong>
              <p>{d}</p>
            </div>
          ))}
        </div>
        {hood && (
          <p className="muted">
            Every use with its API call, code and proof: <Link href="/creem">how we use CREEM</Link> ·{" "}
            <Link href="/keenable">how we use Keenable</Link>
          </p>
        )}
      </section>

      <section id="pricing" className="pricing">
        <h2 className="section-title">Pricing</h2>
        <div className="price-cards">
          <article className="price-card">
            <p className="label">Single dossier</p>
            <p className="price">
              $29<span>/ dossier</span>
            </p>
            <p className="price-sub">One page, one past date, compared with today and sealed.</p>
            <Link className="ghost" href="/demo">
              Start with one
            </Link>
          </article>
          <article className="price-card best">
            <span className="price-flag">Save 32%</span>
            <p className="label">Pack of 5</p>
            <p className="price">
              $99<span>/ 5 dossiers</span>
            </p>
            <p className="price-sub">$19.80 per dossier. One license key with 5 seals, for your team or an agent.</p>
            <Link className="primary" href="/demo">
              Get the pack
            </Link>
          </article>
        </div>
        <table className="price-table">
          <thead>
            <tr>
              <th scope="col">Compare</th>
              <th scope="col">Single</th>
              <th scope="col">Pack of 5</th>
            </tr>
          </thead>
          <tbody>
            <tr><th scope="row">Sealed dossiers</th><td>1</td><td>5</td></tr>
            <tr><th scope="row">Price per dossier</th><td>$29</td><td>$19.80</td></tr>
            <tr><th scope="row">Free preview before paying</th><td>✓</td><td>✓</td></tr>
            <tr><th scope="row">Clause diff, quotes checked word for word</th><td>✓</td><td>✓</td></tr>
            <tr><th scope="row">CREEM seal, public verify and QR</th><td>✓</td><td>✓</td></tr>
            <tr><th scope="row">Usable by an AI agent through the API</th><td>—</td><td>✓ (402 when spent)</td></tr>
            <tr><th scope="row">Seals left, counted by CREEM</th><td>—</td><td>✓</td></tr>
          </tbody>
        </table>
        <p className="muted">Prices before VAT. CREEM, the seller of record, adds VAT where due and issues the invoice. Test mode in this demo.</p>
      </section>

      <section className="cta">
        <h2>See it on a real page</h2>
        <p className="lede">Notion&apos;s pricing page, as it was in 2024, against today. One click.</p>
        <Link className="primary" href="/demo">
          Open the live demo
        </Link>
      </section>
    </div>
  );
}
