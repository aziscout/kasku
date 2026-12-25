import { NextRequest, NextResponse } from "next/server";
import { createSale, listSales } from "@/lib/repo";
import { createSaleSchema } from "@/lib/validators";
import { handleApiError } from "@/lib/api-response";
import type { PaymentMethod, ReportPeriod } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const period = (sp.get("period") ?? "all") as ReportPeriod;
    const paymentMethod = (sp.get("paymentMethod") ?? "ALL") as PaymentMethod | "ALL";
    const sales = await listSales({
      period,
      paymentMethod,
      startDate: sp.get("startDate"),
      endDate: sp.get("endDate"),
    });
    return NextResponse.json({ sales });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createSaleSchema.parse(body);
    const sale = await createSale(parsed);
    return NextResponse.json({ sale }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
