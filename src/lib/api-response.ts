import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "./repo";
import { getErrorMessage } from "./format";

export function handleApiError(err: unknown) {
  if (
    typeof err === "object" &&
    err !== null &&
    "digest" in err &&
    (err as { digest?: unknown }).digest === "NEXT_PRERENDER_INTERRUPTED"
  ) {
    throw err;
  }
  if (err instanceof AppError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof ZodError) {
    const first = err.issues[0];
    return NextResponse.json(
      { error: first?.message ?? "Data yang dikirim tidak valid." },
      { status: 400 }
    );
  }
  console.error("[KASKU API Error]", err);
  return NextResponse.json({ error: getErrorMessage(err) }, { status: 500 });
}
