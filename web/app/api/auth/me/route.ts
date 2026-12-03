import { authMe } from "../../_wiring.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = authMe;
