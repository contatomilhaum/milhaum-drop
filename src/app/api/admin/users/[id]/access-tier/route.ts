import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiSession } from "@/lib/auth/require-admin";
import { AppError, toErrorResponse } from "@/lib/http/error-response";
import { createAdminModule } from "@/modules/admin";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, ipAnonymized } = await requireAdminApiSession(
      request,
      "/api/admin/users/[id]/access-tier"
    );
    const { id } = await context.params;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError({
        status: 400,
        code: "INVALID_JSON",
        message: "Corpo da requisição inválido.",
      });
    }

    const { adminService } = createAdminModule();
    const data = await adminService.updateAccessTier({
      actorUserId: user.id,
      rawUserId: id,
      rawInput: body,
      ipAnonymized,
    });
    return NextResponse.json(data, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
