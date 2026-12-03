import { REPO } from "../lib/flags";
import { Icon, type IconName } from "./Icons";

// Building blocks for the "Under the hood" pages: each use of a sponsor is a card with the API it calls,
// where the code is, and the evidence that it ran.

export type Use = {
  title: string;
  what: string;
  short?: string; // one plain line; when set, the card shows it and folds the rest
  api: string[];
  code: { label: string; path: string }[];
  proof: string;
  tag?: "demo" | "built" | "proposal";
  icon?: IconName;
};

/** Ideas not built yet: one line each, no card. */
export function NextList({ title, items }: { title: string; items: { title: string; line: string }[] }) {
  return (
    <section className="next-list">
      <h2 className="section-title">{title}</h2>
      <ul>
        {items.map((n) => (
          <li key={n.title}>
            <strong>{n.title}</strong> <span>{n.line}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const TAG = { demo: "In the live demo", built: "Built, outside the demo path", proposal: "Proposal, not built" };

export function UseCard({ u }: { u: Use }) {
  const more = (
    <>
      <p>{u.what}</p>
      {u.api.length > 0 && (
        <div className="use-api">
          {u.api.map((a) => (
            <code key={a}>{a}</code>
          ))}
        </div>
      )}
      <dl className="use-meta">
        {u.code.length > 0 && (
          <>
            <dt>Code</dt>
            <dd>
              {u.code.map((c, i) => (
                <span key={c.path}>
                  {i > 0 && " · "}
                  <a href={`${REPO}/${c.path}`} target="_blank" rel="noreferrer">
                    {c.label}
                  </a>
                </span>
              ))}
            </dd>
          </>
        )}
        <dt>{u.tag === "proposal" ? "Why" : "Evidence"}</dt>
        <dd>{u.proof}</dd>
      </dl>
    </>
  );
  return (
    <article className={`use-card tag-${u.tag ?? "demo"}`}>
      <div className="use-head">
        {u.icon && (
          <span className="use-icon">
            <Icon name={u.icon} />
          </span>
        )}
        <div>
          <span className="use-tag">{TAG[u.tag ?? "demo"]}</span>
          <h3>{u.title}</h3>
        </div>
      </div>
      {u.short ? (
        <>
          <p className="use-short">{u.short}</p>
          <details className="use-details">
            <summary>Details</summary>
            <div className="use-more">{more}</div>
          </details>
        </>
      ) : (
        more
      )}
    </article>
  );
}

export function HoodHead({ kicker, title, lede }: { kicker: string; title: React.ReactNode; lede: string }) {
  return (
    <section className="hero hood-hero">
      <p className="eyebrow">{kicker}</p>
      <h1>{title}</h1>
      <p className="lede">{lede}</p>
    </section>
  );
}
