import { NextRequest, NextResponse } from "next/server";
import { deleteExpense } from "@/lib/repo";
import { handleApiError } from "@/lib/api-response";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await deleteExpense(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
