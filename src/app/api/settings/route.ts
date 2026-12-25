import { NextRequest, NextResponse } from "next/server";
import { getSettings, updateSettings } from "@/lib/repo";
import { updateSettingsSchema } from "@/lib/validators";
import { getDbMode } from "@/db";
import { handleApiError } from "@/lib/api-response";

export async function GET() {
  try {
    const settings = await getSettings();
    return NextResponse.json({ settings, dbMode: getDbMode() });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = updateSettingsSchema.parse(body);
    const settings = await updateSettings(parsed);
    return NextResponse.json({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}
