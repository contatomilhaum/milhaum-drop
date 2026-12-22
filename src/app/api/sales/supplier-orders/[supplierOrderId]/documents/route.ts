import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createSalesModule } from "@/modules/sales";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ supplierOrderId: string }> }
) {
  try {
    const { user } = await requireApiSession();
    const { supplierOrderId } = await context.params;
    const body = await request.json();
    const ip =
      request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
    const { supplierOrderService } = createSalesModule();
    const supplierOrder =
      await supplierOrderService.updateSupplierOrderDocuments(
        user.id,
        supplierOrderId,
        body,
        ip
      );
    return NextResponse.json({ supplierOrder }, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
