// Fallback while Keenable Time Machine is not enabled for our organization: the Internet Archive.
// The list of captures comes from the Archive's public index; the pages themselves are read through Keenable.
import { AgentError } from "./errors.ts";

const toStamp = (iso: string) => new Date(iso).toISOString().replace(/\D/g, "").slice(0, 14);
const toIso = (s: string) =>
  `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T${s.slice(8, 10)}:${s.slice(10, 12)}:${s.slice(12, 14)}Z`;

export const archiveUrl = (url: string, acquiredAt: string) => `https://web.archive.org/web/${toStamp(acquiredAt)}/${url}`;

/** The capture time the Archive really served, read from the final URL. */
export function archiveCaptureTime(finalUrl: string): string | undefined {
  const stamp = finalUrl.match(/web\.archive\.org\/web\/(\d{14})/)?.[1];
  return stamp && toIso(stamp);
}

/** The Archive rewrites links to point at itself. Put the original ones back. */
export const restoreLinks = (text: string) => text.replace(/https?:\/\/web\.archive\.org\/web\/\d{4,14}[a-z_]*\//g, "");

export async function archiveVersions(q: { url: string; from?: string; to?: string; collapse?: "week" | "month" }) {
  const params = new URLSearchParams({
    url: q.url,
    output: "json",
    fl: "timestamp",
    filter: "statuscode:200",
    collapse: q.collapse === "week" ? "timestamp:8" : "timestamp:6",
    ...(q.from && { from: toStamp(q.from) }),
    ...(q.to && { to: toStamp(q.to) }),
  });
  let rows: string[][];
  try {
    const res = await fetch(`https://web.archive.org/cdx/search/cdx?${params}`, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`status ${res.status}`);
    rows = JSON.parse((await res.text()) || "[]");
  } catch (e) {
    throw new AgentError(502, "archive_unavailable", `The Internet Archive index did not answer: ${(e as Error).message}`);
  }
  const times = rows.slice(1).map(([stamp]) => toIso(stamp!)).reverse();
  if (q.collapse !== "week") return times.map((acquired_at) => ({ acquired_at }));
  // Newest capture of each 7-day period.
  const seen = new Set<number>();
  return times
    .filter((t) => {
      const week = Math.floor(Date.parse(t) / 604_800_000);
      return !seen.has(week) && seen.add(week);
    })
    .map((acquired_at) => ({ acquired_at }));
}
