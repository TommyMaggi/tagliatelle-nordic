// Pages move: https://openai.com/it-IT/ did not exist in 2024, when the page lived at https://openai.com/.
// Pages are renamed too: /consumer-terms may have been /terms-of-service, /pricing may have been /plans.
// When an address has no copy on or before the asked date, suggest the addresses that do. The visitor decides:
// picking the old page automatically could compare two different documents.
import type { Version } from "../shared/types.ts";
import type { KeenableSession } from "./keenable.ts";

export type OlderAddress = Version & { url: string };

/** The same address without a language or region prefix: /it-IT/terms becomes /terms. */
export function withoutLocale(url: string): string | undefined {
  const u = new URL(url);
  const path = u.pathname.replace(/^\/[a-z]{2}([-_][a-z]{2,4})?(?=\/|$)/i, "") || "/";
  if (path === u.pathname) return undefined;
  u.pathname = path;
  return u.href;
}

/** Words that say what the page is about, from its address: /policies/terms-of-use gives terms, use. */
export function topicWords(url: string): string[] {
  const last = new URL(withoutLocale(url) ?? url).pathname.split("/").filter(Boolean).at(-1) ?? "";
  return last.replace(/\.\w+$/, "").toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && w !== "the");
}

/**
 * Kinds of page and the address words that name them. Only these words say "the same kind of page":
 * use, user, consumer, service, legal or policy appear in many unrelated pages, so they never match alone.
 */
const KINDS: { words: string[]; query: string }[] = [
  { words: ["terms", "tos", "conditions", "agreement", "eula"], query: "terms of service terms and conditions user agreement" },
  { words: ["privacy", "gdpr"], query: "privacy policy privacy notice" },
  { words: ["pricing", "prices", "price", "plans", "plan"], query: "pricing plans" },
  { words: ["refund", "refunds", "cancellation", "returns"], query: "refund policy cancellation" },
  { words: ["aup", "acceptable", "usage"], query: "acceptable use policy usage policy" },
  { words: ["cookie", "cookies"], query: "cookie policy" },
];

const kindsOf = (words: Iterable<string>) => {
  const all = [...words];
  return KINDS.filter((k) => all.some((w) => k.words.includes(w)));
};

const pathWords = (url: string) => new Set(new URL(url).pathname.toLowerCase().split(/[^a-z]+/).filter(Boolean));

/**
 * How likely `candidate` is the same document as `url` under another address, 0 for no.
 * 0 first if the candidate also names another kind of page: a privacy notice is not the terms.
 * 3: it holds every word of the old address (the rule before renames were handled).
 * 2: same kind of page and at least one shared word (consumer-terms and terms-of-service).
 * 1: same kind of page with other words (end-user-agreement and terms-and-conditions, pricing and plans).
 */
export function similarAddress(url: string, candidate: string): number {
  const want = topicWords(url);
  if (!want.length) return 0;
  const got = pathWords(candidate);
  const kinds = kindsOf(want);
  const candidateKinds = kindsOf(got);
  if (candidateKinds.some((k) => !kinds.includes(k))) return 0;
  if (want.every((w) => got.has(w) || candidate.toLowerCase().includes(w))) return 3;
  if (!kinds.length || !candidateKinds.length) return 0;
  // A renamed page stays on the same site: forum.example.com/tos is the forum's terms, not the product's.
  const host = (u: string) => new URL(u).hostname.replace(/^www\./, "");
  if (host(url) !== host(candidate)) return 0;
  return want.some((w) => got.has(w)) ? 2 : 1;
}

/** Shared words, to rank addresses with the same score: row-terms-of-use is closer to terms-of-use than to terms. */
const sharedWords = (url: string, candidate: string) => {
  const got = pathWords(candidate);
  return topicWords(url).filter((w) => got.has(w)).length;
};

const MAX_CHECKS = 5;
const MAX_SUGGESTIONS = 3;
/** Each Keenable call gets this long; a slow one is skipped, so the suggestions never hold up the page. */
const CALL_MS = 2500;
const inTime = <T>(p: Promise<T>, fallback: T) =>
  Promise.race([p.catch(() => fallback), new Promise<T>((r) => setTimeout(() => r(fallback), CALL_MS).unref?.())]);

export async function olderAddresses(keenable: KeenableSession, url: string, to: string): Promise<OlderAddress[]> {
  const words = topicWords(url);
  const domain = new URL(url).hostname.replace(/^www\./, "");
  const plain = withoutLocale(url);
  const key = (a: string) => a.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "").toLowerCase();

  // Two searches in parallel: the address's own words, and the usual names of that kind of page.
  const queries = words.length
    ? [`${domain} ${words.join(" ")}`, ...kindsOf(words).slice(0, 1).map((k) => `${domain} ${k.query}`)]
    : [];
  const found = (await Promise.all(queries.map((q) => inTime(keenable.searchPast(q, domain, to), [])))).flat();

  const best = new Map<string, { url: string; score: number }>();
  const offer = (c: string, score: number) => {
    const k = key(c);
    if (score > 0 && k !== key(url) && score > (best.get(k)?.score ?? 0)) best.set(k, { url: c, score });
  };
  if (plain) offer(plain, 40);
  for (const f of found) offer(f.url, similarAddress(url, f.url) && similarAddress(url, f.url) * 10 + sharedWords(url, f.url));

  const candidates = [...best.values()].sort((a, b) => b.score - a.score).slice(0, MAX_CHECKS);
  const checked = await Promise.all(
    candidates.map(async ({ url: c }) => {
      const newest = (await inTime(keenable.versions({ url: c, to }), []))[0];
      return newest ? [{ url: c, acquired_at: newest.acquired_at }] : [];
    }),
  );
  return checked.flat().slice(0, MAX_SUGGESTIONS);
}
