// Pages move: https://openai.com/it-IT/ did not exist in 2024, when the page lived at https://openai.com/.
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
function topicWords(url: string): string[] {
  const last = new URL(withoutLocale(url) ?? url).pathname.split("/").filter(Boolean).at(-1) ?? "";
  return last.replace(/\.\w+$/, "").toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && w !== "the");
}

export async function olderAddresses(keenable: KeenableSession, url: string, to: string): Promise<OlderAddress[]> {
  const candidates = new Set<string>();
  const plain = withoutLocale(url);
  if (plain) candidates.add(plain);

  const words = topicWords(url);
  if (words.length) {
    const domain = new URL(url).hostname.replace(/^www\./, "");
    const found = await keenable.searchPast(`${domain} ${words.join(" ")}`, domain, to).catch(() => []);
    for (const f of found) if (words.every((w) => f.url.toLowerCase().includes(w))) candidates.add(f.url);
  }

  const same = (a: string) => a.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  const checked = await Promise.all(
    [...candidates]
      .filter((c) => same(c) !== same(url))
      .slice(0, 5)
      .map(async (c) => {
        const newest = (await keenable.versions({ url: c, to }).catch(() => []))[0];
        return newest ? [{ url: c, acquired_at: newest.acquired_at }] : [];
      }),
  );
  return checked.flat().slice(0, 3);
}
