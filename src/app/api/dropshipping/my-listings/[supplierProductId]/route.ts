import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createDropshippingModule } from "@/modules/dropshipping";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ supplierProductId: string }> }
) {
  try {
    const { user } = await requireApiSession();
    const { supplierProductId } = await context.params;
    const { catalogService } = createDropshippingModule();
    const ip =
      request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");

    const result = await catalogService.removeFromMyListings(
      user.id,
      supplierProductId,
      ip
    );
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
