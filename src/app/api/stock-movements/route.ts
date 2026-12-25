import { NextRequest, NextResponse } from "next/server";
import { createStockMovement, listStockMovements } from "@/lib/repo";
import { createStockMovementSchema } from "@/lib/validators";
import { handleApiError } from "@/lib/api-response";
import type { StockMovementType } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    const type = (req.nextUrl.searchParams.get("type") ?? "ALL") as StockMovementType | "ALL";
    const movements = await listStockMovements({ type });
    return NextResponse.json({ movements });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createStockMovementSchema.parse(body);
    const result = await createStockMovement(parsed);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
