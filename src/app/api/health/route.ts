import { NextResponse } from "next/server";
import { getDbMode } from "@/db";

export async function GET() {
  const dbMode = getDbMode();
  return NextResponse.json({
    ok: dbMode !== "unconfigured",
    dbMode,
    timestamp: new Date().toISOString(),
  });
}
