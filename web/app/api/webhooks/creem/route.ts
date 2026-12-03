import { payments } from "../../_wiring.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// The handler reads the raw body itself to check creem-signature before parsing.
export const POST = payments("webhook");
