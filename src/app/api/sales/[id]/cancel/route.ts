import { NextRequest, NextResponse } from "next/server";
import { cancelSale } from "@/lib/repo";
import { handleApiError } from "@/lib/api-response";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const sale = await cancelSale(id);
    return NextResponse.json({ sale });
  } catch (err) {
    return handleApiError(err);
  }
}
