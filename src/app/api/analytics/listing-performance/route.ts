import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { toErrorResponse } from "@/lib/http/error-response";
import { createAnalyticsModule } from "@/modules/analytics";

export async function GET(request: NextRequest) {
  try {
    const { user } = await requireApiSession();
    const sp = request.nextUrl.searchParams;
    const { analyticsService } = createAnalyticsModule();
    const result = await analyticsService.getListingPerformance(user.id, {
      q: sp.get("q") || undefined,
      channel: sp.get("channel") ?? undefined,
      connectionId: sp.get("connectionId") || undefined,
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
      sortBy: sp.get("sortBy") ?? undefined,
      sortDir: sp.get("sortDir") ?? undefined,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
