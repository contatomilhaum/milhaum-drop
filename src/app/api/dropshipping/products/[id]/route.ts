import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createDropshippingModule } from "@/modules/dropshipping";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireApiSession();
    const { id } = await context.params;
    const { catalogService } = createDropshippingModule();

    const product = await catalogService.getProductDetail(user.id, id);
    return NextResponse.json({ product }, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
