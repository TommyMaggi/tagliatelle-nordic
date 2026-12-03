import Link from "next/link";
import { notFound } from "next/navigation";
import { FlowAnim } from "../components/Icons";
import { HoodHead, NextList, UseCard, type Use } from "../components/Proof";
import { showUnderTheHood } from "../lib/flags";

export const metadata = { title: "How we use Keenable · AsItWas" };

const USES: Use[] = [
  {
    icon: "list",
    title: "Every saved copy, free",
    short: "The timeline on /demo is Keenable's list of dated copies. Never a copy newer than the date.",
    what: "We list the dated copies of the URL and pick the latest one on or before the date asked. A newer copy is refused with 422.",
    api: ["POST /v1/time-machine/versions"],
    code: [{ label: "agent/keenable.ts", path: "agent/keenable.ts" }],
    proof: "Notion pricing: 25 copies, the 19 May 2024 copy used for 1 June 2024.",
  },
  {
    icon: "compare",
    title: "The page then, and today",
    short: "Two dated reads from the same source. A broken read is refused, not compared.",
    what: "The text of the saved copy as Keenable captured it, and a fresh read of the live page with no cache. If either looks truncated, no dossier is built.",
    api: ["POST /v1/time-machine/fetch", "POST /v1/fetch · max_age_hours: 0"],
    code: [{ label: "agent/index.ts", path: "agent/index.ts" }],
    proof: "422 page_text_incomplete instead of a dossier built on half a page.",
  },
  {
    icon: "route",
    title: "Pages that moved or were renamed",
    short: "No copy on that date? We suggest the old address. You choose.",
    what: "Time Machine search on the same site finds the page under its older address (zoom.us/terms was explore.zoom.us/en/terms, row-terms-of-use was /terms). Only the same kind of page, and never picked automatically.",
    api: ["POST /v1/time-machine/search"],
    code: [{ label: "agent/older.ts", path: "agent/older.ts" }],
    proof: "About 2 s on the live demo; a wrong page would be false evidence, so a person confirms.",
  },
  {
    icon: "trace",
    title: "Traceable, with real cost",
    short: "Every read's request id is sealed in the dossier. About $0.012 per dossier.",
    what: "All calls of one dossier share a session id; each request id and Keenable's own usage figure are stored in the dossier and sealed inside its SHA-256.",
    api: ["X-Keenable-Session-Id", "usage.total.amount_decimal"],
    code: [{ label: "shared/types.ts", path: "shared/types.ts" }],
    proof: "About $0.012 per dossier, against a $29 price.",
  },
];

const NEXT = [
  { title: "Watch a page", line: "poll its copies and open a dossier when the terms change." },
  { title: "Monitors", line: "get pushed news about a company's terms instead of polling." },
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
        lede="No dated copy, no case. Every dossier is built on Keenable reads, each one traceable."
      />
      <FlowAnim
        label="Where Keenable sits in one dossier"
        steps={[
          { icon: "list", label: "List copies" },
          { icon: "clock", label: "Read that day" },
          { icon: "globe", label: "Read today" },
          { icon: "compare", label: "Compare" },
          { icon: "seal", label: "Seal" },
        ]}
      />
      <section className="use-grid">
        {USES.map((u) => (
          <UseCard key={u.title} u={u} />
        ))}
      </section>
      <NextList title="Next with Keenable" items={NEXT} />
      <p className="muted">
        See it run: <Link href="/demo">live demo</Link> · <Link href="/creem">how we use CREEM</Link>
      </p>
    </div>
  );
}
