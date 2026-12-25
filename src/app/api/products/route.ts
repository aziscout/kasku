import { NextRequest, NextResponse } from "next/server";
import { createProduct, listProducts } from "@/lib/repo";
import { createProductSchema } from "@/lib/validators";
import { handleApiError } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const products = await listProducts({
      search: sp.get("search") ?? undefined,
      category: sp.get("category") ?? undefined,
      includeInactive: sp.get("includeInactive") === "true",
      lowStockOnly: sp.get("lowStockOnly") === "true",
    });
    return NextResponse.json({ products });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createProductSchema.parse(body);
    const product = await createProduct(parsed);
    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
