import { NextRequest, NextResponse } from "next/server";
import { getProductByBarcode } from "@/lib/repo";
import { handleApiError } from "@/lib/api-response";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const product = await getProductByBarcode(decodeURIComponent(code));
    if (!product) {
      return NextResponse.json({ product: null }, { status: 404 });
    }
    return NextResponse.json({ product });
  } catch (err) {
    return handleApiError(err);
  }
}
