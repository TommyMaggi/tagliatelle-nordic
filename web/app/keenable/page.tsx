import Link from "next/link";
import { notFound } from "next/navigation";
import { HoodHead, UseCard, type Use } from "../components/Proof";
import { showUnderTheHood } from "../lib/flags";

export const metadata = { title: "How we use Keenable · AsItWas" };

const USES: Use[] = [
  {
    title: "List every saved copy, free",
    what: "The timeline on /demo is Keenable's list of dated copies of the URL. We never pick a copy newer than the date asked: the agent refuses it with 422.",
    api: ["POST /v1/time-machine/versions"],
    code: [{ label: "agent/keenable.ts", path: "agent/keenable.ts" }, { label: "agent/index.ts", path: "agent/index.ts" }],
    proof: "Notion pricing: 25 copies; the 19 May 2024 copy is used for 1 June 2024. OpenAI terms: 12 copies (buyer-agent log).",
  },
  {
    title: "Read the page as it was",
    what: "The text of the chosen copy, exactly as Keenable captured it on that date. A damaged or truncated read is refused instead of compared.",
    api: ["POST /v1/time-machine/fetch", "as_of"],
    code: [{ label: "agent/keenable.ts", path: "agent/keenable.ts" }],
    proof: "Error page_text_incomplete (422) when the saved text looks broken, so no dossier is built on half a page.",
  },
  {
    title: "Read the page as it is today",
    what: "A fresh read of the live page with no cache, so both sides of the comparison are dated reads from the same provider.",
    api: ["POST /v1/fetch", "max_age_hours: 0"],
    code: [{ label: "agent/keenable.ts", path: "agent/keenable.ts" }],
    proof: "Every dossier stores both texts, so the quotes can be checked against them word for word.",
  },
  {
    title: "Context from before the date",
    what: "A search limited to the same site and to pages captured before the copy's date, for announcements that explain the change.",
    api: ["POST /v1/time-machine/search", "POST /v1/search"],
    code: [{ label: "agent/index.ts", path: "agent/index.ts" }],
    proof: "Stored in the dossier's context field; if search is off, the dossier is still made without it.",
  },
  {
    title: "One session, every request id",
    what: "All Keenable calls of one dossier share a session id, and each response's request id is written into the dossier, so anyone can trace which reads it is built on.",
    api: ["X-Keenable-Session-Id", "X-Request-Id"],
    code: [{ label: "shared/types.ts", path: "shared/types.ts" }],
    proof: "Fields keenable_session_id and keenable_request_ids, sealed inside the SHA-256 with the rest of the dossier.",
  },
  {
    title: "Real cost per dossier",
    what: "We add up Keenable's own usage figure from every response and keep it in the dossier, so the price is defended with measured cost.",
    api: ["usage.total.amount_decimal"],
    code: [{ label: "agent/keenable.ts", path: "agent/keenable.ts" }],
    proof: "About $0.012 per dossier on the demo pages, against a $29 price.",
  },
];

const PROPOSALS: Use[] = [
  {
    title: "Watch a page, seal on change",
    what: "Poll the versions list of a client's watched pages and open a dossier automatically when a new copy differs.",
    api: ["POST /v1/time-machine/versions"],
    code: [],
    proof: "The natural subscription product for litigation teams; listing copies is free.",
    tag: "proposal",
  },
  {
    title: "Pages that moved",
    what: "When a URL has no copy on the date, suggest the older address on the same site from Time Machine search, and let the person choose. Never compared automatically.",
    api: ["POST /v1/time-machine/search"],
    code: [],
    proof: "Picking the wrong page silently would be false evidence, so a human always confirms.",
    tag: "proposal",
  },
];

export default function KeenablePage() {
  if (!showUnderTheHood()) notFound();
  return (
    <div className="page hood">
      <HoodHead
        kicker="Under the hood · Keenable"
        title={
          <>
            Keenable is <em>where the evidence comes from.</em>
          </>
        }
        lede="Without a dated copy there is no case. Every dossier is built on Keenable reads, and every read is traceable by session and request id."
      />
      <div className="hood-flow" aria-label="Where Keenable sits in one dossier">
        <span className="on">List copies (free)</span>
        <i>→</i>
        <span className="on">Read the copy on the date</span>
        <i>→</i>
        <span className="on">Read today, no cache</span>
        <i>→</i>
        <span>Compare, quotes checked</span>
        <i>→</i>
        <span>Seal</span>
      </div>
      <section className="use-grid">
        {USES.map((u) => (
          <UseCard key={u.title} u={u} />
        ))}
      </section>
      <h2 className="section-title">What we would build next with Keenable</h2>
      <section className="use-grid">
        {PROPOSALS.map((u) => (
          <UseCard key={u.title} u={u} />
        ))}
      </section>
      <p className="muted">
        See it run: <Link href="/demo">live demo</Link> · <Link href="/creem">how we use CREEM</Link>
      </p>
    </div>
  );
}
