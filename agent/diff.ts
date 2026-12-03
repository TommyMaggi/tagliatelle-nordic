// Deterministic half of the diff: find the passages that changed, and check every quote the model returns.
import type { Clause } from "../shared/types.ts";

/** Words, numbers and prices only, so markdown and punctuation differences do not count as changes. */
export function normalize(text: string): string {
  const words = text
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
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

function passages(text: string): string[] {
  return text
    .split(/\n+/)
    .flatMap((line) => line.split(/(?<=[.!?;])\s+(?=[\p{Lu}\p{N}"“(])/u))
    .map((s) => s.trim())
    .filter((s) => normalize(s).trim() !== "");
}

/** Passages of `text` missing from `other`, marked "* ", each with the passage before it as context. */
export function changedPassages(text: string, other: string): string {
  const all = passages(text);
  const o = normalize(other);
  const changed = all.map((p) => !contains(o, p));
  return all
    .flatMap((p, i) => (changed[i] ? [`* ${p}`] : changed[i + 1] ? [`  ${p}`] : []))
    .join("\n");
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
    if (!after && contains(l, before!)) continue;
    if (!before && contains(p, after!)) continue;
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
