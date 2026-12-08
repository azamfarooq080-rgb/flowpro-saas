import { NextResponse } from "next/server";
import { AuthenticationError, AuthorizationError } from "@/lib/permissions/rbac";
import { AiConfigError } from "@/lib/ai/openai";
import { FileValidationError, StorageConfigError } from "@/lib/storage/blob";

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof AuthenticationError) {
    return NextResponse.json({ error: err.message }, { status: 401 });
  }
  if (err instanceof AuthorizationError) {
    return NextResponse.json({ error: err.message }, { status: 403 });
  }
  if (err instanceof FileValidationError) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
  if (err instanceof StorageConfigError || err instanceof AiConfigError) {
    return NextResponse.json({ error: err.message }, { status: 503 });
  }

  const message =
    err instanceof Error ? err.message : "An unexpected server error occurred.";
  return NextResponse.json({ error: message }, { status: 500 });
}
