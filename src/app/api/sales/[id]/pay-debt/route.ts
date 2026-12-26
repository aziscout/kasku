import { NextRequest, NextResponse } from "next/server";
import { paySaleDebt } from "@/lib/repo";
import { payDebtSchema } from "@/lib/validators";
import { handleApiError } from "@/lib/api-response";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = payDebtSchema.parse(body);
    const sale = await paySaleDebt(id, parsed);
    return NextResponse.json({ sale });
  } catch (err) {
    return handleApiError(err);
  }
}
