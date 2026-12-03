import type { Clause } from "../lib/api";

// Display only: the sealed dossier keeps the exact text.
const clean = (t: string) => t.replace(/\s*\(opens in a new (window|tab)\)/gi, "").trim();

const changeLabel: Record<Clause["change"], string> = {
  added: "Added",
  removed: "Removed",
  changed: "Changed",
  unchanged: "Unchanged",
};

export default function Clauses({ clauses, beforeLabel, afterLabel }: {
  clauses: Clause[];
  beforeLabel: string;
  afterLabel: string;
}) {
  return (
    <div className="clauses">
      <div className="clause-head">
        <span />
        <span>{beforeLabel}</span>
        <span>{afterLabel}</span>
      </div>
      {clauses.map((c, i) => (
        <article key={i} className={`clause sev-${c.severity}`}>
          <div className="clause-meta">
            <span className={`badge sev-${c.severity}`}>{c.severity}</span>
            <span className={`badge change-${c.change}`}>{changeLabel[c.change]}</span>
            <h3>{c.topic}</h3>
            <p className="impact">{c.impact}</p>
          </div>
          <blockquote className={c.before ? "" : "empty"}>{c.before ? clean(c.before) : "Not in the page on that date."}</blockquote>
          <blockquote className={c.after ? "" : "empty"}>{c.after ? clean(c.after) : "Not in the page today."}</blockquote>
        </article>
      ))}
    </div>
  );
}
