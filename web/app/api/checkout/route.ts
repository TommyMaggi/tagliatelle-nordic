import { payments } from "../_wiring.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const POST = payments("checkout");
