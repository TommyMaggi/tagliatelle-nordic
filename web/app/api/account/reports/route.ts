import { accountClaimReport, accountRemoveReport, accountReports } from "../../_wiring.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = accountReports;
export const POST = accountClaimReport;
export const DELETE = accountRemoveReport;
