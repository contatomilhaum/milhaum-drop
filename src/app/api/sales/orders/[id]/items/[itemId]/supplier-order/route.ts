import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createSalesModule } from "@/modules/sales";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const { user } = await requireApiSession();
    const { id, itemId } = await context.params;
    const body = await request.json();
    const ip =
      request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
    const { supplierOrderService } = createSalesModule();
    const supplierOrder = await supplierOrderService.createSupplierOrder(
      user.id,
      id,
      itemId,
      body,
      ip
    );
    return NextResponse.json({ supplierOrder }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
