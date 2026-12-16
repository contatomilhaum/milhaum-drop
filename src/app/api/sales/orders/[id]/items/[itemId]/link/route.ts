import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createSalesModule } from "@/modules/sales";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const { user } = await requireApiSession();
    const { id, itemId } = await context.params;
    const body = await request.json();
    const ip =
      request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
    const { salesService } = createSalesModule();
    const order = await salesService.linkOrderItemToProduct(
      user.id,
      id,
      itemId,
      body,
      ip
    );
    return NextResponse.json({ order }, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
