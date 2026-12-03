import { getProgress } from "../../../../../agent/progress.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/audit/progress {url, acquired_at} -> {done: Step[]}. Read-only polling while /api/audit runs: not logged.
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { url?: unknown; acquired_at?: unknown };
  return Response.json({ done: getProgress(String(b.url ?? ""), String(b.acquired_at ?? "")) });
}
