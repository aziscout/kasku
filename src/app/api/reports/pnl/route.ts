import { NextRequest, NextResponse } from "next/server";
import { getProfitLossReport } from "@/lib/repo";
import { handleApiError } from "@/lib/api-response";
import type { ReportPeriod } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const period = (sp.get("period") ?? "month") as ReportPeriod;
    const report = await getProfitLossReport({
      period,
      startDate: sp.get("startDate"),
      endDate: sp.get("endDate"),
    });
    return NextResponse.json(report);
  } catch (err) {
    return handleApiError(err);
  }
}
