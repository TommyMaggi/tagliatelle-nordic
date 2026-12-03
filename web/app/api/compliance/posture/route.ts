import { posture } from "../../_lib/posture.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/compliance/posture -> {statement, controls: [{id, name, mapping, active, evidence}], audit_log: {events, head_hash, chain_valid}}
export async function GET() {
  return Response.json(await posture());
}
