import { NextRequest, NextResponse } from "next/server";
import { createExpense, listExpenses } from "@/lib/repo";
import { createExpenseSchema } from "@/lib/validators";
import { handleApiError } from "@/lib/api-response";
import type { ReportPeriod } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const period = (sp.get("period") ?? "all") as ReportPeriod;
    const expenses = await listExpenses({
      period,
      startDate: sp.get("startDate"),
      endDate: sp.get("endDate"),
    });
    return NextResponse.json({ expenses });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createExpenseSchema.parse(body);
    const expense = await createExpense(parsed);
    return NextResponse.json({ expense }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
