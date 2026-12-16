import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createSalesModule } from "@/modules/sales";

export async function GET() {
  try {
    const { user } = await requireApiSession();
    const { salesService } = createSalesModule();
    const settings = await salesService.getTaxSettings(user.id);
    return NextResponse.json(settings, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { user } = await requireApiSession();
    const body = await request.json();
    const ip =
      request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
    const { salesService } = createSalesModule();
    const settings = await salesService.updateTaxSettings(user.id, body, ip);
    return NextResponse.json(settings, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
