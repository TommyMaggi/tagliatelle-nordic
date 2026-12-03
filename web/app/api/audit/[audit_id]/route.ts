import { getAudit } from "../../_wiring.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ audit_id: string }> }) {
  const { audit_id } = await ctx.params;
  return getAudit(audit_id);
}
