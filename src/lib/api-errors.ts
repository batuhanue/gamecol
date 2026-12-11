import { NextResponse } from "next/server";
import { ServiceError } from "./service-errors";
export function apiError(e: ServiceError) {
  return NextResponse.json(
    { code: e.code, error: e.message },
    { status: e.status, headers: { "Cache-Control": "no-store" } },
  );
}
