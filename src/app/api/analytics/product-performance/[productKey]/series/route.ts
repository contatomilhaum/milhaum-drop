import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createAnalyticsModule } from "@/modules/analytics";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ productKey: string }> }
) {
  try {
    const { user } = await requireApiSession();
    const { productKey } = await context.params;
    const decodedKey = decodeURIComponent(productKey);
    const sp = request.nextUrl.searchParams;
    const { analyticsService } = createAnalyticsModule();
    const result = await analyticsService.getProductSeries(user.id, decodedKey, {
      period: sp.get("period") ?? undefined,
      from: sp.get("from") || undefined,
      to: sp.get("to") || undefined,
      channel: sp.get("channel") ?? undefined,
      connectionId: sp.get("connectionId") || undefined,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
