import { NextResponse } from "next/server";
import { getDashboardSummary } from "@/lib/repo";
import { handleApiError } from "@/lib/api-response";

export async function GET() {
  try {
    const data = await getDashboardSummary();
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
