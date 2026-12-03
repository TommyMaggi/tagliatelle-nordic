import { payments } from "../../_wiring.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// GET /api/payments/status?audit_id=... -> {paid, plan, license_key?, sealed?} (the UI polls it after checkout).
export const GET = payments("status");
