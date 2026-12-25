import { NextResponse } from "next/server";
import { resetDemoData } from "@/lib/repo";
import { handleApiError } from "@/lib/api-response";

export async function POST() {
  try {
    await resetDemoData();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
