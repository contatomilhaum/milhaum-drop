import { NextResponse, type NextRequest } from "next/server";
import { anonymizeIp } from "@/lib/db/prisma";
import { toErrorResponse } from "@/lib/http/error-response";
import { createAuthModule } from "@/modules/auth";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { passwordResetService } = createAuthModule();
    const result = await passwordResetService.requestReset(
      body,
      anonymizeIp(request.headers.get("x-forwarded-for"))
    );
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
