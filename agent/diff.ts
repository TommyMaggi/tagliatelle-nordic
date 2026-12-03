// Deterministic half of the diff: find the passages that changed, and check every quote the model returns.
import type { Clause } from "../shared/types.ts";

/** Words, numbers and prices only, so markdown and punctuation differences do not count as changes. */
export function normalize(text: string): string {
  const words = text
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\(?opens in (a )?new (window|tab)\)?/gi, " ")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/(\d)[.,](?=\d)/g, "$1_")
    .replace(/[^\p{L}\p{N}_$€£¢%]+/gu, " ")
    .trim();
  return ` ${words} `;
}

export function contains(normalizedText: string, quote: string): boolean {
  const q = normalize(quote);
  return q.trim() !== "" && normalizedText.includes(q);
}

/**
 * True when a page was read incompletely. Some reads lose bold words, which can flip a sentence ("is **never**
 * reviewed" became "is reviewed"); defined terms then show up as empty quotes. Others return only a small part.
 */
export function looksDamaged(text: string, pastText = ""): boolean {
  return (text.match(/“\s*”/g) ?? []).length > 2 || text.length < pastText.length * 0.2;
}

function passages(text: string): string[] {
  return text
    .split(/\n+/)
    .flatMap((line) => line.split(/(?<=[.!?;])\s+(?=[\p{Lu}\p{N}"“(])/u))
    .map((s) => s.trim())
    .filter((s) => normalize(s).trim() !== "");
}

const wordSet = (p: string) => new Set(normalize(p).trim().split(" "));

/** Indexes of the passages of `to` that look like an edited version of a changed passage of `from`. */
function counterparts(from: string[], changed: boolean[], to: string[]): Set<number> {
  const toSets = to.map(wordSet);
  const found = new Set<number>();
  from.forEach((p, i) => {
    const words = wordSet(p);
    if (!changed[i] || words.size < 4) return;
    let best = -1;
    let score = 0.5;
    toSets.forEach((other, j) => {
      const shared = [...words].filter((w) => other.has(w)).length;
      const dice = (2 * shared) / (words.size + other.size);
      if (dice > score) [best, score] = [j, dice];
    });
    if (best >= 0) found.add(best);
  });
  return found;
}

/**
 * What the model reads: for each version, the passages missing from the other one and their edited counterparts,
 * marked "* ", with one line of context on each side. Both are empty when nothing changed.
 */
export function comparePassages(past: string, live: string): { past: string; live: string } {
  const a = passages(past);
  const b = passages(live);
  const [normPast, normLive] = [normalize(past), normalize(live)];
  const aChanged = a.map((p) => !contains(normLive, p));
  const bChanged = b.map((p) => !contains(normPast, p));
  const aPairs = counterparts(b, bChanged, a);
  const bPairs = counterparts(a, aChanged, b);
  const render = (list: string[], changed: boolean[], pairs: Set<number>) => {
    const on = list.map((_, i) => changed[i] || pairs.has(i));
    return list.flatMap((p, i) => (on[i] ? [`* ${p}`] : on[i - 1] || on[i + 1] ? [`  ${p}`] : [])).join("\n");
  };
  return { past: render(a, aChanged, aPairs), live: render(b, bChanged, bPairs) };
}

/** True when the text holds most of the quote's three-word sequences: reworded or reformatted, but not gone. */
function mostlyThere(normalizedText: string, quote: string): boolean {
  const w = normalize(quote).trim().split(" ");
  if (w.length < 3) return contains(normalizedText, quote);
  const runs = w.slice(2).map((_, i) => ` ${w.slice(i, i + 3).join(" ")} `);
  return runs.filter((r) => normalizedText.includes(r)).length / runs.length >= 0.7;
}

const RANK = { critical: 0, major: 1, minor: 2 };
export type RawClause = Omit<Clause, "change">;

/** Keeps only clauses whose quotes are really in the two texts, and works out `change` from the quotes. */
export function checkClauses(raw: RawClause[], past: string, live: string): { clauses: Clause[]; rejected: number } {
  const p = normalize(past);
  const l = normalize(live);
  const clauses: Clause[] = [];
  for (const c of raw) {
    const before = c.before?.trim() || null;
    const after = c.after?.trim() || null;
    if (!before && !after) continue;
    if (before && !contains(p, before)) continue;
    if (after && !contains(l, after)) continue;
    // A "removed" quote still on the page, or an "added" one that was already there, is not a change.
    if (!after && mostlyThere(l, before!)) continue;
    if (!before && mostlyThere(p, after!)) continue;
    if (before && after && normalize(before) === normalize(after)) continue;
    clauses.push({
      topic: c.topic,
      before,
      after,
      change: !before ? "added" : !after ? "removed" : "changed",
      severity: c.severity,
      impact: c.impact,
    });
  }
  clauses.sort((a, b) => RANK[a.severity] - RANK[b.severity]);
  return { clauses, rejected: raw.length - clauses.length };
}
