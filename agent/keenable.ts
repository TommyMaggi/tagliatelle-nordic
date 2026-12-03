// Keenable over HTTP: Time Machine (versions, fetch, search) and live fetch.
// Every call of one audit goes through one KeenableSession, which collects the chain of custody and the cost.
import { AgentError } from "./errors.ts";

const BASE = "https://api.keenable.ai";
// Terms of service can pass Keenable's default of 50,000 characters. A cut page would show false "removed" clauses.
const MAX_CHARS = 200_000;
const TIMEOUT_MS = 45_000;

export type Page = { text: string; title?: string; acquired_at?: string };

export class KeenableSession {
  id: string;
  requestIds: string[] = [];
  private nanoUsd = 0;

  constructor(id: string) {
    this.id = id;
  }

  get costUsd(): string {
    return (this.nanoUsd / 1e9).toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
  }

  private addCost(amountDecimal: unknown) {
    this.nanoUsd += Math.round(Number(amountDecimal ?? 0) * 1e9) || 0;
  }

  private async post(path: string, body: unknown, retry = true): Promise<any> {
    const key = process.env.KEENABLE_API_KEY;
    if (!key) throw new AgentError(500, "missing_keenable_key", "KEENABLE_API_KEY is not set");
    let res: Response;
    try {
      res = await fetch(BASE + path, {
        method: "POST",
        headers: { "X-API-Key": key, "Content-Type": "application/json", "X-Keenable-Session-Id": this.id },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      throw new AgentError(504, "keenable_unreachable", `Keenable did not answer: ${(e as Error).message}`);
    }
    const requestId = res.headers.get("x-request-id");
    if (retry && (res.status === 429 || res.status >= 500)) {
      const wait = Math.min(Number(res.headers.get("retry-after")) || 1, 10);
      await new Promise((r) => setTimeout(r, wait * 1000));
      return this.post(path, body, false);
    }
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new AgentError(
        res.status === 400 ? 400 : 502,
        data.code ?? "keenable_error",
        `Keenable ${path} answered ${res.status}: ${data.message ?? data.error ?? "unknown error"}`,
      );
    }
    if (requestId) this.requestIds.push(requestId);
    this.addCost(data.usage?.total?.amount_decimal);
    return data;
  }

  async versions(q: { url: string; from?: string; to?: string; collapse?: "week" | "month" }) {
    const data = await this.post("/v1/time-machine/versions", {
      url: q.url,
      ...(q.from && { from: q.from }),
      ...(q.to && { to: q.to }),
      collapse: q.collapse ?? "month",
      limit: 200,
    });
    return (data.versions as { acquired_at: string }[]).map((v) => ({ acquired_at: v.acquired_at }));
  }

  /** The page as Keenable captured it at `asOf` (pass an `acquired_at` from versions()). */
  async fetchPast(url: string, asOf: string): Promise<Page & { acquired_at: string }> {
    const data = await this.post("/v1/time-machine/fetch", {
      urls: [url],
      as_of: asOf,
      content: { max_chars: MAX_CHARS },
    });
    const page = data.results?.[0];
    if (page?.status !== "ok") {
      throw new AgentError(422, page?.status ?? "no_content", `No readable copy of this page at ${asOf}`);
    }
    return { ...readable(page, "past"), acquired_at: page.acquired_at };
  }

  async fetchLive(url: string): Promise<Page> {
    const data = await this.post("/v1/fetch", {
      urls: [url],
      content: { max_chars: MAX_CHARS },
      retrieval: { max_age_hours: 0 },
    });
    const page = data.results?.[0];
    if (!page || page.error) {
      throw new AgentError(422, page?.error?.code ?? "no_content", "The live page could not be read");
    }
    this.addCost(page.usage?.cost?.amount_decimal);
    // `stale` means the live read failed and Keenable returned an older copy: that is not "today".
    if (page.stale) throw new AgentError(422, "live_read_failed", "The live page could not be read right now");
    return readable(page, "live");
  }

  /** Pages of one domain that were already captured at `asOf`. */
  async searchPast(query: string, domain: string, asOf: string) {
    const data = await this.post("/v1/time-machine/search", {
      query,
      as_of: asOf,
      include_domains: [domain],
      max_results: 5,
      snippet_max_length: 180,
    });
    return (data.results as any[]).map((r) => ({
      title: String(r.title ?? r.url),
      url: String(r.url),
      ...(r.published_at && { published_at: String(r.published_at) }),
    }));
  }
}

function readable(page: any, which: string): Page {
  if (!page.content?.trim()) throw new AgentError(422, "no_content", `The ${which} page has no text`);
  if (page.truncated) throw new AgentError(422, "page_too_long", `The ${which} page is longer than ${MAX_CHARS} characters`);
  return { text: page.content, title: page.title };
}
