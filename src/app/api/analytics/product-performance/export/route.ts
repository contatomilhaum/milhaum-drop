import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { anonymizeIp } from "@/lib/db/prisma";
import { toErrorResponse } from "@/lib/http/error-response";
import { createAnalyticsModule } from "@/modules/analytics";

export async function GET(request: NextRequest) {
  try {
    const { user } = await requireApiSession();
    const sp = request.nextUrl.searchParams;
    const ip = anonymizeIp(request.headers.get("x-forwarded-for"));
    const { analyticsService } = createAnalyticsModule();
    const exported = await analyticsService.exportProductPerformance(
      user.id,
      {
        format: sp.get("format") ?? undefined,
        period: sp.get("period") ?? undefined,
        from: sp.get("from") || undefined,
        to: sp.get("to") || undefined,
        q: sp.get("q") || undefined,
        channel: sp.get("channel") ?? undefined,
        connectionId: sp.get("connectionId") || undefined,
        origin: sp.get("origin") ?? undefined,
        sortBy: sp.get("sortBy") ?? undefined,
        sortDir: sp.get("sortDir") ?? undefined,
      },
      ip
    );

    return new NextResponse(new Uint8Array(exported.buffer), {
      status: 200,
      headers: {
        "Content-Type": exported.contentType,
        "Content-Disposition": `attachment; filename="${exported.filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
