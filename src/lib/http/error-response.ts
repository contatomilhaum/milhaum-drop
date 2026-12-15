import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly field?: string;
  readonly retryAfterSeconds?: number;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    field?: string;
    retryAfterSeconds?: number;
  }) {
    super(params.message);
    this.name = "AppError";
    this.status = params.status;
    this.code = params.code;
    this.field = params.field;
    this.retryAfterSeconds = params.retryAfterSeconds;
  }
}

export function toErrorResponse(err: unknown): NextResponse {
  if (err instanceof AppError) {
    const headers: Record<string, string> = {};
    if (err.retryAfterSeconds !== undefined) {
      headers["Retry-After"] = String(Math.max(1, err.retryAfterSeconds));
    }
    return NextResponse.json(
      {
        error: {
          code: err.code,
          message: err.message,
          ...(err.field ? { field: err.field } : {}),
          ...(err.retryAfterSeconds !== undefined
            ? { retryAfterSeconds: err.retryAfterSeconds }
            : {}),
        },
      },
      { status: err.status, headers }
    );
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    const field = firstIssue?.path.join(".");
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: firstIssue?.message ?? "Dados inválidos.",
          ...(field ? { field } : {}),
        },
      },
      { status: 400 }
    );
  }

  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message:
          "Não foi possível concluir a solicitação agora. Tente novamente em instantes.",
      },
    },
    { status: 500 }
  );
}
