import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createSalesModule } from "@/modules/sales";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string; costId: string }> }
) {
  try {
    const { user } = await requireApiSession();
    const { id, costId } = await context.params;
    const ip =
      request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
    const { salesService } = createSalesModule();
    const order = await salesService.removeEventualCost(
      user.id,
      id,
      costId,
      ip
    );
    return NextResponse.json({ order }, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
