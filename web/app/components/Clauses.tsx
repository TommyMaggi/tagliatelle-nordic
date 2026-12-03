import { Fragment } from "react";
import type { Clause } from "../lib/api";

// Display only: the sealed dossier keeps the exact text.
const clean = (t: string) => t.replace(/\s*\(opens in a new (window|tab)\)/gi, "").trim();
const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}$€£%]+/gu, "");

/** Words of `text` that are not in `other`, in order. Empty when the two sentences are too different to compare. */
function changedWords(text: string, other: string): Set<number> {
  const a = text.split(/\s+/).map(norm);
  const b = other.split(/\s+/).map(norm);
  // Longest common subsequence of words.
  const len = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      len[i]![j] = a[i] === b[j] ? len[i + 1]![j + 1]! + 1 : Math.max(len[i + 1]![j]!, len[i]![j + 1]!);
  if (len[0]![0]! < Math.min(a.length, b.length) * 0.6) return new Set();
  const changed = new Set<number>();
  for (let i = 0, j = 0; i < a.length; ) {
    if (j < b.length && a[i] === b[j]) (i++, j++);
    else if (j < b.length && len[i]![j + 1]! > len[i + 1]![j]!) j++;
    else changed.add(i++);
  }
  return changed;
}

/** A quote with the words that differ from the other version marked. */
export function Quote({ text, other, missing }: { text: string | null; other: string | null; missing: string }) {
  if (!text) return <>{missing}</>;
  const words = clean(text).split(/\s+/);
  const changed = other ? changedWords(clean(text), clean(other)) : new Set<number>();
  // Neighbouring changed words share one mark.
  const runs: { text: string; changed: boolean }[] = [];
  words.forEach((w, i) => {
    const last = runs.at(-1);
    if (last && last.changed === changed.has(i)) last.text += ` ${w}`;
    else runs.push({ text: w, changed: changed.has(i) });
  });
  return (
    <>
      {runs.map((r, i) => (
        <Fragment key={i}>
          {i > 0 && " "}
          {r.changed ? <mark>{r.text}</mark> : r.text}
        </Fragment>
      ))}
    </>
  );
}

export const NOT_THEN = "Not in the page on that date.";
export const NOT_NOW = "Not in the page today.";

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
      <p className="diff-legend muted">Highlights mark words that differ; colour is not good or bad.</p>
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
          <blockquote className={c.before ? "" : "empty"}>
            <Quote text={c.before} other={c.after} missing={NOT_THEN} />
          </blockquote>
          <blockquote className={c.after ? "" : "empty"}>
            <Quote text={c.after} other={c.before} missing={NOT_NOW} />
          </blockquote>
        </article>
      ))}
    </div>
  );
}
