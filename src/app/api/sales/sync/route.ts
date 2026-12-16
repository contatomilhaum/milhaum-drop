import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createSalesModule } from "@/modules/sales";

export async function POST(request: NextRequest) {
  try {
    const { user } = await requireApiSession();
    let body: unknown = undefined;
    try {
      const text = await request.text();
      if (text.trim().length > 0) {
        body = JSON.parse(text);
      }
    } catch {
      body = {};
    }
    const ip =
      request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip");
    const { salesService } = createSalesModule();
    const result = await salesService.syncOrders(user.id, body, ip);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
