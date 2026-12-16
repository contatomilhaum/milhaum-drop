import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createSalesModule } from "@/modules/sales";

export async function GET(request: NextRequest) {
  try {
    const { user } = await requireApiSession();
    const { searchParams } = request.nextUrl;
    const rawQuery = {
      period: searchParams.get("period") ?? undefined,
      from: searchParams.get("from") ?? undefined,
      to: searchParams.get("to") ?? undefined,
      origin: searchParams.get("origin") ?? undefined,
      connectionId: searchParams.get("connectionId") || undefined,
      q: searchParams.get("q") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      logisticType: searchParams.get("logisticType") ?? undefined,
      marginFilter: searchParams.get("marginFilter") ?? undefined,
      page: searchParams.get("page") ?? undefined,
    };
    const { salesService } = createSalesModule();
    const result = await salesService.listOrders(user.id, rawQuery);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
