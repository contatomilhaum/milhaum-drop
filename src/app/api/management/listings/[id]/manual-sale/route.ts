import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createSalesModule } from "@/modules/sales";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { user } = await requireApiSession();
    const { id } = await context.params;
    const body = await request.json();
    const ip =
      request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
    const { salesService } = createSalesModule();
    const order = await salesService.createManualSaleFromListing(
      user.id,
      id,
      body,
      ip
    );
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
