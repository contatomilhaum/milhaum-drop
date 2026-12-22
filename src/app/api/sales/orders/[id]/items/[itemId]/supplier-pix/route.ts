import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createSalesModule } from "@/modules/sales";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const { user } = await requireApiSession();
    const { id, itemId } = await context.params;
    const { supplierOrderService } = createSalesModule();
    const pix = await supplierOrderService.getPixPreview(user.id, id, itemId);
    return NextResponse.json({ pix }, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
