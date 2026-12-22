import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApiSession } from "@/lib/auth/require-admin";
import { toErrorResponse } from "@/lib/http/error-response";
import { createAdminModule } from "@/modules/admin";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user, ipAnonymized } = await requireAdminApiSession(
      request,
      "/api/admin/users/[id]/reveal-pii"
    );
    const { id } = await context.params;
    const { adminService } = createAdminModule();
    const data = await adminService.revealUserPii({
      actorUserId: user.id,
      rawUserId: id,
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
