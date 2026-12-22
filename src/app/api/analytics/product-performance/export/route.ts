import { NextResponse, type NextRequest } from "next/server";
import { requireApiSession } from "@/lib/auth/require-session";
import { anonymizeIp } from "@/lib/db/prisma";
import { toErrorResponse } from "@/lib/http/error-response";
import { createAnalyticsModule } from "@/modules/analytics";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { user } = await requireApiSession();
    const { searchParams: sp } = new URL(request.url);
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

    const bytes = new Uint8Array(exported.buffer);
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": exported.contentType,
        "Content-Disposition": `attachment; filename="${exported.filename}"`,
        "Content-Length": String(bytes.byteLength),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
